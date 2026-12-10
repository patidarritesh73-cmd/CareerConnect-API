import express from "express";
import {
  authenticate,
  authorize,
} from "../middleware/authMiddleware.js";
import { getDashboard } from "../controllers/dashboardController.js";

const router = express.Router();
router.get("/", authenticate, authorize("recruiter", "admin"), getDashboard);

export default router;
