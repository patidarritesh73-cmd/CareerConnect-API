
import mongoose from "mongoose";

const jobSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Job title is required"],
      trim: true,
    },

    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      required: [true, "Company reference is required"],
    },
        createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    location: {
      type: String,
      required: [true, "Job location is required"],
      trim: true,
    },
    description: {
  type: String,
  required: [true, "Job description is required"],
  trim: true,
},

    employmentType: {
      type: String,
      enum: ["Full-time", "Part-time", "Internship", "Contract", "Freelance"],
      required: [true, "Employment type is required"],
    },

    experienceMin: {
      type: Number,
      required: true,
      min: 0,
    },

    experienceMax: {
      type: Number,
      required: true,
      min: 0,
      validate: {
  validator: function (value) {
    if (typeof this.getUpdate === "function") {
      const update = this.getUpdate() || {};

      const minimumExperience =
        update.experienceMin ?? update.$set?.experienceMin;

      if (minimumExperience === undefined) {
        return true;
      }

      return value >= Number(minimumExperience);
    }

    return value >= this.experienceMin;
  },
  message:
    "Maximum experience must be greater than or equal to minimum experience",
},
    },

    salaryMin: {
      type: Number,
      min: 0,
      default: 0,
    },

    salaryMax: {
      type: Number,
      min: 0,
      default: 0,
    },

    skills: {
      type: [String],
      default: [],
    },

    status: {
      type: String,
      enum: ["Open", "Closed"],
      default: "Open",
    },
  },
  {
    timestamps: true,
  }
);

const Job = mongoose.model("Job", jobSchema);

export default Job;
