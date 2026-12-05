import mongoose from "mongoose";
import { formatDocumentNumber, getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { BankTransactionModel } from "@/modules/accounting/bank-transaction.model";
import { StockMovementModel } from "@/modules/inventory/stock-movement.model";
import { PosOrderModel } from "@/modules/pos/pos-order.model";
import { PosSessionModel } from "@/modules/pos/pos-session.model";
import type {
  ClosePosSessionInput,
  CreatePosOrderInput,
  OpenPosSessionInput,
} from "@/modules/pos/pos.schema";
import type { PosOrderDTO, PosSessionDTO } from "@/modules/pos/pos.types";
import { ProductModel } from "@/modules/products/product.model";

interface PopulatedCashierRef {
  _id: mongoose.Types.ObjectId;
  name: string;
}

interface PopulatedSessionRef {
  _id: mongoose.Types.ObjectId;
  sessionCode: string;
}

function mapSession(doc: {
  _id: mongoose.Types.ObjectId;
  sessionCode: string;
  registerName: string;
  cashierId: PopulatedCashierRef | null;
  status: "open" | "closed";
  openingFloatCents: number;
  closingCashCents: number | null;
  totalSalesCents: number;
  orderCount: number;
  openedAt: Date;
  closedAt: Date | null;
}): PosSessionDTO {
  return {
    id: doc._id.toString(),
    sessionCode: doc.sessionCode,
    registerName: doc.registerName,
    cashierId: doc.cashierId?._id.toString() ?? "",
    cashierName: doc.cashierId?.name ?? "Cashier",
    status: doc.status,
    openingFloatCents: doc.openingFloatCents,
    closingCashCents: doc.closingCashCents ?? null,
    totalSalesCents: doc.totalSalesCents,
    orderCount: doc.orderCount,
    openedAt: doc.openedAt.toISOString(),
    closedAt: doc.closedAt ? doc.closedAt.toISOString() : null,
  };
}

function mapOrder(doc: {
  _id: mongoose.Types.ObjectId;
  receiptNumber: string;
  sessionId: PopulatedSessionRef | null;
  cashierId: PopulatedCashierRef | null;
  customerName: string;
  paymentMethod: "cash" | "card";
  items: {
    productId: mongoose.Types.ObjectId;
    sku: string;
    name: string;
    quantity: number;
    unitPriceCents: number;
    discountPercent: number;
    lineTotalCents: number;
  }[];
  subtotalCents: number;
  taxRatePercent: number;
  taxCents: number;
  totalCents: number;
  amountTenderedCents: number;
  changeGivenCents: number;
  createdAt: Date;
}): PosOrderDTO {
  return {
    id: doc._id.toString(),
    receiptNumber: doc.receiptNumber,
    sessionId: doc.sessionId?._id.toString() ?? "",
    sessionCode: doc.sessionId?.sessionCode ?? "POS-SES",
    cashierId: doc.cashierId?._id.toString() ?? "",
    cashierName: doc.cashierId?.name ?? "Cashier",
    customerName: doc.customerName || "Walk-in Customer",
    paymentMethod: doc.paymentMethod,
    items: doc.items.map((item) => ({
      productId: item.productId.toString(),
      sku: item.sku,
      name: item.name,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      discountPercent: item.discountPercent,
      lineTotalCents: item.lineTotalCents,
    })),
    subtotalCents: doc.subtotalCents,
    taxRatePercent: doc.taxRatePercent,
    taxCents: doc.taxCents,
    totalCents: doc.totalCents,
    amountTenderedCents: doc.amountTenderedCents,
    changeGivenCents: doc.changeGivenCents,
    createdAt: doc.createdAt.toISOString(),
  };
}

async function getSessionByIdOrThrow(id: string): Promise<PosSessionDTO> {
  const doc = await PosSessionModel.findById(id)
    .populate<{ cashierId: PopulatedCashierRef | null }>("cashierId", "name")
    .lean();

  if (!doc) {
    throw new ServiceError("POS session not found.", 404);
  }
  return mapSession(doc);
}

async function getOrderByIdOrThrow(id: string): Promise<PosOrderDTO> {
  const doc = await PosOrderModel.findById(id)
    .populate<{ sessionId: PopulatedSessionRef | null }>(
      "sessionId",
      "sessionCode"
    )
    .populate<{ cashierId: PopulatedCashierRef | null }>("cashierId", "name")
    .lean();

  if (!doc) {
    throw new ServiceError("POS order not found.", 404);
  }
  return mapOrder(doc);
}

export async function listPosSessions(): Promise<PosSessionDTO[]> {
  await connectToDatabase();

  const docs = await PosSessionModel.find()
    .populate<{ cashierId: PopulatedCashierRef | null }>("cashierId", "name")
    .sort({ openedAt: -1 })
    .lean();

  return docs.map(mapSession);
}

export async function openPosSession(
  input: OpenPosSessionInput,
  employeeId: string
): Promise<PosSessionDTO> {
  await connectToDatabase();

  const registerName = input.registerName.trim() || "Main Counter";
  const existingOpen = await PosSessionModel.findOne({
    registerName,
    status: "open",
  }).lean();

  if (existingOpen) {
    throw new ServiceError(
      `Register "${registerName}" already has an open session (${existingOpen.sessionCode}). Close it first or pick another register name.`,
      400
    );
  }

  const seq = await getNextSequence("pos_session");
  const sessionCode = formatDocumentNumber("POS-SES", seq);

  const created = await PosSessionModel.create({
    sessionCode,
    registerName,
    cashierId: employeeId,
    status: "open",
    openingFloatCents: input.openingFloatCents ?? 0,
    closingCashCents: null,
    totalSalesCents: 0,
    orderCount: 0,
    openedAt: new Date(),
    closedAt: null,
  });

  return getSessionByIdOrThrow(created._id.toString());
}

export async function closePosSession(
  sessionId: string,
  input: ClosePosSessionInput
): Promise<PosSessionDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(sessionId)) {
    throw new ServiceError("Invalid POS session ID.", 400);
  }

  const sessionDoc = await PosSessionModel.findById(sessionId);
  if (!sessionDoc) {
    throw new ServiceError("POS session not found.", 404);
  }
  if (sessionDoc.status !== "open") {
    throw new ServiceError("Only open POS sessions can be closed.", 400);
  }

  sessionDoc.status = "closed";
  sessionDoc.closingCashCents = input.closingCashCents;
  sessionDoc.closedAt = new Date();
  await sessionDoc.save();

  return getSessionByIdOrThrow(sessionId);
}

