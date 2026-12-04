import mongoose from "mongoose";
import { formatDocumentNumber, getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { CustomerModel } from "@/modules/crm/customer.model";
import { LeadModel } from "@/modules/crm/lead.model";
import { StockMovementModel } from "@/modules/inventory/stock-movement.model";
import { InvoiceModel } from "@/modules/invoices/invoice.model";
import type { InvoiceStatus } from "@/modules/invoices/invoice.types";
import { ProductModel } from "@/modules/products/product.model";
import {
  SalesOrderModel,
  type SalesOrderItemSubdocument,
} from "@/modules/sales/sales-order.model";
import type {
  CreateSalesOrderInput,
  UpdateSalesOrderInput,
} from "@/modules/sales/sales.schema";
import type {
  SalesOrderDTO,
  SalesOrderStatus,
} from "@/modules/sales/sales.types";

interface PopulatedCustomerRef {
  _id: mongoose.Types.ObjectId;
  name: string;
  companyName: string;
}

interface PopulatedLeadRef {
  _id: mongoose.Types.ObjectId;
  title: string;
}

interface PopulatedEmployeeRef {
  _id: mongoose.Types.ObjectId;
  name: string;
}

interface LinkedInvoiceMeta {
  invoiceId: string;
  invoiceNumber: string;
  invoiceStatus: InvoiceStatus;
}

async function fetchLinkedInvoicesMap(
  orderIds: mongoose.Types.ObjectId[]
): Promise<Map<string, LinkedInvoiceMeta>> {
  const map = new Map<string, LinkedInvoiceMeta>();
  if (orderIds.length === 0) return map;

  const docs = await InvoiceModel.find({
    salesOrderId: { $in: orderIds },
  }).select("salesOrderId invoiceNumber status dueDate");

  const now = Date.now();
  for (const inv of docs) {
    const isOverdue =
      (inv.status === "sent" || inv.status === "partial") &&
      inv.dueDate.getTime() < now;
    map.set(inv.salesOrderId.toString(), {
      invoiceId: inv._id.toString(),
      invoiceNumber: inv.invoiceNumber,
      invoiceStatus: isOverdue ? "overdue" : inv.status,
    });
  }

  return map;
}

async function formatOrderById(
  orderId: mongoose.Types.ObjectId | string
): Promise<SalesOrderDTO> {
  const populated = await SalesOrderModel.findById(orderId)
    .populate<{ customerId: PopulatedCustomerRef | null }>(
      "customerId",
      "name companyName"
    )
    .populate<{ leadId: PopulatedLeadRef | null }>("leadId", "title")
    .populate<{ salespersonId: PopulatedEmployeeRef | null }>(
      "salespersonId",
      "name"
    );

  if (!populated) {
    throw new ServiceError("Sales order not found.", 404);
  }

  const invoiceMap = await fetchLinkedInvoicesMap([populated._id]);
  return mapPopulatedOrder(
    populated,
    invoiceMap.get(populated._id.toString()) ?? null
  );
}

function mapPopulatedOrder(
  doc: {
    _id: mongoose.Types.ObjectId;
    orderNumber: string;
    customerId: PopulatedCustomerRef | null;
    leadId: PopulatedLeadRef | null;
    salespersonId: PopulatedEmployeeRef | null;
    status: SalesOrderStatus;
    items: SalesOrderItemSubdocument[];
    subtotalCents: number;
    taxRatePercent: number;
    taxCents: number;
    totalCents: number;
    notes: string;
    confirmedAt: Date | null;
    fulfilledAt: Date | null;
    cancelledAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  },
  linkedInvoice: LinkedInvoiceMeta | null
): SalesOrderDTO {
  return {
    id: doc._id.toString(),
    orderNumber: doc.orderNumber,
    customerId: doc.customerId?._id.toString() ?? "",
    customerName: doc.customerId?.name ?? "Unknown Contact",
    customerCompany: doc.customerId?.companyName ?? "Unknown Customer",
    leadId: doc.leadId?._id.toString() ?? null,
    leadTitle: doc.leadId?.title ?? null,
    salespersonId: doc.salespersonId?._id.toString() ?? "",
    salespersonName: doc.salespersonId?.name ?? "Staff Member",
    status: doc.status,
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
    notes: doc.notes ?? "",
    invoiceId: linkedInvoice?.invoiceId ?? null,
    invoiceNumber: linkedInvoice?.invoiceNumber ?? null,
    invoiceStatus: linkedInvoice?.invoiceStatus ?? null,
    confirmedAt: doc.confirmedAt ? doc.confirmedAt.toISOString() : null,
    fulfilledAt: doc.fulfilledAt ? doc.fulfilledAt.toISOString() : null,
    cancelledAt: doc.cancelledAt ? doc.cancelledAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

/**
 * Shared builder validating customer, optional lead, and product pricing snapshots.
 */
async function buildOrderLinesAndTotals(
  input: CreateSalesOrderInput,
  session?: mongoose.ClientSession
): Promise<{
  lineSnapshots: SalesOrderItemSubdocument[];
  subtotalCents: number;
  taxRatePercent: number;
  taxCents: number;
  totalCents: number;
}> {
  if (!mongoose.Types.ObjectId.isValid(input.customerId)) {
    throw new ServiceError("Invalid customer ID.", 400);
  }

  if (input.leadId && !mongoose.Types.ObjectId.isValid(input.leadId)) {
    throw new ServiceError("Invalid lead ID.", 400);
  }

  const qtyByProduct = new Map<string, number>();
  for (const line of input.items) {
    if (!mongoose.Types.ObjectId.isValid(line.productId)) {
      throw new ServiceError("Invalid product ID in line items.", 400);
    }
    qtyByProduct.set(
      line.productId,
      (qtyByProduct.get(line.productId) ?? 0) + line.quantity
    );
  }

  const customerExists = await CustomerModel.exists({
    _id: input.customerId,
  }).session(session ?? null);
  if (!customerExists) {
    throw new ServiceError("Selected customer was not found.", 404);
  }

  if (input.leadId) {
    const leadExists = await LeadModel.exists({
      _id: input.leadId,
    }).session(session ?? null);
    if (!leadExists) {
      throw new ServiceError("Linked CRM lead was not found.", 404);
    }
  }

  const productIds = Array.from(qtyByProduct.keys());
  const products = await ProductModel.find({
    _id: { $in: productIds },
  }).session(session ?? null);

  if (products.length !== productIds.length) {
    throw new ServiceError(
      "One or more selected products could not be found.",
      404
    );
  }

  const productMap = new Map(products.map((p) => [p._id.toString(), p]));
  const lineSnapshots: SalesOrderItemSubdocument[] = [];
  let subtotalCents = 0;

  for (const [productId, quantity] of qtyByProduct.entries()) {
    const product = productMap.get(productId);
    if (!product) {
      throw new ServiceError("Product not found.", 404);
    }
    if (!product.isActive) {
      throw new ServiceError(
        `Product "${product.sku}" is archived and cannot be quoted.`,
        400
      );
    }

    const lineTotalCents = product.unitPriceCents * quantity;
    subtotalCents += lineTotalCents;

    lineSnapshots.push({
      productId: product._id,
      sku: product.sku,
      name: product.name,
      quantity,
      unitPriceCents: product.unitPriceCents,
      lineTotalCents,
    });
  }

  const taxRatePercent = input.taxRatePercent ?? 0;
  const taxCents = Math.round(subtotalCents * (taxRatePercent / 100));
  const totalCents = subtotalCents + taxCents;

  return {
    lineSnapshots,
    subtotalCents,
    taxRatePercent,
    taxCents,
    totalCents,
  };
}

/**
 * Lists sales orders with optional search (order number / customer) and status filter.
 */
export async function listSalesOrders(filters?: {
  search?: string;
  status?: SalesOrderStatus | "all";
}): Promise<SalesOrderDTO[]> {
  await connectToDatabase();

  const query: Record<string, unknown> = {};
  if (filters?.status && filters.status !== "all") {
    query.status = filters.status;
  }

  const docs = await SalesOrderModel.find(query)
    .sort({ createdAt: -1 })
    .populate<{ customerId: PopulatedCustomerRef | null }>(
      "customerId",
      "name companyName"
    )
    .populate<{ leadId: PopulatedLeadRef | null }>("leadId", "title")
    .populate<{ salespersonId: PopulatedEmployeeRef | null }>(
      "salespersonId",
      "name"
    );

  const invoiceMap = await fetchLinkedInvoicesMap(docs.map((d) => d._id));
  const mapped = docs.map((doc) =>
    mapPopulatedOrder(doc, invoiceMap.get(doc._id.toString()) ?? null)
  );

  if (filters?.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    return mapped.filter(
      (order) =>
        order.orderNumber.toLowerCase().includes(q) ||
        order.customerCompany.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q)
    );
  }

  return mapped;
}

/**
 * Fetches a single sales order by ID.
 */
export async function getSalesOrderById(
  id: string
): Promise<SalesOrderDTO | null> {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return null;
  }

  await connectToDatabase();
  const exists = await SalesOrderModel.exists({ _id: id });
  if (!exists) return null;
  return formatOrderById(id);
}

/**
 * Creates a new Quotation using authoritative server-side product pricing snapshots.
 */
export async function createQuotation(
  input: CreateSalesOrderInput,
  salespersonEmployeeId: string
): Promise<SalesOrderDTO> {
  await connectToDatabase();

  const session = await mongoose.startSession();
  try {
    let createdOrderId: string | null = null;

    await session.withTransaction(async () => {
      const built = await buildOrderLinesAndTotals(input, session);
      const seq = await getNextSequence("salesOrder", session);
      const orderNumber = formatDocumentNumber("SO", seq);

      const [created] = await SalesOrderModel.create(
        [
          {
            orderNumber,
            customerId: new mongoose.Types.ObjectId(input.customerId),
            leadId: input.leadId
              ? new mongoose.Types.ObjectId(input.leadId)
              : null,
            salespersonId: new mongoose.Types.ObjectId(salespersonEmployeeId),
            status: "quotation",
            items: built.lineSnapshots,
            subtotalCents: built.subtotalCents,
            taxRatePercent: built.taxRatePercent,
            taxCents: built.taxCents,
            totalCents: built.totalCents,
            notes: input.notes ?? "",
          },
        ],
        { session }
      );

      createdOrderId = created._id.toString();
    });

    if (!createdOrderId) {
      throw new ServiceError("Failed to create quotation.", 500);
    }

    return formatOrderById(createdOrderId);
  } finally {
    await session.endSession();
  }
}

/**
 * Updates a Quotation (customer, items, tax rate, notes) while it is still unconfirmed.
 */
export async function updateQuotation(
  orderId: string,
  input: UpdateSalesOrderInput
): Promise<SalesOrderDTO> {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new ServiceError("Invalid sales order ID.", 400);
  }

  await connectToDatabase();
  const order = await SalesOrderModel.findById(orderId);
  if (!order) {
    throw new ServiceError("Sales order not found.", 404);
  }

  if (order.status !== "quotation") {
    throw new ServiceError(
      `Only draft quotations can be edited (current status: ${order.status}).`,
      400
    );
  }

  const built = await buildOrderLinesAndTotals(input);
  order.customerId = new mongoose.Types.ObjectId(input.customerId);
  order.leadId = input.leadId
    ? new mongoose.Types.ObjectId(input.leadId)
    : null;
  order.items = built.lineSnapshots;
  order.subtotalCents = built.subtotalCents;
  order.taxRatePercent = built.taxRatePercent;
  order.taxCents = built.taxCents;
  order.totalCents = built.totalCents;
  order.notes = input.notes ?? "";

  await order.save();
  return formatOrderById(orderId);
}

