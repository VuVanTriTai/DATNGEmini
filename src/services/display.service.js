import { DisplayModel } from "../models/display.model.js";
import { groupBlocksByPage, computeLayoutAnalytics, computeChunkAnalytics } from "../utils/display.js";

export class DisplayService {
  /**
   * Generates a display-optimized representation of a document's extracted structure.
   * Includes structural blocks grouped by pages and high-level layout analytics.
   * @param {string} docId 
   */
  static async getLayoutDisplay(docId) {
    const data = await DisplayModel.getConsolidatedDisplayData(docId);
    if (!data) {
      throw new Error(`Document with ID ${docId} does not exist.`);
    }

    const { document, extraction } = data;
    const blocks = extraction?.blocks || [];

    const groupedPages = groupBlocksByPage(blocks);
    const analytics = computeLayoutAnalytics(blocks);

    return {
      docId,
      title: document.title,
      fileName: document.fileName,
      cloudinaryUrl: document.cloudinaryUrl,
      status: document.status,
      totalPageCount: extraction?.totalPageCount || 0,
      language: extraction?.language || "vi",
      analytics,
      pages: groupedPages,
    };
  }

  /**
   * Generates display-optimized representation of document chunk nodes.
   * Includes deep stats, overlap visual anchors, and character histograms.
   * @param {string} docId 
   */
  static async getChunksDisplay(docId) {
    const data = await DisplayModel.getConsolidatedDisplayData(docId);
    if (!data) {
      throw new Error(`Document with ID ${docId} does not exist.`);
    }

    const { document, chunks, extraction } = data;
    const blocks = extraction?.blocks || [];
    const analytics = computeChunkAnalytics(chunks);

    // Map chunks to cross-reference their exact blocks
    const chunksWithRefBlocks = chunks.map(chunk => {
      const referencedBlocks = (chunk.blockIds || []).map(bId => 
        blocks.find(b => b.id === bId)
      ).filter(Boolean);

      return {
        ...chunk,
        referencedBlocksCount: referencedBlocks.length,
        referencedPages: [...new Set(referencedBlocks.map(b => b.pageNumber))],
      };
    });

    return {
      docId,
      title: document.title,
      status: document.status,
      analytics,
      strategyUsed: chunks[0]?.strategy || "none",
      chunks: chunksWithRefBlocks,
    };
  }
}
