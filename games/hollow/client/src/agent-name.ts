function hashId(id: number): number {
  let h = (id ^ 0x2545f491) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return (h ^ (h >>> 15)) >>> 0;
}

const SYLLABLE_A = [
  "Bram",
  "Cor",
  "Del",
  "Eda",
  "Fen",
  "Gil",
  "Hes",
  "Ivo",
  "Jor",
  "Kes",
  "Lir",
  "Mox",
  "Nan",
  "Or",
  "Pell",
  "Quen",
  "Rowe",
  "Sab",
  "Tam",
  "Ulf",
  "Vex",
  "Wren",
  "Yara",
  "Zeph",
] as const;

const SYLLABLE_B = [
  "wick",
  "ley",
  "mund",
  "ric",
  "wyn",
  "ford",
  "holt",
  "mere",
  "dale",
  "thorn",
  "vale",
  "stead",
  "wood",
  "crest",
  "haven",
  "brook",
  "field",
  "moor",
  "gate",
  "burn",
] as const;

export function agentName(id: number): string {
  const h = hashId(id);
  const a = SYLLABLE_A[h % SYLLABLE_A.length] ?? SYLLABLE_A[0];
  const b = SYLLABLE_B[Math.floor(h / SYLLABLE_A.length) % SYLLABLE_B.length] ?? SYLLABLE_B[0];
  return `${a}${b}`;
}
