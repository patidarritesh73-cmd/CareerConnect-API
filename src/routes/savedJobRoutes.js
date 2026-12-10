import express from "express";
import {
  authenticate,
  authorize,
} from "../middleware/authMiddleware.js";
import {
  listSavedJobs,
  createSavedJob,
  deleteSavedJob,
} from "../controllers/savedJobController.js";

const router = express.Router();
router.use(authenticate, authorize("candidate"));
router.get("/", listSavedJobs);
router.post("/", createSavedJob);
router.delete("/:jobId", deleteSavedJob);

export default router;
