import assert from "node:assert/strict";
import { after, test } from "node:test";
import {
  createAuthToken,
  verifyAuthToken,
} from "../src/utils/jwt.js";
import { authorize } from "../src/middleware/authMiddleware.js";

const originalSecret = process.env.JWT_SECRET;
process.env.JWT_SECRET = "careerconnect-local-test-secret";

after(() => {
  if (originalSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalSecret;
  }
});

test("auth tokens signed for a user verify with the configured secret", () => {
  const token = createAuthToken({
    _id: "507f1f77bcf86cd799439011",
    role: "recruiter",
  });

  const decoded = verifyAuthToken(token);

  assert.equal(decoded.id, "507f1f77bcf86cd799439011");
  assert.equal(decoded.role, "recruiter");
  assert.ok(Number.isInteger(decoded.iat));
  assert.ok(Number.isInteger(decoded.exp));
});

test("auth tokens signed with a different secret are rejected", () => {
  const token = createAuthToken({
    _id: "507f1f77bcf86cd799439011",
    role: "candidate",
  });

  const configuredSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "different-local-test-secret";

  try {
    assert.throws(() => verifyAuthToken(token), {
      name: "JsonWebTokenError",
    });
  } finally {
    process.env.JWT_SECRET = configuredSecret;
  }
});

test("expired auth tokens are rejected", () => {
  const token = createAuthToken({
    _id: "507f1f77bcf86cd799439011",
    role: "candidate",
  });
  const originalExpiresIn = process.env.JWT_EXPIRES_IN;
  process.env.JWT_EXPIRES_IN = "-1s";

  try {
    const expiredToken = createAuthToken({
      _id: "507f1f77bcf86cd799439011",
      role: "candidate",
    });

    assert.throws(() => verifyAuthToken(expiredToken), {
      name: "TokenExpiredError",
    });
  } finally {
    if (originalExpiresIn === undefined) {
      delete process.env.JWT_EXPIRES_IN;
    } else {
      process.env.JWT_EXPIRES_IN = originalExpiresIn;
    }
  }

  assert.doesNotThrow(() => verifyAuthToken(token));
});

test("role authorization denies missing users and disallowed roles", () => {
  const authorizeRecruiters = authorize("recruiter", "admin");
  const response = {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  let continued = false;

  authorizeRecruiters({ user: null }, response, () => {
    continued = true;
  });
  assert.equal(response.statusCode, 401);
  assert.equal(continued, false);

  response.statusCode = null;
  authorizeRecruiters({ user: { role: "candidate" } }, response, () => {
    continued = true;
  });
  assert.equal(response.statusCode, 403);
  assert.equal(continued, false);

  authorizeRecruiters({ user: { role: "recruiter" } }, response, () => {
    continued = true;
  });
  assert.equal(continued, true);
});
