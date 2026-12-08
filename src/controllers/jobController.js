
import mongoose from "mongoose";

import {
  getAllJobs,
  getJobById,
  createJob,
  updateJob,
  deleteJob,
} from "../services/jobService.js";

// GET: All jobs with Search, Filtering, Sorting & Pagination
export async function getJobs(req, res, next) {
  try {
    const result = await getAllJobs(req.query);

    return res.status(200).json({
      success: true,
      count: result.jobs.length,
      total: result.total,
      pagination: {
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages,
      },
      data: result.jobs,
    });
  } catch (error) {
    next(error);
  }
}

// GET: Single job
export async function getJob(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid job ID",
      });
    }

    const job = await getJobById(id);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: job,
    });
  } catch (error) {
    next(error);
  }
}

// POST: Create job
export async function createNewJob(req, res, next) {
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

    const newJob = await createJob(req.body, req.user.id);

    return res.status(201).json({
      success: true,
      message: "Job created successfully",
      data: newJob,
    });
  } catch (error) {
    next(error);
  }
}

// PUT: Update complete job
export async function updateExistingJob(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid job ID",
      });
    }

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

    const updatedJob = await updateJob(
      id,
      req.body,
      req.user.id,
      req.user.role === "admin"
    );

    if (!updatedJob) {
      return res.status(404).json({
        success: false,
        message: "Job not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Job updated successfully",
      data: updatedJob,
    });
  } catch (error) {
    next(error);
  }
}

// PATCH: Partially update job
export async function patchJob(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid job ID",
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

    const updatedJob = await updateJob(
      id,
      req.body,
      req.user.id,
      req.user.role === "admin"
    );

    if (!updatedJob) {
      return res.status(404).json({
        success: false,
        message: "Job not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Job partially updated successfully",
      data: updatedJob,
    });
  } catch (error) {
    next(error);
  }
}

// DELETE: Delete job
export async function removeJob(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid job ID",
      });
    }

    const deletedJob = await deleteJob(
      id,
      req.user.id,
      req.user.role === "admin"
    );

    if (!deletedJob) {
      return res.status(404).json({
        success: false,
        message: "Job not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Job deleted successfully",
      data: deletedJob,
    });
  } catch (error) {
    next(error);
  }
}
