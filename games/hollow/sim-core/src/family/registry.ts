import type { Household } from "./household";

export class HouseholdRegistry {
  private readonly byId = new Map<number, Household>();
  private nextId = 1;

  form(partnerA: number, partnerB: number, tick: number): Household {
    const a = Math.min(partnerA, partnerB);
    const b = Math.max(partnerA, partnerB);
    const household: Household = {
      id: this.nextId++,
      partnerA: a,
      partnerB: b,
      memberIds: [a, b],
      sharedStock: {},
      formedTick: tick,
      lastBirthRollTick: tick,
      pregnancy: null,
    };
    this.byId.set(household.id, household);
    return household;
  }

  get(id: number): Household | undefined {
    return this.byId.get(id);
  }

  all(): Household[] {
    return [...this.byId.values()].sort((a, b) => a.id - b.id);
  }

  addMember(householdId: number, agentId: number): void {
    const h = this.byId.get(householdId);
    if (!h || h.memberIds.includes(agentId)) return;
    const idx = h.memberIds.findIndex((m) => m > agentId);
    if (idx === -1) h.memberIds.push(agentId);
    else h.memberIds.splice(idx, 0, agentId);
  }

  removeMember(householdId: number, agentId: number): void {
    const h = this.byId.get(householdId);
    if (!h) return;
    const idx = h.memberIds.indexOf(agentId);
    if (idx !== -1) h.memberIds.splice(idx, 1);
  }

  dissolve(householdId: number): Household | undefined {
    const h = this.byId.get(householdId);
    if (!h) return undefined;
    this.byId.delete(householdId);
    return h;
  }
}
