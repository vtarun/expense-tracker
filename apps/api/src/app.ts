import express from "express";
import multer from "multer";
import { randomUUID } from "node:crypto";
import { rateLimit } from "express-rate-limit";
import { initializeApp, getApps, applicationDefault } from "firebase-admin/app";
import { getAppCheck } from "firebase-admin/app-check";
import {
  contextSchema,
  responseSchema,
  type CaptureContext,
} from "@expense-tracker/contracts";
import { readConfig, type Config } from "./config/index.js";
import { ApiError } from "./services/errors.js";
import { inspectMedia, mediaType } from "./services/media.js";
import { openAIProvider } from "./ai/openai.js";
import type { Provider } from "./ai/provider.js";
type Dependencies = {
  config?: Config;
  provider?: Provider;
  verify?: (token: string) => Promise<void>;
  inspect?: typeof inspectMedia;
};
export function createApp(deps: Dependencies = {}) {
  const app = express(),
    config = deps.config ?? readConfig();
  app.disable("x-powered-by");
  // Keep trust proxy disabled unless a deployment explicitly supplies a trusted proxy policy.
  app.use((_req, res, next) => {
    res.locals.requestId = randomUUID();
    res.setHeader("X-Request-ID", res.locals.requestId);
    next();
  });
  app.get("/health", (_req, res) => {
    res.json({ status: "ok", processingEnabled: config.enabled });
  });
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: Math.max(config.audioBytes, config.imageBytes),
      files: 1,
      fields: 1,
      fieldSize: 100000,
      parts: 2,
    },
  }).single("file");
  const limiter = rateLimit({
    windowMs: 60000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, res) => {
      res
        .status(429)
        .json({
          code: "RATE_LIMITED",
          message: "Please wait before trying again.",
          requestId: res.locals.requestId,
        });
    },
  });
  let active = 0,
    requests = 0,
    day = "";
  let provider = deps.provider;
  const verify =
    deps.verify ??
    (async (token: string) => {
      if (!getApps().length)
        initializeApp({
          credential: applicationDefault(),
          projectId: config.projectId,
        });
      await getAppCheck().verifyToken(token);
    });
  for (const kind of ["voice", "image"] as const) {
    app.post(`/v1/parse/${kind}`, limiter, async (req, res, next) => {
      try {
        if (!config.enabled || process.env.AI_ENABLED === "false")
          throw new ApiError(
            503,
            "PROCESSING_UNAVAILABLE",
            "Voice and image processing is unavailable. You can add expenses manually.",
          );
        const token = req.header("X-Firebase-AppCheck");
        if (!token)
          throw new ApiError(
            401,
            "INVALID_APP_CHECK",
            "App verification is required.",
          );
        try {
          await verify(token);
        } catch {
          throw new ApiError(
            401,
            "INVALID_APP_CHECK",
            "App verification failed.",
          );
        }
        const now = new Date().toISOString().slice(0, 10);
        if (day !== now) {
          day = now;
          requests = 0;
        }
        if (active >= config.concurrency || requests >= config.dailyLimit) {
          res.setHeader("Retry-After", "60");
          throw new ApiError(
            429,
            "RATE_LIMITED",
            "Processing is busy or its daily limit has been reached.",
          );
        }
        requests++;
        active++;
        const controller = new AbortController();
        let released = false;
        const release = () => {
          if (!released) {
            active--;
            released = true;
            clearTimeout(timer);
            controller.abort();
          }
        };
        const timer = setTimeout(() => {
          controller.abort();
          if (!res.headersSent)
            res
              .status(504)
              .json({
                code: "PROCESSING_TIMEOUT",
                message: "Processing timed out. Retry when ready.",
                requestId: res.locals.requestId,
              });
        }, config.timeout);
        res.once("finish", release);
        res.once("close", release);
        upload(req, res, (error) => {
          if (error) {
            next(error);
            return;
          }
          (async () => {
            if (controller.signal.aborted) return;
            if (!req.file)
              throw new ApiError(400, "INVALID_INPUT", "Select a file.");
            if (
              req.file.size >
              (kind === "voice" ? config.audioBytes : config.imageBytes)
            )
              throw new ApiError(
                413,
                "FILE_TOO_LARGE",
                "This file is too large.",
              );
            let context: CaptureContext;
            try {
              context = contextSchema.parse(JSON.parse(req.body.context));
            } catch {
              throw new ApiError(
                400,
                "INVALID_INPUT",
                "Invalid capture context.",
              );
            }
            const mime = mediaType(req.file.buffer, kind);
            await (deps.inspect ?? inspectMedia)(
              req.file.buffer,
              kind,
              controller.signal,
            );
            provider ??= openAIProvider();
            const result = responseSchema.parse(
              await provider.parse(
                kind,
                req.file.buffer,
                mime,
                context,
                controller.signal,
              ),
            );
            if (
              result.captureId !== context.captureId ||
              result.items.length > (kind === "voice" ? 5 : 20)
            )
              throw new Error("Provider contract mismatch");
            for (const item of result.items)
              if (
                item.categoryId &&
                !context.categories.some((c) => c.id === item.categoryId)
              )
                throw new Error("Provider category mismatch");
            if (!res.headersSent && !controller.signal.aborted)
              res.json(result);
          })().catch(next);
        });
      } catch (e) {
        next(e);
      }
    });
  }
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      void _next;
      if (res.headersSent) return;
      const known =
        err instanceof ApiError
          ? err
          : err instanceof multer.MulterError
            ? new ApiError(
                err.code === "LIMIT_FILE_SIZE" ? 413 : 400,
                err.code === "LIMIT_FILE_SIZE"
                  ? "FILE_TOO_LARGE"
                  : "INVALID_INPUT",
                "Upload limits exceeded.",
              )
            : new ApiError(
                502,
                "PROCESSING_FAILED",
                "Could not process this file. Please retry or enter expenses manually.",
              );
      // Log request identifiers and error codes only, never provider errors or request bodies.
      res
        .status(known.status)
        .json({
          code: known.code,
          message: known.message,
          requestId: res.locals.requestId,
        });
    },
  );
  return app;
}
export const app = createApp();
