import "./page.css";
import { mountHollow } from "./mount";
import { benchRequested } from "./bench";

const app = document.getElementById("app");
if (!(app instanceof HTMLElement)) {
  throw new Error("hollow: #app container missing from index.html");
}
const card = import.meta.env.DEV && new URLSearchParams(location.search).has("card");
const bench = benchRequested();
mountHollow(app, { pageHash: true, ...(card ? { card: true } : {}), ...(bench ? { bench: true } : {}) });
