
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
    let jobs = await getAllJobs();

    const {
      search,
      location,
      employmentType,
      status,
      sortBy = "createdAt",
      order = "desc",
      page = 1,
      limit = 10,
    } = req.query;

    // Search by job title or company name
    if (search) {
      const term = search.toLowerCase();

      jobs = jobs.filter(
        (job) =>
          job.title.toLowerCase().includes(term) ||
          job.companyId?.name?.toLowerCase().includes(term)
      );
    }

    // Location filter
    if (location) {
      jobs = jobs.filter(
        (job) =>
          job.location.toLowerCase() === location.toLowerCase()
      );
    }

    // Employment type filter
    if (employmentType) {
      jobs = jobs.filter(
        (job) =>
          job.employmentType.toLowerCase() ===
          employmentType.toLowerCase()
      );
    }

    // Status filter
    if (status) {
      jobs = jobs.filter(
        (job) =>
          job.status.toLowerCase() === status.toLowerCase()
      );
    }

    // Sorting
    const allowedSortFields = [
      "createdAt",
      "title",
      "location",
      "salaryMin",
      "salaryMax",
    ];

    const sortField = allowedSortFields.includes(sortBy)
      ? sortBy
      : "createdAt";

    const sortDirection = order === "asc" ? 1 : -1;

    jobs.sort((a, b) => {
      if (a[sortField] < b[sortField]) return -1 * sortDirection;
      if (a[sortField] > b[sortField]) return 1 * sortDirection;
      return 0;
    });

    // Pagination
    const currentPage = Math.max(1, Number(page) || 1);
    const perPage = Math.min(100, Math.max(1, Number(limit) || 10));

    const total = jobs.length;
    const totalPages = Math.ceil(total / perPage);

    const paginatedJobs = jobs.slice(
      (currentPage - 1) * perPage,
      currentPage * perPage
    );

    return res.status(200).json({
      success: true,
      count: paginatedJobs.length,
      total,
      pagination: {
        page: currentPage,
        limit: perPage,
        totalPages,
      },
      data: paginatedJobs,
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
