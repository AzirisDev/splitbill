/**
 * Phone photos are 3–10 MB. Downscale to ~2000px JPEG before upload:
 * faster on mobile data, cheaper Gemini tokens, and still sharp enough for receipts.
 * Receipts are tall, so we cap the long edge higher than usual.
 */
export async function compressImage(file: File, maxEdge = 2200, quality = 0.85): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file; // e.g. HEIC on browsers that can't decode it — let the server try
  }
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
  return blob ?? file;
}
