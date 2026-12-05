import mongoose from "mongoose";
import { getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { AccountModel } from "@/modules/accounting/account.model";
import type {
  BillTransitionInput,
  CreateAccountInput,
  CreateBankTransactionInput,
  CreateVendorBillInput,
  UpdateVendorBillInput,
} from "@/modules/accounting/accounting.schema";
import type {
  AccountDTO,
  BankTransactionDTO,
  VendorBillDTO,
  VendorBillLineDTO,
  VendorBillStatus,
} from "@/modules/accounting/accounting.types";
import { BankTransactionModel } from "@/modules/accounting/bank-transaction.model";
import {
  VendorBillModel,
  type VendorBillLineSubdocument,
} from "@/modules/accounting/vendor-bill.model";

interface PopulatedEmployeeRef {
  _id: mongoose.Types.ObjectId;
  name: string;
}

function buildBillLines(
  rawLines: CreateVendorBillInput["lines"]
): {
  lines: VendorBillLineSubdocument[];
  untaxedCents: number;
  taxCents: number;
  totalCents: number;
} {
  let untaxedCents = 0;
  let taxCents = 0;

  const lines: VendorBillLineSubdocument[] = rawLines.map((line) => {
    const lineSubtotalCents = line.quantity * line.unitPriceCents;
    const taxPercent = line.taxPercent ?? 0;
    const lineTaxCents = Math.round((lineSubtotalCents * taxPercent) / 100);
    const lineTotalCents = lineSubtotalCents + lineTaxCents;
    untaxedCents += lineSubtotalCents;
    taxCents += lineTaxCents;

    return {
      productSku: line.productSku.toUpperCase(),
      productName: line.productName,
      label: `[${line.productSku.toUpperCase()}] ${line.productName}`,
      account: line.account || "600000 Expenses",
      quantity: line.quantity,
      unitPriceCents: line.unitPriceCents,
      taxPercent,
      lineSubtotalCents,
      lineTaxCents,
      lineTotalCents,
    };
  });

  return {
    lines,
    untaxedCents,
    taxCents,
    totalCents: untaxedCents + taxCents,
  };
}

function mapPopulatedBill(doc: {
  _id: mongoose.Types.ObjectId;
  billNumber: string;
  vendorName: string;
  vendorAddress: string;
  billReference: string;
  billDate: Date;
  dueDate: Date;
  accountingDate: Date;
  paymentTerms: string;
  recipientBank: string;
  journal: string;
  status: VendorBillStatus;
  lines: VendorBillLineSubdocument[];
  untaxedCents: number;
  taxCents: number;
  totalCents: number;
  amountPaidCents: number;
  createdBy: PopulatedEmployeeRef | null;
  createdAt: Date;
  updatedAt: Date;
}): VendorBillDTO {
  const lines: VendorBillLineDTO[] = doc.lines.map((l) => ({
    productSku: l.productSku,
    productName: l.productName,
    label: l.label,
    account: l.account,
    quantity: l.quantity,
    unitPriceCents: l.unitPriceCents,
    taxPercent: l.taxPercent,
    lineSubtotalCents: l.lineSubtotalCents,
    lineTaxCents: l.lineTaxCents,
    lineTotalCents: l.lineTotalCents,
  }));

  return {
    id: doc._id.toString(),
    billNumber: doc.billNumber,
    vendorName: doc.vendorName,
    vendorAddress: doc.vendorAddress,
    billReference: doc.billReference,
    billDate: doc.billDate.toISOString(),
    dueDate: doc.dueDate.toISOString(),
    accountingDate: doc.accountingDate.toISOString(),
    paymentTerms: doc.paymentTerms,
    recipientBank: doc.recipientBank,
    journal: doc.journal,
    status: doc.status,
    lines,
    untaxedCents: doc.untaxedCents,
    taxCents: doc.taxCents,
    totalCents: doc.totalCents,
    amountPaidCents: doc.amountPaidCents,
    balanceDueCents: Math.max(0, doc.totalCents - doc.amountPaidCents),
    createdById: doc.createdBy?._id.toString() ?? "",
    createdByName: doc.createdBy?.name ?? "System",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function mapPopulatedTransaction(doc: {
  _id: mongoose.Types.ObjectId;
  date: Date;
  label: string;
  partnerName: string;
  journal: "bank" | "cash";
  amountCents: number;
  reference: string;
  reconciled: boolean;
  vendorBillId?: mongoose.Types.ObjectId | null;
  createdBy: PopulatedEmployeeRef | null;
  createdAt: Date;
}): BankTransactionDTO {
  return {
    id: doc._id.toString(),
    date: doc.date.toISOString(),
    label: doc.label,
    partnerName: doc.partnerName,
    journal: doc.journal,
    amountCents: doc.amountCents,
    reference: doc.reference,
    reconciled: doc.reconciled,
    vendorBillId: doc.vendorBillId ? doc.vendorBillId.toString() : null,
    createdByName: doc.createdBy?.name ?? "System",
    createdAt: doc.createdAt.toISOString(),
  };
}

export async function listVendorBills(): Promise<VendorBillDTO[]> {
  await connectToDatabase();

  const docs = await VendorBillModel.find({})
    .populate<{ createdBy: PopulatedEmployeeRef | null }>("createdBy", "name")
    .sort({ createdAt: -1 })
    .lean();

  return docs.map(mapPopulatedBill);
}

export async function listBankTransactions(): Promise<BankTransactionDTO[]> {
  await connectToDatabase();

  const docs = await BankTransactionModel.find({})
    .populate<{ createdBy: PopulatedEmployeeRef | null }>("createdBy", "name")
    .sort({ date: -1, createdAt: -1 })
    .lean();

  return docs.map(mapPopulatedTransaction);
}

async function getVendorBillByIdOrThrow(billId: string): Promise<VendorBillDTO> {
  if (!mongoose.isValidObjectId(billId)) {
    throw new ServiceError("Invalid vendor bill ID.", 400);
  }

  const doc = await VendorBillModel.findById(billId)
    .populate<{ createdBy: PopulatedEmployeeRef | null }>("createdBy", "name")
    .lean();

  if (!doc) {
    throw new ServiceError("Vendor bill not found.", 404);
  }

  return mapPopulatedBill(doc);
}

export async function createVendorBill(
  input: CreateVendorBillInput,
  employeeId: string
): Promise<VendorBillDTO> {
  await connectToDatabase();

  const seq = await getNextSequence("vendor_bill");
  const now = new Date();
  const billNumber = `BILL/${now.getFullYear()}/${String(seq).padStart(4, "0")}`;

  const billDate = input.billDate ? new Date(input.billDate) : now;
  const dueDate = input.dueDate
    ? new Date(input.dueDate)
    : new Date(billDate.getTime() + 30 * 24 * 60 * 60 * 1000);

  if (Number.isNaN(billDate.getTime()) || Number.isNaN(dueDate.getTime())) {
    throw new ServiceError("Invalid bill or due date.", 400);
  }

  const computed = buildBillLines(input.lines);

  const created = await VendorBillModel.create({
    billNumber,
    vendorName: input.vendorName,
    vendorAddress: input.vendorAddress,
    billReference: input.billReference || `REF-${String(seq).padStart(4, "0")}`,
    billDate,
    dueDate,
    accountingDate: billDate,
    paymentTerms: input.paymentTerms,
    recipientBank: input.recipientBank,
    journal: "Vendor Bills",
    status: "draft",
    lines: computed.lines,
    untaxedCents: computed.untaxedCents,
    taxCents: computed.taxCents,
    totalCents: computed.totalCents,
    amountPaidCents: 0,
    createdBy: employeeId,
  });

  return getVendorBillByIdOrThrow(created._id.toString());
}

export async function updateDraftVendorBill(
  billId: string,
  input: UpdateVendorBillInput
): Promise<VendorBillDTO> {
  await connectToDatabase();

  if (!mongoose.isValidObjectId(billId)) {
    throw new ServiceError("Invalid vendor bill ID.", 400);
  }

  const bill = await VendorBillModel.findById(billId);
  if (!bill) {
    throw new ServiceError("Vendor bill not found.", 404);
  }

  if (bill.status !== "draft") {
    throw new ServiceError("Only draft vendor bills can be edited.", 400);
  }

  if (input.vendorName !== undefined) bill.vendorName = input.vendorName;
  if (input.vendorAddress !== undefined) bill.vendorAddress = input.vendorAddress;
  if (input.billReference !== undefined) bill.billReference = input.billReference;
  if (input.paymentTerms !== undefined) bill.paymentTerms = input.paymentTerms;
  if (input.dueDate !== undefined) {
    const parsed = new Date(input.dueDate);
    if (Number.isNaN(parsed.getTime())) {
      throw new ServiceError("Invalid due date.", 400);
    }
    bill.dueDate = parsed;
  }

  if (input.lines) {
    const computed = buildBillLines(input.lines);
    bill.lines = computed.lines;
    bill.untaxedCents = computed.untaxedCents;
    bill.taxCents = computed.taxCents;
    bill.totalCents = computed.totalCents;
  }

  await bill.save();
  return getVendorBillByIdOrThrow(billId);
}

export async function deleteDraftVendorBill(billId: string): Promise<void> {
  await connectToDatabase();

  if (!mongoose.isValidObjectId(billId)) {
    throw new ServiceError("Invalid vendor bill ID.", 400);
  }

  const bill = await VendorBillModel.findById(billId);
  if (!bill) {
    throw new ServiceError("Vendor bill not found.", 404);
  }

  if (bill.status !== "draft") {
    throw new ServiceError("Only draft vendor bills can be deleted.", 400);
  }

  await bill.deleteOne();
}

export async function transitionVendorBill(
  billId: string,
  input: BillTransitionInput,
  employeeId: string
): Promise<{ bill: VendorBillDTO; transaction?: BankTransactionDTO }> {
  await connectToDatabase();

  if (!mongoose.isValidObjectId(billId)) {
    throw new ServiceError("Invalid vendor bill ID.", 400);
  }

  const bill = await VendorBillModel.findById(billId);
  if (!bill) {
    throw new ServiceError("Vendor bill not found.", 404);
  }

  if (input.action === "post") {
    if (bill.status !== "draft") {
      throw new ServiceError("Only draft bills can be posted.", 400);
    }
    bill.status = "posted";
    await bill.save();
    return { bill: await getVendorBillByIdOrThrow(billId) };
  }

  if (bill.status !== "posted") {
    throw new ServiceError("Only posted bills can record payments.", 400);
  }

  const remainingCents = Math.max(0, bill.totalCents - bill.amountPaidCents);
  if (remainingCents <= 0) {
    throw new ServiceError("Vendor bill has no remaining balance due.", 400);
  }

  const payCents = input.amountCents ?? remainingCents;
  if (payCents > remainingCents) {
    throw new ServiceError(
      "Payment amount cannot exceed the remaining balance due.",
      400
    );
  }

  bill.amountPaidCents += payCents;
  if (bill.amountPaidCents >= bill.totalCents) {
    bill.status = "paid";
  }
  await bill.save();

  let transaction: BankTransactionDTO | undefined;
  if (payCents > 0) {
    const tx = await BankTransactionModel.create({
      date: new Date(),
      label: `Payment for ${bill.billNumber}`,
      partnerName: bill.vendorName,
      journal: input.journal,
      amountCents: -payCents,
      reference: input.referenceNote || bill.billReference || bill.billNumber,
      reconciled: true,
      vendorBillId: bill._id,
      createdBy: employeeId,
    });

    const populated = await BankTransactionModel.findById(tx._id)
      .populate<{ createdBy: PopulatedEmployeeRef | null }>("createdBy", "name")
      .lean();

    if (populated) {
      transaction = mapPopulatedTransaction(populated);
    }
  }

  return {
    bill: await getVendorBillByIdOrThrow(billId),
    transaction,
  };
}

export async function createBankTransaction(
  input: CreateBankTransactionInput,
  employeeId: string
): Promise<BankTransactionDTO> {
  await connectToDatabase();

  const date = input.date ? new Date(input.date) : new Date();
  if (Number.isNaN(date.getTime())) {
    throw new ServiceError("Invalid transaction date.", 400);
  }

  const created = await BankTransactionModel.create({
    date,
    label: input.label,
    partnerName: input.partnerName,
    journal: input.journal,
    amountCents: input.amountCents,
    reference: input.reference,
    reconciled: false,
    vendorBillId: null,
    createdBy: employeeId,
  });

  const populated = await BankTransactionModel.findById(created._id)
    .populate<{ createdBy: PopulatedEmployeeRef | null }>("createdBy", "name")
    .lean();

  if (!populated) {
    throw new ServiceError("Failed to load recorded transaction.", 500);
  }

  return mapPopulatedTransaction(populated);
}

export async function toggleReconcileBankTransaction(
  txId: string,
  reconciled: boolean
): Promise<BankTransactionDTO> {
  await connectToDatabase();

  if (!mongoose.isValidObjectId(txId)) {
    throw new ServiceError("Invalid transaction ID.", 400);
  }

  const updated = await BankTransactionModel.findByIdAndUpdate(
    txId,
    { $set: { reconciled } },
    { returnDocument: "after" }
  )
    .populate<{ createdBy: PopulatedEmployeeRef | null }>("createdBy", "name")
    .lean();

  if (!updated) {
    throw new ServiceError("Transaction not found.", 404);
  }

  return mapPopulatedTransaction(updated);
}

const DEFAULT_ACCOUNTS: Array<Omit<AccountDTO, "id">> = [
  { code: "101401", name: "Bank Operating", type: "asset", reconcile: true },
  { code: "101501", name: "Cash On Hand", type: "asset", reconcile: false },
  { code: "121000", name: "Accounts Receivable", type: "asset", reconcile: true },
  { code: "141000", name: "Tax Receivable", type: "asset", reconcile: false },
  { code: "211000", name: "Accounts Payable", type: "liability", reconcile: true },
  { code: "251000", name: "Tax Payable", type: "liability", reconcile: false },
  { code: "400000", name: "Product Sales", type: "income", reconcile: false },
  { code: "500000", name: "Cost of Goods Sold", type: "expense", reconcile: false },
  { code: "600000", name: "Expenses", type: "expense", reconcile: false },
  { code: "620000", name: "Software & Operations", type: "expense", reconcile: false },
];

export async function listAccounts(): Promise<AccountDTO[]> {
  await connectToDatabase();

  let docs = await AccountModel.find({}).sort({ code: 1 }).lean();
  if (docs.length === 0) {
    await AccountModel.insertMany(DEFAULT_ACCOUNTS, { ordered: false }).catch(
      () => undefined
    );
    docs = await AccountModel.find({}).sort({ code: 1 }).lean();
  }

  return docs.map((d) => ({
    id: d._id.toString(),
    code: d.code,
    name: d.name,
    type: d.type,
    reconcile: d.reconcile,
  }));
}

export async function createAccount(
  input: CreateAccountInput
): Promise<AccountDTO> {
  await connectToDatabase();

  const existing = await AccountModel.findOne({ code: input.code }).lean();
  if (existing) {
    throw new ServiceError(`Account code ${input.code} already exists.`, 409);
  }

  const created = await AccountModel.create(input);
  return {
    id: created._id.toString(),
    code: created.code,
    name: created.name,
    type: created.type,
    reconcile: created.reconcile,
  };
}
