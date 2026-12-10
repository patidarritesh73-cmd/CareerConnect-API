import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import app from "../../src/app.js";
import Application from "../../src/models/Application.js";
import Candidate from "../../src/models/Candidate.js";
import Company from "../../src/models/Company.js";
import Job from "../../src/models/Job.js";
import SavedJob from "../../src/models/SavedJob.js";
import User from "../../src/models/User.js";
import { createAuthToken } from "../../src/utils/jwt.js";
import {
  startMemoryMongoServer,
  stopMemoryMongoServer,
} from "../helpers/mongoMemoryServer.js";

process.env.JWT_SECRET = "careerconnect-isolated-integration-test-secret";
process.env.JWT_EXPIRES_IN = "1h";

let memoryServer;
let httpServer;
let baseUrl;
let users;
let company;
let fixtures;

async function createUsers() {
  const [
    recruiterA,
    recruiterB,
    admin,
    candidateUser,
    otherCandidateUser,
  ] = await User.create([
    {
      name: "Recruiter A",
      email: "recruiter-a@example.test",
      password: "integration-test-password",
      role: "recruiter",
    },
    {
      name: "Recruiter B",
      email: "recruiter-b@example.test",
      password: "integration-test-password",
      role: "recruiter",
    },
    {
      name: "Test Admin",
      email: "admin@example.test",
      password: "integration-test-password",
      role: "admin",
    },
    {
      name: "Test Candidate",
      email: "user-candidate@example.test",
      password: "integration-test-password",
      role: "candidate",
    },
    {
      name: "Other Candidate",
      email: "other-candidate@example.test",
      password: "integration-test-password",
      role: "candidate",
    },
  ]);

  users = { recruiterA, recruiterB, admin, candidateUser, otherCandidateUser };
}

async function seedApplicationFixtures() {
  const [
    candidateA,
    candidateB,
    candidatePrivate,
    candidateOwnedByA,
    candidateLegacy,
  ] = await Candidate.create([
    {
      name: "Candidate A",
      email: "candidate-a@example.test",
      phone: "5550101001",
      location: "Test City A",
      experience: 2,
      skills: ["JavaScript"],
      createdBy: users.recruiterB._id,
    },
    {
      name: "Candidate B",
      email: "candidate-b@example.test",
      phone: "5550101002",
      location: "Test City B",
      experience: 3,
      skills: ["Node.js"],
      createdBy: users.recruiterB._id,
    },
    {
      name: "Private Recruiter B Candidate",
      email: "candidate-private-b@example.test",
      phone: "5550101003",
      location: "Test City B",
      experience: 4,
      skills: ["Testing"],
      createdBy: users.recruiterB._id,
    },
    {
      name: "Candidate Owned By A",
      email: "candidate-owned-a@example.test",
      phone: "5550101004",
      location: "Test City A",
      experience: 1,
      skills: ["Support"],
      createdBy: users.recruiterA._id,
    },
    {
      name: "Unlinked Legacy Candidate",
      email: "legacy-candidate@example.test",
      phone: "5550101005",
      location: "Legacy City",
      experience: 5,
    },
  ]);
  await Candidate.collection.updateOne(
    { _id: candidateLegacy._id },
    { $unset: { createdBy: "" } }
  );

  const [jobA, jobB] = await Job.create([
    {
      title: "Recruiter A Test Role",
      companyId: company._id,
      createdBy: users.recruiterA._id,
      location: "Test City A",
      description: "Synthetic integration-test job for recruiter A.",
      employmentType: "Full-time",
      experienceMin: 0,
      experienceMax: 5,
      salaryMin: 50000,
      salaryMax: 100000,
    },
    {
      title: "Recruiter B Test Role",
      companyId: company._id,
      createdBy: users.recruiterB._id,
      location: "Test City B",
      description: "Synthetic integration-test job for recruiter B.",
      employmentType: "Full-time",
      experienceMin: 1,
      experienceMax: 6,
      salaryMin: 250000,
      salaryMax: 300000,
    },
  ]);

  const [applicationA, applicationB] = await Application.create([
    { candidateId: candidateA._id, jobId: jobA._id },
    { candidateId: candidateB._id, jobId: jobB._id },
  ]);

  fixtures = {
    candidateA,
    candidateB,
    candidatePrivate,
    candidateOwnedByA,
    candidateLegacy,
    jobA,
    jobB,
    applicationA,
    applicationB,
  };
}

function tokenFor(user) {
  return createAuthToken(user);
}

async function request(path, { method = "GET", user, body } = {}) {
  const headers = {};

  if (user) {
    headers.Authorization = `Bearer ${tokenFor(user)}`;
  }

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function jobSnapshot(jobId) {
  const job = await Job.findById(jobId).lean();
  assert.ok(job, "expected the job to exist");

  return {
    id: String(job._id),
    createdBy: String(job.createdBy),
    companyId: String(job.companyId),
    title: job.title,
    location: job.location,
    description: job.description,
    employmentType: job.employmentType,
    experienceMin: job.experienceMin,
    experienceMax: job.experienceMax,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    skills: job.skills,
    status: job.status,
    updatedAt: job.updatedAt,
  };
}

before(async () => {
  memoryServer = await startMemoryMongoServer();
  await Promise.all([
    User.init(),
    Candidate.init(),
    Application.init(),
    SavedJob.init(),
  ]);

  await new Promise((resolve) => {
    httpServer = app.listen(0, "127.0.0.1", resolve);
  });
  baseUrl = `http://127.0.0.1:${httpServer.address().port}`;
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Company.deleteMany({}),
    Job.deleteMany({}),
    Candidate.deleteMany({}),
    Application.deleteMany({}),
  ]);
  await createUsers();
  company = await Company.create({
    name: "CareerConnect Integration Test Company",
    industry: "Software",
    location: "Test City",
    website: "https://example.test",
  });
  await seedApplicationFixtures();
});

