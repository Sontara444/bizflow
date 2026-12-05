import mongoose from "mongoose";
import { formatDocumentNumber, getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { createVendorBill } from "@/modules/accounting/accounting.service";
import { StockMovementModel } from "@/modules/inventory/stock-movement.model";
import { ProductModel } from "@/modules/products/product.model";
import {
  PurchaseOrderModel,
  type PurchaseOrderLineSubdocument,
} from "@/modules/purchase/purchase-order.model";
import type {
  CreatePurchaseOrderInput,
  CreateVendorInput,
  PurchaseTransitionInput,
  UpdatePurchaseOrderInput,
} from "@/modules/purchase/purchase.schema";
import type {
  PurchaseOrderDTO,
  PurchaseOrderStatus,
  VendorDTO,
} from "@/modules/purchase/purchase.types";
import { VendorModel } from "@/modules/purchase/vendor.model";

interface PopulatedVendorRef {
  _id: mongoose.Types.ObjectId;
  name: string;
  address: string;
  paymentTerms: string;
}

interface PopulatedEmployeeRef {
  _id: mongoose.Types.ObjectId;
  name: string;
}

interface PopulatedBillRef {
  _id: mongoose.Types.ObjectId;
  billNumber: string;
}

async function resolvePurchaseItems(
  rawItems: CreatePurchaseOrderInput["items"],
  taxRatePercent: number
): Promise<{
  items: PurchaseOrderLineSubdocument[];
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
}> {
  const productIds = rawItems.map((i) => i.productId);
  if (productIds.some((id) => !mongoose.isValidObjectId(id))) {
    throw new ServiceError("Invalid product ID in line items.", 400);
  }

  const products = await ProductModel.find({
    _id: { $in: productIds },
  }).lean();
  const productMap = new Map(products.map((p) => [p._id.toString(), p]));

  let subtotalCents = 0;
  const items: PurchaseOrderLineSubdocument[] = rawItems.map((row) => {
    const product = productMap.get(row.productId);
    if (!product) {
      throw new ServiceError("One or more selected products do not exist.", 404);
    }
    const unitCostCents =
      row.unitCostCents !== undefined
        ? row.unitCostCents
        : Math.max(0, product.costPriceCents);
    const lineTotalCents = row.quantity * unitCostCents;
    subtotalCents += lineTotalCents;
    return {
      productId: product._id,
      sku: product.sku,
      name: product.name,
      quantity: row.quantity,
      unitCostCents,
      lineTotalCents,
    };
  });

  const taxCents = Math.round((subtotalCents * taxRatePercent) / 100);
  return {
    items,
    subtotalCents,
    taxCents,
    totalCents: subtotalCents + taxCents,
  };
}

function mapPopulatedPurchaseOrder(doc: {
  _id: mongoose.Types.ObjectId;
  orderNumber: string;
  vendorId: PopulatedVendorRef | null;
  buyerId: PopulatedEmployeeRef | null;
  status: PurchaseOrderStatus;
  expectedDate: Date;
  items: PurchaseOrderLineSubdocument[];
  subtotalCents: number;
  taxRatePercent: number;
  taxCents: number;
  totalCents: number;
  notes: string;
  vendorBillId: PopulatedBillRef | null;
  receivedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): PurchaseOrderDTO {
  return {
    id: doc._id.toString(),
    orderNumber: doc.orderNumber,
    vendorId: doc.vendorId?._id.toString() ?? "",
    vendorName: doc.vendorId?.name ?? "Unknown Vendor",
    vendorAddress: doc.vendorId?.address ?? "",
    buyerId: doc.buyerId?._id.toString() ?? "",
    buyerName: doc.buyerId?.name ?? "System",
    status: doc.status,
    expectedDate: doc.expectedDate.toISOString(),
    items: doc.items.map((item) => ({
      productId: item.productId.toString(),
      sku: item.sku,
      name: item.name,
      quantity: item.quantity,
      unitCostCents: item.unitCostCents,
      lineTotalCents: item.lineTotalCents,
    })),
    subtotalCents: doc.subtotalCents,
    taxRatePercent: doc.taxRatePercent,
    taxCents: doc.taxCents,
    totalCents: doc.totalCents,
    notes: doc.notes,
    vendorBillId: doc.vendorBillId ? doc.vendorBillId._id.toString() : null,
    vendorBillNumber: doc.vendorBillId ? doc.vendorBillId.billNumber : null,
    receivedAt: doc.receivedAt ? doc.receivedAt.toISOString() : null,
    cancelledAt: doc.cancelledAt ? doc.cancelledAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

async function getPurchaseOrderByIdOrThrow(id: string): Promise<PurchaseOrderDTO> {
  if (!mongoose.isValidObjectId(id)) {
    throw new ServiceError("Invalid purchase order ID.", 400);
  }

  const doc = await PurchaseOrderModel.findById(id)
    .populate<{ vendorId: PopulatedVendorRef | null }>(
      "vendorId",
      "name address paymentTerms"
    )
    .populate<{ buyerId: PopulatedEmployeeRef | null }>("buyerId", "name")
    .populate<{ vendorBillId: PopulatedBillRef | null }>(
      "vendorBillId",
      "billNumber"
    )
    .lean();

  if (!doc) {
    throw new ServiceError("Purchase order not found.", 404);
  }

  return mapPopulatedPurchaseOrder(doc);
}

export async function listVendors(): Promise<VendorDTO[]> {
  await connectToDatabase();

  const docs = await VendorModel.find({}).sort({ name: 1 }).lean();
  return docs.map((v) => ({
    id: v._id.toString(),
    name: v.name,
    email: v.email,
    phone: v.phone,
    address: v.address,
    paymentTerms: v.paymentTerms,
    createdAt: v.createdAt.toISOString(),
  }));
}

export async function createVendor(
  input: CreateVendorInput,
  employeeId: string
): Promise<VendorDTO> {
  await connectToDatabase();

  const existing = await VendorModel.findOne({
    name: { $regex: new RegExp(`^${input.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") },
  }).lean();
  if (existing) {
    throw new ServiceError(`Vendor "${input.name}" already exists.`, 409);
  }

  const created = await VendorModel.create({
    ...input,
    createdBy: employeeId,
  });

  return {
    id: created._id.toString(),
    name: created.name,
    email: created.email,
    phone: created.phone,
    address: created.address,
    paymentTerms: created.paymentTerms,
    createdAt: created.createdAt.toISOString(),
  };
}

export async function listPurchaseOrders(): Promise<PurchaseOrderDTO[]> {
  await connectToDatabase();

  const docs = await PurchaseOrderModel.find({})
    .populate<{ vendorId: PopulatedVendorRef | null }>(
      "vendorId",
      "name address paymentTerms"
    )
    .populate<{ buyerId: PopulatedEmployeeRef | null }>("buyerId", "name")
    .populate<{ vendorBillId: PopulatedBillRef | null }>(
      "vendorBillId",
      "billNumber"
    )
    .sort({ createdAt: -1 })
    .lean();

  return docs.map(mapPopulatedPurchaseOrder);
}

export async function createPurchaseOrder(
  input: CreatePurchaseOrderInput,
  buyerId: string
): Promise<PurchaseOrderDTO> {
  await connectToDatabase();

  if (!mongoose.isValidObjectId(input.vendorId)) {
    throw new ServiceError("Invalid vendor ID.", 400);
  }

  const vendor = await VendorModel.findById(input.vendorId).lean();
  if (!vendor) {
    throw new ServiceError("Vendor not found.", 404);
  }

  const expectedDate = input.expectedDate
    ? new Date(input.expectedDate)
    : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  if (Number.isNaN(expectedDate.getTime())) {
    throw new ServiceError("Invalid expected delivery date.", 400);
  }

  const taxRatePercent = input.taxRatePercent ?? 10;
  const computed = await resolvePurchaseItems(input.items, taxRatePercent);
  const seq = await getNextSequence("purchase_order");
  const orderNumber = formatDocumentNumber("PO", seq);

  const created = await PurchaseOrderModel.create({
    orderNumber,
    vendorId: vendor._id,
    buyerId,
    status: "rfq",
    expectedDate,
    items: computed.items,
    subtotalCents: computed.subtotalCents,
    taxRatePercent,
    taxCents: computed.taxCents,
    totalCents: computed.totalCents,
    notes: input.notes,
    vendorBillId: null,
  });

  return getPurchaseOrderByIdOrThrow(created._id.toString());
}

export async function updateDraftPurchaseOrder(
  orderId: string,
  input: UpdatePurchaseOrderInput
): Promise<PurchaseOrderDTO> {
  await connectToDatabase();

  if (!mongoose.isValidObjectId(orderId)) {
    throw new ServiceError("Invalid purchase order ID.", 400);
  }

  const order = await PurchaseOrderModel.findById(orderId);
  if (!order) {
    throw new ServiceError("Purchase order not found.", 404);
  }

  if (order.status !== "rfq" && order.status !== "sent") {
    throw new ServiceError(
      "Only RFQ or Sent quotations can be edited.",
      400
    );
  }

  if (input.vendorId !== undefined) {
    if (!mongoose.isValidObjectId(input.vendorId)) {
      throw new ServiceError("Invalid vendor ID.", 400);
    }
    const vendor = await VendorModel.findById(input.vendorId).lean();
    if (!vendor) {
      throw new ServiceError("Vendor not found.", 404);
    }
    order.vendorId = vendor._id;
  }

  if (input.expectedDate !== undefined) {
    const parsed = new Date(input.expectedDate);
    if (Number.isNaN(parsed.getTime())) {
      throw new ServiceError("Invalid expected date.", 400);
    }
    order.expectedDate = parsed;
  }

  if (input.notes !== undefined) {
    order.notes = input.notes;
  }

  const nextTax = input.taxRatePercent ?? order.taxRatePercent;
  order.taxRatePercent = nextTax;

  if (input.items) {
    const computed = await resolvePurchaseItems(input.items, nextTax);
    order.items = computed.items;
    order.subtotalCents = computed.subtotalCents;
    order.taxCents = computed.taxCents;
    order.totalCents = computed.totalCents;
  } else if (input.taxRatePercent !== undefined) {
    order.taxCents = Math.round((order.subtotalCents * nextTax) / 100);
    order.totalCents = order.subtotalCents + order.taxCents;
  }

  await order.save();
  return getPurchaseOrderByIdOrThrow(orderId);
}

export async function deletePurchaseOrder(orderId: string): Promise<void> {
  await connectToDatabase();

  if (!mongoose.isValidObjectId(orderId)) {
    throw new ServiceError("Invalid purchase order ID.", 400);
  }

  const order = await PurchaseOrderModel.findById(orderId);
  if (!order) {
    throw new ServiceError("Purchase order not found.", 404);
  }

  if (order.status !== "rfq" && order.status !== "cancelled") {
    throw new ServiceError(
      "Only RFQ or Cancelled purchase orders can be deleted.",
      400
    );
  }

  await order.deleteOne();
}

export async function transitionPurchaseOrder(
  orderId: string,
  action: PurchaseTransitionInput["action"],
  employeeId: string
): Promise<PurchaseOrderDTO> {
  await connectToDatabase();

  if (!mongoose.isValidObjectId(orderId)) {
    throw new ServiceError("Invalid purchase order ID.", 400);
  }

  const order = await PurchaseOrderModel.findById(orderId);
  if (!order) {
    throw new ServiceError("Purchase order not found.", 404);
  }

  if (action === "send") {
    if (order.status !== "rfq") {
      throw new ServiceError("Only draft RFQs can be marked as sent.", 400);
    }
    order.status = "sent";
    await order.save();
    return getPurchaseOrderByIdOrThrow(orderId);
  }

  if (action === "confirm") {
    if (order.status !== "rfq" && order.status !== "sent") {
      throw new ServiceError(
        "Only RFQ or Sent orders can be confirmed.",
        400
      );
    }
    order.status = "confirmed";
    await order.save();
    return getPurchaseOrderByIdOrThrow(orderId);
  }

  if (action === "receive") {
    if (order.status !== "confirmed") {
      throw new ServiceError(
        "Only confirmed Purchase Orders can be received into inventory.",
        400
      );
    }

    for (const item of order.items) {
      const updated = await ProductModel.findByIdAndUpdate(
        item.productId,
        { $inc: { qtyOnHand: item.quantity } },
        { returnDocument: "after" }
      );
      if (updated) {
        const prevQty = Math.max(0, updated.qtyOnHand - item.quantity);
        await StockMovementModel.create({
          productId: item.productId,
          type: "restock",
          quantityChange: item.quantity,
          previousOnHand: prevQty,
          newOnHand: updated.qtyOnHand,
          referenceType: "PurchaseOrder",
          referenceLabel: order.orderNumber,
          note: `Received from ${order.orderNumber}`,
          performedBy: employeeId,
        });
      }
    }

    order.status = "received";
    order.receivedAt = new Date();
    await order.save();
    return getPurchaseOrderByIdOrThrow(orderId);
  }

  if (action === "bill") {
    if (order.status !== "received") {
      throw new ServiceError(
        "Receive the purchase order into inventory before creating a vendor bill.",
        400
      );
    }
    if (order.vendorBillId) {
      throw new ServiceError(
        "A vendor bill already exists for this purchase order.",
        409
      );
    }

    const vendor = await VendorModel.findById(order.vendorId).lean();
    const bill = await createVendorBill(
      {
        vendorName: vendor?.name ?? "Vendor",
        vendorAddress: vendor?.address ?? "",
        billReference: order.orderNumber,
        paymentTerms: vendor?.paymentTerms ?? "Net 30 Days",
        recipientBank: "Primary Operating Account",
        lines: order.items.map((item) => ({
          productSku: item.sku,
          productName: item.name,
          account: "500000 Cost of Goods Sold",
          quantity: item.quantity,
          unitPriceCents: item.unitCostCents,
          taxPercent: order.taxRatePercent,
        })),
      },
      employeeId
    );

    order.vendorBillId = new mongoose.Types.ObjectId(bill.id);
    order.status = "billed";
    await order.save();
    return getPurchaseOrderByIdOrThrow(orderId);
  }

  // cancel
  if (
    order.status === "received" ||
    order.status === "billed" ||
    order.status === "cancelled"
  ) {
    throw new ServiceError(
      "Received, billed, or already cancelled orders cannot be cancelled.",
      400
    );
  }

  order.status = "cancelled";
  order.cancelledAt = new Date();
  await order.save();
  return getPurchaseOrderByIdOrThrow(orderId);
}
