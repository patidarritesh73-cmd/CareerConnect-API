
import express from "express";
import {
  registerUser,
  loginUser,
  getCurrentUser,
} from "../controllers/authController.js";
import rateLimit from "express-rate-limit";
import { authenticate } from "../middleware/authMiddleware.js";
const router = express.Router();

// Limit repeated registration attempts
const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many registration attempts. Please try again later.",
  },
});

// Limit repeated login attempts
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Please try again later.",
  },
});

// POST: Register new user
router.post("/register", registerLimiter, registerUser);
// POST: Login existing user
router.post("/login", loginLimiter, loginUser);
// GET: Currently logged-in user
router.get("/me", authenticate, getCurrentUser);
export default router;
