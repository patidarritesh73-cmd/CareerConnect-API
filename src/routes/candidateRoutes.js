
import express from "express";
import {
  getCandidates,
  getCandidate,
  createNewCandidate,
  updateExistingCandidate,
  patchCandidate,
  removeCandidate,
  getMyCandidateProfile,
  saveMyCandidateProfile,
} from "../controllers/candidateController.js";
import {
  authenticate,
  authorize,
} from "../middleware/authMiddleware.js";

const router = express.Router();

router.get(
  "/me",
  authenticate,
  authorize("candidate"),
  getMyCandidateProfile
);
router.put(
  "/me",
  authenticate,
  authorize("candidate"),
  saveMyCandidateProfile
);

// Recruiter/Admin: create a candidate record
router.post("/", authenticate, authorize("recruiter", "admin"), createNewCandidate);

// Recruiter/Admin: view candidate records
router.get("/", authenticate, authorize("recruiter", "admin"), getCandidates);
router.get("/:id", authenticate, authorize("recruiter", "admin"), getCandidate);

// Recruiter/Admin: manage candidate records
router.put("/:id", authenticate, authorize("recruiter", "admin"), updateExistingCandidate);
router.patch("/:id", authenticate, authorize("recruiter", "admin"), patchCandidate);
router.delete("/:id", authenticate, authorize("recruiter", "admin"), removeCandidate);

export default router;
