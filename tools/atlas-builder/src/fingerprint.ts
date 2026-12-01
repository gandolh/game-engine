import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export const BUILDER_VERSION = 1;

export const PNG_OPTIONS = { filterType: 0, deflateLevel: 9, deflateStrategy: 3 } as const;

export const PACK_CONSTANTS = { PADDING: 1, pow2: true } as const;

export function computeSheetHash(sheetId: string, inputFiles: readonly string[]): string {
  const h = createHash("sha256");
  h.update(`BUILDER_VERSION=${BUILDER_VERSION}\n`);
  h.update(`PNG_OPTIONS=${JSON.stringify(PNG_OPTIONS)}\n`);
  h.update(`PACK_CONSTANTS=${JSON.stringify(PACK_CONSTANTS)}\n`);
  h.update(`SHEET_ID=${sheetId}\n`);
  for (const file of inputFiles) h.update(readFileSync(file));
  return h.digest("hex");
}
