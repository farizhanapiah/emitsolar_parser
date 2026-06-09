import { NextResponse } from "next/server";
import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { getAnthropic, BILL_PARSER_MODEL } from "@/lib/anthropic";
import {
  BillExtractionSchema,
  BILL_TOOL_INPUT_SCHEMA,
  SCHEMA_VERSION,
  type BillDocument,
} from "@/lib/schema";
import { EXTRACTION_SYSTEM_PROMPT, EXTRACTION_USER_TEXT } from "@/lib/prompt";
import { buildBillFilename } from "@/lib/filename";

export const runtime = "nodejs";
export const maxDuration = 120;

const ACCEPTED: Record<string, { kind: "pdf" | "image"; media: string }> = {
  "application/pdf": { kind: "pdf", media: "application/pdf" },
  "image/png": { kind: "image", media: "image/png" },
  "image/jpeg": { kind: "image", media: "image/jpeg" },
  "image/jpg": { kind: "image", media: "image/jpeg" },
  "image/webp": { kind: "image", media: "image/webp" },
};

export async function POST(req: Request): Promise<Response> {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected a multipart/form-data upload with a 'file' field." },
      { status: 400 },
    );
  }

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json(
      { error: "No file uploaded. Attach a TNB bill (PDF, PNG, JPG, or WEBP)." },
      { status: 400 },
    );
  }

  const accepted = ACCEPTED[file.type];
  if (!accepted) {
    return NextResponse.json(
      {
        error: `Unsupported file type "${file.type || "unknown"}". Upload a PDF or an image (PNG, JPG, WEBP).`,
      },
      { status: 415 },
    );
  }

  // Read into memory and base64-encode. The upload is never written to disk.
  const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");

  const documentBlock =
    accepted.kind === "pdf"
      ? {
          type: "document" as const,
          source: {
            type: "base64" as const,
            media_type: "application/pdf" as const,
            data: base64,
          },
        }
      : {
          type: "image" as const,
          source: {
            type: "base64" as const,
            media_type: accepted.media as
              | "image/png"
              | "image/jpeg"
              | "image/webp",
            data: base64,
          },
        };

  try {
    const client = getAnthropic();
    const response = await client.messages.create({
      model: BILL_PARSER_MODEL,
      max_tokens: 16000,
      system: EXTRACTION_SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: [documentBlock, { type: "text", text: EXTRACTION_USER_TEXT }],
        },
      ],
      tools: [
        {
          name: "record_bill",
          description:
            "Record the fields extracted from the TNB electricity bill.",
          input_schema:
            BILL_TOOL_INPUT_SCHEMA as Anthropic.Tool["input_schema"],
        },
      ],
      // Force the model to return the structured bill via the tool.
      tool_choice: { type: "tool", name: "record_bill" },
    });

    const toolUse = response.content.find((b) => b.type === "tool_use");
    const parsed = toolUse
      ? BillExtractionSchema.safeParse(toolUse.input)
      : null;

    if (!parsed || !parsed.success) {
      return NextResponse.json(
        {
          error:
            "Couldn't read this bill into the expected structure. Make sure it's a clear TNB bill and try again.",
          detail: parsed ? z.prettifyError(parsed.error) : undefined,
        },
        { status: 422 },
      );
    }
    const extraction = parsed.data;

    const data: BillDocument = {
      schema_version: SCHEMA_VERSION,
      source: {
        file_type: accepted.kind,
        parsed_at: new Date().toISOString(),
      },
      ...extraction,
    };

    const filename = buildBillFilename(
      data.customer.name,
      data.account.account_number,
    );

    return NextResponse.json({ filename, data });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected error while parsing.";
    // Surface a clean message; keep server-side detail out of the client.
    console.error("[parse] extraction failed:", err);
    const isConfig = message.includes("ANTHROPIC_API_KEY");
    return NextResponse.json(
      {
        error: isConfig
          ? message
          : "The bill parser failed to process this file. Please try again.",
      },
      { status: isConfig ? 500 : 502 },
    );
  }
}