after(async () => {
  try {
    if (httpServer?.listening) {
      await new Promise((resolve, reject) => {
        httpServer.close((error) => (error ? reject(error) : resolve()));
      });
    }
  } finally {
    try {
      if (memoryServer) {
        await stopMemoryMongoServer(memoryServer);
      }
    } finally {
      delete process.env.JWT_SECRET;
      delete process.env.JWT_EXPIRES_IN;
    }
  }
});

test("recruiters can manage applications for their own jobs", async () => {
  const listResponse = await request("/api/applications", {
    user: users.recruiterA,
  });
  const list = await listResponse.json();
  const detailResponse = await request(
    `/api/applications/${fixtures.applicationA._id}`,
    { user: users.recruiterA }
  );
  const detail = await detailResponse.json();
  const putResponse = await request(
    `/api/applications/${fixtures.applicationA._id}`,
    {
      method: "PUT",
      user: users.recruiterA,
      body: { status: "Shortlisted" },
    }
  );
  const putResult = await putResponse.json();
  const patchResponse = await request(
    `/api/applications/${fixtures.applicationA._id}`,
    {
      method: "PATCH",
      user: users.recruiterA,
      body: { status: "Interview" },
    }
  );
  const patchResult = await patchResponse.json();
  const deleteResponse = await request(
    `/api/applications/${fixtures.applicationA._id}`,
    { method: "DELETE", user: users.recruiterA }
  );

  assert.equal(listResponse.status, 200);
  assert.equal(list.count, 1);
  assert.equal(String(list.data[0]._id), String(fixtures.applicationA._id));
  assert.equal(detailResponse.status, 200);
  assert.equal(String(detail.data.jobId._id), String(fixtures.jobA._id));
  assert.equal(putResponse.status, 200);
  assert.equal(putResult.data.status, "Shortlisted");
  assert.equal(patchResponse.status, 200);
  assert.equal(patchResult.data.status, "Interview");
  assert.equal(deleteResponse.status, 200);
  assert.equal(
    await Application.exists({ _id: fixtures.applicationA._id }),
    null
  );
});

test("recruiters cannot access another recruiter's applications", async () => {
  const listResponse = await request("/api/applications", {
    user: users.recruiterA,
  });
  const list = await listResponse.json();
  const detailResponse = await request(
    `/api/applications/${fixtures.applicationB._id}`,
    { user: users.recruiterA }
  );
  const putResponse = await request(
    `/api/applications/${fixtures.applicationB._id}`,
    {
      method: "PUT",
      user: users.recruiterA,
      body: { status: "Shortlisted" },
    }
  );
  const patchResponse = await request(
    `/api/applications/${fixtures.applicationB._id}`,
    {
      method: "PATCH",
      user: users.recruiterA,
      body: { status: "Interview" },
    }
  );
  const deleteResponse = await request(
    `/api/applications/${fixtures.applicationB._id}`,
    { method: "DELETE", user: users.recruiterA }
  );
  const applicationB = await Application.findById(fixtures.applicationB._id);

  assert.equal(listResponse.status, 200);
  assert.equal(list.count, 1);
  assert.equal(
    String(list.data[0]._id),
    String(fixtures.applicationA._id)
  );
  assert.equal(
    JSON.stringify(list).includes(fixtures.candidateB.email),
    false
  );
  assert.equal(detailResponse.status, 404);
  assert.equal(putResponse.status, 404);
  assert.equal(patchResponse.status, 404);
  assert.equal(deleteResponse.status, 404);
  assert.equal(applicationB.status, "Applied");
  assert.equal(String(applicationB.jobId), String(fixtures.jobB._id));
});

test("recruiters cannot reassign an application to another recruiter's job", async () => {
  const response = await request(
    `/api/applications/${fixtures.applicationA._id}`,
    {
      method: "PUT",
      user: users.recruiterA,
      body: { jobId: String(fixtures.jobB._id) },
    }
  );
  const application = await Application.findById(fixtures.applicationA._id);

  assert.equal(response.status, 404);
  assert.equal(String(application.jobId), String(fixtures.jobA._id));
});

