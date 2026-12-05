

import Job from "../models/Job.js";

// GET: All jobs
export async function getAllJobs() {
  return await Job.find()
    .populate("companyId", "name industry location")
    .sort({ createdAt: -1 });
}

// GET: Single job
export async function getJobById(id) {
  return await Job.findById(id)
    .populate("companyId", "name industry location");
}

// POST: Create job
export async function createJob(jobData, userId) {
  return await Job.create({
    ...jobData,
    createdBy: userId,
  });
}

// PUT/PATCH: Update job with ownership check
export async function updateJob(id, updatedData, userId, isAdmin) {
  const filter = isAdmin
    ? { _id: id }
    : { _id: id, createdBy: userId };

  // Recruiter cannot change job ownership
  const { createdBy, _id, ...safeData } = updatedData;

  return await Job.findOneAndUpdate(
    filter,
    safeData,
    {
      new: true,
      runValidators: true,
    }
  ).populate("companyId", "name industry location");
}

// DELETE: Delete job with ownership check
export async function deleteJob(id, userId, isAdmin) {
  const filter = isAdmin
    ? { _id: id }
    : { _id: id, createdBy: userId };

  return await Job.findOneAndDelete(filter);
}
