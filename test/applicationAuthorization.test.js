import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import app from "../src/app.js";
import Application from "../src/models/Application.js";
import Candidate from "../src/models/Candidate.js";
import Job from "../src/models/Job.js";
import User from "../src/models/User.js";
import { createAuthToken } from "../src/utils/jwt.js";

const originalJwtSecret = process.env.JWT_SECRET;
const userIds = {
  recruiterA: "507f1f77bcf86cd799439011",
  recruiterB: "507f1f77bcf86cd799439012",
  admin: "507f1f77bcf86cd799439013",
  candidate: "507f1f77bcf86cd799439014",
};
const jobIds = {
  recruiterA: "507f1f77bcf86cd799439021",
  recruiterB: "507f1f77bcf86cd799439022",
  deleted: "507f1f77bcf86cd799439023",
};
const candidateIds = {
  recruiterA: "507f1f77bcf86cd799439031",
  recruiterB: "507f1f77bcf86cd799439032",
  deletedJob: "507f1f77bcf86cd799439033",
};
const applicationIds = {
  recruiterA: "507f1f77bcf86cd799439041",
  recruiterB: "507f1f77bcf86cd799439042",
  deletedJob: "507f1f77bcf86cd799439043",
};

let server;
let baseUrl;
let jobs;
let candidates;
let applications;
let candidateCreateCalls;
let candidateExistsCalls;
let applicationCreateCalls;
const originalMethods = [];

function replaceMethod(target, name, implementation) {
  const hadOwnProperty = Object.prototype.hasOwnProperty.call(target, name);
  const original = target[name];
  target[name] = implementation;

  originalMethods.push(() => {
    if (hadOwnProperty) {
      target[name] = original;
    } else {
      delete target[name];
    }
  });
}

function makeQuery(result) {
  let skip = 0;
  let limit = Infinity;

  return {
    populate() {
      return this;
    },
    sort() {
      return this;
    },
    skip(value) {
      skip = value;
      return this;
    },
    limit(value) {
      limit = value;
      return this;
    },
    then(resolve, reject) {
      const value = Array.isArray(result)
        ? result.slice(skip, skip + limit)
        : result;
      return Promise.resolve(value).then(resolve, reject);
    },
  };
}

function matches(application, filter) {
  if (filter.$and && !filter.$and.every((clause) => matches(application, clause))) {
    return false;
  }

  if (filter._id && String(application._id) !== String(filter._id)) {
    return false;
  }

  const allowedJobIds = filter.jobId?.$in;
  if (
    allowedJobIds &&
    !allowedJobIds.some(
      (jobId) => String(jobId) === String(application.jobId)
    )
  ) {
    return false;
  }

  if (filter.jobId && !allowedJobIds &&
      String(filter.jobId) !== String(application.jobId)) {
    return false;
  }

  if (filter.status && filter.status !== application.status) {
    return false;
  }

  if (
    filter.candidateId?.$in &&
    !filter.candidateId.$in.some(
      (candidateId) => String(candidateId) === String(application.candidateId)
    )
  ) {
    return false;
  }

  return true;

}

function matchesCandidate(candidate, filter) {
  if (
    filter._id &&
    typeof filter._id !== "object" &&
    String(candidate._id) !== String(filter._id)
  ) {
    return false;
  }

  if (
    filter._id?.$in &&
    !filter._id.$in.some(
      (candidateId) => String(candidateId) === String(candidate._id)
    )
  ) {
    return false;
  }

  if (
    filter.createdBy &&
    String(candidate.createdBy) !== String(filter.createdBy)
  ) {
    return false;
  }

  if (filter.$and && !filter.$and.every((clause) => matchesCandidate(candidate, clause))) {
    return false;
  }

  if (filter.$or && !filter.$or.some((clause) => matchesCandidate(candidate, clause))) {
    return false;
  }

  return true;
}

function populateApplication(application) {
  if (!application) {
    return null;
  }

  return {
    ...application,
    candidateId:
      candidates.get(String(application.candidateId)) || null,
    jobId: jobs.get(String(application.jobId)) || null,
  };
}

