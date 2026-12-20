import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { pagesHashOf } from "./cook";
import { computeSheetHash } from "./fingerprint";
import { ATLAS_GAMES } from "./games";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

function committed(file: string): { inputsHash?: string; pagesHash?: string } {
  if (!existsSync(file)) return {};
  return JSON.parse(readFileSync(file, "utf8")) as { inputsHash?: string; pagesHash?: string };
}

describe("the committed atlas manifests match today's recipe sources", () => {
  for (const config of ATLAS_GAMES) {
    it(`${config.id}: each sheet's inputsHash and index.json's pagesHash are what the cook computes`, () => {
      const stale: string[] = [];
      const sheetHashes: (readonly [string, string])[] = [];
      for (const sheetId of config.sheetOrder) {
        const recipes = config.recipes.filter((r) => config.sheetOf(r.name) === sheetId);
        if (recipes.length === 0) continue;
        const inputsHash = computeSheetHash(sheetId, config.hashInputs(sheetId, recipes));
        sheetHashes.push([sheetId, inputsHash]);
        const manifest = resolve(config.outDir, `${sheetId}.json`);
        if (committed(manifest).inputsHash !== inputsHash) stale.push(manifest);
      }
      const index = resolve(config.outDir, "index.json");
      if (committed(index).pagesHash !== pagesHashOf(config, sheetHashes)) stale.push(index);

      const files = stale.map((file) => relative(REPO_ROOT, file)).join(", ");
      expect(stale, `${config.id}'s atlas is stale: run \`npm run atlas\` and commit ${files}`).toEqual([]);
    });
  }
});
