import type { ButtonNode, CheckboxNode, ContainerNode, LabelNode, SliderNode, UINode } from "../widget/node";
import { isContainer } from "../widget/node";

/**
 * `@engine/ui` — the hidden DOM **accessibility mirror** (Chunk 5).
 *
 * The framework renders **100% in-canvas**: a sighted pointer user operates the picture the
 * renderer draws. That picture is invisible to a screen reader and unreachable by the keyboard,
 * so this module maintains a **parallel, invisible DOM subtree** that structurally mirrors the
 * retained widget tree (Chunk 3) and exposes it to assistive tech + the Tab order. Both surfaces
 * drive the **same** commands: a mirror `<button>` invokes the exact same
 * {@link ButtonNode.onActivate} the canvas click path uses — one command path, not two.
 *
 * ## Node → DOM mapping
 *
 * | widget node            | DOM element            | accessible role / name                       |
 * | ---------------------- | ---------------------- | -------------------------------------------- |
 * | `ButtonNode`           | `<button>`             | name = the button's `label`; `disabled` when |
 * |                        |                        | state is `"disabled"`; `aria-pressed` active |
 * | `SliderNode`           | `<input type=range>`   | `aria-valuemin/max/now` via native min/max/  |
 * |                        |                        | value+step; keyboard-operable for free       |
 * | `CheckboxNode`         | `<input type=checkbox>`| native `checked`; name = its `label`         |
 * |   + `<label>` wrapper  |                        | (so the inline caption is the accessible name)|
 * | `ContainerNode` with a | `<section>`            | `role="region"`, `aria-label` = its first    |
 * |   leading `LabelNode`  |                        | child label's text (a labelled landmark)     |
 * | `ContainerNode` (other)| `<div>`                | `role="group"`                               |
 * | `LabelNode`            | `<p>`                  | its `text` as the text content               |
 *
 * Sliders and checkboxes use **native form controls** so the keyboard + AT semantics
 * (arrow-key adjust, value announcement, toggle) come for free. Their change events are wired to
 * the SAME node methods the canvas input path calls (`slider.setValue`-equivalent via the node's
 * mapping, `checkbox.toggle`) — one command path. To avoid a feedback loop, the mirror writes the
 * native value from the node only when it differs, and the change listener guards on identity.
 *
 * Only *meaningful* nodes get an element. A `ContainerNode`'s leading `LabelNode` is consumed as
 * the region's `aria-label` (so the heading isn't also announced as a separate paragraph); every
 * other label maps to a `<p>`. Bare layout `box`es with no heading still map to a `role="group"`
 * so the DOM nesting matches the visual nesting (and screen-reader users hear the structure).
 *
 * ## Sync
 *
 * {@link A11yMirror.update} is idempotent: call it per frame or on tree change. It reconciles the
 * existing DOM against the tree, keyed by each node's stable `id` — creating, removing, and
 * **reordering** elements in **tree (pre-order) order** so DOM tab order == visual order, and
 * patching only the attributes that changed (label text, `disabled`, `aria-pressed`). It does not
 * tear the subtree down and rebuild it, and it moves an element only when it is not already its
 * parent's child at its place, so an unchanged tree causes no DOM mutation (a moved element would
 * dirty the page's layout every frame).
 *
 * ## Focus bridge
 *
 * The mirror and the Chunk-4 input dispatcher each own one side of "what's focused". They are
 * connected by the **host** through two explicit hooks, so this module never imports the
 * dispatcher:
 *
 *  - **DOM → framework:** when a mirror `<button>` takes DOM focus (Tab / AT), the mirror calls
 *    {@link A11yMirrorOptions.onFocusNode} with the node id (or `null` on blur out of the mirror).
 *    The host forwards that to `dispatcher.focus(id)` so the canvas paints the focused state.
 *  - **framework → DOM:** when framework focus changes programmatically, the host calls
 *    {@link A11yMirror.setFocus} with the id; the mirror moves native DOM focus to that element.
 *
 * To avoid a feedback loop (`setFocus` → element `focus` event → `onFocusNode` → host →
 * `setFocus` …), `onFocusNode` is suppressed while the mirror is itself moving focus.
 */

