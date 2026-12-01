import { packInstances, translate, merge, identity, type Mesh } from "@engine/core/render3d";
import type { HollowSnapshot } from "@hollow/sim-core/sim-bootstrap";
import { GRID_SIZE } from "@hollow/sim-core/world";
import { territoryMaterialKey, WHITE_TINT } from "./materials";
import { buildGroundMesh, buildTerritoryTileMesh, TERRITORY_TINT_Z_OFFSET } from "./world-meshes";
import { buildHearthMesh } from "./hearth-mesh";
import { buildGraveyardMesh } from "./graveyard-mesh";
import { homeMeshFor, type HouseholdPosition } from "./household-layout";
import { groundHeightAt } from "./terrain";

const MERGED_INSTANCE = packInstances([{ model: identity(), tint: WHITE_TINT }]);

export interface MergedDraw<H> {
  readonly mesh: H;
  readonly instances: Float32Array;
  readonly instanceCount: number;
}

export interface MergeTimer {
  time<T>(key: string, fn: () => T): T;
}

const FIXED_KEY_LENGTH = 6;
const HOME_KEY_STRIDE = 4;

export class StaticMeshes<H> {
  private readonly upload: (mesh: Mesh) => H;
  private readonly release: (handle: H) => void;
  private readonly timer: MergeTimer;

  private readonly ground: Mesh;
  private readonly hearth = buildHearthMesh();
  private readonly graveyard = buildGraveyardMesh();
  private readonly tileByMaterial = new Map<string, Mesh>();
  private readonly homeByMemberCount = new Map<number, Mesh>();

  private fixedKey = new Int32Array(FIXED_KEY_LENGTH);
  private fixedScratch = new Int32Array(FIXED_KEY_LENGTH);
  private fixedBuilt = false;
  private territoryKey = new Int32Array(0);
  private territoryScratch = new Int32Array(0);
  private territoryKeyLength = -1;
  private homesKey = new Float64Array(0);
  private homesScratch = new Float64Array(0);
  private homesKeyLength = -1;

  private fixed: MergedDraw<H> | null = null;
  private changing: MergedDraw<H> | null = null;

  fixedBuilds = 0;
  changingBuilds = 0;

  constructor(
    upload: (mesh: Mesh) => H,
    release: (handle: H) => void,
    timer: MergeTimer,
    ground: Mesh = buildGroundMesh(GRID_SIZE),
  ) {
    this.upload = upload;
    this.release = release;
    this.timer = timer;
    this.ground = ground;
  }

  get fixedDraw(): MergedDraw<H> | null {
    return this.fixed;
  }

  get changingDraw(): MergedDraw<H> | null {
    return this.changing;
  }

  update(
    snapshot: HollowSnapshot,
    homes: ReadonlyMap<number, HouseholdPosition>,
    memberCounts: ReadonlyMap<number, number>,
  ): void {
    if (this.fixedKeyChanged(snapshot)) {
      this.fixedBuilds += 1;
      this.fixed = this.replace(this.fixed, () => this.buildFixed(snapshot));
    }
    const territoryChanged = this.territoryKeyChanged(snapshot);
    const homesChanged = this.homesKeyChanged(homes, memberCounts);
    if (territoryChanged || homesChanged) {
      this.changingBuilds += 1;
      this.changing = this.replace(this.changing, () => this.buildChanging(snapshot, homes, memberCounts));
    }
  }

  private replace(old: MergedDraw<H> | null, build: () => Mesh | null): MergedDraw<H> | null {
    return this.timer.time("static.merge", () => {
      const mesh = build();
      const next = mesh === null ? null : { mesh: this.upload(mesh), instances: MERGED_INSTANCE, instanceCount: 1 };
      if (old !== null) this.release(old.mesh);
      return next;
    });
  }

  private buildFixed(snapshot: HollowSnapshot): Mesh {
    const parts: Mesh[] = [this.ground];
    if (snapshot.hearth) parts.push(translate(this.hearth, featureOffset(snapshot.hearth)));
    if (snapshot.graveyard) parts.push(translate(this.graveyard, featureOffset(snapshot.graveyard)));
    return merge(...parts);
  }

