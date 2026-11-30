import type { LeadStage } from "@/modules/crm/crm.types";
import type { InvoiceStatus } from "@/modules/invoices/invoice.types";
import type { SalesOrderStatus } from "@/modules/sales/sales.types";

export interface PipelineStageSummary {
  stage: LeadStage;
  label: string;
  count: number;
  valueCents: number;
}

export interface LowStockAlertItem {
  id: string;
  sku: string;
  name: string;
  qtyAvailable: number;
  reorderLevel: number;
}

export interface PendingInvoiceSummary {
  id: string;
  invoiceNumber: string;
  customerCompany: string;
  balanceDueCents: number;
  status: InvoiceStatus;
  dueDate: string;
}

export interface RecentActivityItem {
  id: string;
  kind: "order" | "invoice" | "payment" | "stock";
  title: string;
  subtitle: string;
  href: string;
  timestamp: string;
}

export interface DashboardSummaryDTO {
  kpis: {
    collectedRevenueCents: number;
    outstandingReceivablesCents: number;
    overdueInvoicesCount: number;
    openPipelineValueCents: number;
    openDealsCount: number;
    wonDealsCount: number;
    confirmedOrdersCount: number;
    fulfilledOrdersCount: number;
    activeProductsCount: number;
    lowStockCount: number;
    activeEmployeesCount: number;
    totalCustomersCount: number;
  };
  pipelineByStage: PipelineStageSummary[];
  ordersByStatus: Record<SalesOrderStatus, number>;
  lowStockProducts: LowStockAlertItem[];
  pendingInvoices: PendingInvoiceSummary[];
  recentActivity: RecentActivityItem[];
  isWorkspaceEmpty: boolean;
}