test("candidate users are denied all recruiter application management routes", async () => {
  const listResponse = await request("/api/applications", {
    user: users.candidateUser,
  });
  const detailResponse = await request(
    `/api/applications/${fixtures.applicationA._id}`,
    { user: users.candidateUser }
  );
  const putResponse = await request(
    `/api/applications/${fixtures.applicationA._id}`,
    {
      method: "PUT",
      user: users.candidateUser,
      body: { status: "Shortlisted" },
    }
  );
  const patchResponse = await request(
    `/api/applications/${fixtures.applicationA._id}`,
    {
      method: "PATCH",
      user: users.candidateUser,
      body: { status: "Interview" },
    }
  );
  const deleteResponse = await request(
    `/api/applications/${fixtures.applicationA._id}`,
    { method: "DELETE", user: users.candidateUser }
  );
  const application = await Application.findById(fixtures.applicationA._id);

  assert.equal(listResponse.status, 403);
  assert.equal(detailResponse.status, 403);
  assert.equal(putResponse.status, 403);
  assert.equal(patchResponse.status, 403);
  assert.equal(deleteResponse.status, 403);
  assert.equal(application.status, "Applied");
});

test("admins can access and manage applications across recruiters", async () => {
  const listResponse = await request("/api/applications", {
    user: users.admin,
  });
  const list = await listResponse.json();
  const detailResponse = await request(
    `/api/applications/${fixtures.applicationB._id}`,
    { user: users.admin }
  );
  const putResponse = await request(
    `/api/applications/${fixtures.applicationB._id}`,
    {
      method: "PUT",
      user: users.admin,
      body: { status: "Shortlisted" },
    }
  );
  const putResult = await putResponse.json();
  const applicationBAfterPut = await Application.findById(
    fixtures.applicationB._id
  );
  const patchResponse = await request(
    `/api/applications/${fixtures.applicationA._id}`,
    {
      method: "PATCH",
      user: users.admin,
      body: { status: "Interview" },
    }
  );
  const patchResult = await patchResponse.json();
  const applicationAAfterPatch = await Application.findById(
    fixtures.applicationA._id
  );
  const deleteResponse = await request(
    `/api/applications/${fixtures.applicationB._id}`,
    { method: "DELETE", user: users.admin }
  );

  assert.equal(listResponse.status, 200);
  assert.equal(list.count, 2);
  assert.equal(detailResponse.status, 200);
  assert.equal(putResponse.status, 200);
  assert.equal(putResult.data.status, "Shortlisted");
  assert.equal(applicationBAfterPut.status, "Shortlisted");
  assert.equal(patchResponse.status, 200);
  assert.equal(patchResult.data.status, "Interview");
  assert.equal(applicationAAfterPatch.status, "Interview");
  assert.equal(deleteResponse.status, 200);
  assert.equal(
    await Application.exists({ _id: fixtures.applicationB._id }),
    null
  );
});

test("orphaned job references are excluded for recruiters and safe for admins", async () => {
  await Job.deleteOne({ _id: fixtures.jobB._id });

  const recruiterListResponse = await request("/api/applications", {
    user: users.recruiterB,
  });
  const recruiterList = await recruiterListResponse.json();
  const recruiterDetailResponse = await request(
    `/api/applications/${fixtures.applicationB._id}`,
    { user: users.recruiterB }
  );
  const recruiterUpdateResponse = await request(
    `/api/applications/${fixtures.applicationB._id}`,
    {
      method: "PATCH",
      user: users.recruiterB,
      body: { status: "Rejected" },
    }
  );
  const recruiterDeleteResponse = await request(
    `/api/applications/${fixtures.applicationB._id}`,
    { method: "DELETE", user: users.recruiterB }
  );
  const adminListResponse = await request("/api/applications", {
    user: users.admin,
  });
  const adminList = await adminListResponse.json();
  const orphanedInList = adminList.data.find(
    (application) => application._id === String(fixtures.applicationB._id)
  );
  const adminDetailResponse = await request(
    `/api/applications/${fixtures.applicationB._id}`,
    { user: users.admin }
  );
  const adminDetail = await adminDetailResponse.json();
  const adminUpdateResponse = await request(
    `/api/applications/${fixtures.applicationB._id}`,
    {
      method: "PATCH",
      user: users.admin,
      body: { status: "Shortlisted" },
    }
  );
  const adminUpdate = await adminUpdateResponse.json();

  assert.equal(recruiterListResponse.status, 200);
  assert.equal(recruiterList.count, 0);
  assert.equal(recruiterDetailResponse.status, 404);
  assert.equal(recruiterUpdateResponse.status, 404);
  assert.equal(recruiterDeleteResponse.status, 404);
  assert.equal(adminListResponse.status, 200);
  assert.ok(orphanedInList);
  assert.equal(orphanedInList.jobId, null);
  assert.equal(adminDetailResponse.status, 200);
  assert.equal(adminDetail.data.jobId, null);
  assert.equal(adminUpdateResponse.status, 200);
  assert.equal(adminUpdate.data.status, "Shortlisted");
  assert.equal(adminUpdate.data.jobId, null);
});

