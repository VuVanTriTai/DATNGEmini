import fs from "fs/promises";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "server", "data");
const EXTRACTION_FILE = path.join(DATA_DIR, "extractions.json");
const CHUNKS_FILE = path.join(DATA_DIR, "chunks.json");

export class ExtractionModel {
  static async ensureDirectoryAndFile() {
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      try {
        await fs.access(EXTRACTION_FILE);
      } catch {
        await fs.writeFile(EXTRACTION_FILE, JSON.stringify([], null, 2), "utf-8");
      }
    } catch (err) {
      console.error("Failed to ensure ExtractionModel schema path:", err);
    }
  }

  /**
   * Retrieves all document layout extractions.
   */
  static async findAll() {
    await this.ensureDirectoryAndFile();
    try {
      const data = await fs.readFile(EXTRACTION_FILE, "utf-8");
      return JSON.parse(data);
    } catch {
      return [];
    }
  }

  /**
   * Finds the extracted blocks of a given document.
   */
  static async findByDocId(docId) {
    const list = await this.findAll();
    return list.find((item) => item.docId === docId) || null;
  }

  /**
   * Persists / saves an extraction structure.
   */
  static async save(entity) {
    const list = await this.findAll();
    const index = list.findIndex((item) => item.docId === entity.docId);

    if (index >= 0) {
      list[index] = entity;
    } else {
      list.push(entity);
    }

    await this.ensureDirectoryAndFile();
    await fs.writeFile(EXTRACTION_FILE, JSON.stringify(list, null, 2), "utf-8");
    return entity;
  }

  /**
   * Removes / deletes layout extraction data.
   */
  static async delete(docId) {
    const list = await this.findAll();
    const filtered = list.filter((item) => item.docId !== docId);

    if (list.length === filtered.length) return false;

    await this.ensureDirectoryAndFile();
    await fs.writeFile(EXTRACTION_FILE, JSON.stringify(filtered, null, 2), "utf-8");
    return true;
  }
}

export class ChunkModel {
  static async ensureDirectoryAndFile() {
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      try {
        await fs.access(CHUNKS_FILE);
      } catch {
        await fs.writeFile(CHUNKS_FILE, JSON.stringify([], null, 2), "utf-8");
      }
    } catch (err) {
      console.error("Failed to ensure ChunkModel schema path:", err);
    }
  }

  /**
   * Fetches all registered segments inside storage.
   */
  static async findAll() {
    await this.ensureDirectoryAndFile();
    try {
      const data = await fs.readFile(CHUNKS_FILE, "utf-8");
      return JSON.parse(data);
    } catch {
      return [];
    }
  }

  /**
   * Retrieves chunks created specifically for a given document.
   */
  static async findByDocId(docId) {
    const list = await this.findAll();
    return list.filter((chunk) => chunk.docId === docId);
  }

  /**
   * Persists a set of chunks for a document, deleting any existing chunks under the same doc ID.
   */
  static async saveChunks(docId, chunks) {
    const allChunks = await this.findAll();
    // Flush out historic chunks of this document to overwrite cleanly
    const filtered = allChunks.filter((c) => c.docId !== docId);
    
    filtered.push(...chunks);

    await this.ensureDirectoryAndFile();
    await fs.writeFile(CHUNKS_FILE, JSON.stringify(filtered, null, 2), "utf-8");
    return chunks;
  }

  /**
   * Cleans up chunks associated to a deleted document.
   */
  static async deleteByDocId(docId) {
    const allChunks = await this.findAll();
    const filtered = allChunks.filter((c) => c.docId !== docId);

    if (allChunks.length === filtered.length) return false;

    await this.ensureDirectoryAndFile();
    await fs.writeFile(CHUNKS_FILE, JSON.stringify(filtered, null, 2), "utf-8");
    return true;
  }
}
