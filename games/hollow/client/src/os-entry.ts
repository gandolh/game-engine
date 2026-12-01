import { mountHollow } from "./mount";

const mounted = new WeakMap<HTMLElement, () => void>();

export function mount(container: HTMLElement): void {
  unmount(container);
  mounted.set(container, mountHollow(container, { pageHash: false }));
}

export function unmount(container: HTMLElement): void {
  mounted.get(container)?.();
  mounted.delete(container);
}
