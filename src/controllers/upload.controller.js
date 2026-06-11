import { UploadService } from "../services/upload.service.js";
import { DocumentModel } from "../models/document.model.js";

export class UploadController {
  /**
   * HTTP Handler to Upload a Primary Document to Cloudinary.
   */
  static async uploadDocument(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file was uploaded. Please provide a document under the 'file' parameter." });
      }

      const { originalname, mimetype, buffer, size } = req.file;
      
      // Calculate human-friendly size
      const sizeInMB = size / (1024 * 1024);
      const formattedSize = sizeInMB >= 1 
        ? `${sizeInMB.toFixed(2)} MB` 
        : `${(size / 1024).toFixed(1)} KB`;

      // Upload file buffer to Cloudinary and register in JSON Database
      const savedDoc = await UploadService.uploadDocument(
        buffer,
        originalname,
        mimetype,
        formattedSize
      );

      return res.status(201).json({
        success: true,
        message: "Document uploaded to Cloudinary successfully",
        document: savedDoc,
      });
    } catch (error) {
      console.error("Error inside UploadController.uploadDocument:", error);
      return res.status(500).json({
        error: "Failed to upload document",
        message: error.message || error,
      });
    }
  }

  /**
   * HTTP Handler to upload sub-visuals/images (cropped segments, stamps/signatures)
   * found inside the document or annotated by users to Cloudinary.
   */
  static async uploadEmbeddedImage(req, res) {
    try {
      const { docId } = req.params;
      const { imageBase64, mimeType } = req.body;

      if (!imageBase64) {
        return res.status(400).json({ error: "Missing 'imageBase64' request body data." });
      }

      // Check if document exists first
      const doc = await DocumentModel.findById(docId);
      if (!doc) {
        return res.status(404).json({ error: `Document with ID ${docId} not found.` });
      }

      // Upload sub-asset to Cloudinary and append to document entity list
      const asset = await UploadService.uploadEmbeddedImage(
        docId,
        imageBase64,
        mimeType || "image/png"
      );

      return res.status(201).json({
        success: true,
        message: "Visual asset successfully uploaded to Cloudinary",
        asset,
      });
    } catch (error) {
      console.error("Error inside UploadController.uploadEmbeddedImage:", error);
      return res.status(500).json({
        error: "Failed to upload visual asset",
        message: error.message || error,
      });
    }
  }

  /**
   * HTTP Handler to save Gemini structural JSON analysis result.
   */
  static async saveExtractedData(req, res) {
    try {
      const { docId } = req.params;
      const { extractedContent } = req.body;

      if (!extractedContent) {
        return res.status(400).json({ error: "Missing 'extractedContent' structure in request body." });
      }

      const updatedDoc = await UploadService.saveExtractedContent(docId, extractedContent);
      return res.json({
        success: true,
        message: "Structural data analysis synchronized successfully",
        document: updatedDoc,
      });
    } catch (error) {
      console.error("Error inside UploadController.saveExtractedData:", error);
      return res.status(500).json({
        error: "Failed to update structural extraction",
        message: error.message || error,
      });
    }
  }

  /**
   * HTTP Handler to fetch all document upload logs.
   */
  static async getAllDocuments(req, res) {
    try {
      const docs = await DocumentModel.findAll();
      return res.json(docs);
    } catch (error) {
      console.error("Error inside UploadController.getAllDocuments:", error);
      return res.status(500).json({
        error: "Failed to fetch document history",
        message: error.message || error,
      });
    }
  }

  /**
   * HTTP Handler to view active document node.
   */
  static async getDocumentById(req, res) {
    try {
      const { docId } = req.params;
      const doc = await DocumentModel.findById(docId);
      
      if (!doc) {
        return res.status(404).json({ error: "Document not found." });
      }

      return res.json(doc);
    } catch (error) {
      console.error("Error inside UploadController.getDocumentById:", error);
      return res.status(500).json({
        error: "Failed to inspect document metadata",
        message: error.message || error,
      });
    }
  }

  /**
   * HTTP Handler to delete a document.
   */
  static async deleteDocument(req, res) {
    try {
      const { docId } = req.params;
      const success = await DocumentModel.delete(docId);

      if (!success) {
        return res.status(404).json({ error: "Document could not be found to perform deletion." });
      }

      return res.json({
        success: true,
        message: "Document record and tracing details purged successfully.",
      });
    } catch (error) {
      console.error("Error inside UploadController.deleteDocument:", error);
      return res.status(500).json({
        error: "Failed to purge document record",
        message: error.message || error,
      });
    }
  }
}
