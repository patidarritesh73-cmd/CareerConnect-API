import mongoose from "mongoose";
import {
  getSavedJobs,
  saveJob,
  removeSavedJob,
} from "../services/savedJobService.js";

export async function listSavedJobs(req, res, next) {
  try {
    const savedJobs = await getSavedJobs(req.user.id);
    return res.status(200).json({
      success: true,
      count: savedJobs.length,
      data: savedJobs,
    });
  } catch (error) {
    next(error);
  }
}

export async function createSavedJob(req, res, next) {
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

    if (!mongoose.isValidObjectId(req.body.jobId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid job ID",
      });
    }

    const savedJob = await saveJob(req.user.id, req.body.jobId);
    return res.status(201).json({
      success: true,
      message: "Job saved successfully",
      data: savedJob,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteSavedJob(req, res, next) {
  try {
    const { jobId } = req.params;
    if (!mongoose.isValidObjectId(jobId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid job ID",
      });
    }

    const savedJob = await removeSavedJob(req.user.id, jobId);
    if (!savedJob) {
      return res.status(404).json({
        success: false,
        message: "Saved job not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Job removed from saved jobs",
    });
  } catch (error) {
    next(error);
  }
}