test("unauthenticated submissions return the same safe response without creating records", async () => {
  const candidateCountBefore = await Candidate.countDocuments();
  const applicationCountBefore = await Application.countDocuments();
  const existingEmailSubmission = {
    candidate: {
      name: fixtures.candidateA.name,
      email: fixtures.candidateA.email,
      phone: fixtures.candidateA.phone,
      location: fixtures.candidateA.location,
      experience: fixtures.candidateA.experience,
    },
    jobId: String(fixtures.jobA._id),
  };
  const newEmailSubmission = {
    candidate: {
      ...existingEmailSubmission.candidate,
      email: "new-candidate@example.test",
    },
    jobId: String(fixtures.jobA._id),
  };
  const existingResponse = await request("/api/applications", {
    method: "POST",
    body: existingEmailSubmission,
  });
  const existingResult = await existingResponse.json();
  const newResponse = await request("/api/applications", {
    method: "POST",
    body: newEmailSubmission,
  });
  const newResult = await newResponse.json();
  const repeatedResponse = await request("/api/applications", {
    method: "POST",
    body: existingEmailSubmission,
  });
  const repeatedResult = await repeatedResponse.json();

  assert.equal(existingResponse.status, 401);
  assert.equal(newResponse.status, 401);
  assert.equal(repeatedResponse.status, 401);
  assert.deepEqual(existingResult, newResult);
  assert.deepEqual(existingResult, repeatedResult);
  assert.equal(existingResult.success, false);
  assert.equal(existingResult.data, undefined);
  assert.equal(await Candidate.countDocuments(), candidateCountBefore);
  assert.equal(await Application.countDocuments(), applicationCountBefore);
});

test("job employment type and status filters match case-insensitively and exactly", async () => {
  async function getJobs(filters) {
    const query = new URLSearchParams(filters);
    const response = await request(`/api/jobs?${query}`);
    return { response, result: await response.json() };
  }

  const baseline = await getJobs({
    employmentType: "Full-time",
    status: "Open",
  });
  const caseVariant = await getJobs({
    employmentType: "fUlL-tImE",
    status: "oPeN",
  });
  const unrelatedEmploymentType = await getJobs({
    employmentType: "Part-time",
  });
  const unrelatedStatus = await getJobs({ status: "Closed" });
  const regexEmploymentType = await getJobs({
    employmentType: "Full-time.*",
  });
  const regexStatus = await getJobs({ status: "Open.*" });

  for (const { response } of [
    baseline,
    caseVariant,
    unrelatedEmploymentType,
    unrelatedStatus,
    regexEmploymentType,
    regexStatus,
  ]) {
    assert.equal(response.status, 200);
  }

  const jobIds = (result) =>
    result.data.map((job) => String(job._id)).sort();

  assert.deepEqual(jobIds(caseVariant.result), jobIds(baseline.result));
  assert.ok(baseline.result.total > 0);
  assert.equal(unrelatedEmploymentType.result.total, 0);
  assert.equal(unrelatedStatus.result.total, 0);
  assert.equal(regexEmploymentType.result.total, 0);
  assert.equal(regexStatus.result.total, 0);
});

test("job updates reject $set attempts to change ownership without mutating the job", async () => {
  const before = await jobSnapshot(fixtures.jobA._id);
  const response = await request(`/api/jobs/${fixtures.jobA._id}`, {
    method: "PATCH",
    user: users.recruiterA,
    body: { $set: { createdBy: String(users.recruiterB._id) } },
  });

  assert.equal(response.status, 400);
  assert.deepEqual(await jobSnapshot(fixtures.jobA._id), before);
});

test("job updates reject $set attempts to bypass salary validation", async () => {
  const before = await jobSnapshot(fixtures.jobA._id);
  const response = await request(`/api/jobs/${fixtures.jobA._id}`, {
    method: "PATCH",
    user: users.recruiterA,
    body: { $set: { salaryMin: 500, salaryMax: 100 } },
  });

  assert.equal(response.status, 400);
  assert.deepEqual(await jobSnapshot(fixtures.jobA._id), before);
});

test("job updates reject invalid salary and experience ranges without mutation", async () => {
  const invalidUpdates = [
    { salaryMin: 500, salaryMax: 100 },
    { experienceMin: 6, experienceMax: 2 },
  ];

  for (const body of invalidUpdates) {
    const before = await jobSnapshot(fixtures.jobA._id);
    const response = await request(`/api/jobs/${fixtures.jobA._id}`, {
      method: "PATCH",
      user: users.recruiterA,
      body,
    });

    assert.equal(response.status, 400);
    assert.deepEqual(await jobSnapshot(fixtures.jobA._id), before);
  }
});

test("job updates reject protected, unexpected, and nested fields without mutation", async () => {
  const invalidUpdates = [
    { createdBy: String(users.recruiterB._id) },
    { ownerId: String(users.recruiterB._id) },
    { title: { $set: "Injected title" } },
  ];

  for (const body of invalidUpdates) {
    const before = await jobSnapshot(fixtures.jobA._id);
    const response = await request(`/api/jobs/${fixtures.jobA._id}`, {
      method: "PATCH",
      user: users.recruiterA,
      body,
    });

    assert.equal(response.status, 400);
    assert.deepEqual(await jobSnapshot(fixtures.jobA._id), before);
  }
});

test("job updates validate required fields and enum values without mutation", async () => {
  const invalidUpdates = [
    { title: "" },
    { employmentType: "Unknown" },
    { status: "Published" },
  ];

  for (const body of invalidUpdates) {
    const before = await jobSnapshot(fixtures.jobA._id);
    const response = await request(`/api/jobs/${fixtures.jobA._id}`, {
      method: "PATCH",
      user: users.recruiterA,
      body,
    });

    assert.equal(response.status, 400);
    assert.deepEqual(await jobSnapshot(fixtures.jobA._id), before);
  }
});

