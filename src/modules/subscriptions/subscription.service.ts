import mongoose from "mongoose";
import { formatDocumentNumber, getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { CustomerModel } from "@/modules/crm/customer.model";
import { createInvoiceFromSalesOrder } from "@/modules/invoices/invoice.service";
import type { InvoiceDTO } from "@/modules/invoices/invoice.types";
import { ProductModel } from "@/modules/products/product.model";
import { SalesOrderModel } from "@/modules/sales/sales-order.model";
import {
  SubscriptionModel,
  type RenewalRecordSubdocument,
  type SubscriptionLineSubdocument,
} from "@/modules/subscriptions/subscription.model";
import type {
  CreateSubscriptionInput,
  GenerateRenewalInput,
  SubscriptionTransitionInput,
} from "@/modules/subscriptions/subscription.schema";
import type {
  BillingInterval,
  SubscriptionDTO,
  SubscriptionStatus,
} from "@/modules/subscriptions/subscription.types";

interface PopulatedCustomerRef {
  _id: mongoose.Types.ObjectId;
  name: string;
  companyName: string;
}

interface PopulatedEmployeeRef {
  _id: mongoose.Types.ObjectId;
  name: string;
}

function advanceDateByInterval(base: Date, interval: BillingInterval): Date {
  const next = new Date(base.getTime());
  if (interval === "monthly") {
    next.setUTCMonth(next.getUTCMonth() + 1);
  } else if (interval === "quarterly") {
    next.setUTCMonth(next.getUTCMonth() + 3);
  } else {
    next.setUTCFullYear(next.getUTCFullYear() + 1);
  }
  return next;
}

function computeMrrCents(
  subtotalCents: number,
  interval: BillingInterval
): number {
  if (interval === "monthly") return subtotalCents;
  if (interval === "quarterly") return Math.round(subtotalCents / 3);
  return Math.round(subtotalCents / 12);
}

function mapSubscription(doc: {
  _id: mongoose.Types.ObjectId;
  subscriptionCode: string;
  planName: string;
  customerId: PopulatedCustomerRef | null;
  salespersonId: PopulatedEmployeeRef | null;
  status: SubscriptionStatus;
  billingInterval: BillingInterval;
  startDate: Date;
  nextBillingDate: Date;
  items: SubscriptionLineSubdocument[];
  subtotalCents: number;
  taxRatePercent: number;
  taxCents: number;
  totalCents: number;
  notes: string;
  renewalHistory: RenewalRecordSubdocument[];
  createdAt: Date;
  updatedAt: Date;
}): SubscriptionDTO {
  return {
    id: doc._id.toString(),
    subscriptionCode: doc.subscriptionCode,
    planName: doc.planName,
    customerId: doc.customerId?._id.toString() ?? "",
    customerName: doc.customerId?.name ?? "Customer",
    customerCompany: doc.customerId?.companyName ?? "Company",
    salespersonId: doc.salespersonId?._id.toString() ?? "",
    salespersonName: doc.salespersonId?.name ?? "Sales",
    status: doc.status,
    billingInterval: doc.billingInterval,
    startDate: doc.startDate.toISOString(),
    nextBillingDate: doc.nextBillingDate.toISOString(),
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
    mrrCents:
      doc.status === "active"
        ? computeMrrCents(doc.subtotalCents, doc.billingInterval)
        : 0,
    notes: doc.notes,
    renewalHistory: doc.renewalHistory.map((r) => ({
      invoiceId: r.invoiceId.toString(),
      invoiceNumber: r.invoiceNumber,
      salesOrderId: r.salesOrderId.toString(),
      amountCents: r.amountCents,
      billedAt: r.billedAt.toISOString(),
    })),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

async function getSubscriptionByIdOrThrow(
  id: string
): Promise<SubscriptionDTO> {
  const doc = await SubscriptionModel.findById(id)
    .populate<{ customerId: PopulatedCustomerRef | null }>(
      "customerId",
      "name companyName"
    )
    .populate<{ salespersonId: PopulatedEmployeeRef | null }>(
      "salespersonId",
      "name"
    )
    .lean();

  if (!doc) {
    throw new ServiceError("Subscription not found.", 404);
  }
  return mapSubscription(doc);
}

export async function listSubscriptions(): Promise<SubscriptionDTO[]> {
  await connectToDatabase();

  const docs = await SubscriptionModel.find()
    .populate<{ customerId: PopulatedCustomerRef | null }>(
      "customerId",
      "name companyName"
    )
    .populate<{ salespersonId: PopulatedEmployeeRef | null }>(
      "salespersonId",
      "name"
    )
    .sort({ createdAt: -1 })
    .lean();

  return docs.map(mapSubscription);
}

export async function createSubscription(
  input: CreateSubscriptionInput,
  employeeId: string
): Promise<SubscriptionDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(input.customerId)) {
    throw new ServiceError("Invalid customer ID.", 400);
  }

  const customerExists = await CustomerModel.exists({ _id: input.customerId });
  if (!customerExists) {
    throw new ServiceError("Selected customer was not found.", 404);
  }

  const productIds = input.items.map((l) => l.productId);
  if (productIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
    throw new ServiceError("Invalid product selected.", 400);
  }

  const productDocs = await ProductModel.find({
    _id: { $in: productIds },
  }).lean();
  const productMap = new Map(productDocs.map((p) => [p._id.toString(), p]));

  const lines: SubscriptionLineSubdocument[] = input.items.map((line) => {
    const product = productMap.get(line.productId);
    if (!product) {
      throw new ServiceError("One or more selected products were not found.", 404);
    }
    const unitPriceCents =
      line.unitPriceCents !== undefined
        ? line.unitPriceCents
        : product.unitPriceCents;
    const lineTotalCents = unitPriceCents * line.quantity;
    return {
      productId: product._id,
      sku: product.sku,
      name: product.name,
      quantity: line.quantity,
      unitPriceCents,
      lineTotalCents,
    };
  });

  const subtotalCents = lines.reduce((sum, l) => sum + l.lineTotalCents, 0);
  const taxRatePercent = input.taxRatePercent ?? 10;
  const taxCents = Math.round(subtotalCents * (taxRatePercent / 100));
  const totalCents = subtotalCents + taxCents;

  const startDate = input.startDate ? new Date(input.startDate) : new Date();
  if (Number.isNaN(startDate.getTime())) {
    throw new ServiceError("Invalid start date.", 400);
  }

  const nextBillingDate = advanceDateByInterval(startDate, input.billingInterval);
  const seq = await getNextSequence("subscription");
  const subscriptionCode = formatDocumentNumber("SUB", seq);

  const created = await SubscriptionModel.create({
    subscriptionCode,
    planName: input.planName.trim(),
    customerId: input.customerId,
    salespersonId: employeeId,
    status: input.activateImmediately ? "active" : "draft",
    billingInterval: input.billingInterval,
    startDate,
    nextBillingDate,
    items: lines,
    subtotalCents,
    taxRatePercent,
    taxCents,
    totalCents,
    notes: input.notes?.trim() ?? "",
    renewalHistory: [],
  });

  return getSubscriptionByIdOrThrow(created._id.toString());
}

export async function transitionSubscription(
  id: string,
  action: SubscriptionTransitionInput["action"]
): Promise<SubscriptionDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid subscription ID.", 400);
  }

  const sub = await SubscriptionModel.findById(id);
  if (!sub) {
    throw new ServiceError("Subscription not found.", 404);
  }

  if (action === "activate") {
    if (sub.status !== "draft") {
      throw new ServiceError("Only draft subscriptions can be activated.", 400);
    }
    sub.status = "active";
  } else if (action === "pause") {
    if (sub.status !== "active") {
      throw new ServiceError("Only active subscriptions can be paused.", 400);
    }
    sub.status = "paused";
  } else if (action === "resume") {
    if (sub.status !== "paused") {
      throw new ServiceError("Only paused subscriptions can be resumed.", 400);
    }
    sub.status = "active";
  } else if (action === "cancel") {
    if (sub.status === "cancelled") {
      throw new ServiceError("Subscription is already cancelled.", 400);
    }
    sub.status = "cancelled";
  }

  await sub.save();
  return getSubscriptionByIdOrThrow(id);
}

