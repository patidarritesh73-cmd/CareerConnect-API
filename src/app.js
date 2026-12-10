
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { requestLogger } from "./middleware/logger.js";
import { errorMiddleware } from "./middleware/errorMiddleware.js";

import jobRoutes from "./routes/jobRoutes.js";
import candidateRoutes from "./routes/candidateRoutes.js";
import companyRoutes from "./routes/companyRoutes.js";
import applicationRoutes from "./routes/applicationRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import savedJobRoutes from "./routes/savedJobRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import { rateLimit } from "express-rate-limit";
const app = express();

app.set("trust proxy", 1);

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please try again later.",
  },
});

// Middleware
app.use(helmet());
const allowedOrigins = [
  "http://localhost:5173",
  "https://career-route-frontend.vercel.app",
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(null, false);
    },
  })
);
app.use(express.json({ limit: "1mb" }));
app.use("/api", apiLimiter);
app.use(requestLogger);

// API Routes
app.use("/api/jobs", jobRoutes);
app.use("/api/candidates", candidateRoutes);
app.use("/api/companies", companyRoutes);
app.use("/api/applications", applicationRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/saved-jobs", savedJobRoutes);
app.use("/api/dashboard", dashboardRoutes);
// Test route
app.get("/api/status", (req, res) => {
  res.status(200).json({
    success: true,
    service: "CareerConnect API",
    status: "running",
    framework: "Express.js",
    environment: process.env.NODE_ENV || "development",
  });
});

// 404 Not Found Middleware
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// Centralized Error Middleware
app.use(errorMiddleware);

export default app;
