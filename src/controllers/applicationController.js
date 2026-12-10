
import mongoose from "mongoose";
import {
  getAllApplications,
  getApplicationById,
  updateApplication,
  deleteApplication,
  submitCandidateApplication as createCandidateApplication,
  getCandidateApplications,
} from "../services/applicationService.js";
import {
  getCandidateById,
  getCandidateProfile,
} from "../services/candidateService.js";
import Job from "../models/Job.js";

// Validate Candidate and Job references
async function validateApplicationReferences(candidateId, jobId, user) {
  if (!mongoose.isValidObjectId(candidateId)) {
    return {
      valid: false,
      status: 400,
      message: "Invalid candidate ID",
    };
  }

  if (!mongoose.isValidObjectId(jobId)) {
    return {
      valid: false,
      status: 400,
      message: "Invalid job ID",
    };
  }

  const [candidate, job] = await Promise.all([
    getCandidateById(candidateId, user),
    Job.findById(jobId),
  ]);

  if (!candidate) {
    return {
      valid: false,
      status: 404,
      message: "Candidate not found",
    };
  }

  if (!job) {
    return {
      valid: false,
      status: 404,
      message: "Job not found",
    };
  }

  if (
    user?.role === "recruiter" &&
    String(job.createdBy) !== user.id
  ) {
    return {
      valid: false,
      status: 404,
      message: "Job not found",
    };
  }

  return { valid: true };
}

// GET: All applications
export async function getApplications(req, res, next) {
  try {
    const result = await getAllApplications(req.user, req.query);

    return res.status(200).json({
      success: true,
      count: result.applications.length,
      total: result.total,
      pagination: {
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages,
      },
      data: result.applications,
    });
  } catch (error) {
    next(error);
  }
}

// GET: Single application
export async function getApplication(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid application ID",
      });
    }

    const application = await getApplicationById(id, req.user);

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: application,
    });
  } catch (error) {
    next(error);
  }
}

export async function getMyApplications(req, res, next) {
  try {
    const result = await getCandidateApplications(req.user.id, req.query);
    return res.status(200).json({
      success: true,
      count: result.applications.length,
      total: result.total,
      pagination: {
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages,
      },
      statusCounts: result.statusCounts,
      data: result.applications,
    });
  } catch (error) {
    next(error);
  }
}

export async function submitCandidateApplication(req, res, next) {
  try {
    if (
      !req.body ||
      typeof req.body !== "object" ||
      Array.isArray(req.body) ||
      Object.keys(req.body).length !== 1 ||
      !Object.prototype.hasOwnProperty.call(req.body, "jobId")
    ) {
      return res.status(400).json({
        success: false,
        message: "Only jobId is accepted",
      });
    }

    const { jobId } = req.body;
    if (!mongoose.isValidObjectId(jobId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid job ID",
      });
    }

    const candidate = await getCandidateProfile(req.user.id);
    if (!candidate) {
      return res.status(409).json({
        success: false,
        message: "Complete your candidate profile before applying.",
      });
    }

    const job = await Job.findById(jobId).select("_id status");
    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job not found",
      });
    }

    if (job.status !== "Open") {
      return res.status(409).json({
        success: false,
        message: "This job is no longer accepting applications.",
      });
    }

    const application = await createCandidateApplication({
      candidateId: candidate._id,
      jobId: job._id,
      applicantUserId: req.user.id,
    });

    return res.status(201).json({
      success: true,
      message: "Application submitted successfully",
      data: application,
    });
  } catch (error) {
    next(error);
  }
}

// PUT: Update application
export async function updateExistingApplication(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid application ID",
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
        message: "Update data is required",
      });
    }

    const existingApplication = await getApplicationById(id, req.user);

    if (!existingApplication) {
      return res.status(404).json({
        success: false,
        message: "Application not found",
      });
    }

    const allowedFields = new Set([
      "candidateId",
      "jobId",
      "status",
      "appliedAt",
    ]);

    if (Object.keys(req.body).some((field) => !allowedFields.has(field))) {
      return res.status(400).json({
        success: false,
        message: "Update contains unsupported fields",
      });
    }

    const updateData = { ...req.body };
    const hasCandidateId = Object.prototype.hasOwnProperty.call(
      updateData,
      "candidateId",
    );
    const hasJobId = Object.prototype.hasOwnProperty.call(updateData, "jobId");

    if (hasCandidateId || hasJobId) {
      const candidateId = hasCandidateId
        ? updateData.candidateId
        : existingApplication.candidateId &&
            existingApplication.candidateId._id
          ? existingApplication.candidateId._id
          : existingApplication.candidateId;
      const jobId = hasJobId
        ? updateData.jobId
        : existingApplication.jobId && existingApplication.jobId._id
          ? existingApplication.jobId._id
          : existingApplication.jobId;
      const result = await validateApplicationReferences(
        candidateId,
        jobId,
        req.user
      );

      if (!result.valid) {
        return res.status(result.status).json({
          success: false,
          message: result.message,
        });
      }
    }

    const application = await updateApplication(id, updateData, req.user);

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Application updated successfully",
      data: application,
    });
  } catch (error) {
    next(error);
  }
}

// PATCH: Partial update application
export async function patchApplication(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid application ID",
      });
    }

    if (!req.body || Object.keys(req.body).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Update data is required",
      });
    }

    if (
      Object.keys(req.body).length !== 1 ||
      !Object.prototype.hasOwnProperty.call(req.body, "status")
    ) {
      return res.status(400).json({
        success: false,
        message: "Only application status can be updated",
      });
    }

    const existingApplication = await getApplicationById(id, req.user);

    if (!existingApplication) {
      return res.status(404).json({
        success: false,
        message: "Application not found",
      });
    }

    const application = await updateApplication(id, req.body, req.user);

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Application updated successfully",
      data: application,
    });
  } catch (error) {
    next(error);
  }
}

// DELETE: Application
export async function removeApplication(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid application ID",
      });
    }

    const application = await deleteApplication(id, req.user);

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Application deleted successfully",
      data: application,
    });
  } catch (error) {
    next(error);
  }
}
