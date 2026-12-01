export function hostClientId(): string {
  const c: Crypto | undefined = typeof crypto !== "undefined" ? crypto : undefined;

  if (c && typeof c.randomUUID === "function") {
    return c.randomUUID();
  }

  if (c && typeof c.getRandomValues === "function") {
    const bytes = c.getRandomValues(new Uint8Array(16));
    // Set version (4) and variant (RFC 4122) bits so the shape matches a real v4 UUID. The `!`s are
    // safe: `bytes` is a fixed-length Uint8Array(16) and indices 6/8 are always in range —
    // noUncheckedIndexedAccess just can't see that statically.
    bytes[6] = (bytes[6]! & 0x0f) | 0x40;
    bytes[8] = (bytes[8]! & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    return (
      hex.slice(0, 8) + "-" + hex.slice(8, 12) + "-" + hex.slice(12, 16) + "-" + hex.slice(16, 20) + "-" + hex.slice(20)
    );
  }

  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
}
