

import Application from "../models/Application.js";
import Candidate from "../models/Candidate.js";
import Job from "../models/Job.js";

const allowedCandidateUpdateFields = new Set([
  "name",
  "email",
  "phone",
  "location",
  "experience",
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

function combineFilters(filters) {
  const nonEmptyFilters = filters.filter(
    (filter) => Object.keys(filter).length > 0
  );

  if (nonEmptyFilters.length === 0) {
    return {};
  }

  if (nonEmptyFilters.length === 1) {
    return nonEmptyFilters[0];
  }

  return { $and: nonEmptyFilters };
}

export async function getCandidateAccessFilter(user) {
  if (user?.role === "admin") {
    return {};
  }

  if (user?.role !== "recruiter" || !user.id) {
    return { _id: { $in: [] } };
  }

  const ownedJobIds = await Job.distinct("_id", { createdBy: user.id });
  const applicationCandidateIds =
    ownedJobIds.length > 0
      ? await Application.distinct("candidateId", {
          jobId: { $in: ownedJobIds },
        })
      : [];

  return {
    $or: [
      { createdBy: user.id },
      { _id: { $in: applicationCandidateIds } },
    ],
  };
}

function validateCandidateUpdateData(updatedData) {
  if (
    !updatedData ||
    typeof updatedData !== "object" ||
    Array.isArray(updatedData) ||
    Object.keys(updatedData).length === 0
  ) {
    throw invalidInput("Update data is required");
  }

  for (const [field, value] of Object.entries(updatedData)) {
    if (field.startsWith("$") || !allowedCandidateUpdateFields.has(field)) {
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

    if (value !== null && typeof value === "object") {
      throw invalidInput("Nested update values are not supported");
    }
  }

  return { ...updatedData };
}

async function getScopedCandidateFilter(criteria, user) {
  const accessFilter = await getCandidateAccessFilter(user);
  return combineFilters([criteria, accessFilter]);
}

// GET: All candidates
export async function getAllCandidates(query = {}, user) {
  const {
    status,
    location,
    experienceMin,
    search,
    page = 1,
    limit = 10,
    sortBy = "createdAt",
    order = "desc",
  } = query;

  const filters = [];

  if (experienceMin !== undefined) {
    const minimumExperience = Number(experienceMin);

    if (!Number.isFinite(minimumExperience) || minimumExperience < 0) {
      const error = new Error("experienceMin must be a non-negative number");
      error.statusCode = 400;
      throw error;
    }

    filters.push({ experience: { $gte: minimumExperience } });
  }

  if (status) {
    filters.push({ status });
  }

  if (location) {
    filters.push({
      location: new RegExp(escapeRegex(String(location)), "i"),
    });
  }

  if (search) {
    const searchRegex = new RegExp(escapeRegex(String(search).trim()), "i");
    filters.push({
      $or: [{ name: searchRegex }, { email: searchRegex }],
    });
  }

  const allowedSortFields = [
    "name",
    "experience",
    "location",
    "createdAt",
  ];

  const safeSortBy = allowedSortFields.includes(sortBy)
    ? sortBy
    : "createdAt";

  const safeOrder = order === "asc" ? 1 : -1;

  const currentPage = Math.max(1, Math.floor(Number(page) || 1));
  const currentLimit = Math.min(
    100,
    Math.max(1, Math.floor(Number(limit) || 10))
  );

  filters.push(await getCandidateAccessFilter(user));
  const filter = combineFilters(filters);
  const total = await Candidate.countDocuments(filter);

  const candidates = await Candidate.find(filter)
    .sort({ [safeSortBy]: safeOrder })
    .skip((currentPage - 1) * currentLimit)
    .limit(currentLimit);

  return {
    candidates,
    total,
    page: currentPage,
    limit: currentLimit,
    totalPages: Math.ceil(total / currentLimit),
  };
}

// GET: Single candidate
export async function getCandidateById(id, user) {
  const filter = await getScopedCandidateFilter({ _id: id }, user);
  return await Candidate.findOne(filter);
}

// POST: Create candidate
export async function createCandidate(candidateData, user) {
  return await Candidate.create({
    ...candidateData,
    createdBy: user.id,
  });
}

// PUT/PATCH: Update candidate
export async function updateCandidate(id, updatedData, user) {
  const safeData = validateCandidateUpdateData(updatedData);
  const filter = await getScopedCandidateFilter({ _id: id }, user);

  return await Candidate.findOneAndUpdate(filter, safeData, {
    returnDocument: "after",
    runValidators: true,
  });
}

// DELETE: Delete candidate
export async function deleteCandidate(id, user) {
  const filter = await getScopedCandidateFilter({ _id: id }, user);
  return await Candidate.findOneAndDelete(filter);
}
