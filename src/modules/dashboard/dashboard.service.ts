import mongoose from "mongoose";
import { formatDocumentNumber, getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { formatCurrency } from "@/lib/format";
import {
  LEAD_STAGE_LABELS,
  LEAD_STAGES,
  type LeadStage,
} from "@/modules/crm/crm.types";
import { CustomerModel } from "@/modules/crm/customer.model";
import { LeadModel } from "@/modules/crm/lead.model";
import type {
  DashboardSummaryDTO,
  RecentActivityItem,
} from "@/modules/dashboard/dashboard.types";
import { EmployeeModel } from "@/modules/employees/employee.model";
import { StockMovementModel } from "@/modules/inventory/stock-movement.model";
import { InvoiceModel } from "@/modules/invoices/invoice.model";
import type { InvoiceStatus } from "@/modules/invoices/invoice.types";
import { PaymentModel } from "@/modules/invoices/payment.model";
import { ProductModel } from "@/modules/products/product.model";
import { SalesOrderModel } from "@/modules/sales/sales-order.model";
import type { SalesOrderStatus } from "@/modules/sales/sales.types";

/**
 * Computes real-time KPIs, pipeline metrics, stock alerts, unpaid invoices, and
 * recent cross-module activity directly from MongoDB collections.
 */
export async function getDashboardSummary(): Promise<DashboardSummaryDTO> {
  await connectToDatabase();

  const [
    leads,
    products,
    orders,
    invoices,
    payments,
    movements,
    activeEmployeesCount,
    totalCustomersCount,
  ] = await Promise.all([
    LeadModel.find({}).select("stage estimatedValueCents"),
    ProductModel.find({}).select(
      "sku name qtyOnHand qtyReserved reorderLevel isActive"
    ),
    SalesOrderModel.find({})
      .sort({ createdAt: -1 })
      .populate<{ customerId: { companyName: string } | null }>(
        "customerId",
        "companyName"
      ),
    InvoiceModel.find({})
      .sort({ dueDate: 1 })
      .populate<{ customerId: { companyName: string } | null }>(
        "customerId",
        "companyName"
      ),
    PaymentModel.find({})
      .sort({ paidAt: -1 })
      .limit(5)
      .populate<{ invoiceId: { invoiceNumber: string } | null }>(
        "invoiceId",
        "invoiceNumber"
      ),
    StockMovementModel.find({})
      .sort({ createdAt: -1 })
      .limit(5)
      .populate<{ productId: { sku: string; name: string } | null }>(
        "productId",
        "sku name"
      ),
    EmployeeModel.countDocuments({ isActive: true }),
    CustomerModel.countDocuments(),
  ]);

  // Pipeline aggregations
  const stageStats = new Map<LeadStage, { count: number; valueCents: number }>(
    LEAD_STAGES.map((stage) => [stage, { count: 0, valueCents: 0 }])
  );

  for (const lead of leads) {
    const entry = stageStats.get(lead.stage);
    if (entry) {
      entry.count += 1;
      entry.valueCents += lead.estimatedValueCents;
    }
  }

  const pipelineByStage = LEAD_STAGES.map((stage) => ({
    stage,
    label: LEAD_STAGE_LABELS[stage],
    count: stageStats.get(stage)?.count ?? 0,
    valueCents: stageStats.get(stage)?.valueCents ?? 0,
  }));

  const openStages: LeadStage[] = ["new", "qualified", "proposal"];
  const openDealsCount = openStages.reduce(
    (sum, st) => sum + (stageStats.get(st)?.count ?? 0),
    0
  );
  const openPipelineValueCents = openStages.reduce(
    (sum, st) => sum + (stageStats.get(st)?.valueCents ?? 0),
    0
  );
  const wonDealsCount = stageStats.get("won")?.count ?? 0;

  // Products & Low stock
  const activeProducts = products.filter((p) => p.isActive);
  const lowStockAll = activeProducts
    .map((p) => ({
      id: p._id.toString(),
      sku: p.sku,
      name: p.name,
      qtyAvailable: Math.max(0, p.qtyOnHand - p.qtyReserved),
      reorderLevel: p.reorderLevel,
    }))
    .filter((p) => p.qtyAvailable <= p.reorderLevel)
    .sort((a, b) => a.qtyAvailable - b.reorderLevel);

  // Sales Orders breakdown
  const ordersByStatus: Record<SalesOrderStatus, number> = {
    quotation: 0,
    confirmed: 0,
    fulfilled: 0,
    cancelled: 0,
  };
  for (const order of orders) {
    ordersByStatus[order.status] += 1;
  }

  // Invoices & Revenue
  let collectedRevenueCents = 0;
  let outstandingReceivablesCents = 0;
  let overdueInvoicesCount = 0;
  const pendingInvoices: DashboardSummaryDTO["pendingInvoices"] = [];

  const now = Date.now();
  for (const inv of invoices) {
    collectedRevenueCents += inv.amountPaidCents;
    const balanceDueCents = Math.max(0, inv.totalCents - inv.amountPaidCents);
    const isOverdue =
      (inv.status === "sent" || inv.status === "partial") &&
      inv.dueDate.getTime() < now;
    const displayStatus: InvoiceStatus = isOverdue ? "overdue" : inv.status;

    if (displayStatus === "overdue") {
      overdueInvoicesCount += 1;
    }

    if (balanceDueCents > 0) {
      outstandingReceivablesCents += balanceDueCents;
      if (pendingInvoices.length < 5) {
        pendingInvoices.push({
          id: inv._id.toString(),
          invoiceNumber: inv.invoiceNumber,
          customerCompany: inv.customerId?.companyName ?? "Customer",
          balanceDueCents,
          status: displayStatus,
          dueDate: inv.dueDate.toISOString(),
        });
      }
    }
  }

  // Recent unified activity feed
  const activityPool: RecentActivityItem[] = [];

  for (const order of orders.slice(0, 4)) {
    activityPool.push({
      id: `order-${order._id.toString()}`,
      kind: "order",
      title: `${order.orderNumber} (${order.status})`,
      subtitle: `${order.customerId?.companyName ?? "Customer"} · ${formatCurrency(order.totalCents)}`,
      href: "/sales",
      timestamp: order.createdAt.toISOString(),
    });
  }

  for (const inv of [...invoices]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 4)) {
    activityPool.push({
      id: `inv-${inv._id.toString()}`,
      kind: "invoice",
      title: `Invoice ${inv.invoiceNumber}`,
      subtitle: `${inv.customerId?.companyName ?? "Customer"} · ${formatCurrency(inv.totalCents)}`,
      href: "/invoices",
      timestamp: inv.createdAt.toISOString(),
    });
  }

  for (const pay of payments) {
    activityPool.push({
      id: `pay-${pay._id.toString()}`,
      kind: "payment",
      title: `Payment received (${pay.invoiceId?.invoiceNumber ?? "Invoice"})`,
      subtitle: formatCurrency(pay.amountCents),
      href: "/invoices",
      timestamp: pay.paidAt.toISOString(),
    });
  }

  for (const move of movements) {
    activityPool.push({
      id: `move-${move._id.toString()}`,
      kind: "stock",
      title: `${move.productId?.sku ?? "SKU"} ${move.type}`,
      subtitle: `${move.productId?.name ?? "Product"} · ${move.referenceLabel}`,
      href: "/inventory",
      timestamp: move.createdAt.toISOString(),
    });
  }

  const recentActivity = activityPool
    .sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    )
    .slice(0, 8);

  const isWorkspaceEmpty =
    products.length === 0 &&
    leads.length === 0 &&
    orders.length === 0 &&
    totalCustomersCount === 0;

  return {
    kpis: {
      collectedRevenueCents,
      outstandingReceivablesCents,
      overdueInvoicesCount,
      openPipelineValueCents,
      openDealsCount,
      wonDealsCount,
      confirmedOrdersCount: ordersByStatus.confirmed,
      fulfilledOrdersCount: ordersByStatus.fulfilled,
      activeProductsCount: activeProducts.length,
      lowStockCount: lowStockAll.length,
      activeEmployeesCount,
      totalCustomersCount,
    },
    pipelineByStage,
    ordersByStatus,
    lowStockProducts: lowStockAll.slice(0, 6),
    pendingInvoices,
    recentActivity,
    isWorkspaceEmpty,
  };
}

