

import mongoose from "mongoose";
import Company from "../models/Company.js";
import Job from "../models/Job.js";

const allowedJobUpdateFields = new Set([
  "title",
  "companyId",
  "location",
  "description",
  "employmentType",
  "experienceMin",
  "experienceMax",
  "salaryMin",
  "salaryMax",
  "skills",
  "status",
]);

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function invalidInput(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

async function validateCompanyReference(companyId) {
  if (!mongoose.isValidObjectId(companyId)) {
    throw invalidInput("Invalid company ID");
  }

  if (!(await Company.exists({ _id: companyId }))) {
    throw invalidInput("Company not found");
  }
}

function validateRanges(jobData) {
  const ranges = [
    ["experienceMin", "experienceMax", "experience"],
    ["salaryMin", "salaryMax", "salary"],
  ];

  for (const [minimumField, maximumField, label] of ranges) {
    const defaultValue = label === "salary" ? 0 : undefined;
    const minimumValue = jobData[minimumField];
    const maximumValue = jobData[maximumField];
    const minimum =
      minimumValue === undefined && defaultValue !== undefined
        ? defaultValue
        : minimumValue === null ||
            (typeof minimumValue === "string" && !minimumValue.trim())
          ? Number.NaN
          : Number(minimumValue);
    const maximum =
      maximumValue === undefined && defaultValue !== undefined
        ? defaultValue
        : maximumValue === null ||
            (typeof maximumValue === "string" && !maximumValue.trim())
          ? Number.NaN
          : Number(maximumValue);

    if (
      !Number.isFinite(minimum) ||
      !Number.isFinite(maximum) ||
      minimum < 0 ||
      maximum < minimum
    ) {
      throw invalidInput(`Please provide a valid ${label} range`);
    }
  }
}

function validateJobUpdateData(updatedData) {
  if (
    !updatedData ||
    typeof updatedData !== "object" ||
    Array.isArray(updatedData) ||
    Object.keys(updatedData).length === 0
  ) {
    throw invalidInput("Update data is required");
  }

  for (const [field, value] of Object.entries(updatedData)) {
    if (field.startsWith("$") || !allowedJobUpdateFields.has(field)) {
      throw invalidInput("Update contains unsupported fields");
    }

    if (field === "skills") {
      if (
        !Array.isArray(value) ||
        value.some((skill) => typeof skill !== "string")
      ) {
        throw invalidInput("Skills must be an array of strings");
      }

      continue;
    }

    if (
      value !== null &&
      typeof value === "object" &&
      !(field === "companyId" && value instanceof mongoose.Types.ObjectId)
    ) {
      throw invalidInput("Nested update values are not supported");
    }
  }

  return { ...updatedData };
}

export async function getAllJobs(query = {}) {
  const {
    search,
    location,
    employmentType,
    status,
    companyId,
    experienceMin,
    experienceMax,
    salaryMin,
    salaryMax,
    sortBy = "createdAt",
    order = "desc",
  } = query;
  const currentPage = Math.max(1, Math.floor(Number(query.page) || 1));
  const currentLimit = Math.min(
    100,
    Math.max(1, Math.floor(Number(query.limit) || 10))
  );
  const filter = {};

  if (search) {
    const searchRegex = new RegExp(escapeRegex(String(search).trim()), "i");
    const matchingCompanies = await Company.find({ name: searchRegex })
      .select("_id")
      .lean();

    filter.$or = [
      { title: searchRegex },
      { companyId: { $in: matchingCompanies.map((company) => company._id) } },
    ];
  }

  if (location) {
    filter.location = new RegExp(escapeRegex(String(location).trim()), "i");
  }

  if (employmentType) {
    filter.employmentType = new RegExp(
      `^${escapeRegex(String(employmentType))}$`,
      "i"
    );
  }

  if (status) {
    filter.status = new RegExp(`^${escapeRegex(String(status))}$`, "i");
  }

  if (companyId) {
    if (!mongoose.isValidObjectId(companyId)) {
      throw invalidInput("Invalid company ID");
    }

    filter.companyId = companyId;
  }

  const numericFilters = [
    ["experienceMin", experienceMin],
    ["experienceMax", experienceMax],
    ["salaryMin", salaryMin],
    ["salaryMax", salaryMax],
  ];

  for (const [field, value] of numericFilters) {
    if (value === undefined || value === "") {
      continue;
    }

    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0) {
      throw invalidInput(`${field} must be a non-negative number`);
    }
  }

  if (experienceMin !== undefined && experienceMin !== "") {
    filter.experienceMax = { $gte: Number(experienceMin) };
  }

  if (experienceMax !== undefined && experienceMax !== "") {
    filter.experienceMin = { $lte: Number(experienceMax) };
  }

  if (salaryMin !== undefined && salaryMin !== "") {
    filter.salaryMax = { $gte: Number(salaryMin) };
  }

  if (salaryMax !== undefined && salaryMax !== "") {
    filter.salaryMin = { $lte: Number(salaryMax) };
  }

  const allowedSortFields = [
    "createdAt",
    "title",
    "location",
    "salaryMin",
    "salaryMax",
  ];
  const safeSortBy = allowedSortFields.includes(sortBy)
    ? sortBy
    : "createdAt";
  const safeOrder = order === "asc" ? 1 : -1;
  const [total, jobs] = await Promise.all([
    Job.countDocuments(filter),
    Job.find(filter)
      .populate("companyId", "name industry location")
      .sort({ [safeSortBy]: safeOrder })
      .skip((currentPage - 1) * currentLimit)
      .limit(currentLimit),
  ]);

  return {
    jobs,
    total,
    page: currentPage,
    limit: currentLimit,
    totalPages: Math.ceil(total / currentLimit),
  };
}

// GET: Single job
export async function getJobById(id) {
  return await Job.findById(id)
    .populate("companyId", "name industry location");
}

// POST: Create job
export async function createJob(jobData, userId) {
  validateRanges(jobData);
  await validateCompanyReference(jobData.companyId);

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
  const safeData = validateJobUpdateData(updatedData);
  const job = await Job.findOne(filter);

  if (!job) {
    return null;
  }

  const updatedJob = new Job({
    ...job.toObject(),
    ...safeData,
  });
  await updatedJob.validate();
  validateRanges(updatedJob);
  await validateCompanyReference(updatedJob.companyId);

  return await Job.findOneAndUpdate(
    filter,
    safeData,
    {
      returnDocument: "after",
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