/**
 * Deletes an unconfirmed Quotation or Cancelled order that has no linked Invoice.
 */
export async function deleteSalesOrder(orderId: string): Promise<void> {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new ServiceError("Invalid sales order ID.", 400);
  }

  await connectToDatabase();
  const order = await SalesOrderModel.findById(orderId);
  if (!order) {
    throw new ServiceError("Sales order not found.", 404);
  }

  if (order.status !== "quotation" && order.status !== "cancelled") {
    throw new ServiceError(
      "Only quotations or cancelled orders can be deleted.",
      400
    );
  }

  const hasInvoice = await InvoiceModel.exists({ salesOrderId: order._id });
  if (hasInvoice) {
    throw new ServiceError(
      "Cannot delete this order because an invoice is linked to it.",
      409
    );
  }

  await order.deleteOne();
}

/**
 * Confirms a Quotation inside a MongoDB transaction, reserving inventory units.
 */
export async function confirmSalesOrder(
  orderId: string,
  actorEmployeeId: string
): Promise<SalesOrderDTO> {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new ServiceError("Invalid sales order ID.", 400);
  }

  await connectToDatabase();
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const order = await SalesOrderModel.findById(orderId).session(session);
      if (!order) {
        throw new ServiceError("Sales order not found.", 404);
      }

      if (order.status !== "quotation") {
        throw new ServiceError(
          `Only quotations can be confirmed (current status: ${order.status}).`,
          400
        );
      }

      for (const item of order.items) {
        const product = await ProductModel.findById(item.productId).session(
          session
        );
        if (!product) {
          throw new ServiceError(
            `Product ${item.sku} no longer exists.`,
            404
          );
        }

        const available = product.qtyOnHand - product.qtyReserved;
        if (available < item.quantity) {
          throw new ServiceError(
            `Insufficient available stock for ${product.sku} (${product.name}): ${available} available, ${item.quantity} needed.`,
            400
          );
        }

        product.qtyReserved += item.quantity;
        await product.save({ session });

        await StockMovementModel.create(
          [
            {
              productId: product._id,
              type: "reserve",
              quantityChange: item.quantity,
              previousOnHand: product.qtyOnHand,
              newOnHand: product.qtyOnHand,
              referenceType: "SalesOrder",
              referenceLabel: order.orderNumber,
              note: `Reserved ${item.quantity} unit(s) for ${order.orderNumber}`,
              performedBy: new mongoose.Types.ObjectId(actorEmployeeId),
            },
          ],
          { session }
        );
      }

      order.status = "confirmed";
      order.confirmedAt = new Date();
      await order.save({ session });
    });

    return formatOrderById(orderId);
  } finally {
    await session.endSession();
  }
}

