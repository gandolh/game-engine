import "./style.css";
import { EDG } from "@engine/core/render";
import { GAMES } from "./games";
import type { Game } from "./games";
import { routeOf, playPath } from "./route";
import { canPlayHere, WARNING } from "./fit";
import { pixelHeading } from "./pixel-text";

const BASE = import.meta.env.BASE_URL;
const app = document.getElementById("app");

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...kids: Node[]
): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

function heading(tag: "h1" | "h2", text: string, scale: number, color: string): HTMLElement {
  return el(tag, {}, el("span", { className: "sr-only", textContent: text }), pixelHeading(text, scale, color));
}

function bar(...rest: Node[]): HTMLElement {
  return el("header", { className: "bar" }, ...rest);
}

function gridPage(): Node[] {
  document.title = "Games";
  const cards = GAMES.map((g) =>
    el(
      "a",
      { className: "card", href: playPath(BASE, g) },
      el("img", { src: `${BASE}${g.card}`, alt: "", width: 640, height: 480, loading: "lazy" }),
      el(
        "div",
        { className: "body" },
        heading("h2", g.title, 2, EDG.cream),
        el("p", { textContent: g.pitch }),
        ...(g.playsOnPhones ? [] : [el("span", { className: "tag", textContent: "Computer only" })]),
      ),
    ),
  );
  return [
    bar(heading("h1", "Games", 3, EDG.gold)),
    el("p", { className: "intro", textContent: "Four games on one TypeScript engine. Pick one to play it here." }),
    el("main", { className: "grid" }, ...cards),
  ];
}

function backLink(): HTMLElement {
  return el("a", { className: "back", href: BASE, textContent: "← All games" });
}

function warningPage(game: Game): Node[] {
  document.title = `${game.title} · Games`;
  return [
    bar(backLink()),
    el(
      "main",
      { className: "notice" },
      heading("h1", game.title, 3, EDG.cream),
      el("p", { textContent: WARNING }),
      el("p", {}, el("a", { href: BASE, textContent: "See all games" })),
    ),
  ];
}

function frameSrc(path: string, search: string): string {
  const page = new URLSearchParams(search);
  const passed = ["bench", "profile"].filter((key) => page.has(key));
  if (passed.length === 0) return path;
  return `${path}${path.includes("?") ? "&" : "?"}${passed.join("&")}`;
}

function playPage(game: Game): { nodes: Node[]; cover: (small: boolean) => void } {
  document.title = `${game.title} · Games`;
  const frame = el("iframe", { src: frameSrc(game.path, location.search), title: game.title });
  frame.allow = "fullscreen; autoplay; gamepad";
  frame.allowFullscreen = true;
  // Focusing the game must never move a page the player has scrolled.
  const focusGame = (): void => frame.focus({ preventScroll: true });
  frame.addEventListener("load", focusGame);
  const full = el("button", { type: "button", textContent: "Fullscreen" });
  full.addEventListener("click", () => {
    void frame.requestFullscreen().then(focusGame);
  });
  const notice = el(
    "div",
    { className: "cover", role: "alert", tabIndex: -1, hidden: true },
    el("p", { textContent: WARNING }),
    el("p", { textContent: "Your game is still here." }),
  );
  return {
    nodes: [
      bar(backLink(), heading("h1", game.title, 2, EDG.cream), el("span", { className: "spacer" }), full),
      el(
        "main",
        {},
        el("div", { className: "frame-wrap" }, frame, notice),
        el("section", { className: "about" }, el("p", { textContent: game.description })),
      ),
    ],
    cover(small) {
      notice.hidden = !small;
      frame.toggleAttribute("inert", small);
      // Fullscreen is the way out of the warning, unless the screen is too small as well.
      full.disabled = small && !canPlayHere(game.playsOnPhones, screen.width, screen.height);
      if (small) notice.focus({ preventScroll: true });
      else focusGame();
    },
  };
}

function missingPage(): Node[] {
  document.title = "Not found · Games";
  return [
    bar(backLink()),
    el(
      "main",
      { className: "notice" },
      heading("h1", "Not found", 3, EDG.cream),
      el("p", {}, el("a", { href: BASE, textContent: "See all games" })),
    ),
  ];
}

function render(): void {
  if (!app) return;
  const route = routeOf(location.pathname, BASE);
  if (route.kind === "grid") app.replaceChildren(...gridPage());
  else if (route.kind === "missing") app.replaceChildren(...missingPage());
  else {
    const { game } = route;
    let cover: ((small: boolean) => void) | undefined;
    let wasSmall = false;
    const fit = (): void => {
      const small = !canPlayHere(game.playsOnPhones, innerWidth, innerHeight);
      if (cover === undefined) {
        if (small) return;
        const page = playPage(game);
        app.replaceChildren(...page.nodes);
        cover = page.cover;
      } else if (small !== wasSmall) {
        cover(small);
      }
      wasSmall = small;
    };
    app.replaceChildren(...warningPage(game));
    fit();
    addEventListener("resize", fit);
  }
}

render();
