import { separateCircles } from "@engine/core/collision";
import type { InterpPos } from "./interp";

export const AGENT_COLLISION_RADIUS = 0.5;

interface ScratchBody {
  id: number;
  x: number;
  y: number;
  radius: number;
}

const bodyScratch: ScratchBody[] = [];

export function separatedAgentPositions(
  agentPositions: ReadonlyMap<number, InterpPos>,
  radius: number = AGENT_COLLISION_RADIUS,
): Map<number, InterpPos> {
  let n = 0;
  for (const [id, pos] of agentPositions) {
    let body = bodyScratch[n];
    if (body) {
      body.id = id;
      body.x = pos.x;
      body.y = pos.y;
      body.radius = radius;
    } else {
      body = { id, x: pos.x, y: pos.y, radius };
      bodyScratch.push(body);
    }
    n++;
  }
  bodyScratch.length = n;
  return separateCircles(bodyScratch);
}
