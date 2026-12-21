/**
 * Browser-side image resizer & compressor.
 * Converts camera / gallery images (JPG, PNG, WebP) into <= 600px WebP/JPEG blobs
 * so product thumbnails upload fast and load instantaneously on mobile.
 */
export async function compressProductImageFile(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select a valid image file.");
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image file."));
      el.src = bitmapUrl;
    });

    const maxDim = 640;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas context unavailable.");
    }

    // Fill white background so transparent PNGs render cleanly on light cards
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/webp", 0.84)
    );
    if (blob && blob.size > 0 && blob.size <= 500 * 1024) {
      return blob;
    }

    const jpegFallback = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.82)
    );
    if (!jpegFallback || jpegFallback.size === 0) {
      throw new Error("Image compression failed.");
    }
    return jpegFallback;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