/**
 * Fulfills a Confirmed Sales Order inside a MongoDB transaction, deducting physical on-hand stock.
 */
export async function fulfillSalesOrder(
  orderId: string,
  actorEmployeeId: string
): Promise<SalesOrderDTO> {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new ServiceError("Invalid sales order ID.", 400);
  }

  await connectToDatabase();
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const order = await SalesOrderModel.findById(orderId).session(session);
      if (!order) {
        throw new ServiceError("Sales order not found.", 404);
      }

      if (order.status !== "confirmed") {
        throw new ServiceError(
          `Only confirmed orders can be fulfilled (current status: ${order.status}).`,
          400
        );
      }

      for (const item of order.items) {
        const product = await ProductModel.findById(item.productId).session(
          session
        );
        if (!product) {
          throw new ServiceError(
            `Product ${item.sku} no longer exists.`,
            404
          );
        }

        if (product.qtyOnHand < item.quantity) {
          throw new ServiceError(
            `Insufficient on-hand stock for ${product.sku} to fulfill order.`,
            400
          );
        }

        const previousOnHand = product.qtyOnHand;
        const newOnHand = previousOnHand - item.quantity;

        product.qtyOnHand = newOnHand;
        product.qtyReserved = Math.max(0, product.qtyReserved - item.quantity);
        await product.save({ session });

        await StockMovementModel.create(
          [
            {
              productId: product._id,
              type: "outbound",
              quantityChange: -item.quantity,
              previousOnHand,
              newOnHand,
              referenceType: "SalesOrder",
              referenceLabel: order.orderNumber,
              note: `Fulfilled sales order ${order.orderNumber}`,
              performedBy: new mongoose.Types.ObjectId(actorEmployeeId),
            },
          ],
          { session }
        );
      }

      order.status = "fulfilled";
      order.fulfilledAt = new Date();
      await order.save({ session });
    });

    return formatOrderById(orderId);
  } finally {
    await session.endSession();
  }
}

