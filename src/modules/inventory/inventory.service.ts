import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { EmployeeModel } from "@/modules/employees/employee.model";
import type { AdjustStockInput } from "@/modules/inventory/inventory.schema";
import type {
  StockMovementDTO,
  StockMovementType,
} from "@/modules/inventory/inventory.types";
import { StockMovementModel } from "@/modules/inventory/stock-movement.model";
import { ProductModel } from "@/modules/products/product.model";
import { toProductDTO } from "@/modules/products/product.service";
import type { ProductDTO } from "@/modules/products/product.types";

interface PopulatedProductRef {
  _id: mongoose.Types.ObjectId;
  sku: string;
  name: string;
}

interface PopulatedEmployeeRef {
  _id: mongoose.Types.ObjectId;
  name: string;
}

/**
 * Records a manual stock movement (restock, outbound, or adjustment) inside a MongoDB transaction,
 * updating the product's on-hand balance and writing an immutable ledger record.
 */
export async function adjustStock(
  input: AdjustStockInput,
  performedByEmployeeId: string
): Promise<{ product: ProductDTO; movement: StockMovementDTO }> {
  if (!mongoose.Types.ObjectId.isValid(input.productId)) {
    throw new ServiceError("Invalid product ID.", 400);
  }

  // Enforce sign rules by movement type so callers stay consistent
  let signedChange = input.quantityChange;
  if (input.type === "restock") {
    signedChange = Math.abs(input.quantityChange);
  } else if (input.type === "outbound") {
    signedChange = -Math.abs(input.quantityChange);
  }

  await connectToDatabase();
  const session = await mongoose.startSession();

  try {
    let result: { product: ProductDTO; movement: StockMovementDTO } | null =
      null;

    await session.withTransaction(async () => {
      const product = await ProductModel.findById(input.productId).session(
        session
      );
      if (!product) {
        throw new ServiceError("Product not found.", 404);
      }

      const previousOnHand = product.qtyOnHand;
      const newOnHand = previousOnHand + signedChange;

      if (newOnHand < 0) {
        throw new ServiceError(
          `Insufficient stock. Only ${previousOnHand} unit(s) on hand.`,
          400
        );
      }

      if (newOnHand < product.qtyReserved) {
        throw new ServiceError(
          `Cannot reduce stock below reserved quantity (${product.qtyReserved} unit(s) reserved).`,
          400
        );
      }

      product.qtyOnHand = newOnHand;
      await product.save({ session });

      const [movementDoc] = await StockMovementModel.create(
        [
          {
            productId: product._id,
            type: input.type,
            quantityChange: signedChange,
            previousOnHand,
            newOnHand,
            referenceType: "Manual",
            referenceLabel:
              input.type === "restock"
                ? "Manual Restock"
                : input.type === "outbound"
                  ? "Manual Outbound"
                  : "Stock Adjustment",
            note: input.note ?? "",
            performedBy: new mongoose.Types.ObjectId(performedByEmployeeId),
          },
        ],
        { session }
      );

      const performer = await EmployeeModel.findById(performedByEmployeeId)
        .select("name")
        .session(session);

      result = {
        product: toProductDTO(product),
        movement: {
          id: movementDoc._id.toString(),
          productId: product._id.toString(),
          productSku: product.sku,
          productName: product.name,
          type: movementDoc.type,
          quantityChange: movementDoc.quantityChange,
          previousOnHand: movementDoc.previousOnHand,
          newOnHand: movementDoc.newOnHand,
          referenceType: movementDoc.referenceType,
          referenceLabel: movementDoc.referenceLabel,
          note: movementDoc.note,
          performedById: performedByEmployeeId,
          performedByName: performer?.name ?? "Staff Member",
          createdAt: movementDoc.createdAt.toISOString(),
        },
      };
    });

    if (!result) {
      throw new ServiceError("Failed to record stock movement.", 500);
    }

    return result;
  } finally {
    await session.endSession();
  }
}

/**
 * Lists recent immutable stock movements across products with populated product & employee names.
 */
export async function listStockMovements(filters?: {
  productId?: string;
  type?: StockMovementType | "all";
  limit?: number;
}): Promise<StockMovementDTO[]> {
  await connectToDatabase();

  const query: Record<string, unknown> = {};

  if (filters?.productId && mongoose.Types.ObjectId.isValid(filters.productId)) {
    query.productId = filters.productId;
  }

  if (filters?.type && filters.type !== "all") {
    query.type = filters.type;
  }

  const limit = Math.min(Math.max(filters?.limit ?? 100, 1), 250);

  const movements = await StockMovementModel.find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate<{ productId: PopulatedProductRef | null }>(
      "productId",
      "sku name"
    )
    .populate<{ performedBy: PopulatedEmployeeRef | null }>(
      "performedBy",
      "name"
    );

  return movements.map((doc) => ({
    id: doc._id.toString(),
    productId: doc.productId?._id.toString() ?? "",
    productSku: doc.productId?.sku ?? "N/A",
    productName: doc.productId?.name ?? "Deleted Product",
    type: doc.type,
    quantityChange: doc.quantityChange,
    previousOnHand: doc.previousOnHand,
    newOnHand: doc.newOnHand,
    referenceType: doc.referenceType,
    referenceLabel: doc.referenceLabel,
    note: doc.note ?? "",
    performedById: doc.performedBy?._id.toString() ?? "",
    performedByName: doc.performedBy?.name ?? "System",
    createdAt: doc.createdAt.toISOString(),
  }));
}
