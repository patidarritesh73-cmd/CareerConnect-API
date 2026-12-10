import mongoose from "mongoose";

const savedJobSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      select: false,
    },
    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Job",
      required: true,
    },
  },
  { timestamps: true }
);

savedJobSchema.index({ userId: 1, jobId: 1 }, { unique: true });

savedJobSchema.set("toJSON", {
  transform: function (doc, ret) {
    delete ret.userId;
    delete ret.__v;
    return ret;
  },
});

const SavedJob = mongoose.model("SavedJob", savedJobSchema);

export default SavedJob;
