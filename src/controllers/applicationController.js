
import mongoose from "mongoose";
import {
  getAllApplications,
  getApplicationById,
  createApplication,
  updateApplication,
  deleteApplication,
} from "../services/applicationService.js";
import Candidate from "../models/Candidate.js";
import Job from "../models/Job.js";

// Validate Candidate and Job references
async function validateApplicationReferences(candidateId, jobId) {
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
    Candidate.findById(candidateId),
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

  return { valid: true };
}

// GET: All applications
export async function getApplications(req, res, next) {
  try {
    const applications = await getAllApplications();

    return res.status(200).json({
      success: true,
      count: applications.length,
      data: applications,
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

    const application = await getApplicationById(id);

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

// POST: Create application
export async function createNewApplication(req, res, next) {
  try {
    const { candidateId, jobId } = req.body;
    const result = await validateApplicationReferences(candidateId, jobId);

    if (!result.valid) {
      return res.status(result.status).json({
        success: false,
        message: result.message,
      });
    }

    const application = await createApplication(req.body);

    return res.status(201).json({
      success: true,
      message: "Application created successfully",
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

    const existingApplication = await getApplicationById(id);

    if (!existingApplication) {
      return res.status(404).json({
        success: false,
        message: "Application not found",
      });
    }

    const hasCandidateId = Object.prototype.hasOwnProperty.call(
      req.body,
      "candidateId",
    );
    const hasJobId = Object.prototype.hasOwnProperty.call(req.body, "jobId");

    if (hasCandidateId || hasJobId) {
      const candidateId = hasCandidateId
        ? req.body.candidateId
        : existingApplication.candidateId &&
            existingApplication.candidateId._id
          ? existingApplication.candidateId._id
          : existingApplication.candidateId;
      const jobId = hasJobId
        ? req.body.jobId
        : existingApplication.jobId && existingApplication.jobId._id
          ? existingApplication.jobId._id
          : existingApplication.jobId;
      const result = await validateApplicationReferences(candidateId, jobId);

      if (!result.valid) {
        return res.status(result.status).json({
          success: false,
          message: result.message,
        });
      }
    }

    const application = await updateApplication(id, req.body);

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

    const existingApplication = await getApplicationById(id);

    if (!existingApplication) {
      return res.status(404).json({
        success: false,
        message: "Application not found",
      });
    }

    const hasCandidateId = Object.prototype.hasOwnProperty.call(
      req.body,
      "candidateId",
    );
    const hasJobId = Object.prototype.hasOwnProperty.call(req.body, "jobId");

    if (hasCandidateId || hasJobId) {
      const candidateId = hasCandidateId
        ? req.body.candidateId
        : existingApplication.candidateId &&
            existingApplication.candidateId._id
          ? existingApplication.candidateId._id
          : existingApplication.candidateId;
      const jobId = hasJobId
        ? req.body.jobId
        : existingApplication.jobId && existingApplication.jobId._id
          ? existingApplication.jobId._id
          : existingApplication.jobId;
      const result = await validateApplicationReferences(candidateId, jobId);

      if (!result.valid) {
        return res.status(result.status).json({
          success: false,
          message: result.message,
        });
      }
    }

    const application = await updateApplication(id, req.body);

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

    const application = await deleteApplication(id);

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
