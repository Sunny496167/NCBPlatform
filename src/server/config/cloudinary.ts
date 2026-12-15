import "server-only";
import { v2 as cloudinary } from "cloudinary";
import { getEnv } from "../config/env";
import { BadRequestError } from "../errors/AppError";

const ALLOWED_FOLDERS = new Set(["players", "teams", "league"]);
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

export function createUploadSignature(params: {
  folder: string;
  mimeType: string;
  fileSize: number;
}) {
  const env = getEnv();
  if (!ALLOWED_FOLDERS.has(params.folder)) {
    throw new BadRequestError("Unsupported upload folder");
  }
  if (!ALLOWED_MIME_TYPES.has(params.mimeType)) {
    throw new BadRequestError("Only JPEG, PNG, and WEBP images are allowed");
  }
  if (params.fileSize <= 0 || params.fileSize > MAX_UPLOAD_BYTES) {
    throw new BadRequestError("Image size must be between 1 byte and 3 MB");
  }
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    throw new BadRequestError("Cloudinary credentials are not configured");
  }

  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });

  const timestamp = Math.floor(Date.now() / 1000);
  const folderPath = `ncbplatform/${params.folder}`;
  const signature = cloudinary.utils.api_sign_request(
    {
      timestamp,
      folder: folderPath,
      allowed_formats: "jpg,jpeg,png,webp",
    },
    env.CLOUDINARY_API_SECRET
  );

  return {
    signature,
    timestamp,
    apiKey: env.CLOUDINARY_API_KEY,
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    folder: folderPath,
    maxBytes: MAX_UPLOAD_BYTES,
  };
}
