import { z } from "zod";
import {
  responseSchema,
  type CaptureContext,
} from "@expense-tracker/contracts";
const extraction = z
  .object({
    items: z.array(z.unknown()).max(500),
    warnings: z.array(z.string().max(500)).max(29),
    hasMoreItems: z.boolean(),
  })
  .strict();
export function normalizeExtraction(
  input: unknown,
  context: CaptureContext,
  kind: "voice" | "image",
) {
  const raw = extraction.parse(input),
    limit = kind === "voice" ? 5 : 20;
  const overflow = raw.hasMoreItems || raw.items.length > limit;
  const result = responseSchema.parse({
    captureId: context.captureId,
    items: raw.items
      .slice(0, limit)
      .map((x, i) => ({
        ...z.object({}).passthrough().parse(x),
        itemKey: String(i + 1),
      })),
    warnings: raw.warnings,
    hasMoreItems: overflow,
  });
  for (const item of result.items) {
    if (
      item.categoryId &&
      !context.categories.some((c) => c.id === item.categoryId)
    ) {
      item.categoryId = null;
      if (!item.needsInput.includes("categoryId"))
        item.needsInput.push("categoryId");
    }
  }
  if (overflow)
    result.warnings.push(
      kind === "voice"
        ? "You can add only 5 items per voice command. Please record the remaining items again."
        : "Only the first 20 items are included. Scan the remaining items separately.",
    );
  return result;
}
