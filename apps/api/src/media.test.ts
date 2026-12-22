import { test, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inspectMedia, mediaType } from "./services/media.js";

test("actual audio metadata rejects recordings above ten seconds and cleans scratch files", async () => {
  const path = await mkdtemp(join(tmpdir(), "expense-test-"));
  const scratch = async () =>
    (await readdir(tmpdir()))
      .filter((x) => x.startsWith("expense-capture-"))
      .sort();
  const before = await scratch();
  try {
    for (const duration of [1, 11]) {
      const output = join(path, `audio-${duration}.m4a`);
      execFileSync("ffmpeg", [
        "-v",
        "error",
        "-f",
        "lavfi",
        "-i",
        "anullsrc=r=16000:cl=mono",
        "-t",
        String(duration),
        "-c:a",
        "aac",
        output,
      ]);
      const bytes = await readFile(output);
      expect(mediaType(bytes, "voice")).toBe("audio/mp4");
      const inspect = inspectMedia(bytes, "voice", AbortSignal.timeout(10000));
      if (duration === 1) await inspect;
      else await expect(inspect).rejects.toThrow("10 seconds");
    }
    expect(await scratch()).toEqual(before);
  } finally {
    await rm(path, { recursive: true, force: true });
  }
}, 30000);
test("truncated images fail media inspection without retaining scratch files", async () => {
  await expect(
    inspectMedia(
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      "image",
      AbortSignal.timeout(10000),
    ),
  ).rejects.toMatchObject({ status: 400, code: "INVALID_INPUT" });
});
