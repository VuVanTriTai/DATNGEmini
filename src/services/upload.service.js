import { uploadToCloudinary } from "../utils/cloudinary.js";
import { DocumentModel } from "../models/document.model.js";
import crypto from "crypto";

export class UploadService {
  /**
   * Uploads a document to Cloudinary and creates a database record.
   * @param {Buffer} fileBuffer Buffer of the uploaded file
   * @param {string} fileName Original filename
   * @param {string} mimeType MIME type of the file
   * @param {string} fileSize Human readable file size (e.g., "1.2 MB" or "450 KB")
   */
  static async uploadDocument(
    fileBuffer,
    fileName,
    mimeType,
    fileSize
  ) {
    const documentId = crypto.randomUUID();

    // 1. Upload primary document to Cloudinary
    const result = await uploadToCloudinary(fileBuffer, mimeType, "docextract/documents");

    // 2. Formulate the database entity
    const newDoc = {
      id: documentId,
      title: fileName.substring(0, fileName.lastIndexOf(".")) || fileName,
      fileName,
      fileSize,
      mimeType,
      cloudinaryUrl: result.url,
      cloudinaryPublicId: result.publicId,
      embeddedImages: [],
      createdAt: new Date().toISOString(),
      status: "uploaded",
    };

    // 3. Persist record in database (JSON file)
    await DocumentModel.save(newDoc);

    return newDoc;
  }

  /**
   * Uploads an embedded image (extracted from the main document) to Cloudinary
   * and associates it to the main document entity.
   * @param {string} docId Main document ID
   * @param {Buffer|string} imageBufferOrBase64 Image buffer or base64 data string
   * @param {string} mimeType MIME type of the sub-image (e.g., "image/png")
   */
  static async uploadEmbeddedImage(
    docId,
    imageBufferOrBase64,
    mimeType = "image/png"
  ) {
    const document = await DocumentModel.findById(docId);
    if (!document) {
      throw new Error(`Document with ID ${docId} does not exist.`);
    }

    // Upload to Cloudinary inside the "embedded_visuals" folder
    const cloudinaryAsset = await uploadToCloudinary(imageBufferOrBase64, mimeType, "docextract/embedded_visuals");

    const asset = {
      url: cloudinaryAsset.url,
      publicId: cloudinaryAsset.publicId,
    };

    // Append to existing embedded visuals
    if (!document.embeddedImages) {
      document.embeddedImages = [];
    }
    document.embeddedImages.push(asset);
    
    // Save state
    await DocumentModel.save(document);

    return asset;
  }

  /**
   * Updates extracted content metadata parsed by Gemini.
   */
  static async saveExtractedContent(docId, content) {
    const document = await DocumentModel.findById(docId);
    if (!document) {
      throw new Error(`Document with ID ${docId} does not exist.`);
    }

    document.extractedContent = content;
    document.status = "extracted";
    
    return await DocumentModel.save(document);
  }

  /**
   * Marks a document state as failed with appropriate message.
   */
  static async markAsFailed(docId, errorMsg) {
    const document = await DocumentModel.findById(docId);
    if (document) {
      document.status = "failed";
      document.errorMessage = errorMsg;
      return await DocumentModel.save(document);
    }
    return null;
  }
}
