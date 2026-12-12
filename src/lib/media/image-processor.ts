import "server-only";
import sharp from "sharp";

export interface ProcessedImageResult {
  buffer: Buffer;
  width: number;
  height: number;
}

const RASTER_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

/**
 * Extracts image dimensions via Sharp and normalizes EXIF orientation
 * (stripping potentially sensitive EXIF metadata) for static raster images.
 */
export async function processImageBuffer(
  buffer: Buffer,
  mimeType: string
): Promise<ProcessedImageResult> {
  if (!RASTER_MIMES.has(mimeType)) {
    return { buffer, width: 0, height: 0 };
  }

  try {
    const metadata = await sharp(buffer, { animated: mimeType === "image/gif" }).metadata();
    const width = metadata.width ?? 0;
    const height = metadata.height ?? 0;

    // Preserve animated GIF frames untouched; strip EXIF & auto-rotate static formats
    if (mimeType === "image/gif") {
      return { buffer, width, height };
    }

    const pipeline = sharp(buffer).rotate();
    let normalizedBuffer = buffer;
    if (mimeType === "image/jpeg") {
      normalizedBuffer = await pipeline.jpeg({ quality: 88, mozjpeg: true }).toBuffer();
    } else if (mimeType === "image/png") {
      normalizedBuffer = await pipeline.png({ compressionLevel: 8 }).toBuffer();
    } else if (mimeType === "image/webp") {
      normalizedBuffer = await pipeline.webp({ quality: 86 }).toBuffer();
    } else if (mimeType === "image/avif") {
      normalizedBuffer = await pipeline.avif({ quality: 75 }).toBuffer();
    }

    return { buffer: normalizedBuffer, width, height };
  } catch {
    return { buffer, width: 0, height: 0 };
  }
}
