
import express from "express";

import {
  createCompany,
  getCompanies,
  getCompany,
  updateCompany,
  deleteCompany,
} from "../controllers/companyController.js";
import {
  authenticate,
  authorize,
} from "../middleware/authMiddleware.js";

const router = express.Router();
const recruitersOnly = [authenticate, authorize("recruiter", "admin")];

// POST: Create company
router.post("/", ...recruitersOnly, createCompany);

// GET: All companies
router.get("/", getCompanies);

// GET: Single company
router.get("/:id", getCompany);

// PATCH: Update company
router.patch("/:id", ...recruitersOnly, updateCompany);

// DELETE: Delete company
router.delete("/:id", ...recruitersOnly, deleteCompany);

export default router;