test("recruiters can make legitimate partial job updates", async () => {
  const response = await request(`/api/jobs/${fixtures.jobA._id}`, {
    method: "PATCH",
    user: users.recruiterA,
    body: { title: "Updated Recruiter A Role" },
  });
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.data.title, "Updated Recruiter A Role");
  assert.equal(String(result.data.createdBy), String(users.recruiterA._id));
  assert.equal(result.data.salaryMin, fixtures.jobA.salaryMin);
  assert.equal(result.data.salaryMax, fixtures.jobA.salaryMax);
});

test("recruiters cannot update another recruiter's job", async () => {
  const before = await jobSnapshot(fixtures.jobB._id);
  const response = await request(`/api/jobs/${fixtures.jobB._id}`, {
    method: "PATCH",
    user: users.recruiterA,
    body: { title: "Unauthorized Update" },
  });

  assert.equal(response.status, 404);
  assert.deepEqual(await jobSnapshot(fixtures.jobB._id), before);
});

test("recruiters cannot delete another recruiter's job", async () => {
  const before = await jobSnapshot(fixtures.jobB._id);
  const response = await request(`/api/jobs/${fixtures.jobB._id}`, {
    method: "DELETE",
    user: users.recruiterA,
  });
  const result = await response.json();

  assert.equal(response.status, 404);
  assert.equal(result.message, "Job not found");
  assert.deepEqual(await jobSnapshot(fixtures.jobB._id), before);
});

test("admins can update another recruiter's job without changing its owner", async () => {
  const response = await request(`/api/jobs/${fixtures.jobB._id}`, {
    method: "PATCH",
    user: users.admin,
    body: { title: "Admin Updated Role" },
  });
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.data.title, "Admin Updated Role");
  assert.equal(String(result.data.createdBy), String(users.recruiterB._id));
});

test("admins can delete another recruiter's job", async () => {
  const response = await request(`/api/jobs/${fixtures.jobB._id}`, {
    method: "DELETE",
    user: users.admin,
  });
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.message, "Job deleted successfully");
  assert.equal(String(result.data._id), String(fixtures.jobB._id));
  assert.equal(String(result.data.createdBy), String(users.recruiterB._id));
  assert.equal(await Job.findById(fixtures.jobB._id), null);
});

test("recruiters can access candidates they created", async () => {
  const createResponse = await request("/api/candidates", {
    method: "POST",
    user: users.recruiterA,
    body: {
      name: "New Recruiter A Candidate",
      email: "new-candidate-a@example.test",
      phone: "5550101010",
      location: "Test City A",
      experience: 0,
    },
  });
  const created = await createResponse.json();
  const stored = await Candidate.findById(created.data._id).select("+createdBy");
  const ownerDetail = await request(`/api/candidates/${created.data._id}`, {
    user: users.recruiterA,
  });
  const otherRecruiterDetail = await request(
    `/api/candidates/${created.data._id}`,
    { user: users.recruiterB }
  );

  assert.equal(createResponse.status, 201);
  assert.equal(String(stored.createdBy), String(users.recruiterA._id));
  assert.equal(ownerDetail.status, 200);
  assert.equal(otherRecruiterDetail.status, 404);
});

test("recruiters can access candidates associated with applications for their jobs", async () => {
  const response = await request(
    `/api/candidates/${fixtures.candidateA._id}`,
    { user: users.recruiterA }
  );
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.data.email, fixtures.candidateA.email);
});

test("recruiters cannot access another recruiter's unrelated candidate", async () => {
  const response = await request(
    `/api/candidates/${fixtures.candidatePrivate._id}`,
    { user: users.recruiterA }
  );

  assert.equal(response.status, 404);
});

test("unlinked legacy candidates remain admin-only", async () => {
  const recruiterResponse = await request(
    `/api/candidates/${fixtures.candidateLegacy._id}`,
    { user: users.recruiterA }
  );
  const adminResponse = await request(
    `/api/candidates/${fixtures.candidateLegacy._id}`,
    { user: users.admin }
  );

  assert.equal(recruiterResponse.status, 404);
  assert.equal(adminResponse.status, 200);
});

test("recruiters cannot update or delete another recruiter's unrelated candidate", async () => {
  const before = await Candidate.findById(fixtures.candidatePrivate._id)
    .select("+createdBy")
    .lean();
  const updateResponse = await request(
    `/api/candidates/${fixtures.candidatePrivate._id}`,
    {
      method: "PATCH",
      user: users.recruiterA,
      body: { name: "Unauthorized Candidate Update" },
    }
  );
  const deleteResponse = await request(
    `/api/candidates/${fixtures.candidatePrivate._id}`,
    { method: "DELETE", user: users.recruiterA }
  );
  const after = await Candidate.findById(fixtures.candidatePrivate._id)
    .select("+createdBy")
    .lean();

  assert.equal(updateResponse.status, 404);
  assert.equal(deleteResponse.status, 404);
  assert.equal(after.name, before.name);
  assert.equal(String(after.createdBy), String(before.createdBy));
});