function resetFixture() {
  jobs = new Map([
    [
      jobIds.recruiterA,
      {
        _id: jobIds.recruiterA,
        createdBy: userIds.recruiterA,
        title: "Recruiter A job",
        status: "Open",
      },
    ],
    [
      jobIds.recruiterB,
      {
        _id: jobIds.recruiterB,
        createdBy: userIds.recruiterB,
        title: "Recruiter B job",
        status: "Open",
      },
    ],
  ]);
  candidates = new Map([
    [
      candidateIds.recruiterA,
      {
        _id: candidateIds.recruiterA,
        name: "Candidate A",
        email: "candidate-a@example.test",
        phone: "1111111111",
        location: "A City",
        createdBy: userIds.recruiterA,
      },
    ],
    [
      candidateIds.recruiterB,
      {
        _id: candidateIds.recruiterB,
        name: "Candidate B",
        email: "candidate-b@example.test",
        phone: "2222222222",
        location: "B City",
        createdBy: userIds.recruiterB,
      },
    ],
    [
      candidateIds.deletedJob,
      {
        _id: candidateIds.deletedJob,
        name: "Orphaned Candidate",
        email: "orphan@example.test",
        phone: "3333333333",
        location: "C City",
      },
    ],
  ]);
  applications = [
    {
      _id: applicationIds.recruiterA,
      candidateId: candidateIds.recruiterA,
      jobId: jobIds.recruiterA,
      status: "Applied",
    },
    {
      _id: applicationIds.recruiterB,
      candidateId: candidateIds.recruiterB,
      jobId: jobIds.recruiterB,
      status: "Applied",
    },
    {
      _id: applicationIds.deletedJob,
      candidateId: candidateIds.deletedJob,
      jobId: jobIds.deleted,
      status: "Applied",
    },
  ];
  candidateCreateCalls = 0;
  candidateExistsCalls = 0;
  applicationCreateCalls = 0;
}

function tokenFor(role) {
  const id =
    role === "recruiter"
      ? userIds.recruiterA
      : role === "admin"
        ? userIds.admin
        : userIds.candidate;

  return createAuthToken({ _id: id, role });
}

