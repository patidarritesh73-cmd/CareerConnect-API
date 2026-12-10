
import mongoose from "mongoose";

const applicationSchema = new mongoose.Schema(
  {
    candidateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Candidate",
      required: [true, "Candidate reference is required"],
    },

    applicantUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      select: false,
    },

    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Job",
      required: [true, "Job reference is required"],
    },

    status: {
      type: String,
      enum: ["Applied", "Shortlisted", "Interview", "Hired", "Rejected"],
      default: "Applied",
    },

    appliedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: function (doc, ret) {
        delete ret.applicantUserId;
        delete ret.__v;
        return ret;
      },
    },
  }
);

applicationSchema.index(
  { applicantUserId: 1, jobId: 1 },
  {
    unique: true,
    partialFilterExpression: { applicantUserId: { $exists: true } },
  }
);

const Application = mongoose.model("Application", applicationSchema);

export default Application;
