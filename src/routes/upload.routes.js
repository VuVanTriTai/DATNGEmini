import { Router } from "express";
import multer from "multer";
import { UploadController } from "../controllers/upload.controller.js";

const router = Router();

// Multer memory storage configuration for files upload
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // Maximum 10MB individual files limit
  },
});

/**
 * Route Mapping for Uploading documents to Cloudinary.
 */

// Route to upload main PDF/Image document to Cloudinary
router.post(
  "/upload", 
  upload.single("file"), 
  UploadController.uploadDocument
);

// Route to upload any visual details crop inside document to Cloudinary and link it
router.post(
  "/documents/:docId/visuals", 
  UploadController.uploadEmbeddedImage
);

// Route to update document with Gemini-structured/extracted JSON content
router.post(
  "/documents/:docId/extract", 
  UploadController.saveExtractedData
);

// Route to get a historic list of uploaded document sessions
router.get(
  "/documents", 
  UploadController.getAllDocuments
);

// Route to retrieve information of a specific document session
router.get(
  "/documents/:docId", 
  UploadController.getDocumentById
);

// Route to remove / delete a document trace
router.delete(
  "/documents/:docId", 
  UploadController.deleteDocument
);

export default router;
