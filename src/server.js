
import dotenv from "dotenv";

dotenv.config();

import connectDB from "./config/db.js";

const { default: app } = await import("./app.js");

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  if (!process.env.JWT_SECRET?.trim()) {
    throw new Error("JWT_SECRET must be configured before starting the API");
  }

  await connectDB();

  app.listen(PORT, () => {
    console.log(`CareerConnect Express API running on port ${PORT}`);
  });
};

startServer().catch((error) => {
  console.error("Server startup failed:", error.message);
  process.exitCode = 1;
});

