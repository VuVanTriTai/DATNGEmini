import { ExtractionService } from "../services/extraction.service.js";

export class ExtractionController {
  /**
   * HTTP Handler to trigger highly precise Gemini multimodal layout parsing on an uploaded document file.
   */
  static async extractLayout(req, res) {
    try {
      const { docId } = req.params;
      
      if (!docId) {
        return res.status(400).json({ error: "Missing document parameter 'docId'." });
      }

      console.log(`[ExtractionController] Initiating layout extraction on Document ID: ${docId}`);
      const extraction = await ExtractionService.extractAndSaveLayout(docId);

      return res.status(200).json({
        success: true,
        message: "Gemini visual and structural extraction completed successfully.",
        data: extraction,
      });
    } catch (error) {
      console.error("Error in ExtractionController.extractLayout:", error);
      return res.status(500).json({
        error: "Failed to extract structural layout.",
        message: error.message || error,
      });
    }
  }

  /**
   * HTTP Handler to re-run chunk segment compilation with updated strategies/options (such as max size, overlap size, atomic splits).
   */
  static async generateChunks(req, res) {
    try {
      const { docId } = req.params;
      const { strategy, maxChars, overlapChars } = req.body;

      if (!docId) {
        return res.status(400).json({ error: "Missing document parameter 'docId'." });
      }

      const options = {
        strategy: strategy || "semantic",
        maxChars: typeof maxChars === "number" ? maxChars : 1000,
        overlapChars: typeof overlapChars === "number" ? overlapChars : 200,
      };

      console.log(`[ExtractionController] Compiling chunks for Doc: ${docId}, Options:`, options);
      const chunks = await ExtractionService.generateChunks(docId, options);

      return res.status(200).json({
        success: true,
        message: "Document chunking partitioned successfully.",
        strategy: options.strategy,
        chunkCount: chunks.length,
        chunks,
      });
    } catch (error) {
      console.error("Error in ExtractionController.generateChunks:", error);
      return res.status(500).json({
        error: "Failed to construct chunk modules.",
        message: error.message || error,
      });
    }
  }

  /**
   * HTTP Handler to obtain serialized structural entities.
   */
  static async getLayout(req, res) {
    try {
      const { docId } = req.params;
      const extraction = await ExtractionService.getLayout(docId);

      if (!extraction) {
        return res.status(404).json({ error: `No layout representation found for Document ${docId}.` });
      }

      return res.json(extraction);
    } catch (error) {
      console.error("Error in ExtractionController.getLayout:", error);
      return res.status(500).json({
        error: "Failed to fetch document layout.",
        message: error.message || error,
      });
    }
  }

  /**
   * HTTP Handler to query compiled fragment chunks.
   */
  static async getChunks(req, res) {
    try {
      const { docId } = req.params;
      const chunks = await ExtractionService.getChunks(docId);

      return res.json({
        docId,
        chunkCount: chunks.length,
        chunks,
      });
    } catch (error) {
      console.error("Error in ExtractionController.getChunks:", error);
      return res.status(500).json({
        error: "Failed to list document chunks.",
        message: error.message || error,
      });
    }
  }

  /**
   * HTTP Handler to purge extraction and corresponding chunk databases.
   */
  static async purgeExtractionData(req, res) {
    try {
      const { docId } = req.params;
      await ExtractionService.purgeAllExtractionData(docId);

      return res.json({
        success: true,
        message: `Extraction metadata and chunks for document ${docId} purged cleanly.`,
      });
    } catch (error) {
      console.error("Error in ExtractionController.purgeExtractionData:", error);
      return res.status(500).json({
        error: "Failed to purge extraction models data.",
        message: error.message || error,
      });
    }
  }
}