/**
 * Cancels a Quotation or Confirmed Sales Order, releasing reserved stock if confirmed.
 */
export async function cancelSalesOrder(
  orderId: string,
  actorEmployeeId: string
): Promise<SalesOrderDTO> {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new ServiceError("Invalid sales order ID.", 400);
  }

  await connectToDatabase();
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const order = await SalesOrderModel.findById(orderId).session(session);
      if (!order) {
        throw new ServiceError("Sales order not found.", 404);
      }

      if (order.status === "fulfilled") {
        throw new ServiceError("Fulfilled orders cannot be cancelled.", 400);
      }

      if (order.status === "cancelled") {
        throw new ServiceError("Sales order is already cancelled.", 400);
      }

      if (order.status === "confirmed") {
        for (const item of order.items) {
          const product = await ProductModel.findById(item.productId).session(
            session
          );
          if (!product) continue;

          product.qtyReserved = Math.max(
            0,
            product.qtyReserved - item.quantity
          );
          await product.save({ session });

          await StockMovementModel.create(
            [
              {
                productId: product._id,
                type: "release",
                quantityChange: item.quantity,
                previousOnHand: product.qtyOnHand,
                newOnHand: product.qtyOnHand,
                referenceType: "SalesOrder",
                referenceLabel: order.orderNumber,
                note: `Released reservation from cancelled ${order.orderNumber}`,
                performedBy: new mongoose.Types.ObjectId(actorEmployeeId),
              },
            ],
            { session }
          );
        }
      }

      order.status = "cancelled";
      order.cancelledAt = new Date();
      await order.save({ session });
    });

    return formatOrderById(orderId);
  } finally {
    await session.endSession();
  }
}
