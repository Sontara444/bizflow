import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { StockMovementModel } from "@/modules/inventory/stock-movement.model";
import { InvoiceModel } from "@/modules/invoices/invoice.model";
import {
  ProductModel,
  type ProductDocument,
} from "@/modules/products/product.model";
import type {
  CreateProductInput,
  UpdateProductInput,
} from "@/modules/products/product.schema";
import type { ProductDTO } from "@/modules/products/product.types";
import { SalesOrderModel } from "@/modules/sales/sales-order.model";

export function toProductDTO(doc: ProductDocument): ProductDTO {
  const qtyAvailable = Math.max(0, doc.qtyOnHand - doc.qtyReserved);
  return {
    id: doc._id.toString(),
    sku: doc.sku,
    name: doc.name,
    category: doc.category,
    description: doc.description ?? "",
    unitPriceCents: doc.unitPriceCents,
    costPriceCents: doc.costPriceCents,
    qtyOnHand: doc.qtyOnHand,
    qtyReserved: doc.qtyReserved,
    qtyAvailable,
    reorderLevel: doc.reorderLevel,
    isLowStock: qtyAvailable <= doc.reorderLevel,
    isActive: doc.isActive,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

/**
 * Lists products with optional search, category, active-only, and low-stock filtering.
 */
export async function listProducts(filters?: {
  search?: string;
  category?: string;
  activeOnly?: boolean;
  lowStockOnly?: boolean;
}): Promise<ProductDTO[]> {
  await connectToDatabase();

  const query: Record<string, unknown> = {};

  if (filters?.category && filters.category !== "all") {
    query.category = filters.category;
  }

  if (filters?.activeOnly) {
    query.isActive = true;
  }

  if (filters?.search?.trim()) {
    const escaped = filters.search
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    query.$or = [{ sku: regex }, { name: regex }, { category: regex }];
  }

  const docs = await ProductModel.find(query).sort({ createdAt: -1 });
  const products = docs.map(toProductDTO);

  if (filters?.lowStockOnly) {
    return products.filter((p) => p.isLowStock);
  }

  return products;
}

/**
 * Fetches a single product by ID.
 */
export async function getProductById(id: string): Promise<ProductDTO | null> {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return null;
  }

  await connectToDatabase();
  const doc = await ProductModel.findById(id);
  return doc ? toProductDTO(doc) : null;
}

/**
 * Creates a new product in the catalog. If initialStock > 0, atomically writes an initial
 * restock movement to the inventory ledger inside a MongoDB transaction.
 */
export async function createProduct(
  input: CreateProductInput,
  performedByEmployeeId: string
): Promise<ProductDTO> {
  await connectToDatabase();

  const normalizedSku = input.sku.toUpperCase().trim();
  const duplicate = await ProductModel.exists({ sku: normalizedSku });
  if (duplicate) {
    throw new ServiceError(
      `A product with SKU "${normalizedSku}" already exists.`,
      409
    );
  }

  const session = await mongoose.startSession();
  try {
    let createdProduct: ProductDTO | null = null;

    await session.withTransaction(async () => {
      const [doc] = await ProductModel.create(
        [
          {
            sku: normalizedSku,
            name: input.name,
            category: input.category,
            description: input.description ?? "",
            unitPriceCents: input.unitPriceCents,
            costPriceCents: input.costPriceCents,
            qtyOnHand: input.initialStock,
            qtyReserved: 0,
            reorderLevel: input.reorderLevel,
            isActive: input.isActive ?? true,
          },
        ],
        { session }
      );

      if (input.initialStock > 0) {
        await StockMovementModel.create(
          [
            {
              productId: doc._id,
              type: "restock",
              quantityChange: input.initialStock,
              previousOnHand: 0,
              newOnHand: input.initialStock,
              referenceType: "InitialStock",
              referenceLabel: "Opening Stock",
              note: `Initial stock on product creation (${normalizedSku})`,
              performedBy: new mongoose.Types.ObjectId(performedByEmployeeId),
            },
          ],
          { session }
        );
      }

      createdProduct = toProductDTO(doc);
    });

    if (!createdProduct) {
      throw new ServiceError("Failed to create product.", 500);
    }

    return createdProduct;
  } finally {
    await session.endSession();
  }
}

/**
 * Updates master product catalog fields (prices, metadata, reorder level, active status).
 * Stock balances are intentionally modified only via the Inventory service.
 */
export async function updateProduct(
  id: string,
  input: UpdateProductInput
): Promise<ProductDTO> {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid product ID.", 400);
  }

  await connectToDatabase();
  const product = await ProductModel.findById(id);
  if (!product) {
    throw new ServiceError("Product not found.", 404);
  }

  if (input.name !== undefined) product.name = input.name;
  if (input.category !== undefined) product.category = input.category;
  if (input.description !== undefined) product.description = input.description;
  if (input.unitPriceCents !== undefined)
    product.unitPriceCents = input.unitPriceCents;
  if (input.costPriceCents !== undefined)
    product.costPriceCents = input.costPriceCents;
  if (input.reorderLevel !== undefined)
    product.reorderLevel = input.reorderLevel;
  if (input.isActive !== undefined) product.isActive = input.isActive;

  await product.save();
  return toProductDTO(product);
}

/**
 * Deletes an unused product only if it has no stock movements, sales orders, or invoices.
 * Products with historical activity should be archived instead.
 */
export async function deleteProduct(id: string): Promise<void> {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid product ID.", 400);
  }

  await connectToDatabase();
  const product = await ProductModel.findById(id);
  if (!product) {
    throw new ServiceError("Product not found.", 404);
  }

  if (product.qtyReserved > 0) {
    throw new ServiceError(
      "Cannot delete a product with reserved order stock.",
      400
    );
  }

  const prodId = product._id;
  const [hasOrder, hasInvoice, hasMovement] = await Promise.all([
    SalesOrderModel.exists({ "items.productId": prodId }),
    InvoiceModel.exists({ "items.productId": prodId }),
    StockMovementModel.exists({ productId: prodId }),
  ]);

  if (hasOrder || hasInvoice || hasMovement) {
    throw new ServiceError(
      "Cannot delete this product because it has stock movements, orders, or invoices. Archive it instead.",
      409
    );
  }

  await product.deleteOne();
}
