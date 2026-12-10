
import mongoose from "mongoose";
import Application from "../models/Application.js";
import Candidate from "../models/Candidate.js";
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
function escapedSearch(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function invalidInput(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

export async function getAllApplications(user, query = {}) {
  const accessFilter = await getApplicationFilter(user);
  const filters = [accessFilter];
  const page = Math.max(1, Math.floor(Number(query.page) || 1));
  const limit = Math.min(
    100,
    Math.max(1, Math.floor(Number(query.limit) || 25))
  );
  const allowedStatuses = [
    "Applied",
    "Shortlisted",
    "Interview",
    "Hired",
    "Rejected",
  ];

  if (query.status) {
    if (!allowedStatuses.includes(query.status)) {
      throw invalidInput("Invalid application status");
    }
    filters.push({ status: query.status });
  }

  if (query.jobId) {
    if (!mongoose.isValidObjectId(query.jobId)) {
      throw invalidInput("Invalid job ID");
    }
    filters.push({ jobId: query.jobId });
  }

  if (typeof query.search === "string" && query.search.trim()) {
    if (query.search.trim().length > 100) {
      throw invalidInput("Search must be 100 characters or fewer");
    }

    const searchRegex = new RegExp(escapedSearch(query.search.trim()), "i");
    const candidates = await Candidate.find({
      $or: [{ name: searchRegex }, { email: searchRegex }],
    })
      .select("_id")
      .limit(1000)
      .lean();
    filters.push({
      candidateId: { $in: candidates.map((candidate) => candidate._id) },
    });
  }

  const filter = filters.length === 1 ? filters[0] : { $and: filters };
  const [total, applications] = await Promise.all([
    Application.countDocuments(filter),
    Application.find(filter)
      .populate("candidateId", "name email phone location")
      .populate({
        path: "jobId",
        select: "title location employmentType status companyId",
        populate: { path: "companyId", select: "name" },
      })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
  ]);

  return {
    applications,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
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

function applicationConflict(message) {
  const error = new Error(message);
  error.statusCode = 409;
  return error;
}

export async function submitCandidateApplication({
  candidateId,
  jobId,
  applicantUserId,
}) {
  const existingApplication = await Application.exists({
    candidateId,
    jobId,
  });

  if (existingApplication) {
    throw applicationConflict("You have already applied for this job.");
  }

  try {
    return await Application.create({
      candidateId,
      jobId,
      applicantUserId,
    });
  } catch (error) {
    if (error.code === 11000) {
      throw applicationConflict("You have already applied for this job.");
    }

    throw error;
  }
}

export async function getCandidateApplications(userId, query = {}) {
  const page = Math.max(1, Math.floor(Number(query.page) || 1));
  const limit = Math.min(
    100,
    Math.max(1, Math.floor(Number(query.limit) || 10))
  );
  const filter = { applicantUserId: userId };
  const [total, applications, groupedStatuses] = await Promise.all([
    Application.countDocuments(filter),
    Application.find(filter)
      .populate("candidateId", "name email phone location experience skills")
      .populate({
        path: "jobId",
        select:
          "title location employmentType salaryMin salaryMax status companyId",
        populate: { path: "companyId", select: "name" },
      })
      .sort({ appliedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Application.aggregate([
      { $match: filter },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);

  const statusCounts = Object.fromEntries(
    ["Applied", "Shortlisted", "Interview", "Hired", "Rejected"].map(
      (status) => [status, 0]
    )
  );
  for (const item of groupedStatuses) {
    if (Object.prototype.hasOwnProperty.call(statusCounts, item._id)) {
      statusCounts[item._id] = item.count;
    }
  }

  return {
    applications,
    total,
    statusCounts,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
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
