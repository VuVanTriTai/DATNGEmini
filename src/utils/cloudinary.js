import { v2 as cloudinary } from "cloudinary";

/**
 * Lazily configures and returns the Cloudinary client.
 * Failing to define credentials results in a clear guidance error message.
 */
export function getCloudinary() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      "Cloudinary credentials are not defined. Please configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in your .env / Secrets."
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
  });

  return cloudinary;
}

/**
 * Uploads a file buffer or base64 string to Cloudinary.
 * @param {Buffer|string} data Buffer of the file or base64 data string
 * @param {string} mimeType MIME type of the file (e.g., image/png, application/pdf)
 * @param {string} folder Target folder inside Cloudinary
 */
export async function uploadToCloudinary(
  data,
  mimeType,
  folder = "docextract_documents"
) {
  const client = getCloudinary();

  let uploadSource = "";
  if (Buffer.isBuffer(data)) {
    uploadSource = `data:${mimeType};base64,${data.toString("base64")}`;
  } else {
    uploadSource = data;
  }

  // Upload to Cloudinary. "resource_type: auto" handles PDFs, images, etc.
  const result = await client.uploader.upload(uploadSource, {
    folder: folder,
    resource_type: "auto",
  });

  return {
    url: result.secure_url,
    publicId: result.public_id,
    bytes: result.bytes,
    format: result.format,
  };
}
