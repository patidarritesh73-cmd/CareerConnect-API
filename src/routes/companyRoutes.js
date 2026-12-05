
import express from "express";

import {
  createCompany,
  getCompanies,
  getCompany,
  updateCompany,
  deleteCompany,
} from "../controllers/companyController.js";

const router = express.Router();

// POST: Create company
router.post("/", createCompany);

// GET: All companies
router.get("/", getCompanies);

// GET: Single company
router.get("/:id", getCompany);

// PATCH: Update company
router.patch("/:id", updateCompany);

// DELETE: Delete company
router.delete("/:id", deleteCompany);

export default router;
