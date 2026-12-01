import { APTITUDE_SKILLS } from "./genome";

export interface Skills {
  byKind: Record<string, number>;
}

export function makeSkills(): Skills {
  const byKind: Record<string, number> = {};
  for (const skill of APTITUDE_SKILLS) byKind[skill] = 0;
  return { byKind };
}

export function practiceSkill(skills: Skills, cap: number, skillKind: string, rate: number): void {
  const current = skills.byKind[skillKind] ?? 0;
  skills.byKind[skillKind] = Math.min(cap, current + rate * (cap - current));
}
