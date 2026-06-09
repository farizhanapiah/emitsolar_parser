import Anthropic from "@anthropic-ai/sdk";

/**
 * Server-only Anthropic client. Reads ANTHROPIC_API_KEY from the environment.
 * Never import this from client components — the key must stay on the server.
 */
let client: Anthropic | null = null;

export function getAnthropic(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error(
      "ANTHROPIC_API_KEY is not set. Copy .env.local.example to .env.local and add your key.",
    );
  }
  if (!client) {
    client = new Anthropic();
  }
  return client;
}

/** Model used for extraction. Override with BILL_PARSER_MODEL if desired. */
export const BILL_PARSER_MODEL =
  process.env.BILL_PARSER_MODEL || "claude-opus-4-8";
