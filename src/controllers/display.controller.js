import { DisplayService } from "../services/display.service.js";

export class DisplayController {
  /**
   * HTTP Handler to fetch document visual layouts grouped by page index.
   */
  static async getLayoutView(req, res) {
    try {
      const { docId } = req.params;
      if (!docId) {
        return res.status(400).json({ error: "Missing document parameter 'docId'." });
      }

      console.log(`[DisplayController] Generating layout view for Document: ${docId}`);
      const layoutDisplay = await DisplayService.getLayoutDisplay(docId);
      
      return res.status(200).json(layoutDisplay);
    } catch (error) {
      console.error("Error in DisplayController.getLayoutView:", error);
      return res.status(500).json({
        error: "Failed to generate layout preview view.",
        message: error.message || error,
      });
    }
  }

  /**
   * HTTP Handler to fetch document partition chunks alongside advanced diagnostic statistics.
   */
  static async getChunksView(req, res) {
    try {
      const { docId } = req.params;
      if (!docId) {
        return res.status(400).json({ error: "Missing document parameter 'docId'." });
      }

      console.log(`[DisplayController] Generating chunk stats view for Document: ${docId}`);
      const chunksDisplay = await DisplayService.getChunksDisplay(docId);

      return res.status(200).json(chunksDisplay);
    } catch (error) {
      console.error("Error in DisplayController.getChunksView:", error);
      return res.status(500).json({
        error: "Failed to generate chunk diagnostic view.",
        message: error.message || error,
      });
    }
  }
}