  private buildChanging(
    snapshot: HollowSnapshot,
    homes: ReadonlyMap<number, HouseholdPosition>,
    memberCounts: ReadonlyMap<number, number>,
  ): Mesh | null {
    const parts: Mesh[] = [];
    for (const community of snapshot.communities) {
      const tile = this.tileFor(territoryMaterialKey(community.id));
      for (const { gx, gy } of community.territory) {
        parts.push(translate(tile, [gx, gy, groundHeightAt(gx, gy) + TERRITORY_TINT_Z_OFFSET]));
      }
    }
    for (const [householdId, pos] of homes) {
      const home = this.homeFor(memberCounts.get(householdId) ?? 1);
      parts.push(translate(home, [pos.x, pos.y, groundHeightAt(Math.round(pos.x), Math.round(pos.y))]));
    }
    return parts.length > 0 ? merge(...parts) : null;
  }

  private tileFor(materialKey: string): Mesh {
    let tile = this.tileByMaterial.get(materialKey);
    if (tile === undefined) {
      tile = buildTerritoryTileMesh(materialKey);
      this.tileByMaterial.set(materialKey, tile);
    }
    return tile;
  }

  private homeFor(memberCount: number): Mesh {
    let home = this.homeByMemberCount.get(memberCount);
    if (home === undefined) {
      home = homeMeshFor(memberCount);
      this.homeByMemberCount.set(memberCount, home);
    }
    return home;
  }

  private fixedKeyChanged(snapshot: HollowSnapshot): boolean {
    const s = this.fixedScratch;
    s[0] = snapshot.hearth ? 1 : 0;
    s[1] = snapshot.hearth?.gx ?? 0;
    s[2] = snapshot.hearth?.gy ?? 0;
    s[3] = snapshot.graveyard ? 1 : 0;
    s[4] = snapshot.graveyard?.gx ?? 0;
    s[5] = snapshot.graveyard?.gy ?? 0;
    if (this.fixedBuilt && sameInts(s, this.fixedKey, FIXED_KEY_LENGTH)) return false;
    this.fixedBuilt = true;
    this.fixedScratch = this.fixedKey;
    this.fixedKey = s;
    return true;
  }

  private territoryKeyChanged(snapshot: HollowSnapshot): boolean {
    let needed = 0;
    for (const community of snapshot.communities) needed += 2 + community.territory.length * 2;
    if (this.territoryScratch.length < needed) this.territoryScratch = new Int32Array(needed * 2);
    const s = this.territoryScratch;
    let n = 0;
    for (const community of snapshot.communities) {
      s[n++] = community.id;
      s[n++] = community.territory.length;
      for (const tile of community.territory) {
        s[n++] = tile.gx;
        s[n++] = tile.gy;
      }
    }
    if (n === this.territoryKeyLength && sameInts(s, this.territoryKey, n)) return false;
    this.territoryScratch = this.territoryKey;
    this.territoryKey = s;
    this.territoryKeyLength = n;
    return true;
  }

  private homesKeyChanged(
    homes: ReadonlyMap<number, HouseholdPosition>,
    memberCounts: ReadonlyMap<number, number>,
  ): boolean {
    const needed = homes.size * HOME_KEY_STRIDE;
    if (this.homesScratch.length < needed) this.homesScratch = new Float64Array(needed * 2);
    const s = this.homesScratch;
    let n = 0;
    for (const [householdId, pos] of homes) {
      s[n++] = householdId;
      s[n++] = pos.x;
      s[n++] = pos.y;
      s[n++] = memberCounts.get(householdId) ?? 1;
    }
    if (n === this.homesKeyLength && sameFloats(s, this.homesKey, n)) return false;
    this.homesScratch = this.homesKey;
    this.homesKey = s;
    this.homesKeyLength = n;
    return true;
  }
}

function featureOffset(tile: { readonly gx: number; readonly gy: number }): [number, number, number] {
  return [tile.gx + 0.5, tile.gy + 0.5, groundHeightAt(tile.gx, tile.gy)];
}

function sameInts(a: Int32Array, b: Int32Array, n: number): boolean {
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return false;
  return true;
}

function sameFloats(a: Float64Array, b: Float64Array, n: number): boolean {
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return false;
  return true;
}
