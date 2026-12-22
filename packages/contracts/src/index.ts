import { z } from "zod";

export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const d = new Date(`${value}T00:00:00Z`);
    return (
      Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value
    );
  }, "Enter a real date as YYYY-MM-DD");
export const amountSchema = z
  .number()
  .int()
  .positive()
  .max(Number.MAX_SAFE_INTEGER);
export const categorySchema = z
  .object({
    id: z.string().min(1).max(100),
    name: z.string().trim().min(1).max(60),
  })
  .strict();
export const contextSchema = z
  .object({
    captureId: z.string().uuid(),
    today: dateSchema,
    timezone: z
      .string()
      .max(100)
      .refine((v) => {
        try {
          new Intl.DateTimeFormat("en", { timeZone: v });
          return true;
        } catch {
          return false;
        }
      }),
    language: z.literal("en"),
    currency: z.literal("INR"),
    categories: z.array(categorySchema).min(1).max(500),
  })
  .strict()
  .refine(
    (c) => new Set(c.categories.map((x) => x.id)).size === c.categories.length,
    "Duplicate category IDs",
  );
export const fieldSchema = z.enum([
  "name",
  "amountPaise",
  "date",
  "categoryId",
]);
export const candidateSchema = z
  .object({
    itemKey: z.string().min(1).max(100),
    name: z.string().trim().min(1).max(120).nullable(),
    amountPaise: amountSchema.nullable(),
    date: dateSchema.nullable(),
    categoryId: z.string().min(1).max(100).nullable(),
    needsInput: z.array(fieldSchema).max(4),
  })
  .strict()
  .superRefine((item, ctx) => {
    for (const field of fieldSchema.options) {
      if (item[field] === null && !item.needsInput.includes(field))
        ctx.addIssue({
          code: "custom",
          message: `Missing ${field} must be flagged`,
        });
    }
  });
export const responseSchema = z
  .object({
    captureId: z.string().uuid(),
    items: z.array(candidateSchema).max(20),
    warnings: z.array(z.string().max(500)).max(30),
    hasMoreItems: z.boolean(),
  })
  .strict()
  .refine(
    (r) => new Set(r.items.map((x) => x.itemKey)).size === r.items.length,
    "Duplicate item keys",
  );
export type CaptureContext = z.infer<typeof contextSchema>;
export type Candidate = z.infer<typeof candidateSchema>;
export type ParseResult = z.infer<typeof responseSchema>;
export type Category = z.infer<typeof categorySchema>;
export const expenseSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    amountPaise: amountSchema,
    date: dateSchema,
    categoryId: z.string().min(1).max(100),
  })
  .strict();
export type ExpenseInput = z.infer<typeof expenseSchema>;
