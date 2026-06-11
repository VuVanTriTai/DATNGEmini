import { Router } from "express";
import { ExtractionController } from "../controllers/extraction.controller.js";

const router = Router();

/**
 * Route structures Mapping for Document Layout Extraction and Smart Partition Chunking.
 */

// Starts complete Gemini visual layout analysis on pre-uploaded Cloudinary document
router.post(
  "/documents/:docId/extraction/extract",
  ExtractionController.extractLayout
);

// Re-partitions layout elements into search-optimized semantic or fixed chunks
router.post(
  "/documents/:docId/extraction/chunk",
  ExtractionController.generateChunks
);

// Retrieves sequential document block entities (such as headings, paragraphs, lists, tables)
router.get(
  "/documents/:docId/extraction/layout",
  ExtractionController.getLayout
);

// Catalogues currently saved chunks
router.get(
  "/documents/:docId/extraction/chunks",
  ExtractionController.getChunks
);

// Purges layouts and chunks pertaining to the specific document
router.delete(
  "/documents/:docId/extraction",
  ExtractionController.purgeExtractionData
);

export default router;