/**
 * Populates starter sample ERP records inside a MongoDB transaction so an admin
 * can explore a connected end-to-end scenario immediately on an empty workspace.
 */
export async function seedSampleWorkspaceData(
  adminEmployeeId: string
): Promise<void> {
  await connectToDatabase();

  const [prodCount, custCount, leadCount, orderCount] = await Promise.all([
    ProductModel.countDocuments(),
    CustomerModel.countDocuments(),
    LeadModel.countDocuments(),
    SalesOrderModel.countDocuments(),
  ]);

  if (prodCount > 0 || custCount > 0 || leadCount > 0 || orderCount > 0) {
    throw new ServiceError(
      "Workspace already contains business data. Sample seed only runs on an empty workspace.",
      409
    );
  }

  const session = await mongoose.startSession();
  const actorId = new mongoose.Types.ObjectId(adminEmployeeId);

  try {
    await session.withTransaction(async () => {
      // 1. Products
      const createdProducts = await ProductModel.create(
        [
          {
            sku: "CHR-01",
            name: "Ergonomic Office Chair",
            category: "Furniture",
            description: "Mesh lumbar-support task chair",
            unitPriceCents: 22000,
            costPriceCents: 13500,
            qtyOnHand: 18,
            qtyReserved: 4,
            reorderLevel: 5,
            isActive: true,
          },
          {
            sku: "DSK-02",
            name: "Standing Desk Pro",
            category: "Furniture",
            description: "Dual-motor sit/stand desk 160cm",
            unitPriceCents: 54000,
            costPriceCents: 34000,
            qtyOnHand: 7,
            qtyReserved: 4,
            reorderLevel: 4,
            isActive: true,
          },
          {
            sku: "MON-27",
            name: '27" 4K IPS Monitor',
            category: "Electronics",
            description: "USB-C power delivery studio display",
            unitPriceCents: 38000,
            costPriceCents: 25000,
            qtyOnHand: 14,
            qtyReserved: 0,
            reorderLevel: 5,
            isActive: true,
          },
          {
            sku: "DOC-08",
            name: "Thunderbolt Dock Station",
            category: "Hardware",
            description: "11-port workstation hub",
            unitPriceCents: 14500,
            costPriceCents: 8500,
            qtyOnHand: 3,
            qtyReserved: 0,
            reorderLevel: 6,
            isActive: true,
          },
        ],
        { session, ordered: true }
      );

      const [chair, desk, monitor, dock] = createdProducts;

      // 2. Customers
      const createdCustomers = await CustomerModel.create(
        [
          {
            name: "Maya Lin",
            companyName: "TechStart Co.",
            email: "maya@techstart.example",
            phone: "+1-555-0142",
            address: "420 Market St, San Francisco, CA",
            createdBy: actorId,
          },
          {
            name: "Daniel Brooks",
            companyName: "Northwind Studio",
            email: "daniel@northwind.example",
            phone: "+1-555-0199",
            address: "88 Congress Ave, Austin, TX",
            createdBy: actorId,
          },
        ],
        { session, ordered: true }
      );

      const [techStart, northwind] = createdCustomers;

      // 3. CRM Leads
      const createdLeads = await LeadModel.create(
        [
          {
            title: "TechStart - 10 Workstation Setup",
            contactName: "Maya Lin",
            contactEmail: "maya@techstart.example",
            contactPhone: "+1-555-0142",
            companyName: "TechStart Co.",
            estimatedValueCents: 326000,
            stage: "won",
            assignedTo: actorId,
            convertedCustomerId: techStart._id,
            notes: [
              {
                _id: new mongoose.Types.ObjectId(),
                text: "Confirmed hardware & furniture specs for new floor.",
                author: actorId,
                createdAt: new Date(),
              },
            ],
          },
          {
            title: "Northwind Studio - Standing Desks",
            contactName: "Daniel Brooks",
            contactEmail: "daniel@northwind.example",
            companyName: "Northwind Studio",
            estimatedValueCents: 216000,
            stage: "won",
            assignedTo: actorId,
            convertedCustomerId: northwind._id,
            notes: [],
          },
          {
            title: "Apex Labs - 15 Studio Monitors",
            contactName: "Priya Nair",
            contactEmail: "priya@apexlabs.example",
            companyName: "Apex Labs",
            estimatedValueCents: 570000,
            stage: "proposal",
            assignedTo: actorId,
            convertedCustomerId: null,
            notes: [],
          },
          {
            title: "BluePeak Agency - Office Refresh",
            contactName: "Lucas Meyer",
            contactEmail: "lucas@bluepeak.example",
            companyName: "BluePeak Agency",
            estimatedValueCents: 410000,
            stage: "qualified",
            assignedTo: actorId,
            convertedCustomerId: null,
            notes: [],
          },
          {
            title: "Horizon Logistics - Dock Rollout",
            contactName: "Elena Vance",
            contactEmail: "elena@horizon.example",
            companyName: "Horizon Logistics",
            estimatedValueCents: 188500,
            stage: "new",
            assignedTo: actorId,
            convertedCustomerId: null,
            notes: [],
          },
        ],
        { session, ordered: true }
      );

      // 4. Sales Orders
      const so1Seq = await getNextSequence("salesOrder", session);
      const so2Seq = await getNextSequence("salesOrder", session);
      const so1Number = formatDocumentNumber("SO", so1Seq);
      const so2Number = formatDocumentNumber("SO", so2Seq);

      const now = new Date();
      const [orderFulfilled, orderConfirmed] = await SalesOrderModel.create(
        [
          {
            orderNumber: so1Number,
            customerId: techStart._id,
            leadId: createdLeads[0]._id,
            salespersonId: actorId,
            status: "fulfilled",
            items: [
              {
                productId: monitor._id,
                sku: monitor.sku,
                name: monitor.name,
                quantity: 5,
                unitPriceCents: monitor.unitPriceCents,
                lineTotalCents: monitor.unitPriceCents * 5,
              },
              {
                productId: chair._id,
                sku: chair.sku,
                name: chair.name,
                quantity: 6,
                unitPriceCents: chair.unitPriceCents,
                lineTotalCents: chair.unitPriceCents * 6,
              },
            ],
            subtotalCents: 322000,
            taxRatePercent: 0,
            taxCents: 0,
            totalCents: 322000,
            notes: "Delivered to San Francisco HQ",
            confirmedAt: now,
            fulfilledAt: now,
          },
          {
            orderNumber: so2Number,
            customerId: northwind._id,
            leadId: createdLeads[1]._id,
            salespersonId: actorId,
            status: "confirmed",
            items: [
              {
                productId: desk._id,
                sku: desk.sku,
                name: desk.name,
                quantity: 4,
                unitPriceCents: desk.unitPriceCents,
                lineTotalCents: desk.unitPriceCents * 4,
              },
              {
                productId: chair._id,
                sku: chair.sku,
                name: chair.name,
                quantity: 4,
                unitPriceCents: chair.unitPriceCents,
                lineTotalCents: chair.unitPriceCents * 4,
              },
            ],
            subtotalCents: 304000,
            taxRatePercent: 0,
            taxCents: 0,
            totalCents: 304000,
            notes: "Stock reserved for Austin shipment",
            confirmedAt: now,
          },
        ],
        { session, ordered: true }
      );

      // 5. Stock Movements (Initial + Order Reserve/Outbound)
      await StockMovementModel.create(
        [
          {
            productId: chair._id,
            type: "restock",
            quantityChange: 24,
            previousOnHand: 0,
            newOnHand: 24,
            referenceType: "InitialStock",
            referenceLabel: "Opening Stock",
            note: "Initial warehouse stock",
            performedBy: actorId,
          },
          {
            productId: monitor._id,
            type: "restock",
            quantityChange: 19,
            previousOnHand: 0,
            newOnHand: 19,
            referenceType: "InitialStock",
            referenceLabel: "Opening Stock",
            note: "Initial warehouse stock",
            performedBy: actorId,
          },
          {
            productId: desk._id,
            type: "restock",
            quantityChange: 7,
            previousOnHand: 0,
            newOnHand: 7,
            referenceType: "InitialStock",
            referenceLabel: "Opening Stock",
            note: "Initial warehouse stock",
            performedBy: actorId,
          },
          {
            productId: dock._id,
            type: "restock",
            quantityChange: 3,
            previousOnHand: 0,
            newOnHand: 3,
            referenceType: "InitialStock",
            referenceLabel: "Opening Stock",
            note: "Low initial batch",
            performedBy: actorId,
          },
          {
            productId: monitor._id,
            type: "outbound",
            quantityChange: -5,
            previousOnHand: 19,
            newOnHand: 14,
            referenceType: "SalesOrder",
            referenceLabel: so1Number,
            note: `Fulfilled ${so1Number}`,
            performedBy: actorId,
          },
          {
            productId: chair._id,
            type: "outbound",
            quantityChange: -6,
            previousOnHand: 24,
            newOnHand: 18,
            referenceType: "SalesOrder",
            referenceLabel: so1Number,
            note: `Fulfilled ${so1Number}`,
            performedBy: actorId,
          },
          {
            productId: desk._id,
            type: "reserve",
            quantityChange: 4,
            previousOnHand: 7,
            newOnHand: 7,
            referenceType: "SalesOrder",
            referenceLabel: so2Number,
            note: `Reserved for ${so2Number}`,
            performedBy: actorId,
          },
          {
            productId: chair._id,
            type: "reserve",
            quantityChange: 4,
            previousOnHand: 18,
            newOnHand: 18,
            referenceType: "SalesOrder",
            referenceLabel: so2Number,
            note: `Reserved for ${so2Number}`,
            performedBy: actorId,
          },
        ],
        { session, ordered: true }
      );

      // 6. Invoices & Payment
      const inv1Seq = await getNextSequence("invoice", session);
      const inv2Seq = await getNextSequence("invoice", session);
      const dueFuture = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

      const [paidInvoice, partialInvoice] = await InvoiceModel.create(
        [
          {
            invoiceNumber: formatDocumentNumber("INV", inv1Seq),
            salesOrderId: orderFulfilled._id,
            customerId: techStart._id,
            status: "paid",
            dueDate: dueFuture,
            sentAt: now,
            paidAt: now,
            items: orderFulfilled.items,
            subtotalCents: orderFulfilled.subtotalCents,
            taxRatePercent: 0,
            taxCents: 0,
            totalCents: orderFulfilled.totalCents,
            amountPaidCents: orderFulfilled.totalCents,
            notes: "Paid via wire transfer",
            createdBy: actorId,
          },
          {
            invoiceNumber: formatDocumentNumber("INV", inv2Seq),
            salesOrderId: orderConfirmed._id,
            customerId: northwind._id,
            status: "partial",
            dueDate: dueFuture,
            sentAt: now,
            paidAt: null,
            items: orderConfirmed.items,
            subtotalCents: orderConfirmed.subtotalCents,
            taxRatePercent: 0,
            taxCents: 0,
            totalCents: orderConfirmed.totalCents,
            amountPaidCents: 100000,
            notes: "30% deposit received",
            createdBy: actorId,
          },
        ],
        { session, ordered: true }
      );

      await PaymentModel.create(
        [
          {
            invoiceId: paidInvoice._id,
            amountCents: orderFulfilled.totalCents,
            method: "bank_transfer",
            referenceNote: "WIRE-8821",
            paidAt: now,
            recordedBy: actorId,
          },
          {
            invoiceId: partialInvoice._id,
            amountCents: 100000,
            method: "card",
            referenceNote: "DEP-4410",
            paidAt: now,
            recordedBy: actorId,
          },
        ],
        { session, ordered: true }
      );
    });
  } finally {
    await session.endSession();
  }
}