async function request(path, { method = "GET", role, body } = {}) {
  const headers = {};

  if (role) {
    headers.Authorization = `Bearer ${tokenFor(role)}`;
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

before(async () => {
  process.env.JWT_SECRET = "local-application-authorization-test-secret";
  resetFixture();

  replaceMethod(User, "findById", (id) => ({
    select: async () => {
      const user = Object.entries(userIds).find(
        ([, userId]) => userId === String(id)
      );
      const role =
        user?.[0] === "recruiterA" || user?.[0] === "recruiterB"
          ? "recruiter"
          : user?.[0] === "admin"
            ? "admin"
            : "candidate";

      return { _id: String(id), name: "Test User", email: "user@example.test", role };
    },
  }));
  replaceMethod(Job, "distinct", async (_field, filter) =>
    [...jobs.values()]
      .filter((job) => String(job.createdBy) === String(filter.createdBy))
      .map((job) => job._id)
  );
  replaceMethod(Job, "findById", async (id) => jobs.get(String(id)) || null);
  replaceMethod(Candidate, "findById", async (id) =>
    candidates.get(String(id)) || null
  );
  replaceMethod(Candidate, "findOne", async (filter) =>
    [...candidates.values()].find((candidate) =>
      matchesCandidate(candidate, filter)
    ) || null
  );
  replaceMethod(Candidate, "exists", async () => {
    candidateExistsCalls += 1;
    return false;
  });
  replaceMethod(Candidate, "create", async () => {
    candidateCreateCalls += 1;
    throw new Error("Candidate creation should not be reached by public submission");
  });
  replaceMethod(Application, "find", (filter = {}) =>
    makeQuery(
      applications
        .filter((application) => matches(application, filter))
        .map(populateApplication)
        .sort((left, right) => left._id.localeCompare(right._id))
    )
  );
  replaceMethod(Application, "countDocuments", async (filter = {}) =>
    applications.filter((application) => matches(application, filter)).length
  );
  replaceMethod(Application, "distinct", async (field, filter) =>
    [...new Set(
      applications
        .filter((application) =>
          filter.jobId.$in.some(
            (jobId) => String(jobId) === String(application.jobId)
          )
        )
        .map((application) => application[field])
    )]
  );
  replaceMethod(Application, "findOne", (filter) =>
    makeQuery(
      populateApplication(
        applications.find((application) => matches(application, filter))
      )
    )
  );
  replaceMethod(Application, "findOneAndUpdate", (filter, update) => {
    const application = applications.find((item) => matches(item, filter));

    if (application) {
      Object.assign(application, update);
    }

    return makeQuery(populateApplication(application));
  });
  replaceMethod(Application, "findOneAndDelete", async (filter) => {
    const index = applications.findIndex((item) => matches(item, filter));
    return index === -1 ? null : populateApplication(applications.splice(index, 1)[0]);
  });
  replaceMethod(Application, "create", async () => {
    applicationCreateCalls += 1;
    throw new Error("Application creation should not be reached by public submission");
  });

  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(() => {
  resetFixture();
});

after(async () => {
  for (const restore of originalMethods.reverse()) {
    restore();
  }

  if (originalJwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalJwtSecret;
  }

  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test("recruiters only list applications for their own jobs", async () => {
  const response = await request("/api/applications", { role: "recruiter" });
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.count, 1);
  assert.equal(result.data[0].candidateId.email, "candidate-a@example.test");
  assert.equal(
    JSON.stringify(result).includes("candidate-b@example.test"),
    false
  );
});

test("recruiters cannot view, update, or delete another recruiter's application", async () => {
  const detail = await request(`/api/applications/${applicationIds.recruiterB}`, {
    role: "recruiter",
  });
  const update = await request(`/api/applications/${applicationIds.recruiterB}`, {
    method: "PATCH",
    role: "recruiter",
    body: { status: "Shortlisted" },
  });
  const deletion = await request(
    `/api/applications/${applicationIds.recruiterB}`,
    { method: "DELETE", role: "recruiter" }
  );

  assert.equal(detail.status, 404);
  assert.equal(update.status, 404);
  assert.equal(deletion.status, 404);
  assert.equal(applications.find((item) => item._id === applicationIds.recruiterB).status, "Applied");
  assert.equal(
    applications.some((item) => item._id === applicationIds.recruiterB),
    true
  );
});

test("admins can access and manage applications across recruiters", async () => {
  const list = await request("/api/applications", { role: "admin" });
  const listResult = await list.json();
  const detail = await request(`/api/applications/${applicationIds.recruiterB}`, {
    role: "admin",
  });
  const update = await request(`/api/applications/${applicationIds.recruiterB}`, {
    method: "PATCH",
    role: "admin",
    body: { status: "Shortlisted" },
  });
  const deletion = await request(
    `/api/applications/${applicationIds.recruiterB}`,
    { method: "DELETE", role: "admin" }
  );

  assert.equal(list.status, 200);
  assert.equal(listResult.count, 3);
  assert.equal(detail.status, 200);
  assert.equal(update.status, 200);
  assert.equal(deletion.status, 200);
  assert.equal(
    applications.some((item) => item._id === applicationIds.recruiterB),
    false
  );
});

test("candidate accounts cannot access recruiter application routes", async () => {
  const response = await request("/api/applications", { role: "candidate" });

  assert.equal(response.status, 403);
});

test("candidate accounts cannot view application details", async () => {
  const response = await request(
    `/api/applications/${applicationIds.recruiterA}`,
    { role: "candidate" }
  );

  assert.equal(response.status, 403);
});

test("candidate accounts cannot PUT application updates", async () => {
  const response = await request(
    `/api/applications/${applicationIds.recruiterA}`,
    {
      method: "PUT",
      role: "candidate",
      body: { status: "Shortlisted" },
    }
  );

  assert.equal(response.status, 403);
  assert.equal(
    applications.find((item) => item._id === applicationIds.recruiterA).status,
    "Applied"
  );
});

test("candidate accounts cannot PATCH application status", async () => {
  const response = await request(
    `/api/applications/${applicationIds.recruiterA}`,
    {
      method: "PATCH",
      role: "candidate",
      body: { status: "Shortlisted" },
    }
  );

  assert.equal(response.status, 403);
  assert.equal(
    applications.find((item) => item._id === applicationIds.recruiterA).status,
    "Applied"
  );
});

test("candidate accounts cannot delete applications", async () => {
  const response = await request(
    `/api/applications/${applicationIds.recruiterA}`,
    { method: "DELETE", role: "candidate" }
  );

  assert.equal(response.status, 403);
  assert.equal(
    applications.some((item) => item._id === applicationIds.recruiterA),
    true
  );
});

test("missing job references are excluded for recruiters and safe for admins", async () => {
  const recruiterList = await request("/api/applications", {
    role: "recruiter",
  });
  const recruiterDetail = await request(
    `/api/applications/${applicationIds.deletedJob}`,
    { role: "recruiter" }
  );
  const recruiterUpdate = await request(
    `/api/applications/${applicationIds.deletedJob}`,
    { method: "PATCH", role: "recruiter", body: { status: "Rejected" } }
  );
  const recruiterDelete = await request(
    `/api/applications/${applicationIds.deletedJob}`,
    { method: "DELETE", role: "recruiter" }
  );
  const adminDetail = await request(
    `/api/applications/${applicationIds.deletedJob}`,
    { role: "admin" }
  );
  const adminResult = await adminDetail.json();
  const adminDelete = await request(
    `/api/applications/${applicationIds.deletedJob}`,
    { method: "DELETE", role: "admin" }
  );
  const recruiterResult = await recruiterList.json();

  assert.equal(recruiterResult.count, 1);
  assert.equal(recruiterDetail.status, 404);
  assert.equal(recruiterUpdate.status, 404);
  assert.equal(recruiterDelete.status, 404);
  assert.equal(adminDetail.status, 200);
  assert.equal(adminResult.data.jobId, null);
  assert.equal(adminDelete.status, 200);
});

test("recruiters cannot PUT another recruiter's application", async () => {
  const response = await request(
    `/api/applications/${applicationIds.recruiterB}`,
    {
      method: "PUT",
      role: "recruiter",
      body: { status: "Shortlisted" },
    }
  );

  assert.equal(response.status, 404);
  assert.equal(
    applications.find((item) => item._id === applicationIds.recruiterB).status,
    "Applied"
  );
});

test("admin application lists safely include applications with deleted jobs", async () => {
  const response = await request("/api/applications", { role: "admin" });
  const result = await response.json();
  const orphanedApplication = result.data.find(
    (application) => application._id === applicationIds.deletedJob
  );

  assert.equal(response.status, 200);
  assert.equal(result.count, 3);
  assert.ok(orphanedApplication);
  assert.equal(orphanedApplication.jobId, null);
});

test("admins can update an application with a deleted job reference", async () => {
  const response = await request(
    `/api/applications/${applicationIds.deletedJob}`,
    {
      method: "PUT",
      role: "admin",
      body: { status: "Shortlisted" },
    }
  );
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.data.status, "Shortlisted");
  assert.equal(result.data.jobId, null);
  assert.equal(
    applications.find((item) => item._id === applicationIds.deletedJob).status,
    "Shortlisted"
  );
});

test("recruiters cannot move their application to another recruiter's job", async () => {
  const response = await request(
    `/api/applications/${applicationIds.recruiterA}`,
    {
      method: "PUT",
      role: "recruiter",
      body: { jobId: jobIds.recruiterB },
    }
  );

  assert.equal(response.status, 404);
  assert.equal(
    applications.find((item) => item._id === applicationIds.recruiterA).jobId,
    jobIds.recruiterA
  );
});

test("recruiters cannot attach another recruiter's unrelated candidate to their application", async () => {
  const response = await request(
    `/api/applications/${applicationIds.recruiterA}`,
    {
      method: "PUT",
      role: "recruiter",
      body: { candidateId: candidateIds.recruiterB },
    }
  );

  assert.equal(response.status, 404);
  assert.equal(
    applications.find((item) => item._id === applicationIds.recruiterA).candidateId,
    candidateIds.recruiterA
  );
});

test("application updates reject operator fields that could bypass ownership checks", async () => {
  const response = await request(
    `/api/applications/${applicationIds.recruiterA}`,
    {
      method: "PUT",
      role: "recruiter",
      body: { $set: { jobId: jobIds.recruiterB } },
    }
  );

  assert.equal(response.status, 400);
  assert.equal(
    applications.find((item) => item._id === applicationIds.recruiterA).jobId,
    jobIds.recruiterA
  );
});

test("unauthenticated application submissions do not disclose or create candidate records", async () => {
  const existingEmailSubmission = {
    candidate: {
      name: "Existing Candidate",
      email: "candidate-b@example.test",
      phone: "2222222222",
      experience: 2,
      location: "B City",
    },
    jobId: jobIds.recruiterA,
  };
  const newEmailSubmission = {
    candidate: {
      ...existingEmailSubmission.candidate,
      email: "new-candidate@example.test",
    },
    jobId: jobIds.recruiterA,
  };
  const existingResponse = await request("/api/applications", {
    method: "POST",
    body: existingEmailSubmission,
  });
  const newResponse = await request("/api/applications", {
    method: "POST",
    body: newEmailSubmission,
  });
  const repeatedResponse = await request("/api/applications", {
    method: "POST",
    body: existingEmailSubmission,
  });
  const existingResult = await existingResponse.json();
  const newResult = await newResponse.json();
  const repeatedResult = await repeatedResponse.json();

  assert.equal(existingResponse.status, 401);
  assert.equal(newResponse.status, 401);
  assert.equal(repeatedResponse.status, 401);
  assert.deepEqual(existingResult, newResult);
  assert.deepEqual(existingResult, repeatedResult);
  assert.equal(existingResult.success, false);
  assert.equal(existingResult.data, undefined);
  assert.equal(candidateExistsCalls, 0);
  assert.equal(candidateCreateCalls, 0);
  assert.equal(applicationCreateCalls, 0);
});