test("candidate search, pagination, and counts respect recruiter scope", async () => {
  const firstPageResponse = await request(
    "/api/candidates?page=1&limit=1",
    { user: users.recruiterA }
  );
  const secondPageResponse = await request(
    "/api/candidates?page=2&limit=1",
    { user: users.recruiterA }
  );
  const firstPage = await firstPageResponse.json();
  const secondPage = await secondPageResponse.json();
  const ownedIds = new Set([
    String(fixtures.candidateA._id),
    String(fixtures.candidateOwnedByA._id),
  ]);
  const visibleIds = [
    ...firstPage.data.map((candidate) => candidate._id),
    ...secondPage.data.map((candidate) => candidate._id),
  ];
  const scopedSearchResponse = await request(
    "/api/candidates?search=Candidate%20A",
    { user: users.recruiterA }
  );
  const scopedSearch = await scopedSearchResponse.json();
  const privateSearchResponse = await request(
    "/api/candidates?search=Private%20Recruiter%20B",
    { user: users.recruiterA }
  );
  const privateSearch = await privateSearchResponse.json();

  assert.equal(firstPageResponse.status, 200);
  assert.equal(firstPage.total, 2);
  assert.equal(firstPage.count, 1);
  assert.equal(firstPage.pagination.totalPages, 2);
  assert.equal(secondPage.total, 2);
  assert.equal(secondPage.count, 1);
  assert.equal(new Set(visibleIds).size, 2);
  assert.ok(visibleIds.every((id) => ownedIds.has(id)));
  assert.equal(scopedSearch.total, 1);
  assert.equal(scopedSearch.data[0].email, fixtures.candidateA.email);
  assert.equal(privateSearch.total, 0);
  assert.equal(privateSearch.count, 0);
  assert.deepEqual(privateSearch.data, []);
});

test("admins can access all candidates", async () => {
  const listResponse = await request("/api/candidates?limit=100", {
    user: users.admin,
  });
  const list = await listResponse.json();
  const detailResponse = await request(
    `/api/candidates/${fixtures.candidatePrivate._id}`,
    { user: users.admin }
  );
  const updateResponse = await request(
    `/api/candidates/${fixtures.candidatePrivate._id}`,
    {
      method: "PATCH",
      user: users.admin,
      body: { name: "Admin Updated Private Candidate" },
    }
  );
  const deleteResponse = await request(
    `/api/candidates/${fixtures.candidatePrivate._id}`,
    { method: "DELETE", user: users.admin }
  );

  assert.equal(listResponse.status, 200);
  assert.equal(list.total, 5);
  assert.equal(list.count, 5);
  assert.equal(detailResponse.status, 200);
  assert.equal(updateResponse.status, 200);
  assert.equal(deleteResponse.status, 200);
});

test("recruiters cannot attach another recruiter's unrelated candidate to their application", async () => {
  const response = await request(
    `/api/applications/${fixtures.applicationA._id}`,
    {
      method: "PUT",
      user: users.recruiterA,
      body: { candidateId: String(fixtures.candidatePrivate._id) },
    }
  );
  const application = await Application.findById(fixtures.applicationA._id);

  assert.equal(response.status, 404);
  assert.equal(
    String(application.candidateId),
    String(fixtures.candidateA._id)
  );
});

test("public registration forces privileged role requests to candidate and omits password hashes", async () => {
  const password = "registration-test-password";
  const registrations = [
    ["registered-admin@example.test", "admin"],
    ["registered-recruiter@example.test", "recruiter"],
  ];

  for (const [email, requestedRole] of registrations) {
    const response = await request("/api/auth/register", {
      method: "POST",
      body: {
        name: "Registered Candidate",
        email,
        password,
        role: requestedRole,
      },
    });
    const result = await response.json();
    const user = await User.findOne({ email }).select("+password");

    assert.equal(response.status, 201);
    assert.equal(result.data.role, "candidate");
    assert.equal(Object.hasOwn(result.data, "password"), false);
    assert.ok(user);
    assert.equal(user.role, "candidate");
    assert.notEqual(user.password, password);
    assert.equal(await user.comparePassword(password), true);
    assert.equal(await User.countDocuments({ email }), 1);
  }
});

