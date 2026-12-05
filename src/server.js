
import dotenv from "dotenv";

dotenv.config();

import connectDB from "./config/db.js";

const { default: app } = await import("./app.js");

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  app.listen(PORT, () => {
    console.log(`CareerConnect Express API running on port ${PORT}`);
  });
};

startServer();

