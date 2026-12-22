export type Config = {
  enabled: boolean;
  projectId: string;
  audioBytes: number;
  imageBytes: number;
  timeout: number;
  concurrency: number;
  dailyLimit: number;
};
export function readConfig(env = process.env): Config {
  function positive(key: string, fallback: number) {
    const v = Number(env[key] ?? fallback);
    if (!Number.isSafeInteger(v) || v <= 0) throw new Error(`Invalid ${key}`);
    return v;
  }
  const enabled = env.AI_ENABLED === "true";
  if (env.AI_ENABLED && !["true", "false"].includes(env.AI_ENABLED))
    throw new Error("Invalid AI_ENABLED");
  if (enabled && (!env.OPENAI_API_KEY || !env.FIREBASE_PROJECT_ID))
    throw new Error(
      "AI processing requires OpenAI and Firebase configuration.",
    );
  return {
    enabled,
    projectId: env.FIREBASE_PROJECT_ID ?? "",
    audioBytes: positive("MAX_AUDIO_BYTES", 1048576),
    imageBytes: positive("MAX_IMAGE_BYTES", 5242880),
    timeout: positive("PROCESSING_TIMEOUT_MS", 60000),
    concurrency: positive("MAX_CONCURRENT_PROCESSING", 2),
    dailyLimit: positive("DAILY_REQUEST_LIMIT", 100),
  };
}
