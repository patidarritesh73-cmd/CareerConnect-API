
export function errorMiddleware(err, req, res, next) {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || "Something went wrong";

  // Duplicate email error
  if (err.code === 11000) {
    statusCode = 409;
    message = "Email already exists";
  }

  // Mongoose validation error
  else if (err.name === "ValidationError") {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((error) => error.message)
      .join(", ");
  }

  // Invalid ObjectId cast error
  else if (err.name === "CastError") {
    statusCode = 400;
    message = "Invalid ID format";
  }

  console.error("API ERROR:", {
    method: req.method,
    path: req.path,
    name: err.name || "Error",
    statusCode,
  });

  return res.status(statusCode).json({
    success: false,
    message:
      statusCode === 500
        ? "Internal Server Error"
        : message,
  });
}
