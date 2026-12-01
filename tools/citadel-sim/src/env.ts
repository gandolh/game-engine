export const SEED = parseInt(process.env.SEED ?? "0x1a2b3c4d", 16) >>> 0;
export const TICKS_PER_DAY = parseInt(process.env.TICKS_PER_DAY ?? "20", 10);
export const SCENARIO = process.env.SCENARIO ?? "grow";

export const REPORT_FILE = process.env.REPORT_FILE;
export const REPORT = process.env.REPORT === "1" || REPORT_FILE !== undefined;

export const SACK_MAX_DAYS = 90;
export const MAX_DAYS = parseInt(process.env.MAX_DAYS ?? String(SCENARIO === "sack" ? SACK_MAX_DAYS : 40), 10);

export function isSiegeScenario(): boolean {
  return SCENARIO === "siege" || SCENARIO === "sack";
}
