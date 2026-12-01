import type { PersonaSeed } from "@hollow/sim-core/persona";
import type { Intervention } from "@hollow/sim-core/protocols";

export interface RunDescriptor {
  readonly seed: number;
  readonly persona: PersonaSeed;
  readonly interventionLog: readonly Intervention[];
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string): Uint8Array {
  const base64 = s.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function encodeRunDescriptor(descriptor: RunDescriptor): string {
  const json = JSON.stringify(descriptor);
  return toBase64Url(new TextEncoder().encode(json));
}

export function decodeRunDescriptor(encoded: string): RunDescriptor {
  const json = new TextDecoder().decode(fromBase64Url(encoded));
  return JSON.parse(json) as RunDescriptor;
}
