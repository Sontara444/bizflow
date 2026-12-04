import mongoose, { type Mongoose } from "mongoose";

/**
 * Global cache shape for Mongoose across Next.js hot reloads in development.
 */
interface MongooseCache {
  conn: Mongoose | null;
  promise: Promise<Mongoose> | null;
}

declare global {
  var __mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = globalThis.__mongooseCache ?? {
  conn: null,
  promise: null,
};

globalThis.__mongooseCache = cached;

/**
 * Connects to MongoDB using Mongoose with connection reuse across requests
 * and Next.js development hot-reloads. Normalizes driver errors to plain Error
 * instances so React Server Components can serialize them cleanly.
 */
export async function connectToDatabase(): Promise<Mongoose> {
  if (cached.conn) {
    return cached.conn;
  }

  const mongodbUri = process.env.MONGODB_URI;

  if (!mongodbUri) {
    throw new Error(
      "Missing MONGODB_URI environment variable. Copy .env.local.example to .env.local and set your MongoDB connection string."
    );
  }

  if (!cached.promise) {
    cached.promise = mongoose.connect(mongodbUri, {
      bufferCommands: false,
      serverSelectionTimeoutMS: 8000,
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    cached.promise = null;

    // MongooseServerSelectionError carries non-plain TopologyDescription/Map fields
    // that trigger RSC serialization errors if thrown directly from Server Components.
    const rawMessage =
      error instanceof Error
        ? error.message
        : "Failed to connect to MongoDB.";
    throw new Error(rawMessage);
  }

  return cached.conn;
}