test("login accepts valid credentials and returns a usable token without a password hash", async () => {
  const response = await request("/api/auth/login", {
    method: "POST",
    body: {
      email: "user-candidate@example.test",
      password: "integration-test-password",
    },
  });
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(typeof result.token, "string");
  assert.ok(result.token.length > 0);
  assert.equal(result.data.role, "candidate");
  assert.equal(Object.hasOwn(result.data, "password"), false);

  const currentUserResponse = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${result.token}` },
  });
  const currentUser = await currentUserResponse.json();

  assert.equal(currentUserResponse.status, 200);
  assert.equal(currentUser.data.email, "user-candidate@example.test");
  assert.equal(currentUser.data.role, "candidate");
  assert.equal(Object.hasOwn(currentUser.data, "password"), false);
});

test("login rejects an incorrect password without returning a token", async () => {
  const response = await request("/api/auth/login", {
    method: "POST",
    body: {
      email: "user-candidate@example.test",
      password: "incorrect-integration-password",
    },
  });
  const result = await response.json();

  assert.equal(response.status, 401);
  assert.equal(result.token, undefined);
  assert.equal(result.data, undefined);
});

test("public registration rejects duplicate emails without changing the existing account", async () => {
  const countBefore = await User.countDocuments();
  const response = await request("/api/auth/register", {
    method: "POST",
    body: {
      name: "Duplicate Recruiter",
      email: "recruiter-a@example.test",
      password: "duplicate-registration-password",
      role: "recruiter",
    },
  });
  const result = await response.json();
  const existingUser = await User.findOne({
    email: "recruiter-a@example.test",
  }).select("+password");

  assert.equal(response.status, 409);
  assert.equal(await User.countDocuments(), countBefore);
  assert.equal(existingUser.role, "recruiter");
  assert.equal(
    await existingUser.comparePassword("integration-test-password"),
    true
  );
  assert.equal(result.data, undefined);
});

test("candidate profile ownership is derived from the authenticated account", async () => {
  const protectedResponse = await request("/api/candidates/me", {
    method: "PUT",
    user: users.candidateUser,
    body: {
      name: "Impersonated Name",
      email: "recruiter-a@example.test",
      userId: String(users.recruiterA._id),
      createdBy: String(users.recruiterA._id),
      location: "Test City",
    },
  });
  assert.equal(protectedResponse.status, 400);

  const saveResponse = await request("/api/candidates/me", {
    method: "PUT",
    user: users.candidateUser,
    body: {
      phone: "5550101999",
      location: "Candidate City",
      experience: 4,
      skills: ["React", "Node.js"],
    },
  });
  const saved = await saveResponse.json();
  const stored = await Candidate.findOne({
    userId: users.candidateUser._id,
  }).select("+userId +createdBy");
  const ownProfileResponse = await request("/api/candidates/me", {
    user: users.candidateUser,
  });
  const ownProfile = await ownProfileResponse.json();

  assert.equal(saveResponse.status, 200);
  assert.equal(saved.data.name, users.candidateUser.name);
  assert.equal(saved.data.email, users.candidateUser.email);
  assert.equal(Object.hasOwn(saved.data, "userId"), false);
  assert.equal(String(stored.userId), String(users.candidateUser._id));
  assert.equal(stored.createdBy, null);
  assert.equal(ownProfileResponse.status, 200);
  assert.equal(String(ownProfile.data._id), String(stored._id));
});

test("candidate profile setup does not claim an unlinked legacy candidate by email", async () => {
  const legacy = await Candidate.create({
    name: "Legacy Candidate",
    email: users.candidateUser.email,
    location: "Legacy City",
  });
  const response = await request("/api/candidates/me", {
    method: "PUT",
    user: users.candidateUser,
    body: { location: "New City" },
  });
  const stored = await Candidate.findById(legacy._id).select("+userId");

  assert.equal(response.status, 409);
  assert.equal(stored.userId, undefined);
  assert.equal(stored.location, "Legacy City");
});

test("candidate application submission derives candidate identity and prevents duplicates", async () => {
  const profileResponse = await request("/api/candidates/me", {
    method: "PUT",
    user: users.candidateUser,
    body: { location: "Candidate City", experience: 2 },
  });
  const profile = await profileResponse.json();
  const response = await request("/api/applications", {
    method: "POST",
    user: users.candidateUser,
    body: {
      jobId: String(fixtures.jobA._id),
      candidateId: String(fixtures.candidateB._id),
    },
  });
  assert.equal(response.status, 400);

  const firstResponse = await request("/api/applications", {
    method: "POST",
    user: users.candidateUser,
    body: { jobId: String(fixtures.jobA._id) },
  });
  const first = await firstResponse.json();
  const duplicateResponse = await request("/api/applications", {
    method: "POST",
    user: users.candidateUser,
    body: { jobId: String(fixtures.jobA._id) },
  });
  const stored = await Application.findById(first.data?._id)
    .select("+applicantUserId")
    .lean();

  assert.equal(profileResponse.status, 200);
  assert.equal(response.status, 400);
  assert.equal(firstResponse.status, 201);
  assert.equal(first.data.status, "Applied");
  assert.equal(String(first.data.candidateId), String(profile.data._id));
  assert.equal(Object.hasOwn(first.data, "applicantUserId"), false);
  assert.equal(
    String(stored.applicantUserId),
    String(users.candidateUser._id)
  );
  assert.equal(duplicateResponse.status, 409);
  assert.equal(
    await Application.countDocuments({
      candidateId: profile.data._id,
      jobId: fixtures.jobA._id,
    }),
    1
  );
});

test("only candidates with a profile can submit applications", async () => {
  const unauthenticated = await request("/api/applications", {
    method: "POST",
    body: { jobId: String(fixtures.jobA._id) },
  });
  const recruiterResponse = await request("/api/applications", {
    method: "POST",
    user: users.recruiterA,
    body: { jobId: String(fixtures.jobA._id) },
  });
  const adminResponse = await request("/api/applications", {
    method: "POST",
    user: users.admin,
    body: { jobId: String(fixtures.jobA._id) },
  });
  const candidateWithoutProfile = await request("/api/applications", {
    method: "POST",
    user: users.candidateUser,
    body: { jobId: String(fixtures.jobA._id) },
  });

  assert.equal(unauthenticated.status, 401);
  assert.equal(recruiterResponse.status, 403);
  assert.equal(adminResponse.status, 403);
  assert.equal(candidateWithoutProfile.status, 409);
  assert.equal(await Application.countDocuments(), 2);
});

test("candidate application history is identity-scoped and status remains recruiter-controlled", async () => {
  const profileResponse = await request("/api/candidates/me", {
    method: "PUT",
    user: users.candidateUser,
    body: { location: "Candidate City" },
  });
  const profile = await profileResponse.json();
  const otherUser = await User.create({
    name: "Other Candidate",
    email: "history-other-candidate@example.test",
    password: "integration-test-password",
    role: "candidate",
  });
  const otherProfileResponse = await request("/api/candidates/me", {
    method: "PUT",
    user: otherUser,
    body: { location: "Other City" },
  });
  const otherProfile = await otherProfileResponse.json();
  const firstApplication = await request("/api/applications", {
    method: "POST",
    user: users.candidateUser,
    body: { jobId: String(fixtures.jobA._id) },
  });
  const secondApplication = await request("/api/applications", {
    method: "POST",
    user: otherUser,
    body: { jobId: String(fixtures.jobB._id) },
  });
  const historyResponse = await request("/api/applications/mine", {
    user: users.candidateUser,
  });
  const history = await historyResponse.json();
  const candidateUpdate = await request(
    `/api/applications/${(await firstApplication.json()).data._id}`,
    {
      method: "PATCH",
      user: users.candidateUser,
      body: { status: "Hired" },
    }
  );

  assert.equal(profileResponse.status, 200);
  assert.equal(otherProfileResponse.status, 200);
  assert.equal(firstApplication.status, 201);
  assert.equal(secondApplication.status, 201);
  assert.equal(historyResponse.status, 200);
  assert.equal(history.total, 1);
  assert.equal(history.data.length, 1);
  assert.equal(
    String(history.data[0].candidateId._id),
    String(profile.data._id)
  );
  assert.notEqual(
    String(history.data[0].candidateId._id),
    String(otherProfile.data._id)
  );
  assert.equal(candidateUpdate.status, 403);
});

test("saved jobs are private, persistent, and duplicate-safe", async () => {
  const firstResponse = await request("/api/saved-jobs", {
    method: "POST",
    user: users.candidateUser,
    body: { jobId: String(fixtures.jobA._id) },
  });
  const first = await firstResponse.json();
  const duplicateResponse = await request("/api/saved-jobs", {
    method: "POST",
    user: users.candidateUser,
    body: { jobId: String(fixtures.jobA._id) },
  });
  const ownListResponse = await request("/api/saved-jobs", {
    user: users.candidateUser,
  });
  const ownList = await ownListResponse.json();
  const anotherCandidateList = await request("/api/saved-jobs", {
    user: users.otherCandidateUser,
  });
  const anotherCandidateJobs = await anotherCandidateList.json();
  const crossRemoveResponse = await request(
    `/api/saved-jobs/${fixtures.jobA._id}`,
    { method: "DELETE", user: users.otherCandidateUser }
  );
  const removeResponse = await request(
    `/api/saved-jobs/${fixtures.jobA._id}`,
    { method: "DELETE", user: users.candidateUser }
  );

  assert.equal(firstResponse.status, 201);
  assert.equal(Object.hasOwn(first.data, "userId"), false);
  assert.equal(duplicateResponse.status, 409);
  assert.equal(ownListResponse.status, 200);
  assert.equal(ownList.data.length, 1);
  assert.equal(String(ownList.data[0].jobId), String(fixtures.jobA._id));
  assert.equal(anotherCandidateList.status, 200);
  assert.equal(anotherCandidateJobs.data.length, 0);
  assert.equal(crossRemoveResponse.status, 404);
  assert.equal(removeResponse.status, 200);
  assert.equal(await SavedJob.countDocuments(), 0);
});

test("recruiter dashboard statistics are ownership-scoped while admins retain global totals", async () => {
  const recruiterResponse = await request("/api/dashboard", {
    user: users.recruiterA,
  });
  const recruiterStats = await recruiterResponse.json();
  const adminResponse = await request("/api/dashboard", {
    user: users.admin,
  });
  const adminStats = await adminResponse.json();

  assert.equal(recruiterResponse.status, 200);
  assert.equal(recruiterStats.data.totalJobs, 1);
  assert.equal(recruiterStats.data.totalApplications, 1);
  assert.equal(recruiterStats.data.applicationsByStatus.Applied, 1);
  assert.ok(
    recruiterStats.data.recentApplications.every(
      (application) =>
        String(application.jobId._id) === String(fixtures.jobA._id)
    )
  );
  assert.equal(adminResponse.status, 200);
  assert.equal(adminStats.data.totalJobs, 2);
  assert.equal(adminStats.data.totalApplications, 2);
});

test("job filters support company, experience, salary, and sorting constraints", async () => {
  const response = await request(
    `/api/jobs?companyId=${company._id}&experienceMin=2&experienceMax=4&salaryMin=1&salaryMax=200000&sortBy=title&order=asc`
  );
  const result = await response.json();
  const invalidFilter = await request("/api/jobs?salaryMin=not-a-number");

  assert.equal(response.status, 200);
  assert.equal(result.total, 1);
  assert.equal(result.data[0].title, "Recruiter A Test Role");
  assert.equal(invalidFilter.status, 400);
});