export async function generateRenewalInvoice(
  id: string,
  input: GenerateRenewalInput,
  employeeId: string
): Promise<{ subscription: SubscriptionDTO; invoice: InvoiceDTO }> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid subscription ID.", 400);
  }

  const sub = await SubscriptionModel.findById(id);
  if (!sub) {
    throw new ServiceError("Subscription not found.", 404);
  }
  if (sub.status !== "active") {
    throw new ServiceError(
      "Only active subscriptions can generate renewal invoices.",
      400
    );
  }

  // Create a fulfilled recurring SalesOrder linked to this renewal cycle
  const soSeq = await getNextSequence("salesOrder");
  const orderNumber = formatDocumentNumber("SO", soSeq);
  const billingCycleLabel = sub.nextBillingDate.toISOString().slice(0, 10);

  const renewalOrder = await SalesOrderModel.create({
    orderNumber,
    customerId: sub.customerId,
    leadId: null,
    salespersonId: employeeId,
    status: "fulfilled",
    items: sub.items,
    subtotalCents: sub.subtotalCents,
    taxRatePercent: sub.taxRatePercent,
    taxCents: sub.taxCents,
    totalCents: sub.totalCents,
    notes:
      input.notes?.trim() ||
      `[Subscription ${sub.subscriptionCode}] Renewal billing (${billingCycleLabel})`,
    confirmedAt: new Date(),
    fulfilledAt: new Date(),
  });

  const invoice = await createInvoiceFromSalesOrder(
    {
      salesOrderId: renewalOrder._id.toString(),
      dueDays: input.dueDays ?? 15,
      sendImmediately: true,
      notes: `${sub.planName} (${sub.subscriptionCode})`,
    },
    employeeId
  );

  sub.renewalHistory.push({
    invoiceId: new mongoose.Types.ObjectId(invoice.id),
    invoiceNumber: invoice.invoiceNumber,
    salesOrderId: renewalOrder._id,
    amountCents: invoice.totalCents,
    billedAt: new Date(),
  });
  sub.nextBillingDate = advanceDateByInterval(
    sub.nextBillingDate,
    sub.billingInterval
  );
  await sub.save();

  const updated = await getSubscriptionByIdOrThrow(id);
  return { subscription: updated, invoice };
}

export async function deleteSubscription(id: string): Promise<void> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid subscription ID.", 400);
  }

  const sub = await SubscriptionModel.findById(id);
  if (!sub) {
    throw new ServiceError("Subscription not found.", 404);
  }

  if (sub.renewalHistory.length > 0) {
    throw new ServiceError(
      "Cannot delete a subscription with generated renewal invoices. Cancel it instead.",
      400
    );
  }

  if (sub.status !== "draft" && sub.status !== "cancelled") {
    throw new ServiceError(
      "Only Draft or Cancelled subscriptions can be deleted.",
      400
    );
  }

  await sub.deleteOne();
}