/** Options for {@link createA11yMirror}. */
export interface A11yMirrorOptions {
  /**
   * Called when DOM focus enters a mirror button (with its node `id`) or leaves the mirror
   * entirely (`null`). The host forwards this to the input dispatcher's `focus`/`blur` so the
   * canvas reflects keyboard/AT focus. Not called for focus moves the mirror itself initiates via
   * {@link A11yMirror.setFocus} (those already originate from the framework).
   */
  onFocusNode?: (id: number | null) => void;
  /**
   * Accessible label for the mirror's root landmark (`<nav>`-less `role="region"`). Defaults to
   * `"User interface"`. Off-palette concerns don't apply — this is text, not colour.
   */
  rootLabel?: string;
}

/** The mirror controller returned by {@link createA11yMirror}. */
export interface A11yMirror {
  /**
   * Reconcile the hidden DOM against `root` (or clear it when `null`). Idempotent; safe to call
   * every frame. Diffs by node `id`, touching only changed elements, in tree order.
   */
  update(root: UINode | null): void;
  /**
   * Move native DOM focus to the mirror element for `id` (or blur the mirror on `null`). Used by
   * the host to mirror programmatic framework focus changes. Does not invoke `onFocusNode`.
   */
  setFocus(id: number | null): void;
  /** Remove all mirror DOM and detach listeners. The `mount` element itself is left in place. */
  destroy(): void;
}

interface Entry {
  el: HTMLElement;
  /**
   * The interactive listener (button `click`, checkbox/range `input`), kept so we can detach it
   * when the element is removed and rebind it when the node identity is replaced.
   */
  listener?: { type: string; fn: (e: Event) => void };
  /** The interactive node the bound listener drives — tracked to detect an identity swap. */
  node?: ButtonNode | SliderNode | CheckboxNode;
  /**
   * For a checkbox, the `<input>` lives inside a `<label>` wrapper (`el`) so the caption is the
   * accessible name; we keep the inner input to patch `checked`/`disabled` and key focus to it.
   */
  control?: HTMLInputElement;
}

const SR_ONLY: Partial<CSSStyleDeclaration> = {
  position: "absolute",
  width: "1px",
  height: "1px",
  margin: "-1px",
  padding: "0",
  border: "0",
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
};

function applySrOnly(el: HTMLElement): void {
  for (const [k, v] of Object.entries(SR_ONLY)) {
    (el.style as unknown as Record<string, string>)[k] = v as string;
  }
}

function leadingLabel(node: ContainerNode): LabelNode | null {
  const first = node.children[0];
  return first && first.kind === "label" ? first : null;
}

/**
 * Create a DOM accessibility mirror mounted under `mount` (a host-supplied container already in
 * the document). See the module doc for the node→DOM mapping and the focus-bridge contract.
 */
