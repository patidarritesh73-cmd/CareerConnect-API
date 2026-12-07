
import User from "../models/User.js";
import jwt from "jsonwebtoken";

// Register a new candidate account
export async function registerUser(req, res, next) {
  try {
    const { name, email, password } = req.body || {};

    // Check required fields
    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required",
      });
    }

    // Basic password length check
    if (typeof password !== "string" || password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters",
      });
    }

    // Public registration always creates a candidate.
    // Never accept role from request body.
    const user = await User.create({
      name,
      email,
      password,
    });

    return res.status(201).json({
      success: true,
      message: "Registration successful",
      data: user,
    });
  } catch (error) {
    next(error);
  }
}

// Login existing user
export async function loginUser(req, res, next) {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const user = await User.findOne({
      email: email.toLowerCase().trim(),
    }).select("+password");

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not configured");
    }
   
    console.error("JWT login diagnostic:", {
  secretConfigured: Boolean(process.env.JWT_SECRET),
  secretLength: process.env.JWT_SECRET?.length,
  expiresIn: process.env.JWT_EXPIRES_IN || "1h",
});

    const token = jwt.sign(
          {
        id: user._id.toString(),
        role: user.role,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || "1h",
      }
    );

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      data: user,
    });
  } catch (error) {
    next(error);
  }
}
// Get currently authenticated user's details
export async function getCurrentUser(req, res) {
  return res.status(200).json({
    success: true,
    data: req.user,
  });
}
