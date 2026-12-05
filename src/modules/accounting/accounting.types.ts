export const VENDOR_BILL_STATUSES = ["draft", "posted", "paid"] as const;

export type VendorBillStatus = (typeof VENDOR_BILL_STATUSES)[number];

export const VENDOR_BILL_STATUS_LABELS: Record<VendorBillStatus, string> = {
  draft: "Draft",
  posted: "Posted",
  paid: "Paid",
};

export const JOURNAL_CHANNELS = ["bank", "cash"] as const;

export type JournalChannel = (typeof JOURNAL_CHANNELS)[number];

export interface VendorBillLineDTO {
  productSku: string;
  productName: string;
  label: string;
  account: string;
  quantity: number;
  unitPriceCents: number;
  taxPercent: number;
  lineSubtotalCents: number;
  lineTaxCents: number;
  lineTotalCents: number;
}

export interface VendorBillDTO {
  id: string;
  billNumber: string;
  vendorName: string;
  vendorAddress: string;
  billReference: string;
  billDate: string;
  dueDate: string;
  accountingDate: string;
  paymentTerms: string;
  recipientBank: string;
  journal: string;
  status: VendorBillStatus;
  lines: VendorBillLineDTO[];
  untaxedCents: number;
  taxCents: number;
  totalCents: number;
  amountPaidCents: number;
  balanceDueCents: number;
  createdById: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface BankTransactionDTO {
  id: string;
  date: string;
  label: string;
  partnerName: string;
  journal: JournalChannel;
  amountCents: number;
  reference: string;
  reconciled: boolean;
  vendorBillId: string | null;
  createdByName: string;
  createdAt: string;
}

export interface AccountDTO {
  id: string;
  code: string;
  name: string;
  type: "asset" | "liability" | "equity" | "income" | "expense";
  reconcile: boolean;
}
