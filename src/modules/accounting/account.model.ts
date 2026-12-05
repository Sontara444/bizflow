import mongoose, { Schema, type Document, type Model } from "mongoose";

export const ACCOUNT_TYPES = [
  "asset",
  "liability",
  "equity",
  "income",
  "expense",
] as const;

export type AccountType = (typeof ACCOUNT_TYPES)[number];

export interface AccountDocument extends Document {
  code: string;
  name: string;
  type: AccountType;
  reconcile: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const AccountSchema = new Schema<AccountDocument>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ACCOUNT_TYPES,
      required: true,
      index: true,
    },
    reconcile: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

export const AccountModel: Model<AccountDocument> =
  mongoose.models.Account ||
  mongoose.model<AccountDocument>("Account", AccountSchema);
