
const allowedEmploymentTypes = [
  "Full-time",
  "Part-time",
  "Internship",
  "Contract",
  "Freelance",
];

export function validateJob(job) {
  const errors = [];

  if (!job || typeof job !== "object" || Array.isArray(job)) {
    return ["Request body must be a valid object"];
  }

  const requiredFields = [
    "title",
    "company",
    "location",
    "employmentType",
    "experience",
    "salary",
    "skills",
  ];

  for (const field of requiredFields) {
    if (job[field] === undefined || job[field] === null) {
      errors.push(`${field} is required`);
    }
  }

  const textFields = ["title", "company", "location"];

  for (const field of textFields) {
    if (
      job[field] !== undefined &&
      (typeof job[field] !== "string" || !job[field].trim())
    ) {
      errors.push(`${field} must be a non-empty string`);
    }
  }

  if (
    job.employmentType !== undefined &&
    !allowedEmploymentTypes.includes(job.employmentType)
  ) {
    errors.push(
      `employmentType must be one of: ${allowedEmploymentTypes.join(", ")}`
    );
  }

  if (job.experience !== undefined) {
    const { min, max } = job.experience || {};

    if (
      typeof min !== "number" ||
      typeof max !== "number" ||
      !Number.isFinite(min) ||
      !Number.isFinite(max) ||
      min < 0 ||
      max < min
    ) {
      errors.push("experience must contain valid min and max numbers");
    }
  }

  if (job.salary !== undefined) {
    const { min, max, currency } = job.salary || {};

    if (
      typeof min !== "number" ||
      typeof max !== "number" ||
      !Number.isFinite(min) ||
      !Number.isFinite(max) ||
      min < 0 ||
      max < min
    ) {
      errors.push("salary must contain valid min and max numbers");
    }

    if (typeof currency !== "string" || !currency.trim()) {
      errors.push("salary.currency must be a non-empty string");
    }
  }

  if (job.skills !== undefined) {
    if (
      !Array.isArray(job.skills) ||
      job.skills.length === 0 ||
      !job.skills.every(
        (skill) => typeof skill === "string" && skill.trim().length > 0
      )
    ) {
      errors.push("skills must be a non-empty array of strings");
    }
  }

  if (
    job.description !== undefined &&
    typeof job.description !== "string"
  ) {
    errors.push("description must be a string");
  }

  // Prevent client from setting its own ID
  if (job.id !== undefined) {
    errors.push("id must not be provided; it is generated automatically");
  }

  return errors;
}
