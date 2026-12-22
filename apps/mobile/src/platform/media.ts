import { Directory, File, Paths } from "expo-file-system";
import { digest, CryptoDigestAlgorithm, randomUUID } from "expo-crypto";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
const folder = () => {
  const dir = new Directory(Paths.cache, "expense-captures");
  dir.create({ idempotent: true, intermediates: true });
  return dir;
};
export async function fingerprint(uri: string) {
  const original = new File(uri);
  if (original.size > 26214400)
    throw new Error("Choose an image smaller than 25 MB before scanning.");
  const bytes = await original.bytes();
  const hash = await digest(CryptoDigestAlgorithm.SHA256, bytes);
  return Array.from(new Uint8Array(hash))
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("");
}
export function ownCopy(uri: string, extension: string) {
  const target = new File(folder(), `${randomUUID()}.${extension}`);
  new File(uri).copy(target);
  return target.uri;
}
export function deleteCapture(uri?: string) {
  if (!uri || !uri.startsWith(folder().uri.replace(/\/?$/, "/"))) return;
  const file = new File(uri);
  if (file.exists) file.delete();
}
export function sweepCaptures() {
  // These directories hold only this app's capture/cache copies, never gallery originals.
  for (const name of [
    "expense-captures",
    "Audio",
    "ImagePicker",
    "ImageManipulator",
  ]) {
    const directory = new Directory(Paths.cache, name);
    if (!directory.exists) continue;
    for (const entry of directory.list()) {
      if (
        entry instanceof File &&
        entry.modificationTime != null &&
        Date.now() - entry.modificationTime > 3600000
      ) {
        try {
          entry.delete();
        } catch {
          /* Retry at the next launch/resume or maintenance pass. */
        }
      }
    }
  }
}
export async function prepareImage(uri: string, width: number, height: number) {
  const resize =
    width > height
      ? { width: Math.min(width, 2000) }
      : { height: Math.min(height, 2000) };
  const result = await manipulateAsync(uri, [{ resize }], {
    compress: 0.85,
    format: SaveFormat.JPEG,
  });
  const target = ownCopy(result.uri, "jpg");
  const generated = new File(result.uri);
  if (generated.exists) generated.delete();
  if (new File(target).size > 5242880) {
    deleteCapture(target);
    throw new Error("This image is too large. Crop the receipt and try again.");
  }
  return target;
}
