import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import app from "../src/app.js";
import { createAuthToken } from "../src/utils/jwt.js";

const originalJwtSecret = process.env.JWT_SECRET;
process.env.JWT_SECRET = "local-route-test-secret";
let server;
let baseUrl;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });

  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (originalJwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalJwtSecret;
  }

  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test("API status route responds successfully", async () => {
  const response = await fetch(`${baseUrl}/api/status`);
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.status, "running");
});

test("protected write routes reject unauthenticated callers", async () => {
  const routes = [
    ["POST", "/api/jobs"],
    ["POST", "/api/candidates"],
    ["POST", "/api/companies"],
    ["PATCH", "/api/applications/507f1f77bcf86cd799439011"],
    ["GET", "/api/auth/me"],
  ];

  for (const [method, path] of routes) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: method === "GET" ? undefined : JSON.stringify({}),
    });

    assert.equal(response.status, 401, `${method} ${path} should require auth`);
  }
});

test("public application submission is disabled until candidate identity can be verified", async () => {
  const response = await fetch(`${baseUrl}/api/applications`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      candidateId: "507f1f77bcf86cd799439011",
      jobId: "507f1f77bcf86cd799439012",
    }),
  });
  const result = await response.json();

  assert.equal(response.status, 403);
  assert.match(result.message, /No application was created/);
  assert.equal(result.data, undefined);
});

test("invalid bearer tokens are rejected without database access", async () => {
  const response = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: "Bearer not-a-valid-token" },
  });
  const result = await response.json();

  assert.equal(response.status, 401);
  assert.equal(result.message, "Invalid or expired token");
});

test("expired tokens are rejected by the current-user route", async () => {
  const originalExpiresIn = process.env.JWT_EXPIRES_IN;
  process.env.JWT_EXPIRES_IN = "-1s";
  let token;

  try {
    token = createAuthToken({
      _id: "507f1f77bcf86cd799439011",
      role: "candidate",
    });
  } finally {
    if (originalExpiresIn === undefined) {
      delete process.env.JWT_EXPIRES_IN;
    } else {
      process.env.JWT_EXPIRES_IN = originalExpiresIn;
    }
  }

  const response = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  assert.equal(response.status, 401);
});

test("tokens with invalid user IDs are rejected before database access", async () => {
  const token = createAuthToken({
    _id: "not-an-object-id",
    role: "candidate",
  });
  const response = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  assert.equal(response.status, 401);
});
