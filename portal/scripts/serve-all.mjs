import { createServer } from "node:http";
import { connect } from "node:net";
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..", "..");
const SITES = {
  "/games/": join(ROOT, "portal", "dist"),
  "/farm-valley/": join(ROOT, "games", "farm", "client", "dist"),
  "/citadel/": join(ROOT, "games", "citadel", "client", "dist"),
  "/hollow/": join(ROOT, "games", "hollow", "client", "dist"),
  "/mathquest/": join(ROOT, "games", "mathquest", "client", "dist"),
};
const SIM_PATH = "/farm-valley/sim";
const SIM_PORT = Number(process.env.SIM_PORT ?? 8787);
const PORT = Number(process.env.PORT ?? 8090);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
  ".map": "application/json",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

for (const [prefix, dir] of Object.entries(SITES)) {
  if (!existsSync(join(dir, "index.html"))) console.warn(`[serve-all] ${prefix} has no build at ${dir}`);
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  const prefix = Object.keys(SITES).find((p) => url.pathname === p.slice(0, -1) || url.pathname.startsWith(p));
  if (!prefix) {
    res.writeHead(404, { "content-type": "text/plain" }).end("not found");
    return;
  }
  if (url.pathname === prefix.slice(0, -1)) {
    res.writeHead(301, { location: prefix }).end();
    return;
  }
  const dir = SITES[prefix];
  const rel = decodeURIComponent(url.pathname.slice(prefix.length));
  let file = normalize(join(dir, rel));
  if (!file.startsWith(dir + sep) && file !== dir) {
    res.writeHead(403).end();
    return;
  }
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(dir, "index.html");
  if (!existsSync(file)) {
    res.writeHead(404, { "content-type": "text/plain" }).end("not built");
    return;
  }
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(res);
});

server.on("upgrade", (req, socket, head) => {
  if (!(req.url ?? "").startsWith(SIM_PATH)) {
    socket.destroy();
    return;
  }
  const upstream = connect(SIM_PORT, "127.0.0.1", () => {
    const path = (req.url ?? "").slice("/farm-valley".length) || "/";
    const lines = [`${req.method} ${path} HTTP/${req.httpVersion}`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) lines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
    upstream.write(`${lines.join("\r\n")}\r\n\r\n`);
    if (head.length > 0) upstream.write(head);
    upstream.pipe(socket);
    socket.pipe(upstream);
  });
  upstream.on("error", () => socket.destroy());
  socket.on("error", () => upstream.destroy());
});

server.listen(PORT, () => {
  console.log(`[serve-all] http://localhost:${PORT}/games/ (Farm's sim proxied to :${SIM_PORT})`);
});
