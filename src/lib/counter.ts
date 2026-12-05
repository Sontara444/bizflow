import mongoose, { Schema, type ClientSession, type Model } from "mongoose";

interface CounterDocument {
  _id: string;
  seq: number;
}

const CounterSchema = new Schema<CounterDocument>({
  _id: { type: String, required: true },
  seq: { type: Number, required: true, default: 0 },
});

const CounterModel: Model<CounterDocument> =
  mongoose.models.Counter ||
  mongoose.model<CounterDocument>("Counter", CounterSchema);

/**
 * Atomically increments and returns the next sequence number for a named document series.
 */
export async function getNextSequence(
  key: string,
  session?: ClientSession
): Promise<number> {
  const updated = await CounterModel.findOneAndUpdate(
    { _id: key },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after", session }
  );

  return updated.seq;
}

/**
 * Formats an integer sequence number into a padded ERP document number (e.g., SO-0001).
 */
export function formatDocumentNumber(prefix: string, seq: number): string {
  return `${prefix}-${String(seq).padStart(4, "0")}`;
}
