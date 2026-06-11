import crypto from "crypto";

/**
 * Packs multiple StructureBlocks into chunks preserving visual/table logic.
 * @param {string} docId
 * @param {Array} blocks
 * @param {Object} options
 */
export function chunkDocumentBlocks(
  docId,
  blocks,
  options
) {
  const { strategy = "semantic", maxChars = 1000, overlapChars = 200 } = options || {};
  
  if (!blocks || blocks.length === 0) return [];

  // Sort blocks sequentially
  const sortedBlocks = [...blocks].sort((a, b) => a.sequenceNumber - b.sequenceNumber);

  switch (strategy) {
    case "atomic":
      return buildAtomicChunks(docId, sortedBlocks);
    case "semantic":
      return buildSemanticHeadingChunks(docId, sortedBlocks, maxChars);
    case "fixed_size":
    default:
      return buildFixedSizeChunks(docId, sortedBlocks, maxChars, overlapChars);
  }
}

/**
 * 1. Atomic Chunking: Each block is mapped precisely to its own chunk.
 */
function buildAtomicChunks(docId, blocks) {
  return blocks.map((block, idx) => {
    let textRep = block.content;

    // Enhance text content for tables/images to preserve semantic integrity
    if (block.type === "table" && block.tableData) {
      textRep = `[BẢNG BIỂU: ${block.tableData.name || "Không tên"}]\n${block.content}`;
    } else if (block.type === "image" && block.visualDetail) {
      textRep = `[HÌNH ẢNH / HÌNH VẼ (${block.visualDetail.visualType})]: ${block.visualDetail.description}`;
    }

    return {
      chunkId: crypto.randomUUID(),
      docId,
      strategy: "atomic",
      sequenceNumber: idx + 1,
      content: textRep,
      blockIds: [block.id],
      charCount: textRep.length,
      metadata: {
        pageNumbers: [block.pageNumber],
        headings: block.type === "heading" ? [block.content] : [],
        hasTable: block.type === "table",
        hasImage: block.type === "image",
      },
    };
  });
}

/**
 * 2. Semantic Chunking: Group non-heading elements under their preceding heading structure blocks.
 * Splits only when a new Heading block is detected or size climbs past critical threshold.
 */
function buildSemanticHeadingChunks(
  docId, 
  blocks, 
  maxChars
) {
  const chunks = [];
  let currentGroupBlocks = [];
  let currentHeadingPath = [];
  let currentCharsCount = 0;
  let chunkSequence = 1;

  const flushCurrentGroup = () => {
    if (currentGroupBlocks.length === 0) return;

    // Generate concatenated Markdown/Plain-Text content representation
    const textParts = [];
    const blockIds = [];
    const pages = new Set();
    let hasTable = false;
    let hasImage = false;

    // Prefit heading metadata as a context prefix for better retriever score
    if (currentHeadingPath.length > 0) {
      textParts.push(`[Mục lục chính: ${currentHeadingPath.join(" > ")}]`);
    }

    for (const b of currentGroupBlocks) {
      blockIds.push(b.id);
      pages.add(b.pageNumber);
      if (b.type === "table") hasTable = true;
      if (b.type === "image") hasImage = true;

      if (b.type === "table" && b.tableData) {
        textParts.push(`[BẢNG BIỂU: ${b.tableData.name || "Không tên"}]\n${b.content}`);
      } else if (b.type === "image" && b.visualDetail) {
        textParts.push(`[HÌNH ẢNH / SƠ ĐỒ (${b.visualDetail.visualType})]: ${b.visualDetail.description}`);
      } else {
        textParts.push(b.content);
      }
    }

    const payload = textParts.join("\n\n");
    chunks.push({
      chunkId: crypto.randomUUID(),
      docId,
      strategy: "semantic",
      sequenceNumber: chunkSequence++,
      content: payload,
      blockIds,
      charCount: payload.length,
      metadata: {
        pageNumbers: Array.from(pages),
        headings: [...currentHeadingPath],
        hasTable,
        hasImage,
      },
    });

    currentGroupBlocks = [];
    currentCharsCount = 0;
  };

  for (const b of blocks) {
    if (b.type === "heading") {
      // Encountering new heading structure triggers semantic flushing of buffered context
      flushCurrentGroup();
      
      // Update heading tracking path (representing folder/logical segments)
      currentHeadingPath = [b.content];
      currentGroupBlocks.push(b);
      currentCharsCount += b.content.length;
    } else {
      const blockLength = b.content.length;
      
      // If adding this block overflows our designated max-size threshold, we flush existing progress
      if (currentCharsCount > 0 && currentCharsCount + blockLength > maxChars) {
        flushCurrentGroup();
      }
      
      currentGroupBlocks.push(b);
      currentCharsCount += blockLength;
    }
  }

  // Flush remaining elements
  flushCurrentGroup();

  return chunks;
}

