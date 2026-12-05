type FarmServerConfig = {
  port: number;
  requireWasm: boolean;
};

const DEFAULT_PORT = 8787;

function readPort(value: string | undefined, fallback: number): number {
  if (value === undefined || value === "") return fallback;
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT must be a whole number from 1 to 65535, not "${value}"`);
  }
  return port;
}

export function readConfig(env: NodeJS.ProcessEnv = process.env): FarmServerConfig {
  return {
    port: readPort(env["PORT"], DEFAULT_PORT),
    requireWasm: env["NODE_ENV"] === "production",
  };
}
