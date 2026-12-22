import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { api, SITE } from "./api";

/** Full link of the shop logo, or null. */
export function logoSource(logoUrl: string | null | undefined): { uri: string } | null {
  return logoUrl ? { uri: logoUrl.startsWith("http") ? logoUrl : SITE + logoUrl } : null;
}

/**
 * Lets the owner pick a picture, crops it square, shrinks it to 256 px and uploads it.
 * Returns false when they cancel.
 */
export async function pickAndUploadLogo(): Promise<boolean> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 1 });
  if (picked.canceled || !picked.assets[0]) return false;
  const ref = await ImageManipulator.manipulate(picked.assets[0].uri).resize({ width: 256, height: 256 }).renderAsync();
  const small = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.75, base64: true });
  if (!small.base64) throw new Error("no image data");
  await api("/api/dashboard/logo", { body: { image: `data:image/jpeg;base64,${small.base64}` } });
  return true;
}

export async function removeLogo(): Promise<void> {
  await api("/api/dashboard/logo", { method: "DELETE" });
}