export function createA11yMirror(mount: HTMLElement, opts: A11yMirrorOptions = {}): A11yMirror {
  const doc = mount.ownerDocument;
  const onFocusNode = opts.onFocusNode;

  const rootEl = doc.createElement("section");
  rootEl.setAttribute("role", "region");
  rootEl.setAttribute("aria-label", opts.rootLabel ?? "User interface");
  applySrOnly(rootEl);
  mount.appendChild(rootEl);

  const entries = new Map<number, Entry>();

  let suppressFocusOut = false;

  function makeElement(node: UINode): Entry {
    if (node.kind === "button") {
      const el = doc.createElement("button");
      el.type = "button";
      const entry: Entry = { el };
      bindButton(entry, node);
      return entry;
    }
    if (node.kind === "slider") {
      const el = doc.createElement("input");
      el.type = "range";
      const entry: Entry = { el };
      bindSlider(entry, node);
      return entry;
    }
    if (node.kind === "checkbox") {
      const wrapper = doc.createElement("label");
      const input = doc.createElement("input");
      input.type = "checkbox";
      wrapper.appendChild(input);
      const entry: Entry = { el: wrapper, control: input };
      bindCheckbox(entry, node, input);
      return entry;
    }
    if (node.kind === "label") {
      const el = doc.createElement("p");
      return { el };
    }
    if (node.kind === "icon" || node.kind === "custom") {
      const el = doc.createElement("span");
      el.setAttribute("aria-hidden", "true");
      return { el };
    }
    const head = leadingLabel(node);
    if (head) {
      const el = doc.createElement("section");
      el.setAttribute("role", "region");
      return { el };
    }
    const el = doc.createElement("div");
    el.setAttribute("role", "group");
    return { el };
  }

  function detachListener(entry: Entry): void {
    if (!entry.listener) return;
    const target: HTMLElement = entry.control ?? entry.el;
    target.removeEventListener(entry.listener.type, entry.listener.fn);
    delete entry.listener;
  }

  function attachListener(entry: Entry, type: string, fn: (e: Event) => void): void {
    const target: HTMLElement = entry.control ?? entry.el;
    target.addEventListener(type, fn);
    entry.listener = { type, fn };
  }

  function bindButton(entry: Entry, node: ButtonNode): void {
    if (entry.node === node && entry.listener) return;
    detachListener(entry);
    const onClick = (): void => {
      if (node.state === "disabled") return;
      node.onActivate?.();
    };
    attachListener(entry, "click", onClick);
    entry.node = node;
  }

  function patchButton(entry: Entry, node: ButtonNode): void {
    bindButton(entry, node);
    const btn = entry.el as HTMLButtonElement;
    if (btn.textContent !== node.label) btn.textContent = node.label;
    const disabled = node.state === "disabled";
    if (btn.disabled !== disabled) btn.disabled = disabled;
    if (node.state !== "active") btn.removeAttribute("aria-pressed");
    else if (btn.getAttribute("aria-pressed") !== "true") btn.setAttribute("aria-pressed", "true");
  }

  function bindSlider(entry: Entry, node: SliderNode): void {
    if (entry.node === node && entry.listener) return;
    detachListener(entry);
    const onInput = (): void => {
      if (node.state === "disabled") return;
      const raw = Number((entry.el as HTMLInputElement).value);
      const changed = node.setValue(raw);
      if (changed) node.onChange?.(node.value);
    };
    attachListener(entry, "input", onInput);
    entry.node = node;
  }

  function patchSlider(entry: Entry, node: SliderNode): void {
    bindSlider(entry, node);
    const input = entry.el as HTMLInputElement;
    const min = String(node.min);
    const max = String(node.max);
    const step = node.step > 0 ? String(node.step) : "any";
    if (input.min !== min) input.min = min;
    if (input.max !== max) input.max = max;
    if (input.step !== step) input.step = step;
    const value = String(node.value);
    if (input.value !== value) input.value = value;
    const disabled = node.state === "disabled";
    if (input.disabled !== disabled) input.disabled = disabled;
    if (input.getAttribute("aria-valuenow") !== value) input.setAttribute("aria-valuenow", value);
  }

  function bindCheckbox(entry: Entry, node: CheckboxNode, input: HTMLInputElement): void {
    if (entry.node === node && entry.listener) return;
    detachListener(entry);
    const onChange = (): void => {
      if (node.state === "disabled") return;
      const next = input.checked;
      if (next !== node.checked) {
        node.checked = next;
        node.onChange?.(next);
      }
    };
    attachListener(entry, "change", onChange);
    entry.node = node;
  }

  function patchCheckbox(entry: Entry, node: CheckboxNode): void {
    const input = entry.control;
    if (input === undefined) throw new Error(`a11y mirror: checkbox ${node.id} has no <input>`);
    bindCheckbox(entry, node, input);
    const caption = node.label;
    let textNode: Text | null = null;
    for (const child of entry.el.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        textNode = child as Text;
        break;
      }
    }
    if (caption.length > 0) {
      if (textNode) {
        if (textNode.textContent !== caption) textNode.textContent = caption;
      } else {
        entry.el.appendChild(doc.createTextNode(caption));
      }
    } else {
      if (textNode) entry.el.removeChild(textNode);
    }
    if (input.checked !== node.checked) input.checked = node.checked;
    const disabled = node.state === "disabled";
    if (input.disabled !== disabled) input.disabled = disabled;
  }

  function patchLabel(entry: Entry, node: LabelNode): void {
    if (entry.el.textContent !== node.text) entry.el.textContent = node.text;
  }

  function patchRegion(entry: Entry, node: ContainerNode): void {
    const head = leadingLabel(node);
    const name = head ? head.text : "";
    if (entry.el.getAttribute("aria-label") !== name) entry.el.setAttribute("aria-label", name);
  }

  function onFocusIn(e: FocusEvent): void {
    if (suppressFocusOut) return;
    const target = e.target as HTMLElement | null;
    const id = target ? idForElement(target) : null;
    onFocusNode?.(id);
  }

  function onFocusOut(e: FocusEvent): void {
    if (suppressFocusOut) return;
    const next = e.relatedTarget as Node | null;
    if (next && rootEl.contains(next)) return;
    onFocusNode?.(null);
  }

  function idForElement(el: HTMLElement): number | null {
    const owner = el.closest<HTMLElement>("[data-ui-id]");
    const raw = owner?.dataset["uiId"];
    return raw === undefined ? null : Number(raw);
  }

  rootEl.addEventListener("focusin", onFocusIn);
  rootEl.addEventListener("focusout", onFocusOut);

  function update(root: UINode | null): void {
    const seen = new Set<number>();
    if (root) reconcile(root, rootEl, 0, seen);

    for (const [id, entry] of entries) {
      if (seen.has(id)) continue;
      detachListener(entry);
      entry.el.remove();
      entries.delete(id);
    }
  }

  function reconcile(node: UINode, parentEl: HTMLElement, index: number, seen: Set<number>): void {
    let entry = entries.get(node.id);
    if (!entry) {
      entry = makeElement(node);
      entry.el.dataset["uiId"] = String(node.id);
      entries.set(node.id, entry);
    }
    seen.add(node.id);

    if (node.kind === "button") patchButton(entry, node);
    else if (node.kind === "slider") patchSlider(entry, node);
    else if (node.kind === "checkbox") patchCheckbox(entry, node);
    else if (node.kind === "label") patchLabel(entry, node);
    else if (node.kind === "icon" || node.kind === "custom") {
      /* decorative — nothing to patch, see makeElement */
    } else patchRegion(entry, node);

    const atIndex = parentEl.children.item(index);
    if (atIndex !== entry.el) parentEl.insertBefore(entry.el, atIndex);

    if (isContainer(node)) {
      const head = leadingLabel(node);
      let childIndex = 0;
      for (const child of node.children) {
        if (child === head) continue;
        reconcile(child, entry.el, childIndex, seen);
        childIndex++;
      }
    }
  }

  function setFocus(id: number | null): void {
    suppressFocusOut = true;
    try {
      if (id === null) {
        const active = doc.activeElement as HTMLElement | null;
        if (active && rootEl.contains(active)) active.blur();
        return;
      }
      const entry = entries.get(id);
      (entry?.control ?? entry?.el)?.focus();
    } finally {
      suppressFocusOut = false;
    }
  }

  function destroy(): void {
    rootEl.removeEventListener("focusin", onFocusIn);
    rootEl.removeEventListener("focusout", onFocusOut);
    for (const entry of entries.values()) detachListener(entry);
    entries.clear();
    rootEl.remove();
  }

  return { update, setFocus, destroy };
}
