import { mkdtemp, writeFile, rm, readdir, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { ApiError } from "./errors.js";
const execute = promisify(execFile);
export function mediaType(buffer: Buffer, kind: "voice" | "image"): string {
  if (kind === "image") {
    if (
      buffer
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    )
      return "image/png";
    if (buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255)
      return "image/jpeg";
  } else {
    if (buffer.subarray(4, 8).toString() === "ftyp") return "audio/mp4";
    if (buffer[0] === 255 && (buffer[1] & 246) === 240) return "audio/aac";
  }
  throw new ApiError(
    415,
    "UNSUPPORTED_MEDIA",
    "Use JPEG/PNG images or M4A/AAC audio.",
  );
}
export async function inspectMedia(
  buffer: Buffer,
  kind: "voice" | "image",
  signal: AbortSignal,
) {
  const folder = await mkdtemp(join(tmpdir(), "expense-capture-"));
  try {
    const path = join(folder, "upload");
    await writeFile(path, buffer);
    const result = await execute(
      "ffprobe",
      ["-v", "error", "-show_format", "-show_streams", "-of", "json", path],
      { signal, timeout: 15000, maxBuffer: 262144 },
    );
    const meta = JSON.parse(result.stdout);
    if (kind === "voice") {
      const audio = meta.streams.find(
        (s: { codec_type: string }) => s.codec_type === "audio",
      );
      const duration = Number(meta.format?.duration ?? audio?.duration);
      if (
        meta.streams.some(
          (s: { codec_type: string }) => s.codec_type === "video",
        ) ||
        !audio ||
        !Number.isFinite(duration) ||
        duration <= 0 ||
        duration > 10.25
      )
        throw new ApiError(
          400,
          "INVALID_INPUT",
          "Voice recordings must be at most 10 seconds.",
        );
    } else {
      const image = meta.streams[0];
      if (
        !image?.width ||
        !image?.height ||
        image.width * image.height > 40000000
      )
        throw new ApiError(
          400,
          "INVALID_INPUT",
          "Image dimensions are invalid or too large.",
        );
    }
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (signal.aborted) throw e;
    throw new ApiError(400, "INVALID_INPUT", "Could not read this media file.");
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
export async function sweepScratch() {
  for (const name of await readdir(tmpdir()))
    if (name.startsWith("expense-capture-")) {
      const path = join(tmpdir(), name);
      try {
        if (Date.now() - (await stat(path)).mtimeMs > 3600000)
          await rm(path, { recursive: true, force: true });
      } catch {
        /* Another process may have removed a stale file. */
      }
    }
}
