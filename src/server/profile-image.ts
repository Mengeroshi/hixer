import { TRPCError } from "@trpc/server";

import { blobatarSource } from "~/lib/profile-photo";
import { utapi } from "~/server/uploadthing";

export function alreadyStored(url: string) {
  try {
    const host = new URL(url).hostname;
    return host === "utfs.io" || host.endsWith(".ufs.sh");
  } catch {
    return false;
  }
}

export async function storeProfilePicture(
  currentImage: string | null,
  name: string,
  chosen?: string | null,
) {
  if (chosen && alreadyStored(chosen)) {
    return chosen;
  }

  if (currentImage && alreadyStored(currentImage)) {
    return currentImage;
  }

  const source =
    currentImage && currentImage.startsWith("http")
      ? currentImage
      : blobatarSource(name);
  const uploaded = await utapi.uploadFilesFromUrl(source);
  if (uploaded.error) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "No se pudo guardar la foto.",
    });
  }

  return uploaded.data.ufsUrl;
}
