import "server-only";
import { randomUUID } from "node:crypto";
import { fileKind } from "./file-kind";
import { sessionClient } from "./supabase";

export const bucket = "client-files";

/**
 * Stores a file in a client's private folder. The type is read from the file itself.
 * Returns the path, null when no file was chosen, or an error to show.
 */
export async function storeFile(file: FormDataEntryValue | null, clientId: string, folder: "plans" | "check-ins"): Promise<{ path: string | null; error?: string }> {
  if (!(file instanceof File) || !file.size) return { path: null };
  if (file.size > 4 * 1024 * 1024) return { path: null, error: "The file is over 4 MB. Please choose a smaller one." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = fileKind(bytes);
  if (!kind || (folder === "check-ins" && kind.ext === "pdf"))
    return { path: null, error: folder === "plans" ? "Use a PDF, JPG, PNG or WebP file." : "Use a JPG, PNG or WebP photo." };
  const path = `${clientId}/${folder}/${randomUUID()}.${kind.ext}`;
  const { error } = await (await sessionClient())!.storage.from(bucket).upload(path, bytes, { contentType: kind.type });
  if (error) {
    console.error("upload failed", error.message);
    return { path: null, error: "The file could not be saved. Please try again." };
  }
  return { path };
}
