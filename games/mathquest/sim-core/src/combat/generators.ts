import type { Rng } from "@engine/core";
import {
  ADD_SUB_RANGE,
  MULT_G2_MAX,
  MULT_G2_MIN,
  MULT_G3_ONES_MAX,
  MULT_G3_ONES_MIN,
  MULT_G3_TENS_MAX,
  MULT_G3_TENS_MIN,
  MULT_G4_MAX,
  MULT_G4_MIN,
} from "./constants";
import { DEFAULT_LOCALE, type Locale } from "../i18n";
import type { Grade, MathTopic, Problem } from "./types";

export type ProblemGenerator = (rng: Rng, grade: Grade, locale?: Locale) => Problem;

function additionTeach(a: number, b: number, sum: number, locale: Locale): string {
  const toTen = (10 - (a % 10)) % 10;
  if (toTen === 0 || toTen > b) return `${a} + ${b} = ${sum}`;
  const remainder = b - toTen;
  const bridged = a + toTen;
  const then = locale === "en" ? "then" : "apoi";
  return `${a} + ${b}: ${a} + ${toTen} = ${bridged}, ${then} + ${remainder} = ${sum}`;
}

function subtractionTeach(a: number, b: number, diff: number, locale: Locale): string {
  const toTen = a % 10;
  if (toTen === 0 || toTen > b) return `${a} - ${b} = ${diff}`;
  const remainder = b - toTen;
  const bridged = a - toTen;
  const then = locale === "en" ? "then" : "apoi";
  return `${a} - ${b}: ${a} - ${toTen} = ${bridged}, ${then} - ${remainder} = ${diff}`;
}

function multiplicationTeach(a: number, b: number, product: number, locale: Locale): string {
  if (a <= 10 && b <= 10) {
    const tag = locale === "en" ? "times table" : "tabla înmulțirii";
    return `${a} × ${b} = ${product} (${tag})`;
  }
  const tens = Math.floor(b / 10) * 10;
  const ones = b % 10;
  if (tens === 0) return `${a} × ${b} = ${product}`;
  const p1 = a * tens;
  const p2 = a * ones;
  return `${a} × ${b}: ${a} × ${tens} = ${p1}, ${a} × ${ones} = ${p2}, ${p1} + ${p2} = ${product}`;
}

function comparisonTeach(a: number, b: number, relation: "<" | ">" | "=", locale: Locale): string {
  if (relation === "=") return locale === "en" ? `${a} = ${b}: they are equal` : `${a} = ${b}: sunt egale`;
  const [big, small] = relation === ">" ? [a, b] : [b, a];
  if (big < 10 && small < 10) {
    const gap = big - small;
    return locale === "en"
      ? `${a} ${relation} ${b}: ${big} is ${gap} more than ${small}`
      : `${a} ${relation} ${b}: ${big} este cu ${gap} mai mare decât ${small}`;
  }
  if (String(big).length !== String(small).length) {
    return locale === "en"
      ? `${a} ${relation} ${b}: ${big} has more digits than ${small}`
      : `${a} ${relation} ${b}: ${big} are mai multe cifre decât ${small}`;
  }
  return locale === "en"
    ? `${a} ${relation} ${b}: compare the digits from left to right`
    : `${a} ${relation} ${b}: compară cifrele de la stânga la dreapta`;
}

function generateAddition(rng: Rng, grade: Grade, locale: Locale = DEFAULT_LOCALE): Problem {
  const range = ADD_SUB_RANGE[grade];
  const a = rng.int(range.min, range.max + 1);
  const b = rng.int(range.min, range.max + 1);
  const answer = a + b;
  return {
    topic: "addition",
    grade,
    kind: "typed",
    prompt: `${a} + ${b} = ?`,
    answer,
    teach: additionTeach(a, b, answer, locale),
  };
}

function generateSubtraction(rng: Rng, grade: Grade, locale: Locale = DEFAULT_LOCALE): Problem {
  const range = ADD_SUB_RANGE[grade];
  const a = rng.int(range.min, range.max + 1);
  const b = rng.int(range.min, a + 1);
  const answer = a - b;
  return {
    topic: "subtraction",
    grade,
    kind: "typed",
    prompt: `${a} - ${b} = ?`,
    answer,
    teach: subtractionTeach(a, b, answer, locale),
  };
}

function generateMultiplication(rng: Rng, grade: Grade, locale: Locale = DEFAULT_LOCALE): Problem {
  let a: number;
  let b: number;
  switch (grade) {
    case 1:
      throw new Error("multiplication is not a valid topic for grade 1");
    case 2:
      a = rng.int(MULT_G2_MIN, MULT_G2_MAX + 1);
      b = rng.int(MULT_G2_MIN, MULT_G2_MAX + 1);
      break;
    case 3:
      a = rng.int(MULT_G3_TENS_MIN, MULT_G3_TENS_MAX + 1);
      b = rng.int(MULT_G3_ONES_MIN, MULT_G3_ONES_MAX + 1);
      break;
    case 4:
      a = rng.int(MULT_G4_MIN, MULT_G4_MAX + 1);
      b = rng.int(MULT_G4_MIN, MULT_G4_MAX + 1);
      break;
  }
  const answer = a * b;
  return {
    topic: "multiplication",
    grade,
    kind: "typed",
    prompt: `${a} × ${b} = ?`,
    answer,
    teach: multiplicationTeach(a, b, answer, locale),
  };
}

const RELATIONS = ["<", ">", "="] as const;

function shuffledIndices(length: number, rng: Rng): number[] {
  const idx = Array.from({ length }, (_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = rng.int(0, i + 1);
    const tmp = idx[i]!;
    idx[i] = idx[j]!;
    idx[j] = tmp;
  }
  return idx;
}

function generateComparison(rng: Rng, grade: Grade, locale: Locale = DEFAULT_LOCALE): Problem {
  const range = ADD_SUB_RANGE[grade];
  const a = rng.int(range.min, range.max + 1);
  const b = rng.int(range.min, range.max + 1);
  const relation: "<" | ">" | "=" = a < b ? "<" : a > b ? ">" : "=";

  const order = shuffledIndices(RELATIONS.length, rng.fork("shuffle"));
  const choices = order.map((i) => RELATIONS[i]!);
  const answerIndex = order.indexOf(RELATIONS.indexOf(relation));

  const prompt = locale === "en" ? `Compare: ${a} and ${b}` : `Compară: ${a} și ${b}`;
  return {
    topic: "comparison",
    grade,
    kind: "choice",
    prompt,
    choices,
    answerIndex,
    teach: comparisonTeach(a, b, relation, locale),
  };
}

export const GENERATORS: Record<MathTopic, ProblemGenerator> = {
  addition: generateAddition,
  subtraction: generateSubtraction,
  multiplication: generateMultiplication,
  comparison: generateComparison,
};

export const TOPICS_FOR_GRADE: Record<Grade, readonly MathTopic[]> = {
  1: ["addition", "subtraction", "comparison"],
  2: ["addition", "subtraction", "multiplication", "comparison"],
  3: ["addition", "subtraction", "multiplication", "comparison"],
  4: ["addition", "subtraction", "multiplication", "comparison"],
};
