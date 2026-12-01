import Anthropic from "@anthropic-ai/sdk";
import type { Rationalizer, RationalizerRequest, RationalizerResult } from "@hollow/sim-core/rationalize";

export const DEFAULT_MODEL = "claude-haiku-4-5";

export const DEFAULT_MAX_IN_FLIGHT = 4;

export const DEFAULT_TIMEOUT_MS = 8_000;

const MAX_OUTPUT_TOKENS = 300;

const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    choiceIndex: { anyOf: [{ type: "integer" }, { type: "null" }] },
    rationale: { type: "string" },
  },
  required: ["choiceIndex", "rationale"],
  additionalProperties: false,
} as const;

export interface AnthropicMessagesClient {
  messages: {
    create(
      params: Anthropic.MessageCreateParamsNonStreaming,
      options?: { readonly timeout?: number },
    ): Promise<Anthropic.Message>;
  };
}

const SYSTEM_PROMPT =
  "You are advising one simulated villager in a small life-simulation. " +
  "A substrate has already computed a set of FEASIBLE candidate actions for " +
  "this villager — each already validated against the live world state " +
  "(resources on hand, distance, ownership) — plus a default choice the " +
  "substrate would take on its own. Your only job is to either agree with " +
  "the default or pick a different candidate BY INDEX, and give a short, " +
  "plain-English reason. You may not describe or propose any action that is " +
  "not already in the candidate list; if none of the candidates seem right, " +
  "answer with choiceIndex null to keep the default. " +
  "When `site` is `governance-vote`, the villager leads their community and " +
  "the candidates are how they cast their OWN vote on the community's share " +
  "rate (`low`, their own preference, or `high`); `decision` gives the norm's " +
  "current value and range. The other members vote too, so this vote moves " +
  "the outcome but does not set it.";

function buildUserContent(request: RationalizerRequest): string {
  const payload = {
    ...(request.site === "social" ? {} : { site: request.site, decision: request.decision ?? {} }),
    genome: request.genome,
    beliefs: request.beliefs,
    needs: request.needs,
    relationships: request.relationships,
    standing: request.standing,
    candidates: request.candidates.map((c) => ({ index: c.index, kind: c.kind, data: c.data, score: c.score })),
    bdiDefaultIndex: request.bdiChoiceIndex,
  };
  return JSON.stringify(payload);
}

function describeError(err: unknown): string {
  if (err instanceof Anthropic.APIConnectionTimeoutError) return `timed out: ${err.message}`;
  if (err instanceof Anthropic.APIConnectionError) return `connection error: ${err.message}`;
  if (err instanceof Anthropic.RateLimitError) return `rate limited: ${err.message}`;
  if (err instanceof Anthropic.AuthenticationError) return `authentication failed: ${err.message}`;
  if (err instanceof Anthropic.APIError) return `api error (status ${String(err.status)}): ${err.message}`;
  if (err instanceof Error) return err.message;
  return `non-error throw: ${String(err)}`;
}

export interface ClaudeRationalizerOptions {
  readonly apiKey: string;
  readonly model?: string;
  readonly maxInFlight?: number;
  readonly timeoutMs?: number;
  readonly client?: AnthropicMessagesClient;
}

export function createClaudeRationalizer(opts: ClaudeRationalizerOptions): Rationalizer {
  if (opts.apiKey.trim() === "") {
    throw new Error("createClaudeRationalizer: apiKey must not be empty");
  }
  const model = opts.model ?? DEFAULT_MODEL;
  const maxInFlight = opts.maxInFlight ?? DEFAULT_MAX_IN_FLIGHT;
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const client = opts.client ?? new Anthropic({ apiKey: opts.apiKey, timeout: timeoutMs });

  let mailbox: RationalizerResult[] = [];
  let inFlightCount = 0;

  function deliver(result: RationalizerResult): void {
    mailbox.push(result);
  }

  async function run(request: RationalizerRequest): Promise<void> {
    try {
      const message = await client.messages.create(
        {
          model,
          max_tokens: MAX_OUTPUT_TOKENS,
          system: SYSTEM_PROMPT,
          messages: [{ role: "user", content: buildUserContent(request) }],
          output_config: { format: { type: "json_schema", schema: RESPONSE_SCHEMA } },
        },
        { timeout: timeoutMs },
      );
      const textBlock = message.content.find((block): block is Anthropic.TextBlock => block.type === "text");
      if (textBlock === undefined) {
        deliver({ request, response: null, error: "provider returned no text block" });
        return;
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(textBlock.text);
      } catch {
        deliver({
          request,
          response: null,
          error: `provider text block was not valid JSON: ${textBlock.text.slice(0, 200)}`,
        });
        return;
      }
      deliver({ request, response: parsed });
    } catch (err) {
      deliver({ request, response: null, error: describeError(err) });
    } finally {
      inFlightCount--;
    }
  }

  return {
    name: "claude",
    submit(request: RationalizerRequest): void {
      if (inFlightCount >= maxInFlight) {
        deliver({ request, response: null, error: `dropped: at concurrency cap (${maxInFlight} in flight)` });
        return;
      }
      inFlightCount++;
      void run(request);
    },
    poll(): readonly RationalizerResult[] {
      const batch = mailbox;
      mailbox = [];
      return batch;
    },
  };
}

export interface ClaudeRationalizerFromEnvOptions {
  readonly apiKeyEnvVar?: string;
  readonly model?: string;
  readonly maxInFlight?: number;
  readonly timeoutMs?: number;
  readonly client?: AnthropicMessagesClient;
}

export function createClaudeRationalizerFromEnv(opts: ClaudeRationalizerFromEnvOptions = {}): Rationalizer | null {
  const envVar = opts.apiKeyEnvVar ?? "ANTHROPIC_API_KEY";
  const apiKey = process.env[envVar];
  if (apiKey === undefined || apiKey.trim() === "") return null;
  return createClaudeRationalizer({
    apiKey,
    ...(opts.model !== undefined ? { model: opts.model } : {}),
    ...(opts.maxInFlight !== undefined ? { maxInFlight: opts.maxInFlight } : {}),
    ...(opts.timeoutMs !== undefined ? { timeoutMs: opts.timeoutMs } : {}),
    ...(opts.client !== undefined ? { client: opts.client } : {}),
  });
}