export async function listPosOrders(sessionId?: string): Promise<PosOrderDTO[]> {
  await connectToDatabase();

  const query: Record<string, unknown> = {};
  if (sessionId && mongoose.Types.ObjectId.isValid(sessionId)) {
    query.sessionId = sessionId;
  }

  const docs = await PosOrderModel.find(query)
    .populate<{ sessionId: PopulatedSessionRef | null }>(
      "sessionId",
      "sessionCode"
    )
    .populate<{ cashierId: PopulatedCashierRef | null }>("cashierId", "name")
    .sort({ createdAt: -1 })
    .lean();

  return docs.map(mapOrder);
}

export async function createPosOrder(
  input: CreatePosOrderInput,
  employeeId: string
): Promise<PosOrderDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(input.sessionId)) {
    throw new ServiceError("Invalid POS session ID.", 400);
  }

  const sessionDoc = await PosSessionModel.findById(input.sessionId);
  if (!sessionDoc || sessionDoc.status !== "open") {
    throw new ServiceError(
      "POS session must be open before checking out orders.",
      400
    );
  }

  // Validate unique valid ObjectIds and aggregate quantities per product
  const qtyByProduct = new Map<string, number>();
  for (const line of input.items) {
    if (!mongoose.Types.ObjectId.isValid(line.productId)) {
      throw new ServiceError("Invalid product selected in cart.", 400);
    }
    qtyByProduct.set(
      line.productId,
      (qtyByProduct.get(line.productId) ?? 0) + line.quantity
    );
  }

  const productDocs = await ProductModel.find({
    _id: { $in: Array.from(qtyByProduct.keys()) },
  }).lean();
  const productMap = new Map(productDocs.map((p) => [p._id.toString(), p]));

  for (const [productId, requiredQty] of qtyByProduct.entries()) {
    const product = productMap.get(productId);
    if (!product || !product.isActive) {
      throw new ServiceError("One or more cart products are unavailable.", 400);
    }
    const available = Math.max(0, product.qtyOnHand - product.qtyReserved);
    if (available < requiredQty) {
      throw new ServiceError(
        `Insufficient available stock for ${product.sku} (requested ${requiredQty}, available ${available}).`,
        400
      );
    }
  }

  const resolvedItems = input.items.map((line) => {
    const product = productMap.get(line.productId)!;
    const discount = line.discountPercent ?? 0;
    const lineTotalCents = Math.round(
      product.unitPriceCents * line.quantity * (1 - discount / 100)
    );
    return {
      productId: product._id,
      sku: product.sku,
      name: product.name,
      quantity: line.quantity,
      unitPriceCents: product.unitPriceCents,
      discountPercent: discount,
      lineTotalCents,
    };
  });

  const subtotalCents = resolvedItems.reduce(
    (sum, item) => sum + item.lineTotalCents,
    0
  );
  const taxRatePercent = input.taxRatePercent ?? 10;
  const taxCents = Math.round(subtotalCents * (taxRatePercent / 100));
  const totalCents = subtotalCents + taxCents;

  let amountTenderedCents = totalCents;
  let changeGivenCents = 0;

  if (input.paymentMethod === "cash") {
    amountTenderedCents = input.amountTenderedCents ?? totalCents;
    if (amountTenderedCents < totalCents) {
      throw new ServiceError(
        "Amount tendered cannot be less than total order amount.",
        400
      );
    }
    changeGivenCents = amountTenderedCents - totalCents;
  }

  const seq = await getNextSequence("pos_order");
  const receiptNumber = formatDocumentNumber("POS", seq);

  // Deduct inventory and write StockMovement logs
  for (const [productId, deductedQty] of qtyByProduct.entries()) {
    const updatedProduct = await ProductModel.findByIdAndUpdate(
      productId,
      { $inc: { qtyOnHand: -deductedQty } },
      { returnDocument: "after" }
    );
    if (updatedProduct) {
      await StockMovementModel.create({
        productId,
        type: "outbound",
        quantityChange: -deductedQty,
        previousOnHand: updatedProduct.qtyOnHand + deductedQty,
        newOnHand: updatedProduct.qtyOnHand,
        referenceType: "PosOrder",
        referenceLabel: receiptNumber,
        note: `POS checkout (${receiptNumber})`,
        performedBy: employeeId,
      });
    }
  }

  const customerName = input.customerName?.trim() || "Walk-in Customer";

  const order = await PosOrderModel.create({
    receiptNumber,
    sessionId: sessionDoc._id,
    cashierId: employeeId,
    customerName,
    paymentMethod: input.paymentMethod,
    items: resolvedItems,
    subtotalCents,
    taxRatePercent,
    taxCents,
    totalCents,
    amountTenderedCents,
    changeGivenCents,
  });

  await PosSessionModel.findByIdAndUpdate(sessionDoc._id, {
    $inc: { totalSalesCents: totalCents, orderCount: 1 },
  });

  // Record reconciled payment inflow in Accounting Bank/Cash ledger
  await BankTransactionModel.create({
    date: new Date(),
    label: `POS Sale ${receiptNumber}`,
    partnerName: customerName,
    journal: input.paymentMethod === "cash" ? "cash" : "bank",
    amountCents: totalCents,
    reference: receiptNumber,
    reconciled: true,
    createdBy: employeeId,
  });

  return getOrderByIdOrThrow(order._id.toString());
}
