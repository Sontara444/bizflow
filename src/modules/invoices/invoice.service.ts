import mongoose from "mongoose";
import { formatDocumentNumber, getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { formatCurrency } from "@/lib/format";
import {
  InvoiceModel,
  type StoredInvoiceStatus,
} from "@/modules/invoices/invoice.model";
import type {
  CreateInvoiceInput,
  RecordPaymentInput,
  UpdateDraftInvoiceInput,
} from "@/modules/invoices/invoice.schema";
import type {
  InvoiceDTO,
  InvoiceStatus,
  PaymentDTO,
  PaymentMethod,
} from "@/modules/invoices/invoice.types";
import { PaymentModel } from "@/modules/invoices/payment.model";
import {
  SalesOrderModel,
  type SalesOrderItemSubdocument,
} from "@/modules/sales/sales-order.model";

interface PopulatedOrderRef {
  _id: mongoose.Types.ObjectId;
  orderNumber: string;
}

interface PopulatedCustomerRef {
  _id: mongoose.Types.ObjectId;
  name: string;
  companyName: string;
}

interface PopulatedEmployeeRef {
  _id: mongoose.Types.ObjectId;
  name: string;
}

function resolveDisplayStatus(
  storedStatus: StoredInvoiceStatus,
  dueDate: Date
): InvoiceStatus {
  if (
    (storedStatus === "sent" || storedStatus === "partial") &&
    dueDate.getTime() < Date.now()
  ) {
    return "overdue";
  }
  return storedStatus;
}

function mapPopulatedInvoice(
  doc: {
    _id: mongoose.Types.ObjectId;
    invoiceNumber: string;
    salesOrderId: PopulatedOrderRef | null;
    customerId: PopulatedCustomerRef | null;
    status: StoredInvoiceStatus;
    dueDate: Date;
    sentAt: Date | null;
    paidAt: Date | null;
    items: SalesOrderItemSubdocument[];
    subtotalCents: number;
    taxRatePercent: number;
    taxCents: number;
    totalCents: number;
    amountPaidCents: number;
    notes: string;
    createdBy: PopulatedEmployeeRef | null;
    createdAt: Date;
    updatedAt: Date;
  },
  payments: PaymentDTO[]
): InvoiceDTO {
  const balanceDueCents = Math.max(0, doc.totalCents - doc.amountPaidCents);
  return {
    id: doc._id.toString(),
    invoiceNumber: doc.invoiceNumber,
    salesOrderId: doc.salesOrderId?._id.toString() ?? "",
    salesOrderNumber: doc.salesOrderId?.orderNumber ?? "N/A",
    customerId: doc.customerId?._id.toString() ?? "",
    customerName: doc.customerId?.name ?? "Unknown Contact",
    customerCompany: doc.customerId?.companyName ?? "Unknown Customer",
    status: resolveDisplayStatus(doc.status, doc.dueDate),
    dueDate: doc.dueDate.toISOString(),
    sentAt: doc.sentAt ? doc.sentAt.toISOString() : null,
    paidAt: doc.paidAt ? doc.paidAt.toISOString() : null,
    items: doc.items.map((item) => ({
      productId: item.productId.toString(),
      sku: item.sku,
      name: item.name,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      lineTotalCents: item.lineTotalCents,
    })),
    subtotalCents: doc.subtotalCents,
    taxRatePercent: doc.taxRatePercent,
    taxCents: doc.taxCents,
    totalCents: doc.totalCents,
    amountPaidCents: doc.amountPaidCents,
    balanceDueCents,
    notes: doc.notes ?? "",
    createdById: doc.createdBy?._id.toString() ?? "",
    createdByName: doc.createdBy?.name ?? "Staff Member",
    payments,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

async function fetchPaymentsMap(
  invoiceIds: mongoose.Types.ObjectId[]
): Promise<Map<string, PaymentDTO[]>> {
  const map = new Map<string, PaymentDTO[]>();
  if (invoiceIds.length === 0) return map;

  const paymentDocs = await PaymentModel.find({
    invoiceId: { $in: invoiceIds },
  })
    .sort({ paidAt: -1, createdAt: -1 })
    .populate<{ recordedBy: PopulatedEmployeeRef | null }>(
      "recordedBy",
      "name"
    );

  for (const p of paymentDocs) {
    const key = p.invoiceId.toString();
    const list = map.get(key) ?? [];
    list.push({
      id: p._id.toString(),
      invoiceId: key,
      amountCents: p.amountCents,
      method: p.method as PaymentMethod,
      referenceNote: p.referenceNote ?? "",
      paidAt: p.paidAt.toISOString(),
      recordedById: p.recordedBy?._id.toString() ?? "",
      recordedByName: p.recordedBy?.name ?? "Staff Member",
      createdAt: p.createdAt.toISOString(),
    });
    map.set(key, list);
  }

  return map;
}

async function formatInvoiceById(
  invoiceId: mongoose.Types.ObjectId | string
): Promise<InvoiceDTO> {
  const doc = await InvoiceModel.findById(invoiceId)
    .populate<{ salesOrderId: PopulatedOrderRef | null }>(
      "salesOrderId",
      "orderNumber"
    )
    .populate<{ customerId: PopulatedCustomerRef | null }>(
      "customerId",
      "name companyName"
    )
    .populate<{ createdBy: PopulatedEmployeeRef | null }>("createdBy", "name");

  if (!doc) {
    throw new ServiceError("Invoice not found.", 404);
  }

  const paymentsMap = await fetchPaymentsMap([doc._id]);
  return mapPopulatedInvoice(doc, paymentsMap.get(doc._id.toString()) ?? []);
}

/**
 * Lists all invoices with their payment histories, optional search and status filter.
 */
export async function listInvoices(filters?: {
  search?: string;
  status?: InvoiceStatus | "all";
}): Promise<InvoiceDTO[]> {
  await connectToDatabase();

  const docs = await InvoiceModel.find({})
    .sort({ createdAt: -1 })
    .populate<{ salesOrderId: PopulatedOrderRef | null }>(
      "salesOrderId",
      "orderNumber"
    )
    .populate<{ customerId: PopulatedCustomerRef | null }>(
      "customerId",
      "name companyName"
    )
    .populate<{ createdBy: PopulatedEmployeeRef | null }>("createdBy", "name");

  const paymentsMap = await fetchPaymentsMap(docs.map((d) => d._id));
  let mapped = docs.map((doc) =>
    mapPopulatedInvoice(doc, paymentsMap.get(doc._id.toString()) ?? [])
  );

  if (filters?.status && filters.status !== "all") {
    mapped = mapped.filter((inv) => inv.status === filters.status);
  }

  if (filters?.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    mapped = mapped.filter(
      (inv) =>
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.salesOrderNumber.toLowerCase().includes(q) ||
        inv.customerCompany.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q)
    );
  }

  return mapped;
}

/**
 * Generates an Invoice from a confirmed or fulfilled Sales Order inside a MongoDB transaction.
 * Enforces 1 invoice per Sales Order and copies frozen line-item pricing snapshots.
 */
export async function createInvoiceFromSalesOrder(
  input: CreateInvoiceInput,
  createdByEmployeeId: string
): Promise<InvoiceDTO> {
  if (!mongoose.Types.ObjectId.isValid(input.salesOrderId)) {
    throw new ServiceError("Invalid sales order ID.", 400);
  }

  await connectToDatabase();
  const session = await mongoose.startSession();

  try {
    let createdInvoiceId: string | null = null;

    await session.withTransaction(async () => {
      const order = await SalesOrderModel.findById(input.salesOrderId).session(
        session
      );
      if (!order) {
        throw new ServiceError("Sales order not found.", 404);
      }

      if (order.status !== "confirmed" && order.status !== "fulfilled") {
        throw new ServiceError(
          `Only confirmed or fulfilled orders can be invoiced (current status: ${order.status}).`,
          400
        );
      }

      const existing = await InvoiceModel.exists({
        salesOrderId: order._id,
      }).session(session);
      if (existing) {
        throw new ServiceError(
          `An invoice has already been generated for ${order.orderNumber}.`,
          409
        );
      }

      const seq = await getNextSequence("invoice", session);
      const invoiceNumber = formatDocumentNumber("INV", seq);

      const now = new Date();
      const dueDate = new Date(
        now.getTime() + input.dueDays * 24 * 60 * 60 * 1000
      );

      const [created] = await InvoiceModel.create(
        [
          {
            invoiceNumber,
            salesOrderId: order._id,
            customerId: order.customerId,
            status: input.sendImmediately ? "sent" : "draft",
            dueDate,
            sentAt: input.sendImmediately ? now : null,
            paidAt: null,
            items: order.items,
            subtotalCents: order.subtotalCents,
            taxRatePercent: order.taxRatePercent,
            taxCents: order.taxCents,
            totalCents: order.totalCents,
            amountPaidCents: 0,
            notes: input.notes || order.notes || "",
            createdBy: new mongoose.Types.ObjectId(createdByEmployeeId),
          },
        ],
        { session }
      );

      createdInvoiceId = created._id.toString();
    });

    if (!createdInvoiceId) {
      throw new ServiceError("Failed to generate invoice.", 500);
    }

    return formatInvoiceById(createdInvoiceId);
  } finally {
    await session.endSession();
  }
}

/**
 * Transitions a Draft invoice to Sent.
 */
export async function markInvoiceSent(invoiceId: string): Promise<InvoiceDTO> {
  if (!mongoose.Types.ObjectId.isValid(invoiceId)) {
    throw new ServiceError("Invalid invoice ID.", 400);
  }

  await connectToDatabase();
  const invoice = await InvoiceModel.findById(invoiceId);
  if (!invoice) {
    throw new ServiceError("Invoice not found.", 404);
  }

  if (invoice.status !== "draft") {
    throw new ServiceError(
      `Only draft invoices can be marked as sent (current status: ${invoice.status}).`,
      400
    );
  }

  invoice.status = "sent";
  invoice.sentAt = new Date();
  await invoice.save();

  return formatInvoiceById(invoiceId);
}

/**
 * Updates due date or notes on a Draft invoice.
 */
export async function updateDraftInvoice(
  invoiceId: string,
  input: UpdateDraftInvoiceInput
): Promise<InvoiceDTO> {
  if (!mongoose.Types.ObjectId.isValid(invoiceId)) {
    throw new ServiceError("Invalid invoice ID.", 400);
  }

  await connectToDatabase();
  const invoice = await InvoiceModel.findById(invoiceId);
  if (!invoice) {
    throw new ServiceError("Invoice not found.", 404);
  }

  if (invoice.status !== "draft") {
    throw new ServiceError(
      `Only draft invoices can be edited (current status: ${invoice.status}).`,
      400
    );
  }

  if (input.dueDate !== undefined) {
    const parsedDate = new Date(input.dueDate);
    if (Number.isNaN(parsedDate.getTime())) {
      throw new ServiceError("Invalid due date.", 400);
    }
    invoice.dueDate = parsedDate;
  }

  if (input.notes !== undefined) {
    invoice.notes = input.notes;
  }

  await invoice.save();
  return formatInvoiceById(invoiceId);
}

/**
 * Deletes an unpaid Draft invoice.
 */
export async function deleteDraftInvoice(invoiceId: string): Promise<void> {
  if (!mongoose.Types.ObjectId.isValid(invoiceId)) {
    throw new ServiceError("Invalid invoice ID.", 400);
  }

  await connectToDatabase();
  const invoice = await InvoiceModel.findById(invoiceId);
  if (!invoice) {
    throw new ServiceError("Invoice not found.", 404);
  }

  if (invoice.status !== "draft" || invoice.amountPaidCents > 0) {
    throw new ServiceError(
      "Only unpaid draft invoices can be deleted.",
      400
    );
  }

  const hasPayment = await PaymentModel.exists({ invoiceId: invoice._id });
  if (hasPayment) {
    throw new ServiceError(
      "Cannot delete an invoice that has payment records.",
      409
    );
  }

  await invoice.deleteOne();
}

/**
 * Records a full or partial payment against an Invoice inside a MongoDB transaction,
 * updating amountPaidCents and auto-transitioning status to "partial" or "paid".
 */
export async function recordPayment(
  invoiceId: string,
  input: RecordPaymentInput,
  recordedByEmployeeId: string
): Promise<InvoiceDTO> {
  if (!mongoose.Types.ObjectId.isValid(invoiceId)) {
    throw new ServiceError("Invalid invoice ID.", 400);
  }

  await connectToDatabase();
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const invoice = await InvoiceModel.findById(invoiceId).session(session);
      if (!invoice) {
        throw new ServiceError("Invoice not found.", 404);
      }

      const balanceDue = invoice.totalCents - invoice.amountPaidCents;
      if (balanceDue <= 0 || invoice.status === "paid") {
        throw new ServiceError("This invoice is already fully paid.", 400);
      }

      if (input.amountCents > balanceDue) {
        throw new ServiceError(
          `Payment exceeds remaining balance due (${formatCurrency(balanceDue)}).`,
          400
        );
      }

      const paidAtDate = input.paidAt ? new Date(input.paidAt) : new Date();

      await PaymentModel.create(
        [
          {
            invoiceId: invoice._id,
            amountCents: input.amountCents,
            method: input.method,
            referenceNote: input.referenceNote ?? "",
            paidAt: paidAtDate,
            recordedBy: new mongoose.Types.ObjectId(recordedByEmployeeId),
          },
        ],
        { session }
      );

      invoice.amountPaidCents += input.amountCents;

      if (!invoice.sentAt) {
        invoice.sentAt = paidAtDate;
      }

      if (invoice.amountPaidCents >= invoice.totalCents) {
        invoice.status = "paid";
        invoice.paidAt = paidAtDate;
      } else {
        invoice.status = "partial";
      }

      await invoice.save({ session });
    });

    return formatInvoiceById(invoiceId);
  } finally {
    await session.endSession();
  }
}
