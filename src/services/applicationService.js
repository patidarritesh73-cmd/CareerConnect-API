
import Application from "../models/Application.js";
import Job from "../models/Job.js";

async function getApplicationFilter(user) {
  if (user?.role === "admin") {
    return {};
  }

  if (user?.role !== "recruiter" || !user.id) {
    return { jobId: { $in: [] } };
  }

  const ownedJobIds = await Job.distinct("_id", { createdBy: user.id });
  return { jobId: { $in: ownedJobIds } };
}

// GET: All applications
export async function getAllApplications(user) {
  const filter = await getApplicationFilter(user);

  return await Application.find(filter)
    .populate("candidateId", "name email phone location")
    .populate("jobId", "title location employmentType status")
    .sort({ createdAt: -1 });
}

// GET: Single application
export async function getApplicationById(id, user) {
  const filter = await getApplicationFilter(user);

  return await Application.findOne({ _id: id, ...filter })
    .populate("candidateId", "name email phone location")
    .populate("jobId", "title location employmentType status");
}

// POST: Create application
export async function createApplication(applicationData) {
  return await Application.create(applicationData);
}

// PATCH/PUT: Update application
export async function updateApplication(id, updatedData, user) {
  const filter = await getApplicationFilter(user);

  return await Application.findOneAndUpdate(
    { _id: id, ...filter },
    updatedData,
    {
      new: true,
      runValidators: true,
    }
  )
    .populate("candidateId", "name email phone location")
    .populate("jobId", "title location employmentType status");
}

// DELETE: Delete application
export async function deleteApplication(id, user) {
  const filter = await getApplicationFilter(user);

  return await Application.findOneAndDelete({ _id: id, ...filter });
}
