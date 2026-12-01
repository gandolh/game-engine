import type { Community, CommunityNorms, CommunityTile } from "./community";
import {
  COMMUNITY_DEFAULT_SHARE_RATE,
  COMMUNITY_DEFAULT_COOPERATION_EXPECTATION,
  COMMUNITY_DEFAULT_ADMISSION_POLICY,
} from "./constants";

export class CommunityRegistry {
  private readonly byId = new Map<number, Community>();
  private nextId = 1;

  form(
    memberIds: readonly number[],
    territory: readonly CommunityTile[],
    tick: number,
    norms?: Partial<CommunityNorms>,
  ): Community {
    const community: Community = {
      id: this.nextId++,
      members: [...memberIds],
      stockpile: {},
      territory: [...territory],
      norms: {
        shareRate: norms?.shareRate ?? COMMUNITY_DEFAULT_SHARE_RATE,
        cooperationExpectation: norms?.cooperationExpectation ?? COMMUNITY_DEFAULT_COOPERATION_EXPECTATION,
        admissionPolicy: norms?.admissionPolicy ?? COMMUNITY_DEFAULT_ADMISSION_POLICY,
      },
      formedTick: tick,
      leaderId: null,
      standing: {},
    };
    this.byId.set(community.id, community);
    return community;
  }

  get(id: number): Community | undefined {
    return this.byId.get(id);
  }

  all(): Community[] {
    return [...this.byId.values()].sort((a, b) => a.id - b.id);
  }

  addMember(communityId: number, agentId: number): void {
    const c = this.byId.get(communityId);
    if (!c || c.members.includes(agentId)) return;
    const idx = c.members.findIndex((m) => m > agentId);
    if (idx === -1) c.members.push(agentId);
    else c.members.splice(idx, 0, agentId);
  }

  removeMember(communityId: number, agentId: number): void {
    const c = this.byId.get(communityId);
    if (!c) return;
    const idx = c.members.indexOf(agentId);
    if (idx !== -1) c.members.splice(idx, 1);
  }

  setMembers(communityId: number, members: readonly number[]): void {
    const c = this.byId.get(communityId);
    if (!c) return;
    c.members = [...members];
  }

  setTerritory(communityId: number, territory: readonly CommunityTile[]): void {
    const c = this.byId.get(communityId);
    if (!c) return;
    c.territory = [...territory];
  }

  contribute(communityId: number, kind: string, amount: number): void {
    if (amount <= 0) return;
    const c = this.byId.get(communityId);
    if (!c) return;
    c.stockpile[kind] = (c.stockpile[kind] ?? 0) + amount;
  }

  dissolve(communityId: number): Community | undefined {
    const c = this.byId.get(communityId);
    if (!c) return undefined;
    this.byId.delete(communityId);
    return c;
  }
}
