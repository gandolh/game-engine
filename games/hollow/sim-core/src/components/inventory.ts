export interface Inventory {
  goods: Record<string, number>;
}

export function makeInventory(): Inventory {
  return { goods: {} };
}

export function addGoods(inv: Inventory, kind: string, amount: number): void {
  if (amount <= 0) return;
  inv.goods[kind] = (inv.goods[kind] ?? 0) + amount;
}

export function takeGoods(inv: Inventory, kind: string, amount: number): number {
  const have = inv.goods[kind] ?? 0;
  const taken = Math.min(have, amount);
  inv.goods[kind] = have - taken;
  return taken;
}
