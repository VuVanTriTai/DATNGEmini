import { Router } from "express";
import { DisplayController } from "../controllers/display.controller.js";

const router = Router();

/**
 * Route mapping for displaying visual hierarchical layouts and chunk optimization diagnostics.
 */

// Serves visual extraction blocks partitioned by page index alongside element counts
router.get(
  "/documents/:docId/display/layout",
  DisplayController.getLayoutView
);

// Serves compiled chunks alongside overlap boundaries and density metrics
router.get(
  "/documents/:docId/display/chunks",
  DisplayController.getChunksView
);

export default router;
