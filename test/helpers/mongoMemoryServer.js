import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

const LOOPBACK_HOST = "127.0.0.1";

export async function startMemoryMongoServer() {
  let memoryServer;

  try {
    memoryServer = await MongoMemoryServer.create({
      instance: { ip: LOOPBACK_HOST },
    });

    const uri = memoryServer.getUri();
    const uriHost = new URL(uri).hostname;

    if (uriHost !== LOOPBACK_HOST) {
      throw new Error("The isolated MongoDB URI is not bound to loopback.");
    }

    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    return memoryServer;
  } catch (error) {
    const cleanupErrors = [];

    try {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
    } catch (cleanupError) {
      cleanupErrors.push(cleanupError);
    }

    try {
      if (memoryServer) {
        await memoryServer.stop();
      }
    } catch (cleanupError) {
      cleanupErrors.push(cleanupError);
    }

    const message =
      "Could not start the isolated MongoDB integration test instance.";

    if (cleanupErrors.length > 0) {
      throw new AggregateError(
        [error, ...cleanupErrors],
        `${message} Cleanup also failed.`,
        { cause: error }
      );
    }

    throw new Error(message, { cause: error });
  }
}

export async function stopMemoryMongoServer(memoryServer) {
  const cleanupErrors = [];

  try {
    await mongoose.disconnect();
  } catch (error) {
    cleanupErrors.push(error);
  }

  try {
    await memoryServer.stop();
  } catch (error) {
    cleanupErrors.push(error);
  }

  if (cleanupErrors.length === 1) {
    throw cleanupErrors[0];
  }

  if (cleanupErrors.length > 1) {
    throw new AggregateError(cleanupErrors, "MongoDB test cleanup failed.");
  }
}
