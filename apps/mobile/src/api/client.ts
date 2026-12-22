import {
  contextSchema,
  responseSchema,
  type Category,
} from "@expense-tracker/contracts";
import { getApp } from "@react-native-firebase/app";
import {
  initializeAppCheck,
  ReactNativeFirebaseAppCheckProvider,
  getToken,
} from "@react-native-firebase/app-check";
import { today } from "../domain/dates";
let appCheck: ReturnType<typeof initializeAppCheck> | undefined;
export const processingConfigured = () => !!process.env.EXPO_PUBLIC_API_URL;
async function appCheckToken() {
  try {
    if (!appCheck) {
      const provider = new ReactNativeFirebaseAppCheckProvider();
      provider.configure({
        android: { provider: __DEV__ ? "debug" : "playIntegrity" },
      });
      appCheck = initializeAppCheck(getApp(), {
        provider,
        isTokenAutoRefreshEnabled: true,
      });
    }
    return (await getToken(await appCheck)).token;
  } catch {
    throw new Error(
      "This build is not connected to verified voice/image processing. You can add expenses manually.",
    );
  }
}
export async function parseCapture(
  kind: "voice" | "image",
  uri: string,
  captureId: string,
  categories: Category[],
  signal: AbortSignal,
) {
  const base = process.env.EXPO_PUBLIC_API_URL;
  if (!base || !base.startsWith("https://"))
    throw new Error(
      "Voice and image processing is not connected in this build. Manual tracking works offline.",
    );
  const context = contextSchema.parse({
    captureId,
    today: today(),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    language: "en",
    currency: "INR",
    categories,
  });
  const token = await appCheckToken();
  const form = new FormData();
  form.append("context", JSON.stringify(context));
  form.append("file", {
    uri,
    name: kind === "voice" ? "voice.m4a" : "receipt.jpg",
    type: kind === "voice" ? "audio/mp4" : "image/jpeg",
  } as unknown as Blob);
  const response = await fetch(`${base.replace(/\/$/, "")}/v1/parse/${kind}`, {
    method: "POST",
    body: form,
    headers: { "X-Firebase-AppCheck": token },
    signal,
  });
  const raw = await response.json();
  if (!response.ok)
    throw new Error(
      typeof raw.message === "string"
        ? raw.message
        : "Processing failed. Retry when ready.",
    );
  const parsed = responseSchema.safeParse(raw);
  if (!parsed.success)
    throw new Error(
      "The processing response was incomplete or invalid. Please retry.",
    );
  const result = parsed.data;
  if (
    result.captureId !== captureId ||
    result.items.length > (kind === "voice" ? 5 : 20)
  )
    throw new Error("The processing response was invalid. Please retry.");
  for (const item of result.items)
    if (item.categoryId && !categories.some((c) => c.id === item.categoryId))
      throw new Error(
        "The suggested category is no longer available. Please retry.",
      );
  return result;
}
