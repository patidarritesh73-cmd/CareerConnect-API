
import mongoose from "mongoose";

const candidateSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Candidate name is required"],
      trim: true,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Please enter a valid email address",
      ],
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      unique: true,
      sparse: true,
      select: false,
    },
       
    phone: {
      type: String,
      trim: true,
    },
    
    location: {
      type: String,
      required: [true, "Location is required"],
      trim: true,
    },

    experience: {
      type: Number,
      required: true,
      min: [0, "Experience cannot be negative"],
      default: 0,
    },

    skills: {
      type: [String],
      default: [],
    },

    status: {
      type: String,
      enum: ["Applied", "Shortlisted", "Interview", "Hired", "Rejected"],
      default: "Applied",
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: function (doc, ret) {
        delete ret.userId;
        delete ret.__v;
        return ret;
      },
    },
  }
);

const Candidate = mongoose.model("Candidate", candidateSchema);

export default Candidate;
