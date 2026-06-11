import { DocumentModel } from "./document.model.js";
import { ExtractionModel, ChunkModel } from "./extraction.model.js";

export class DisplayModel {
  /**
   * Fetches full structural information for a document, packaging the parent document,
   * its extraction blocks, and its chunk nodes into a single consolidated schema.
   * @param {string} docId 
   */
  static async getConsolidatedDisplayData(docId) {
    const document = await DocumentModel.findById(docId);
    if (!document) return null;

    const extraction = await ExtractionModel.findByDocId(docId);
    const chunks = await ChunkModel.findByDocId(docId);

    return {
      document,
      extraction: extraction || null,
      chunks: chunks || [],
    };
  }

  /**
   * Filters structural layout blocks of a document by specific criteria like block type or page number.
   * @param {string} docId 
   * @param {Object} filters { type, pageNumber }
   */
  static async filterBlocks(docId, filters = {}) {
    const extraction = await ExtractionModel.findByDocId(docId);
    if (!extraction) return [];

    let blocks = extraction.blocks || [];

    if (filters.type) {
      blocks = blocks.filter(b => b.type === filters.type);
    }
    if (filters.pageNumber) {
      const pageNum = parseInt(filters.pageNumber, 10);
      blocks = blocks.filter(b => b.pageNumber === pageNum);
    }

    return blocks;
  }
}
