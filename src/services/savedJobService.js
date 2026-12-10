import Job from "../models/Job.js";
import SavedJob from "../models/SavedJob.js";

function conflict(message) {
  const error = new Error(message);
  error.statusCode = 409;
  return error;
}

export async function getSavedJobs(userId) {
  const savedJobs = await SavedJob.find({ userId })
    .sort({ createdAt: -1 })
    .lean();
  const jobIds = savedJobs.map((savedJob) => savedJob.jobId);
  const jobs = await Job.find({ _id: { $in: jobIds } })
    .select(
      "title companyId location employmentType experienceMin experienceMax salaryMin salaryMax status"
    )
    .populate("companyId", "name industry")
    .lean();
  const jobsById = new Map(jobs.map((job) => [String(job._id), job]));

  return savedJobs.map((savedJob) => ({
    ...savedJob,
    job: jobsById.get(String(savedJob.jobId)) || null,
  }));
}

export async function saveJob(userId, jobId) {
  if (!(await Job.exists({ _id: jobId }))) {
    const error = new Error("Job not found");
    error.statusCode = 404;
    throw error;
  }

  try {
    return await SavedJob.create({ userId, jobId });
  } catch (error) {
    if (error.code === 11000) {
      throw conflict("Job is already saved.");
    }

    throw error;
  }
}

export async function removeSavedJob(userId, jobId) {
  return await SavedJob.findOneAndDelete({ userId, jobId });
}
