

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

const allowedCandidateProfileFields = new Set([
  "phone",
  "location",
  "experience",
  "skills",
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

function validateCandidateProfileData(profileData) {
  if (
    !profileData ||
    typeof profileData !== "object" ||
    Array.isArray(profileData)
  ) {
    throw invalidInput("Profile data must be a valid object");
  }

  for (const [field, value] of Object.entries(profileData)) {
    if (!allowedCandidateProfileFields.has(field)) {
      throw invalidInput("Profile contains unsupported fields");
    }

    if (field === "skills") {
      if (
        !Array.isArray(value) ||
        value.length > 50 ||
        value.some(
          (skill) =>
            typeof skill !== "string" ||
            !skill.trim() ||
            skill.trim().length > 80
        )
      ) {
        throw invalidInput("Skills must be an array of up to 50 valid strings");
      }

      continue;
    }

    if (field === "experience") {
      if (
        typeof value !== "number" ||
        !Number.isFinite(value) ||
        value < 0 ||
        value > 50
      ) {
        throw invalidInput("Experience must be between 0 and 50 years");
      }

      continue;
    }

    if (value !== undefined && value !== null && typeof value !== "string") {
      throw invalidInput(`${field} must be a string`);
    }

    if (field === "location" && !value?.trim()) {
      throw invalidInput("Location is required");
    }
  }

  if (
    profileData.location !== undefined &&
    profileData.location.trim().length > 120
  ) {
    throw invalidInput("Location must be 120 characters or fewer");
  }

  if (
    profileData.phone !== undefined &&
    profileData.phone !== null &&
    profileData.phone.trim().length > 40
  ) {
    throw invalidInput("Phone must be 40 characters or fewer");
  }

  return {
    ...profileData,
    ...(profileData.location !== undefined
      ? { location: profileData.location.trim() }
      : {}),
    ...(profileData.phone !== undefined && profileData.phone !== null
      ? { phone: profileData.phone.trim() }
      : {}),
    ...(profileData.skills !== undefined
      ? { skills: profileData.skills.map((skill) => skill.trim()) }
      : {}),
  };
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
  const safeData = validateCandidateUpdateData(candidateData);

  return await Candidate.create({
    ...safeData,
    createdBy: user.id,
  });
}

export async function getCandidateProfile(userId) {
  return await Candidate.findOne({ userId });
}

export async function saveCandidateProfile(profileData, user) {
  const safeData = validateCandidateProfileData(profileData);

  if (!safeData.location) {
    throw invalidInput("Location is required");
  }

  let candidate = await Candidate.findOne({ userId: user.id });

  if (candidate) {
    Object.assign(candidate, safeData, {
      name: user.name,
      email: user.email,
    });
    return await candidate.save();
  }

  try {
    return await Candidate.create({
      ...safeData,
      name: user.name,
      email: user.email,
      userId: user.id,
    });
  } catch (error) {
    if (error.code === 11000) {
      candidate = await Candidate.findOne({ userId: user.id });

      if (candidate) {
        Object.assign(candidate, safeData, {
          name: user.name,
          email: user.email,
        });
        return await candidate.save();
      }

      const conflict = new Error(
        "A candidate profile already uses this email and cannot be auto-linked."
      );
      conflict.statusCode = 409;
      throw conflict;
    }

    throw error;
  }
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
