
import express from "express";

import {
  getJobs,
  getJob,
  createNewJob,
  updateExistingJob,
  patchJob,
  removeJob,
} from "../controllers/jobController.js";
import {
  authenticate,
  authorize,
} from "../middleware/authMiddleware.js";
const router = express.Router();

// GET: All jobs
router.get("/", getJobs);

// GET: Single job
router.get("/:id", getJob);

// POST: Create job
router.post(
  "/",
  authenticate,
  authorize("recruiter", "admin"),
  createNewJob
);

// PUT: Update job
router.put(
  "/:id",
  authenticate,
  authorize("recruiter", "admin"),
  updateExistingJob
);

router.patch(
  "/:id",
  authenticate,
  authorize("recruiter", "admin"),
  patchJob
);

// DELETE: Delete job
router.delete(
  "/:id",
  authenticate,
  authorize("recruiter", "admin"),
  removeJob
);

export default router;