/**
 * 3. Fixed-character Chunking with Block integration & Overlap mechanics:
 * Bundles contiguous blocks together to fill up maxChars.
 */
function buildFixedSizeChunks(
  docId,
  blocks,
  maxChars,
  overlapChars
) {
  const chunks = [];
  let chunkSequence = 1;
  let i = 0;

  while (i < blocks.length) {
    const chunkBlocks = [];
    let accumSize = 0;
    let headingsTracked = new Set();
    let indexTracker = i;

    // Fill current chunk until size is reached or no more blocks exist
    while (indexTracker < blocks.length) {
      const block = blocks[indexTracker];
      const blockRepSize = block.content.length;

      // Allow at least 1 block to be added to avoid infinite loops if block length exceeds maxChars
      if (accumSize > 0 && accumSize + blockRepSize > maxChars) {
        break;
      }

      chunkBlocks.push(block);
      accumSize += blockRepSize;

      if (block.type === "heading") {
        headingsTracked.add(block.content);
      }

      indexTracker++;
    }

    // Capture text content
    const textParts = [];
    const blockIds = [];
    const pages = new Set();
    let hasTable = false;
    let hasImage = false;

    for (const b of chunkBlocks) {
      blockIds.push(b.id);
      pages.add(b.pageNumber);
      if (b.type === "table") hasTable = true;
      if (b.type === "image") hasImage = true;

      if (b.type === "table" && b.tableData) {
        textParts.push(`[BẢNG: ${b.tableData.name || "Không tên"}]\n${b.content}`);
      } else if (b.type === "image" && b.visualDetail) {
        textParts.push(`[HÌNH VẼ (${b.visualDetail.visualType})]: ${b.visualDetail.description}`);
      } else {
        textParts.push(b.content);
      }
    }

    const payload = textParts.join("\n\n");
    chunks.push({
      chunkId: crypto.randomUUID(),
      docId,
      strategy: "fixed_size",
      sequenceNumber: chunkSequence++,
      content: payload,
      blockIds,
      charCount: payload.length,
      metadata: {
        pageNumbers: Array.from(pages),
        headings: Array.from(headingsTracked),
        hasTable,
        hasImage,
      },
    });

    // Compute pointer offset for sliding window overlap
    if (indexTracker >= blocks.length) {
      break; // Reached end of document
    }

    // Move pointer forward but step backwards slightly to configure overlap
    let nextStartPos = indexTracker;
    let overlapCharAccum = 0;

    // Pull blocks backward to fulfill overlapChars constraints
    while (nextStartPos > i) {
      const prevBlock = blocks[nextStartPos - 1];
      if (overlapCharAccum + prevBlock.content.length > overlapChars) {
        break;
      }
      overlapCharAccum += prevBlock.content.length;
      nextStartPos--;
    }

    // Set pointer for next chunk iteration. Ensure progress is made!
    i = Math.max(indexTracker, nextStartPos);
    if (i <= indexTracker && nextStartPos === indexTracker) {
      i = indexTracker; // Safely guarantee advance
    }
  }

  return chunks;
}
