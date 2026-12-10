
import express from "express";

import {
  getApplications,
  getApplication,
  getMyApplications,
  submitCandidateApplication,
  updateExistingApplication,
  patchApplication,
  removeApplication,
} from "../controllers/applicationController.js";
import {
  authenticate,
  authorize,
} from "../middleware/authMiddleware.js";
const router = express.Router();

router.post(
  "/",
  authenticate,
  authorize("candidate"),
  submitCandidateApplication
);

router.get(
  "/mine",
  authenticate,
  authorize("candidate"),
  getMyApplications
);

// Recruiter/Admin: View applications
router.get(
  "/",
  authenticate,
  authorize("recruiter", "admin"),
  getApplications
);

router.get(
  "/:id",
  authenticate,
  authorize("recruiter", "admin"),
  getApplication
);

// Recruiter/Admin: Manage applications
router.put(
  "/:id",
  authenticate,
  authorize("recruiter", "admin"),
  updateExistingApplication
);

router.patch(
  "/:id",
  authenticate,
  authorize("recruiter", "admin"),
  patchApplication
);

router.delete(
  "/:id",
  authenticate,
  authorize("recruiter", "admin"),
  removeApplication
);
export default router;
