import mongoose from "mongoose";
import { formatDocumentNumber, getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { StockMovementModel } from "@/modules/inventory/stock-movement.model";
import {
  BomModel,
  type BomComponentSubdocument,
} from "@/modules/manufacturing/bom.model";
import {
  ManufacturingOrderModel,
  type MoComponentSubdocument,
} from "@/modules/manufacturing/manufacturing-order.model";
import type {
  CreateBomInput,
  CreateManufacturingOrderInput,
  ManufacturingTransitionInput,
} from "@/modules/manufacturing/manufacturing.schema";
import type {
  BomDTO,
  ManufacturingOrderDTO,
  ManufacturingOrderStatus,
} from "@/modules/manufacturing/manufacturing.types";
import { ProductModel } from "@/modules/products/product.model";

interface PopulatedProductRef {
  _id: mongoose.Types.ObjectId;
  sku: string;
  name: string;
}

interface PopulatedEmployeeRef {
  _id: mongoose.Types.ObjectId;
  name: string;
}

interface PopulatedBomRef {
  _id: mongoose.Types.ObjectId;
  bomCode: string;
}

async function getProductAvailabilityMap(
  productIds: string[]
): Promise<Map<string, number>> {
  if (productIds.length === 0) return new Map();
  const docs = await ProductModel.find(
    { _id: { $in: productIds } },
    "qtyOnHand qtyReserved"
  ).lean();

  return new Map(
    docs.map((p) => [
      p._id.toString(),
      Math.max(0, p.qtyOnHand - p.qtyReserved),
    ])
  );
}

function mapPopulatedBom(
  doc: {
    _id: mongoose.Types.ObjectId;
    bomCode: string;
    productId: PopulatedProductRef | null;
    quantityProduced: number;
    components: BomComponentSubdocument[];
    notes: string;
    createdAt: Date;
    updatedAt: Date;
  },
  availMap: Map<string, number>
): BomDTO {
  return {
    id: doc._id.toString(),
    bomCode: doc.bomCode,
    productId: doc.productId?._id.toString() ?? "",
    productSku: doc.productId?.sku ?? "SKU",
    productName: doc.productId?.name ?? "Unknown Product",
    quantityProduced: doc.quantityProduced,
    components: doc.components.map((c) => ({
      productId: c.productId.toString(),
      sku: c.sku,
      name: c.name,
      quantityPerUnit: c.quantityPerUnit,
      availableStock: availMap.get(c.productId.toString()) ?? 0,
    })),
    notes: doc.notes,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function mapPopulatedOrder(
  doc: {
    _id: mongoose.Types.ObjectId;
    moNumber: string;
    productId: PopulatedProductRef | null;
    bomId: PopulatedBomRef | null;
    quantityToProduce: number;
    status: ManufacturingOrderStatus;
    scheduledDate: Date;
    components: MoComponentSubdocument[];
    responsibleId: PopulatedEmployeeRef | null;
    notes: string;
    startedAt: Date | null;
    completedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  },
  availMap: Map<string, number>
): ManufacturingOrderDTO {
  return {
    id: doc._id.toString(),
    moNumber: doc.moNumber,
    productId: doc.productId?._id.toString() ?? "",
    productSku: doc.productId?.sku ?? "SKU",
    productName: doc.productId?.name ?? "Unknown Product",
    bomId: doc.bomId ? doc.bomId._id.toString() : null,
    bomCode: doc.bomId ? doc.bomId.bomCode : null,
    quantityToProduce: doc.quantityToProduce,
    status: doc.status,
    scheduledDate: doc.scheduledDate.toISOString(),
    components: doc.components.map((c) => ({
      productId: c.productId.toString(),
      sku: c.sku,
      name: c.name,
      requiredQty: c.requiredQty,
      availableStock: availMap.get(c.productId.toString()) ?? 0,
    })),
    responsibleId: doc.responsibleId?._id.toString() ?? "",
    responsibleName: doc.responsibleId?.name ?? "System",
    notes: doc.notes,
    startedAt: doc.startedAt ? doc.startedAt.toISOString() : null,
    completedAt: doc.completedAt ? doc.completedAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export async function listBoms(): Promise<BomDTO[]> {
  await connectToDatabase();

  const docs = await BomModel.find({})
    .populate<{ productId: PopulatedProductRef | null }>(
      "productId",
      "sku name"
    )
    .sort({ createdAt: -1 })
    .lean();

  const ids = docs.flatMap((b) =>
    b.components.map((c) => c.productId.toString())
  );
  const availMap = await getProductAvailabilityMap(ids);
  return docs.map((d) => mapPopulatedBom(d, availMap));
}

export async function listManufacturingOrders(): Promise<
  ManufacturingOrderDTO[]
> {
  await connectToDatabase();

  const docs = await ManufacturingOrderModel.find({})
    .populate<{ productId: PopulatedProductRef | null }>(
      "productId",
      "sku name"
    )
    .populate<{ bomId: PopulatedBomRef | null }>("bomId", "bomCode")
    .populate<{ responsibleId: PopulatedEmployeeRef | null }>(
      "responsibleId",
      "name"
    )
    .sort({ createdAt: -1 })
    .lean();

  const ids = docs.flatMap((o) =>
    o.components.map((c) => c.productId.toString())
  );
  const availMap = await getProductAvailabilityMap(ids);
  return docs.map((d) => mapPopulatedOrder(d, availMap));
}

async function getBomByIdOrThrow(id: string): Promise<BomDTO> {
  const doc = await BomModel.findById(id)
    .populate<{ productId: PopulatedProductRef | null }>(
      "productId",
      "sku name"
    )
    .lean();
  if (!doc) throw new ServiceError("Bill of Materials not found.", 404);
  const ids = doc.components.map((c) => c.productId.toString());
  const availMap = await getProductAvailabilityMap(ids);
  return mapPopulatedBom(doc, availMap);
}

async function getOrderByIdOrThrow(id: string): Promise<ManufacturingOrderDTO> {
  const doc = await ManufacturingOrderModel.findById(id)
    .populate<{ productId: PopulatedProductRef | null }>(
      "productId",
      "sku name"
    )
    .populate<{ bomId: PopulatedBomRef | null }>("bomId", "bomCode")
    .populate<{ responsibleId: PopulatedEmployeeRef | null }>(
      "responsibleId",
      "name"
    )
    .lean();
  if (!doc) throw new ServiceError("Manufacturing order not found.", 404);
  const ids = doc.components.map((c) => c.productId.toString());
  const availMap = await getProductAvailabilityMap(ids);
  return mapPopulatedOrder(doc, availMap);
}

export async function createBom(
  input: CreateBomInput,
  employeeId: string
): Promise<BomDTO> {
  await connectToDatabase();

  if (!mongoose.isValidObjectId(input.productId)) {
    throw new ServiceError("Invalid finished product ID.", 400);
  }
  const finished = await ProductModel.findById(input.productId).lean();
  if (!finished) {
    throw new ServiceError("Finished product not found.", 404);
  }

  if (input.components.some((c) => c.productId === input.productId)) {
    throw new ServiceError(
      "A finished product cannot list itself as a raw component.",
      400
    );
  }

  const compIds = input.components.map((c) => c.productId);
  if (compIds.some((id) => !mongoose.isValidObjectId(id))) {
    throw new ServiceError("Invalid component product ID.", 400);
  }

  const compProducts = await ProductModel.find({
    _id: { $in: compIds },
  }).lean();
  const compMap = new Map(compProducts.map((p) => [p._id.toString(), p]));

  const components: BomComponentSubdocument[] = input.components.map((row) => {
    const prod = compMap.get(row.productId);
    if (!prod) {
      throw new ServiceError("One or more component products do not exist.", 404);
    }
    return {
      productId: prod._id,
      sku: prod.sku,
      name: prod.name,
      quantityPerUnit: row.quantityPerUnit,
    };
  });

  const seq = await getNextSequence("bom");
  const bomCode = formatDocumentNumber("BOM", seq);

  const created = await BomModel.create({
    bomCode,
    productId: finished._id,
    quantityProduced: input.quantityProduced,
    components,
    notes: input.notes,
    createdBy: employeeId,
  });

  return getBomByIdOrThrow(created._id.toString());
}

export async function deleteBom(bomId: string): Promise<void> {
  await connectToDatabase();
  if (!mongoose.isValidObjectId(bomId)) {
    throw new ServiceError("Invalid BOM ID.", 400);
  }
  const deleted = await BomModel.findByIdAndDelete(bomId);
  if (!deleted) {
    throw new ServiceError("Bill of Materials not found.", 404);
  }
}

export async function createManufacturingOrder(
  input: CreateManufacturingOrderInput,
  employeeId: string
): Promise<ManufacturingOrderDTO> {
  await connectToDatabase();

  if (!mongoose.isValidObjectId(input.productId)) {
    throw new ServiceError("Invalid finished product ID.", 400);
  }
  const finished = await ProductModel.findById(input.productId).lean();
  if (!finished) {
    throw new ServiceError("Finished product not found.", 404);
  }

  const scheduledDate = input.scheduledDate
    ? new Date(input.scheduledDate)
    : new Date();
  if (Number.isNaN(scheduledDate.getTime())) {
    throw new ServiceError("Invalid scheduled date.", 400);
  }

  let bomObjectId: mongoose.Types.ObjectId | null = null;
  let components: MoComponentSubdocument[] = [];

  if (input.bomId) {
    if (!mongoose.isValidObjectId(input.bomId)) {
      throw new ServiceError("Invalid BOM ID.", 400);
    }
    const bom = await BomModel.findById(input.bomId).lean();
    if (!bom) {
      throw new ServiceError("Selected Bill of Materials not found.", 404);
    }
    bomObjectId = bom._id;
    const ratio = input.quantityToProduce / Math.max(1, bom.quantityProduced);
    components = bom.components.map((c) => ({
      productId: c.productId,
      sku: c.sku,
      name: c.name,
      requiredQty: Math.max(1, Math.ceil(c.quantityPerUnit * ratio)),
    }));
  } else if (input.components && input.components.length > 0) {
    if (input.components.some((c) => c.productId === input.productId)) {
      throw new ServiceError(
        "A finished product cannot consume itself as a component.",
        400
      );
    }
    const compIds = input.components.map((c) => c.productId);
    if (compIds.some((id) => !mongoose.isValidObjectId(id))) {
      throw new ServiceError("Invalid component product ID.", 400);
    }
    const compProducts = await ProductModel.find({
      _id: { $in: compIds },
    }).lean();
    const compMap = new Map(compProducts.map((p) => [p._id.toString(), p]));
    components = input.components.map((row) => {
      const prod = compMap.get(row.productId);
      if (!prod) {
        throw new ServiceError("Component product not found.", 404);
      }
      return {
        productId: prod._id,
        sku: prod.sku,
        name: prod.name,
        requiredQty: row.requiredQty,
      };
    });
  } else {
    throw new ServiceError(
      "Select a Bill of Materials or specify at least one component.",
      400
    );
  }

  const seq = await getNextSequence("manufacturing_order");
  const moNumber = formatDocumentNumber("MO", seq);

  const created = await ManufacturingOrderModel.create({
    moNumber,
    productId: finished._id,
    bomId: bomObjectId,
    quantityToProduce: input.quantityToProduce,
    status: "draft",
    scheduledDate,
    components,
    responsibleId: employeeId,
    notes: input.notes,
  });

  return getOrderByIdOrThrow(created._id.toString());
}

export async function deleteManufacturingOrder(orderId: string): Promise<void> {
  await connectToDatabase();
  if (!mongoose.isValidObjectId(orderId)) {
    throw new ServiceError("Invalid manufacturing order ID.", 400);
  }
  const order = await ManufacturingOrderModel.findById(orderId);
  if (!order) {
    throw new ServiceError("Manufacturing order not found.", 404);
  }
  if (order.status !== "draft" && order.status !== "cancelled") {
    throw new ServiceError(
      "Only Draft or Cancelled manufacturing orders can be deleted.",
      400
    );
  }
  await order.deleteOne();
}

export async function transitionManufacturingOrder(
  orderId: string,
  action: ManufacturingTransitionInput["action"],
  employeeId: string
): Promise<ManufacturingOrderDTO> {
  await connectToDatabase();

  if (!mongoose.isValidObjectId(orderId)) {
    throw new ServiceError("Invalid manufacturing order ID.", 400);
  }

  const order = await ManufacturingOrderModel.findById(orderId);
  if (!order) {
    throw new ServiceError("Manufacturing order not found.", 404);
  }

  if (action === "confirm") {
    if (order.status !== "draft") {
      throw new ServiceError("Only draft orders can be confirmed.", 400);
    }
    order.status = "confirmed";
    await order.save();
    return getOrderByIdOrThrow(orderId);
  }

  if (action === "start") {
    if (order.status !== "draft" && order.status !== "confirmed") {
      throw new ServiceError(
        "Only Draft or Confirmed orders can start production.",
        400
      );
    }
    order.status = "in_progress";
    order.startedAt = new Date();
    await order.save();
    return getOrderByIdOrThrow(orderId);
  }

  if (action === "complete") {
    if (order.status !== "confirmed" && order.status !== "in_progress") {
      throw new ServiceError(
        "Only Confirmed or In Progress orders can be completed.",
        400
      );
    }

    // Verify available stock for every raw component before mutating balances
    const compDocs = await ProductModel.find({
      _id: { $in: order.components.map((c) => c.productId) },
    }).lean();
    const compMap = new Map(compDocs.map((p) => [p._id.toString(), p]));

    for (const comp of order.components) {
      const prod = compMap.get(comp.productId.toString());
      const avail = prod ? Math.max(0, prod.qtyOnHand - prod.qtyReserved) : 0;
      if (!prod || avail < comp.requiredQty) {
        throw new ServiceError(
          `Insufficient stock for component ${comp.sku} (required ${comp.requiredQty}, available ${avail}).`,
          400
        );
      }
    }

    // Consume raw materials
    for (const comp of order.components) {
      const updatedComp = await ProductModel.findByIdAndUpdate(
        comp.productId,
        { $inc: { qtyOnHand: -comp.requiredQty } },
        { returnDocument: "after" }
      );
      if (updatedComp) {
        await StockMovementModel.create({
          productId: comp.productId,
          type: "outbound",
          quantityChange: -comp.requiredQty,
          previousOnHand: updatedComp.qtyOnHand + comp.requiredQty,
          newOnHand: updatedComp.qtyOnHand,
          referenceType: "ManufacturingOrder",
          referenceLabel: order.moNumber,
          note: `Consumed in ${order.moNumber}`,
          performedBy: employeeId,
        });
      }
    }

    // Produce finished goods
    const updatedFinished = await ProductModel.findByIdAndUpdate(
      order.productId,
      { $inc: { qtyOnHand: order.quantityToProduce } },
      { returnDocument: "after" }
    );
    if (updatedFinished) {
      await StockMovementModel.create({
        productId: order.productId,
        type: "restock",
        quantityChange: order.quantityToProduce,
        previousOnHand: Math.max(
          0,
          updatedFinished.qtyOnHand - order.quantityToProduce
        ),
        newOnHand: updatedFinished.qtyOnHand,
        referenceType: "ManufacturingOrder",
        referenceLabel: order.moNumber,
        note: `Produced by ${order.moNumber}`,
        performedBy: employeeId,
      });
    }

    order.status = "done";
    order.completedAt = new Date();
    await order.save();
    return getOrderByIdOrThrow(orderId);
  }

  // cancel
  if (order.status === "done" || order.status === "cancelled") {
    throw new ServiceError(
      "Completed or already cancelled manufacturing orders cannot be cancelled.",
      400
    );
  }

  order.status = "cancelled";
  await order.save();
  return getOrderByIdOrThrow(orderId);
}
