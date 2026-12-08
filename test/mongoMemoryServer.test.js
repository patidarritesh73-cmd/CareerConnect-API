import assert from "node:assert/strict";
import { test } from "node:test";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { startMemoryMongoServer } from "./helpers/mongoMemoryServer.js";

function fakeMemoryServer(uri, stop = async () => {}) {
  return {
    getUri() {
      return uri;
    },
    stop,
  };
}

test("rejects a non-loopback URI before connecting Mongoose", async (t) => {
  let stopCalls = 0;
  const memoryServer = fakeMemoryServer(
    "mongodb://192.0.2.10:27017/test",
    async () => {
      stopCalls += 1;
    }
  );
  t.mock.method(MongoMemoryServer, "create", async () => memoryServer);
  const connect = t.mock.method(mongoose, "connect", async () => mongoose);

  await assert.rejects(startMemoryMongoServer(), (error) => {
    assert.match(error.cause.message, /not bound to loopback/);
    return true;
  });

  assert.equal(connect.mock.callCount(), 0);
  assert.equal(stopCalls, 1);
});

test("stops the temporary server when Mongoose connection setup fails", async (t) => {
  const connectionError = new Error("Synthetic Mongoose connection failure");
  let stopCalls = 0;
  const memoryServer = fakeMemoryServer(
    "mongodb://127.0.0.1:27017/test",
    async () => {
      stopCalls += 1;
    }
  );
  t.mock.method(MongoMemoryServer, "create", async () => memoryServer);
  t.mock.method(mongoose, "connect", async () => {
    throw connectionError;
  });

  await assert.rejects(startMemoryMongoServer(), (error) => {
    assert.strictEqual(error.cause, connectionError);
    return true;
  });

  assert.equal(stopCalls, 1);
});

test("preserves the startup error when temporary-server cleanup also fails", async (t) => {
  const startupError = new Error("Synthetic connection failure");
  const cleanupError = new Error("Synthetic stop failure");
  const memoryServer = fakeMemoryServer(
    "mongodb://127.0.0.1:27017/test",
    async () => {
      throw cleanupError;
    }
  );
  t.mock.method(MongoMemoryServer, "create", async () => memoryServer);
  t.mock.method(mongoose, "connect", async () => {
    throw startupError;
  });

  await assert.rejects(startMemoryMongoServer(), (error) => {
    assert.ok(error instanceof AggregateError);
    assert.strictEqual(error.cause, startupError);
    assert.ok(error.errors.includes(cleanupError));
    return true;
  });
});
