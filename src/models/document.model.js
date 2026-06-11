import fs from "fs/promises";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "server", "data");
const FILE_PATH = path.join(DATA_DIR, "documents.json");

/**
 * Low DB-style File-based Storage engine for persistent backend document tracking.
 */
export class DocumentModel {
  static async ensureFileExists() {
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      try {
        await fs.access(FILE_PATH);
      } catch {
        // Create initial empty structure
        await fs.writeFile(FILE_PATH, JSON.stringify([], null, 2), "utf-8");
      }
    } catch (err) {
      console.error("Failed to ensure document data repository exists:", err);
    }
  }

  /**
   * Retrieves all document records from file.
   */
  static async findAll() {
    await this.ensureFileExists();
    try {
      const data = await fs.readFile(FILE_PATH, "utf-8");
      return JSON.parse(data);
    } catch {
      return [];
    }
  }

  /**
   * Finds a document by its ID.
   */
  static async findById(id) {
    const docs = await this.findAll();
    return docs.find((doc) => doc.id === id) || null;
  }

  /**
   * Saves a new document or updates an existing one.
   */
  static async save(doc) {
    const docs = await this.findAll();
    const index = docs.findIndex((d) => d.id === doc.id);

    if (index >= 0) {
      docs[index] = { ...docs[index], ...doc };
    } else {
      docs.push(doc);
    }

    await this.ensureFileExists();
    await fs.writeFile(FILE_PATH, JSON.stringify(docs, null, 2), "utf-8");
    return doc;
  }

  /**
   * Deletes a document record by ID.
   */
  static async delete(id) {
    const docs = await this.findAll();
    const filteredDocs = docs.filter((d) => d.id !== id);

    if (docs.length === filteredDocs.length) {
      return false; // Not found
    }

    await this.ensureFileExists();
    await fs.writeFile(FILE_PATH, JSON.stringify(filteredDocs, null, 2), "utf-8");
    return true;
  }
}
