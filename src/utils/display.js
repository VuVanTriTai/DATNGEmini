/**
 * Helpers to prepare extraction structure and chunk segments for highly polished UI displays.
 */

/**
 * Groups raw extraction blocks by their page number for natural presentation.
 * @param {Array} blocks Sequential list of extracted structural blocks
 */
export function groupBlocksByPage(blocks) {
  if (!blocks || !Array.isArray(blocks)) return {};
  return blocks.reduce((acc, block) => {
    const pageNum = block.pageNumber || 1;
    if (!acc[pageNum]) {
      acc[pageNum] = [];
    }
    acc[pageNum].push(block);
    return acc;
  }, {});
}

/**
 * Calculates statistical metrics of the extracted blocks for aggregate dashboards.
 * @param {Array} blocks
 */
export function computeLayoutAnalytics(blocks) {
  if (!blocks || !Array.isArray(blocks)) return { totals: {}, density: 0 };
  
  const counts = {
    heading: 0,
    text: 0,
    table: 0,
    image: 0,
    list: 0,
    totalBlocks: blocks.length
  };

  let totalChars = 0;
  blocks.forEach(b => {
    if (counts[b.type] !== undefined) {
      counts[b.type]++;
    }
    totalChars += (b.content || "").length;
  });

  return {
    totals: counts,
    totalCharacters: totalChars,
    averageBlockSize: blocks.length ? Math.round(totalChars / blocks.length) : 0
  };
}

/**
 * Calculates statistical metrics for of chunks for optimization diagnostics.
 * @param {Array} chunks
 */
export function computeChunkAnalytics(chunks) {
  if (!chunks || !Array.isArray(chunks)) return { totals: 0, sizes: [] };

  const count = chunks.length;
  let totalChars = 0;
  let minSize = count ? Infinity : 0;
  let maxSize = 0;
  let tablesUsedCount = 0;
  let imagesUsedCount = 0;

  chunks.forEach(c => {
    const len = c.charCount || (c.content || "").length;
    totalChars += len;
    if (len < minSize) minSize = len;
    if (len > maxSize) maxSize = len;
    if (c.metadata?.hasTable) tablesUsedCount++;
    if (c.metadata?.hasImage) imagesUsedCount++;
  });

  return {
    chunkCount: count,
    totalCharacters: totalChars,
    avgChunkSize: count ? Math.round(totalChars / count) : 0,
    minSize: minSize === Infinity ? 0 : minSize,
    maxSize,
    diversityTablePercentage: count ? Math.round((tablesUsedCount / count) * 100) : 0,
    diversityImagePercentage: count ? Math.round((imagesUsedCount / count) * 100) : 0,
  };
}
