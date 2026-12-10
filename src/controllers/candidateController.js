
import mongoose from "mongoose";

import {
  getAllCandidates,
  getCandidateById,
  createCandidate,
  updateCandidate,
  deleteCandidate,
  getCandidateProfile,
  saveCandidateProfile,
} from "../services/candidateService.js";

export async function getMyCandidateProfile(req, res, next) {
  try {
    const profile = await getCandidateProfile(req.user.id);
    return res.status(200).json({ success: true, data: profile });
  } catch (error) {
    next(error);
  }
}

export async function saveMyCandidateProfile(req, res, next) {
  try {
    const profile = await saveCandidateProfile(req.body, req.user);
    return res.status(200).json({
      success: true,
      message: "Candidate profile saved successfully",
      data: profile,
    });
  } catch (error) {
    next(error);
  }
}

// GET: All candidates
export async function getCandidates(req, res, next) {
  try {
    const result = await getAllCandidates(req.query, req.user);

    return res.status(200).json({
  success: true,
  count: result.candidates.length,
  total: result.total,
  pagination: {
    page: result.page,
    limit: result.limit,
    totalPages: result.totalPages,
  },
  data: result.candidates,
});
  } catch (error) {
    next(error);
  }
}

// GET: Single candidate
export async function getCandidate(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid candidate ID",
      });
    }

    const candidate = await getCandidateById(id, req.user);

    if (!candidate) {
      return res.status(404).json({
        success: false,
        message: "Candidate not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: candidate,
    });
  } catch (error) {
    next(error);
  }
}

// POST: Create candidate
export async function createNewCandidate(req, res, next) {
  try {
    if (
      !req.body ||
      typeof req.body !== "object" ||
      Array.isArray(req.body)
    ) {
      return res.status(400).json({
        success: false,
        message: "Request body must be a valid object",
      });
    }

    const newCandidate = await createCandidate(req.body, req.user);

    return res.status(201).json({
      success: true,
      message: "Candidate created successfully",
      data: newCandidate,
    });
  } catch (error) {
    next(error);
  }
}

// PUT: Update candidate
export async function updateExistingCandidate(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid candidate ID",
      });
    }

    if (
      !req.body ||
      typeof req.body !== "object" ||
      Array.isArray(req.body) ||
      Object.keys(req.body).length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Request body must contain at least one field",
      });
    }

    const updatedCandidate = await updateCandidate(id, req.body, req.user);

    if (!updatedCandidate) {
      return res.status(404).json({
        success: false,
        message: "Candidate not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Candidate updated successfully",
      data: updatedCandidate,
    });
  } catch (error) {
    next(error);
  }
}

// PATCH: Partially update candidate
export async function patchCandidate(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid candidate ID",
      });
    }

    if (
      !req.body ||
      typeof req.body !== "object" ||
      Array.isArray(req.body) ||
      Object.keys(req.body).length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Request body must contain at least one field",
      });
    }

    const updatedCandidate = await updateCandidate(id, req.body, req.user);

    if (!updatedCandidate) {
      return res.status(404).json({
        success: false,
        message: "Candidate not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Candidate partially updated successfully",
      data: updatedCandidate,
    });
  } catch (error) {
    next(error);
  }
}

// DELETE: Delete candidate
export async function removeCandidate(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid candidate ID",
      });
    }

    const deletedCandidate = await deleteCandidate(id, req.user);

    if (!deletedCandidate) {
      return res.status(404).json({
        success: false,
        message: "Candidate not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Candidate deleted successfully",
      data: deletedCandidate,
    });
  } catch (error) {
    next(error);
  }
}
