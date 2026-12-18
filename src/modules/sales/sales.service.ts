import mongoose from "mongoose";
import { formatDocumentNumber, getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { CustomerModel } from "@/modules/crm/customer.model";
import { convertLeadToCustomer, getLeadById } from "@/modules/crm/crm.service";
import type { LeadDTO } from "@/modules/crm/crm.types";
import { LeadModel } from "@/modules/crm/lead.model";
import { EmployeeModel } from "@/modules/employees/employee.model";
import { StockMovementModel } from "@/modules/inventory/stock-movement.model";
import { InvoiceModel } from "@/modules/invoices/invoice.model";
import type { InvoiceStatus } from "@/modules/invoices/invoice.types";
import { ProductModel } from "@/modules/products/product.model";
import {
  SalesOrderModel,
  type SalesOrderItemSubdocument,
} from "@/modules/sales/sales-order.model";
import type {
  ConvertLeadToSalesOrderInput,
  CreateSalesOrderInput,
  UpdateSalesOrderInput,
} from "@/modules/sales/sales.schema";
import type {
  SalesOrderDTO,
  SalesOrderSortOption,
  SalesOrderStatus,
} from "@/modules/sales/sales.types";

interface PopulatedCustomerRef {
  _id: mongoose.Types.ObjectId;
  name: string;
  companyName: string;
  email?: string;
  phone?: string;
  mobile?: string;
}

interface PopulatedLeadRef {
  _id: mongoose.Types.ObjectId;
  title: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  estimatedValueCents?: number;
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

let salesOrderIndexReadyPromise: Promise<void> | null = null;

async function ensureSalesOrderIndexes(): Promise<void> {
  if (!salesOrderIndexReadyPromise) {
    salesOrderIndexReadyPromise = (async () => {
      try {
        const indexes = await SalesOrderModel.collection.indexes();
        const leadIdx = indexes.find((idx) => idx.name === "leadId_1");
        if (leadIdx && !leadIdx.partialFilterExpression) {
          await SalesOrderModel.collection.dropIndex("leadId_1");
        }
        await SalesOrderModel.syncIndexes();
      } catch {
        // Collection may not exist yet before first insert; Mongoose creates partial index on init.
      }
    })();
  }
  await salesOrderIndexReadyPromise;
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
      "name companyName email phone mobile"
    )
    .populate<{ leadId: PopulatedLeadRef | null }>(
      "leadId",
      "title contactName contactEmail contactPhone estimatedValueCents"
    )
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
    contactName?: string;
    contactEmail?: string;
    contactPhone?: string;
    salespersonId: PopulatedEmployeeRef | null;
    status: SalesOrderStatus;
    items: SalesOrderItemSubdocument[];
    subtotalCents: number;
    taxRatePercent: number;
    taxCents: number;
    totalCents: number;
    expectedAmountCents?: number;
    notes: string;
    confirmedAt: Date | null;
    fulfilledAt: Date | null;
    cancelledAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  },
  linkedInvoice: LinkedInvoiceMeta | null
): SalesOrderDTO {
  const expectedAmountCents =
    doc.expectedAmountCents && doc.expectedAmountCents > 0
      ? doc.expectedAmountCents
      : doc.leadId?.estimatedValueCents && doc.leadId.estimatedValueCents > 0
        ? doc.leadId.estimatedValueCents
        : doc.totalCents;

  return {
    id: doc._id.toString(),
    orderNumber: doc.orderNumber,
    customerId: doc.customerId?._id.toString() ?? "",
    customerName: doc.customerId?.name ?? "Unknown Contact",
    customerCompany:
      doc.customerId?.companyName || doc.customerId?.name || "Unknown Customer",
    leadId: doc.leadId?._id.toString() ?? null,
    leadTitle: doc.leadId?.title ?? null,
    contactName:
      doc.contactName || doc.leadId?.contactName || doc.customerId?.name || "",
    contactEmail:
      doc.contactEmail ||
      doc.leadId?.contactEmail ||
      doc.customerId?.email ||
      "",
    contactPhone:
      doc.contactPhone ||
      doc.leadId?.contactPhone ||
      doc.customerId?.phone ||
      doc.customerId?.mobile ||
      "",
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
    expectedAmountCents,
    notes: doc.notes ?? "",
    invoiceId: linkedInvoice?.invoiceId ?? null,
    invoiceNumber: linkedInvoice?.invoiceNumber ?? null,
    invoiceStatus: linkedInvoice?.invoiceStatus ?? null,
    orderDate: doc.createdAt.toISOString(),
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
  input: UpdateSalesOrderInput,
  session?: mongoose.ClientSession,
  excludeOrderId?: string,
  allowEmptyForLead = false
): Promise<{
  lineSnapshots: SalesOrderItemSubdocument[];
  subtotalCents: number;
  taxRatePercent: number;
  taxCents: number;
  totalCents: number;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  expectedAmountCents: number;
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

  const customerDoc = await CustomerModel.findById(input.customerId)
    .select("name email phone mobile")
    .session(session ?? null);
  if (!customerDoc) {
    throw new ServiceError("Selected customer was not found.", 404);
  }

  let contactName = customerDoc.name ?? "";
  let contactEmail = customerDoc.email ?? "";
  let contactPhone = customerDoc.phone || customerDoc.mobile || "";
  let leadExpectedAmountCents = 0;

  if (input.leadId) {
    const leadDoc = await LeadModel.findById(input.leadId).session(
      session ?? null
    );
    if (!leadDoc) {
      throw new ServiceError("Linked CRM lead was not found.", 404);
    }
    if (leadDoc.stage !== "won") {
      throw new ServiceError(
        "Only Won CRM opportunities can be linked to a Sales Order.",
        400
      );
    }
    if (
      leadDoc.convertedCustomerId &&
      leadDoc.convertedCustomerId.toString() !== input.customerId
    ) {
      throw new ServiceError(
        "Selected customer does not match the linked CRM opportunity's customer.",
        400
      );
    }
    const duplicateQuery: Record<string, unknown> = { leadId: leadDoc._id };
    if (excludeOrderId && mongoose.Types.ObjectId.isValid(excludeOrderId)) {
      duplicateQuery._id = { $ne: new mongoose.Types.ObjectId(excludeOrderId) };
    }
    const existingOrder = await SalesOrderModel.findOne(duplicateQuery)
      .select("orderNumber")
      .session(session ?? null);
    if (existingOrder) {
      throw new ServiceError(
        `Opportunity is already linked to Sales Order ${existingOrder.orderNumber}.`,
        409
      );
    }
    contactName = leadDoc.contactName || contactName;
    contactEmail = leadDoc.contactEmail || contactEmail;
    contactPhone = leadDoc.contactPhone || contactPhone;
    leadExpectedAmountCents = leadDoc.estimatedValueCents;
  }

  const lineSnapshots: SalesOrderItemSubdocument[] = [];
  let subtotalCents = 0;

  if (qtyByProduct.size === 0) {
    if (!allowEmptyForLead || !input.leadId) {
      throw new ServiceError(
        "Please add at least one product line item.",
        400
      );
    }
    subtotalCents = Math.max(0, leadExpectedAmountCents);
  } else {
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
    contactName,
    contactEmail,
    contactPhone,
    expectedAmountCents:
      leadExpectedAmountCents > 0 ? leadExpectedAmountCents : totalCents,
  };
}

export interface SalesOrderFilterOptions {
  search?: string;
  status?: SalesOrderStatus | "all";
  customerId?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: SalesOrderSortOption;
}

/**
 * Lists sales orders with search, status/customer/date filtering, and sorting.
 */
export async function listSalesOrders(
  filters?: SalesOrderFilterOptions
): Promise<SalesOrderDTO[]> {
  await connectToDatabase();

  const andClauses: Record<string, unknown>[] = [];

  if (filters?.status && filters.status !== "all") {
    andClauses.push({ status: filters.status });
  }

  if (filters?.customerId && filters.customerId !== "all") {
    if (!mongoose.Types.ObjectId.isValid(filters.customerId)) {
      throw new ServiceError("Invalid customer ID filter.", 400);
    }
    andClauses.push({
      customerId: new mongoose.Types.ObjectId(filters.customerId),
    });
  }

  if (filters?.dateFrom || filters?.dateTo) {
    const dateRange: Record<string, Date> = {};
    if (filters.dateFrom) {
      dateRange.$gte = new Date(`${filters.dateFrom}T00:00:00.000Z`);
    }
    if (filters.dateTo) {
      dateRange.$lte = new Date(`${filters.dateTo}T23:59:59.999Z`);
    }
    andClauses.push({ createdAt: dateRange });
  }

  if (filters?.search?.trim()) {
    const escaped = filters.search
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");

    const [matchingCustomers, matchingLeads, matchingEmployees] =
      await Promise.all([
        CustomerModel.find({
          $or: [
            { name: regex },
            { companyName: regex },
            { email: regex },
            { phone: regex },
            { mobile: regex },
          ],
        })
          .select("_id")
          .lean(),
        LeadModel.find({ title: regex }).select("_id").lean(),
        EmployeeModel.find({ name: regex }).select("_id").lean(),
      ]);

    const searchOr: Record<string, unknown>[] = [
      { orderNumber: regex },
      { contactName: regex },
      { contactEmail: regex },
      { contactPhone: regex },
    ];
    if (matchingCustomers.length > 0) {
      searchOr.push({
        customerId: { $in: matchingCustomers.map((c) => c._id) },
      });
    }
    if (matchingLeads.length > 0) {
      searchOr.push({ leadId: { $in: matchingLeads.map((l) => l._id) } });
    }
    if (matchingEmployees.length > 0) {
      searchOr.push({
        salespersonId: { $in: matchingEmployees.map((e) => e._id) },
      });
    }
    andClauses.push({ $or: searchOr });
  }

  const query = andClauses.length > 0 ? { $and: andClauses } : {};
  const sortBy = filters?.sortBy ?? "date_desc";
  const sortSpec: Record<string, 1 | -1> =
    sortBy === "date_asc"
      ? { createdAt: 1 }
      : sortBy === "amount_desc"
        ? { totalCents: -1, createdAt: -1 }
        : sortBy === "amount_asc"
          ? { totalCents: 1, createdAt: -1 }
          : { createdAt: -1 };

  const docs = await SalesOrderModel.find(query)
    .sort(sortSpec)
    .populate<{ customerId: PopulatedCustomerRef | null }>(
      "customerId",
      "name companyName email phone mobile"
    )
    .populate<{ leadId: PopulatedLeadRef | null }>(
      "leadId",
      "title contactName contactEmail contactPhone estimatedValueCents"
    )
    .populate<{ salespersonId: PopulatedEmployeeRef | null }>(
      "salespersonId",
      "name"
    );

  const invoiceMap = await fetchLinkedInvoicesMap(docs.map((d) => d._id));
  return docs.map((doc) =>
    mapPopulatedOrder(doc, invoiceMap.get(doc._id.toString()) ?? null)
  );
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
  await ensureSalesOrderIndexes();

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
            contactName: built.contactName,
            contactEmail: built.contactEmail,
            contactPhone: built.contactPhone,
            salespersonId: new mongoose.Types.ObjectId(salespersonEmployeeId),
            status: "quotation",
            items: built.lineSnapshots,
            subtotalCents: built.subtotalCents,
            taxRatePercent: built.taxRatePercent,
            taxCents: built.taxCents,
            totalCents: built.totalCents,
            expectedAmountCents: built.expectedAmountCents,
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
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: number }).code === 11000
    ) {
      throw new ServiceError(
        "A sales order is already linked to this CRM opportunity.",
        409
      );
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

/**
 * Converts a Won CRM Opportunity directly into a linked Sales Order inside a MongoDB transaction.
 * Carries over customer, contact info, salesperson, expected revenue, and opportunity details.
 */
export async function convertWonLeadToSalesOrder(
  leadId: string,
  actorEmployeeId: string,
  input?: ConvertLeadToSalesOrderInput
): Promise<{ order: SalesOrderDTO; lead: LeadDTO }> {
  if (!mongoose.Types.ObjectId.isValid(leadId)) {
    throw new ServiceError("Invalid opportunity ID.", 400);
  }

  await connectToDatabase();
  await ensureSalesOrderIndexes();

  const preLead = await LeadModel.findById(leadId);
  if (!preLead) {
    throw new ServiceError("Opportunity not found.", 404);
  }
  if (preLead.stage !== "won") {
    throw new ServiceError(
      "Only Won opportunities can be converted into a Sales Order.",
      400
    );
  }

  // Ensure a valid Customer exists and is linked before order creation
  if (!preLead.convertedCustomerId) {
    await convertLeadToCustomer(leadId, actorEmployeeId);
  }

  const session = await mongoose.startSession();
  try {
    let createdOrderId: string | null = null;

    await session.withTransaction(async () => {
      const lead = await LeadModel.findById(leadId).session(session);
      if (!lead) {
        throw new ServiceError("Opportunity not found.", 404);
      }
      if (lead.stage !== "won") {
        throw new ServiceError(
          "Only Won opportunities can be converted into a Sales Order.",
          400
        );
      }

      const existingOrder = await SalesOrderModel.findOne({
        leadId: lead._id,
      })
        .select("orderNumber")
        .session(session);
      if (existingOrder) {
        throw new ServiceError(
          `A sales order (${existingOrder.orderNumber}) has already been created for this opportunity.`,
          409
        );
      }

      if (!lead.convertedCustomerId) {
        throw new ServiceError(
          "Linked customer is required to create a Sales Order.",
          400
        );
      }

      const customer = await CustomerModel.findById(
        lead.convertedCustomerId
      ).session(session);
      if (!customer) {
        throw new ServiceError(
          "Linked customer record was not found.",
          404
        );
      }

      const requestedItems = input?.items ?? [];
      const taxRatePercent = input?.taxRatePercent ?? 0;

      let lineSnapshots: SalesOrderItemSubdocument[] = [];
      let subtotalCents = Math.max(0, lead.estimatedValueCents);
      let taxCents = Math.round(subtotalCents * (taxRatePercent / 100));
      let totalCents = subtotalCents + taxCents;

      if (requestedItems.length > 0) {
        const built = await buildOrderLinesAndTotals(
          {
            customerId: customer._id.toString(),
            leadId: null,
            taxRatePercent,
            notes: input?.notes ?? "",
            items: requestedItems,
          },
          session
        );
        lineSnapshots = built.lineSnapshots;
        subtotalCents = built.subtotalCents;
        taxCents = built.taxCents;
        totalCents = built.totalCents;
      }

      const seq = await getNextSequence("salesOrder", session);
      const orderNumber = formatDocumentNumber("SO", seq);

      const carriedNotes =
        input?.notes?.trim() ||
        lead.description?.trim() ||
        `Converted from CRM opportunity: ${lead.title}`;

      const [created] = await SalesOrderModel.create(
        [
          {
            orderNumber,
            customerId: customer._id,
            leadId: lead._id,
            contactName: lead.contactName || customer.name || "",
            contactEmail: lead.contactEmail || customer.email || "",
            contactPhone:
              lead.contactPhone || customer.phone || customer.mobile || "",
            salespersonId:
              lead.assignedTo || new mongoose.Types.ObjectId(actorEmployeeId),
            status: "quotation",
            items: lineSnapshots,
            subtotalCents,
            taxRatePercent,
            taxCents,
            totalCents,
            expectedAmountCents: Math.max(0, lead.estimatedValueCents),
            notes: carriedNotes.slice(0, 500),
          },
        ],
        { session }
      );

      createdOrderId = created._id.toString();
    });

    if (!createdOrderId) {
      throw new ServiceError("Failed to create sales order.", 500);
    }

    const [order, updatedLead] = await Promise.all([
      formatOrderById(createdOrderId),
      getLeadById(leadId),
    ]);
    return { order, lead: updatedLead };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: number }).code === 11000
    ) {
      throw new ServiceError(
        "A sales order has already been created for this opportunity.",
        409
      );
    }
    throw error;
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

  const built = await buildOrderLinesAndTotals(
    input,
    undefined,
    orderId,
    Boolean(input.leadId || order.leadId)
  );
  order.customerId = new mongoose.Types.ObjectId(input.customerId);
  order.leadId = input.leadId
    ? new mongoose.Types.ObjectId(input.leadId)
    : null;
  order.contactName = built.contactName;
  order.contactEmail = built.contactEmail;
  order.contactPhone = built.contactPhone;
  order.items = built.lineSnapshots;
  order.subtotalCents = built.subtotalCents;
  order.taxRatePercent = built.taxRatePercent;
  order.taxCents = built.taxCents;
  order.totalCents = built.totalCents;
  order.expectedAmountCents = built.expectedAmountCents;
  order.notes = input.notes ?? "";

  await order.save();
  return formatOrderById(orderId);
}

/**
 * Deletes an unconfirmed Quotation or Cancelled order that has no linked Invoice.
 */
export async function deleteSalesOrder(
  orderId: string
): Promise<{ leadId: string | null; customerId: string }> {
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

  const linkedLeadId = order.leadId ? order.leadId.toString() : null;
  const linkedCustomerId = order.customerId.toString();
  await order.deleteOne();
  return { leadId: linkedLeadId, customerId: linkedCustomerId };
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
