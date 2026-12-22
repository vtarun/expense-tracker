import request from "supertest";
import { randomUUID } from "node:crypto";
import { expect, test, vi } from "vitest";
import { createApp } from "./app.js";
import { readConfig } from "./config/index.js";
import type { Provider } from "./ai/provider.js";
const context = () => ({
  captureId: randomUUID(),
  today: "2026-12-01",
  timezone: "Asia/Kolkata",
  currency: "INR",
  language: "en",
  categories: [{ id: "default-other", name: "Other" }],
});
const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0]);
const config = {
  enabled: true,
  projectId: "test",
  audioBytes: 1024,
  imageBytes: 2048,
  timeout: 1000,
  concurrency: 2,
  dailyLimit: 100,
};
function setup(overrides: Parameters<typeof createApp>[0] = {}) {
  const parse = vi.fn<Provider["parse"]>(
    async (_kind, _buffer, _mime, ctx) => ({
      captureId: ctx.captureId,
      items: [
        {
          itemKey: "1",
          name: "Lunch",
          amountPaise: 25000,
          date: ctx.today,
          categoryId: "default-other",
          needsInput: [],
        },
      ],
      warnings: [],
      hasMoreItems: false,
    }),
  );
  const inspect = vi.fn(async () => {}),
    verify = vi.fn(async () => {});
  return {
    app: createApp({
      config,
      provider: { parse },
      inspect,
      verify,
      ...overrides,
    }),
    parse,
    inspect,
    verify,
  };
}
test("default API can start without keys but paid processing stays disabled", async () => {
  const app = createApp({ config: { ...config, enabled: false } });
  await request(app).get("/health").expect(200);
  await request(app).post("/v1/parse/image").expect(503);
  expect(() => readConfig({ AI_ENABLED: "true" })).toThrow();
});
test("missing and invalid App Check tokens never call AI", async () => {
  const { app, parse } = setup({
    verify: async () => {
      throw new Error("bad token");
    },
  });
  await request(app).post("/v1/parse/image").expect(401);
  await request(app)
    .post("/v1/parse/image")
    .set("X-Firebase-AppCheck", "bad")
    .expect(401);
  expect(parse).not.toHaveBeenCalled();
});
test("valid image returns the capture ID and structured item data", async () => {
  const ctx = context(),
    { app, parse, inspect } = setup();
  const response = await request(app)
    .post("/v1/parse/image")
    .set("X-Firebase-AppCheck", "valid")
    .field("context", JSON.stringify(ctx))
    .attach("file", png, "receipt.png")
    .expect(200);
  expect(response.body.captureId).toBe(ctx.captureId);
  expect(response.body.items[0].amountPaise).toBe(25000);
  expect(parse).toHaveBeenCalledOnce();
  expect(inspect).toHaveBeenCalledOnce();
});
test("invalid context and unsupported bytes never call AI", async () => {
  const { app, parse } = setup();
  await request(app)
    .post("/v1/parse/image")
    .set("X-Firebase-AppCheck", "valid")
    .field("context", "{}")
    .attach("file", png, "receipt.png")
    .expect(400);
  await request(app)
    .post("/v1/parse/image")
    .set("X-Firebase-AppCheck", "valid")
    .field("context", JSON.stringify(context()))
    .attach("file", Buffer.from("not an image"), "receipt.png")
    .expect(415);
  expect(parse).not.toHaveBeenCalled();
});
test("oversized upload is rejected before provider invocation", async () => {
  const { app, parse } = setup();
  await request(app)
    .post("/v1/parse/image")
    .set("X-Firebase-AppCheck", "valid")
    .field("context", JSON.stringify(context()))
    .attach("file", Buffer.alloc(4096), "receipt.png")
    .expect(413);
  expect(parse).not.toHaveBeenCalled();
});
test("provider failures use safe errors rather than exposing provider details", async () => {
  const { app } = setup({
    provider: {
      parse: async () => {
        throw new Error("secret upstream detail");
      },
    },
  });
  const response = await request(app)
    .post("/v1/parse/image")
    .set("X-Firebase-AppCheck", "valid")
    .field("context", JSON.stringify(context()))
    .attach("file", png, "receipt.png")
    .expect(502);
  expect(JSON.stringify(response.body)).not.toContain("secret");
  expect(response.body.requestId).toBeTruthy();
});
test("provider mismatch cannot return unvalidated expense categories", async () => {
  const { app } = setup({
    provider: {
      parse: async (_k, _b, _m, c) => ({
        captureId: c.captureId,
        items: [
          {
            itemKey: "1",
            name: "Lunch",
            amountPaise: 25000,
            date: c.today,
            categoryId: "not-in-context",
            needsInput: [],
          },
        ],
        warnings: [],
        hasMoreItems: false,
      }),
    },
  });
  await request(app)
    .post("/v1/parse/image")
    .set("X-Firebase-AppCheck", "valid")
    .field("context", JSON.stringify(context()))
    .attach("file", png, "receipt.png")
    .expect(502);
});
test("processing timeout returns a recoverable error", async () => {
  const { app } = setup({
    config: { ...config, timeout: 20 },
    provider: { parse: async () => new Promise(() => {}) },
  });
  const response = await request(app)
    .post("/v1/parse/image")
    .set("X-Firebase-AppCheck", "valid")
    .field("context", JSON.stringify(context()))
    .attach("file", png, "receipt.png")
    .expect(504);
  expect(response.body.code).toBe("PROCESSING_TIMEOUT");
});
test("daily request allowance rejects further paid work", async () => {
  const { app, parse } = setup({ config: { ...config, dailyLimit: 1 } });
  const send = () =>
    request(app)
      .post("/v1/parse/image")
      .set("X-Firebase-AppCheck", "valid")
      .field("context", JSON.stringify(context()))
      .attach("file", png, "receipt.png");
  await send().expect(200);
  await send().expect(429);
  expect(parse).toHaveBeenCalledOnce();
});
