
import Application from "../models/Application.js";

// GET: All applications
export async function getAllApplications() {
  return await Application.find()
    .populate("candidateId", "name email phone location")
    .populate("jobId", "title location employmentType status")
    .sort({ createdAt: -1 });
}

// GET: Single application
export async function getApplicationById(id) {
  return await Application.findById(id)
    .populate("candidateId", "name email phone location")
    .populate("jobId", "title location employmentType status");
}

// POST: Create application
export async function createApplication(applicationData) {
  return await Application.create(applicationData);
}

// PATCH/PUT: Update application
export async function updateApplication(id, updatedData) {
  return await Application.findByIdAndUpdate(id, updatedData, {
    new: true,
    runValidators: true,
  })
    .populate("candidateId", "name email phone location")
    .populate("jobId", "title location employmentType status");
}

// DELETE: Delete application
export async function deleteApplication(id) {
  return await Application.findByIdAndDelete(id);
}
