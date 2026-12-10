import Application from "../models/Application.js";
import Job from "../models/Job.js";

const applicationStatuses = [
  "Applied",
  "Shortlisted",
  "Interview",
  "Hired",
  "Rejected",
];

export async function getDashboardStats(user) {
  const jobFilter = user.role === "admin" ? {} : { createdBy: user.id };
  const jobIds = await Job.distinct("_id", jobFilter);
  const applicationFilter = { jobId: { $in: jobIds } };

  const [
    totalJobs,
    activeJobs,
    totalApplications,
    groupedStatuses,
    recentApplications,
  ] = await Promise.all([
    Job.countDocuments(jobFilter),
    Job.countDocuments({ ...jobFilter, status: "Open" }),
    Application.countDocuments(applicationFilter),
    Application.aggregate([
      { $match: applicationFilter },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    Application.find(applicationFilter)
      .populate("candidateId", "name email")
      .populate({
        path: "jobId",
        select: "title companyId",
        populate: { path: "companyId", select: "name" },
      })
      .sort({ appliedAt: -1 })
      .limit(10),
  ]);

  const applicationsByStatus = Object.fromEntries(
    applicationStatuses.map((status) => [status, 0])
  );
  for (const item of groupedStatuses) {
    if (Object.prototype.hasOwnProperty.call(applicationsByStatus, item._id)) {
      applicationsByStatus[item._id] = item.count;
    }
  }

  return {
    totalJobs,
    activeJobs,
    totalApplications,
    applicationsByStatus,
    recentApplications,
  };
}
