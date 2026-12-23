import type { WebSocketServer } from "ws";

// "Going away". The page takes it for a lost connection and tries again by itself; 4001 would make it stop.
const CLOSE_GOING_AWAY = 1001;
// A page that has lost its network never answers the close, and ws would wait 30 seconds for it.
const CLOSE_WAIT_MS = 500;

export function closeServer(wss: WebSocketServer, done: () => void): void {
  let finished = false;
  const finish = (): void => {
    if (finished) return;
    finished = true;
    clearTimeout(deadline);
    done();
  };
  const deadline = setTimeout(finish, CLOSE_WAIT_MS);
  wss.close(finish);
  for (const page of wss.clients) page.close(CLOSE_GOING_AWAY, "server shutting down");
}
