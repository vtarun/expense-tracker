import type { CaptureContext, ParseResult } from "@expense-tracker/contracts";
export interface Provider {
  parse(
    kind: "voice" | "image",
    data: Buffer,
    mime: string,
    context: CaptureContext,
    signal: AbortSignal,
  ): Promise<ParseResult>;
}
