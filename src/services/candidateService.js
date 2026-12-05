

import Candidate from "../models/Candidate.js";

// GET: All candidates
export async function getAllCandidates(query = {}) {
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

  const filter = {};

  if (status) {
    filter.status = status;
  }

  if (location) {
    filter.location = new RegExp(location, "i");
  }

  if (experienceMin !== undefined) {
    filter.experience = { $gte: Number(experienceMin) };
  }

  if (search) {
    filter.$or = [
      { name: new RegExp(search, "i") },
      { email: new RegExp(search, "i") },
    ];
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

  const currentPage = Math.max(1, Number(page) || 1);
  const currentLimit = Math.min(100, Math.max(1, Number(limit) || 10));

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
export async function getCandidateById(id) {
  return await Candidate.findById(id);
}

// POST: Create candidate
export async function createCandidate(candidateData) {
  return await Candidate.create(candidateData);
}

// PUT/PATCH: Update candidate
export async function updateCandidate(id, updatedData) {
  return await Candidate.findByIdAndUpdate(id, updatedData, {
    new: true,
    runValidators: true,
  });
}

// DELETE: Delete candidate
export async function deleteCandidate(id) {
  return await Candidate.findByIdAndDelete(id);
}
