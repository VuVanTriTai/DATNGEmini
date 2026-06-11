import { DocumentModel } from "../models/document.model.js";
import { ExtractionModel, ChunkModel } from "../models/extraction.model.js";
import { extractStructuralBlocks } from "../utils/extraction.js";
import { chunkDocumentBlocks } from "../utils/chunking.js";

export class ExtractionService {
  /**
   * Orchestrates the complete multimodal visual extraction of document structure.
   * Runs Gemini Flash model to retrieve hierarchical sections, tables, and images.
   */
  static async extractAndSaveLayout(docId) {
    const document = await DocumentModel.findById(docId);
    if (!document) {
      throw new Error(`Document with ID ${docId} does not exist in the database.`);
    }

    // Capture the primary document URL (Cloudinary asset)
    const fileUrl = document.cloudinaryUrl;
    if (!fileUrl) {
      throw new Error(`Document ${docId} does not have a valid Cloudinary URL address.`);
    }

    try {
      // 1. Change status to processing
      document.status = "processing";
      await DocumentModel.save(document);

      // 2. Perform Gemini visual/structural layout extraction
      const result = await extractStructuralBlocks(fileUrl, document.mimeType);

      // 3. Formulate the Extraction database record
      const extractionEntity = {
        docId,
        extractedAt: new Date().toISOString(),
        title: result.title || document.title,
        language: result.language || "vi",
        totalPageCount: result.totalPageCount,
        blocks: result.blocks,
      };

      // 4. Persist structural extraction blocks
      await ExtractionModel.save(extractionEntity);

      // 5. Update parent document status & save extracted schema content
      document.status = "extracted";
      document.extractedContent = {
        title: result.title,
        language: result.language,
        totalPageCount: result.totalPageCount,
      };
      await DocumentModel.save(document);

      // 6. Generate default semantic chunks on the first pass
      const defaultChunks = chunkDocumentBlocks(docId, result.blocks, { strategy: "semantic" });
      await ChunkModel.saveChunks(docId, defaultChunks);

      return extractionEntity;
    } catch (error) {
      document.status = "failed";
      document.errorMessage = error.message || String(error);
      await DocumentModel.save(document);
      throw error;
    }
  }

  /**
   * Applies / updates the chunking strategy on pre-extracted layout blocks.
   * Supports semantic (heading partitions), fixed-size overlapping blocks, and atomic segments.
   */
  static async generateChunks(docId, options) {
    const extraction = await ExtractionModel.findByDocId(docId);
    if (!extraction) {
      throw new Error(`No extracted layout blocks found for Document ${docId}. Please execute structural extraction first.`);
    }

    // 1. Apply chosen chunking strategy onto existing blocks
    const chunks = chunkDocumentBlocks(docId, extraction.blocks, options);

    // 2. Save / overwrite chunk records
    await ChunkModel.saveChunks(docId, chunks);

    return chunks;
  }

  /**
   * Fetches structural blocks for a document.
   */
  static async getLayout(docId) {
    return await ExtractionModel.findByDocId(docId);
  }

  /**
   * Fetches computed chunk nodes for a document.
   */
  static async getChunks(docId) {
    return await ChunkModel.findByDocId(docId);
  }

  /**
   * Purges all metadata relating to the document extraction and chunking.
   */
  static async purgeAllExtractionData(docId) {
    await ExtractionModel.delete(docId);
    await ChunkModel.deleteByDocId(docId);
  }
}
