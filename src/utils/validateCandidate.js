
const allowedStatuses = [
  "Applied",
  "Shortlisted",
  "Interview",
  "Hired",
  "Rejected",
];

export function validateCandidate(candidate) {
  const errors = [];

  // Check request body
  if (
    !candidate ||
    typeof candidate !== "object" ||
    Array.isArray(candidate)
  ) {
    return ["Request body must be a valid object"];
  }

  // Required fields
  const requiredFields = [
    "name",
    "email",
    "phone",
    "position",
    "experience",
    "location",
    "status",
    "skills",
    "appliedDate",
  ];

  for (const field of requiredFields) {
    if (
      candidate[field] === undefined ||
      candidate[field] === null
    ) {
      errors.push(`${field} is required`);
    }
  }

  // Text fields
  const textFields = [
    "name",
    "phone",
    "position",
    "location",
  ];

  for (const field of textFields) {
    if (
      candidate[field] !== undefined &&
      (
        typeof candidate[field] !== "string" ||
        !candidate[field].trim()
      )
    ) {
      errors.push(`${field} must be a non-empty string`);
    }
  }

  // Email validation
  if (candidate.email !== undefined) {
    if (
      typeof candidate.email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate.email)
    ) {
      errors.push("email must be a valid email address");
    }
  }

  // Experience validation
  if (candidate.experience !== undefined) {
    if (
      typeof candidate.experience !== "number" ||
      !Number.isFinite(candidate.experience) ||
      candidate.experience < 0
    ) {
      errors.push("experience must be a valid non-negative number");
    }
  }

  // Status validation
  if (
    candidate.status !== undefined &&
    !allowedStatuses.includes(candidate.status)
  ) {
    errors.push(
      `status must be one of: ${allowedStatuses.join(", ")}`
    );
  }

  // Skills validation
  if (candidate.skills !== undefined) {
    if (
      !Array.isArray(candidate.skills) ||
      !candidate.skills.every(
        (skill) =>
          typeof skill === "string" &&
          skill.trim().length > 0
      )
    ) {
      errors.push("skills must be an array of strings");
    }
  }

  // Applied date validation
  if (candidate.appliedDate !== undefined) {
    if (
      typeof candidate.appliedDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(candidate.appliedDate) ||
      !Number.isFinite(Date.parse(candidate.appliedDate)) ||
      new Date(candidate.appliedDate).toISOString().slice(0, 10) !== candidate.appliedDate
    ) {
      errors.push("appliedDate must be a valid date in YYYY-MM-DD format");
    }
  }

  // Prevent client from setting its own ID
  if (candidate.id !== undefined) {
    errors.push("id must not be provided; it is generated automatically");
  }

  return errors;
}
