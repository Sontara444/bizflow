"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  FileSpreadsheet,
  Filter,
  Landmark,
  Pencil,
  Plus,
  Printer,
  Receipt,
  Search,
  Settings,
  Shield,
  Trash2,
  Upload,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  centsToDollarsInput,
  dollarsToCents,
  formatCurrency,
} from "@/lib/format";
import {
  VENDOR_BILL_STATUS_LABELS,
  type AccountDTO,
  type BankTransactionDTO,
  type JournalChannel,
  type VendorBillDTO,
} from "@/modules/accounting/accounting.types";
import {
  ROLE_LABELS,
  type EmployeeDTO,
} from "@/modules/employees/employee.types";
import type { InvoiceDTO } from "@/modules/invoices/invoice.types";
import type { ProductDTO } from "@/modules/products/product.types";

interface AccountingWorkspaceProps {
  currentUser: EmployeeDTO;
  initialInvoices: InvoiceDTO[];
  initialVendorBills: VendorBillDTO[];
  initialBankTransactions: BankTransactionDTO[];
  initialAccounts: AccountDTO[];
  products: ProductDTO[];
}

type AccountingSection =
  | "dashboard"
  | "customers"
  | "vendors"
  | "accounting"
  | "reporting"
  | "configuration";

type LedgerViewTab = "journal" | "treasury";
type DocumentTab = "lines" | "journal" | "other";

interface ActiveDocumentView {
  kind: "bill" | "invoice";
  id: string;
}

interface DraftLineForm {
  productSku: string;
  productName: string;
  account: string;
  quantity: string;
  unitPriceDollars: string;
  taxPercent: string;
}

const BUCKET_LABELS = [
  "Due",
  "Overdue",
  "This Week",
  "Next 2 Wks",
  "Next Month",
  "Not Due",
];

function getDueBucketIndex(
  dueDateIso: string,
  status: string,
  nowMs: number
): number {
  if (status === "overdue") return 1;
  const due = new Date(dueDateIso).getTime();
  const diffDays = Math.ceil((due - nowMs) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 1;
  if (diffDays === 0) return 0;
  if (diffDays <= 7) return 2;
  if (diffDays <= 14) return 3;
  if (diffDays <= 30) return 4;
  return 5;
}

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return SHORT_DATE_FORMATTER.format(date);
}

function defaultLineFromProducts(products: ProductDTO[]): DraftLineForm {
  const first = products[0];
  return {
    productSku: first?.sku ?? "EXP-001",
    productName: first?.name ?? "Vendor Expense",
    account: "600000 Expenses",
    quantity: "1",
    unitPriceDollars: first ? centsToDollarsInput(first.costPriceCents) : "100.00",
    taxPercent: "15",
  };
}

export function AccountingWorkspace({
  currentUser,
  initialInvoices,
  initialVendorBills,
  initialBankTransactions,
  initialAccounts,
  products,
}: AccountingWorkspaceProps) {
  const router = useRouter();
  const [section, setSection] = useState<AccountingSection>("dashboard");
  const [ledgerTab, setLedgerTab] = useState<LedgerViewTab>("journal");
  const [search, setSearch] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(true);
  const [vendorBills, setVendorBills] =
    useState<VendorBillDTO[]>(initialVendorBills);
  const [bankTransactions, setBankTransactions] = useState<BankTransactionDTO[]>(
    initialBankTransactions
  );
  const [accounts, setAccounts] = useState<AccountDTO[]>(initialAccounts);
  const [activeDoc, setActiveDoc] = useState<ActiveDocumentView | null>(null);
  const [docTab, setDocTab] = useState<DocumentTab>("lines");
  const [submitting, setSubmitting] = useState(false);
  const [referenceNow] = useState(() => Date.now());

  // Vendor Bill Create/Edit Modal
  const [billModalMode, setBillModalMode] = useState<"create" | "edit" | null>(
    null
  );
  const [editingBillId, setEditingBillId] = useState<string | null>(null);
  const [confirmDeleteBill, setConfirmDeleteBill] = useState(false);
  const [billVendor, setBillVendor] = useState("");
  const [billAddress, setBillAddress] = useState("");
  const [billReference, setBillReference] = useState("");
  const [billDueDate, setBillDueDate] = useState("");
  const [billPaymentTerms, setBillPaymentTerms] = useState(
    "End of Following Month"
  );
  const [billLines, setBillLines] = useState<DraftLineForm[]>(() => [
    defaultLineFromProducts(products),
  ]);

  // Pay Bill Modal state inside document
  const [payChannel, setPayChannel] = useState<JournalChannel>("bank");
  const [payAmountDollars, setPayAmountDollars] = useState("");

  // Chart of Accounts Modal
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [accCode, setAccCode] = useState("");
  const [accName, setAccName] = useState("");
  const [accType, setAccType] = useState<AccountDTO["type"]>("expense");

  // Bank/Cash Transaction Modal
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txLabel, setTxLabel] = useState("");
  const [txPartner, setTxPartner] = useState("");
  const [txJournal, setTxJournal] = useState<JournalChannel>("bank");
  const [txDirection, setTxDirection] = useState<"inflow" | "outflow">(
    "inflow"
  );
  const [txAmount, setTxAmount] = useState("");
  const [txReference, setTxReference] = useState("");

  const canManage =
    currentUser.role === "admin" || currentUser.role === "accountant";

  // Customer Invoice Journal Aggregates
  const invoiceStats = useMemo(() => {
    const toValidate = initialInvoices.filter((i) => i.status === "draft");
    const unpaid = initialInvoices.filter(
      (i) =>
        i.status === "sent" || i.status === "partial" || i.status === "overdue"
    );
    const late = initialInvoices.filter((i) => i.status === "overdue");
    const buckets = [0, 0, 0, 0, 0, 0];

    for (const inv of unpaid) {
      const idx = getDueBucketIndex(inv.dueDate, inv.status, referenceNow);
      buckets[idx] += inv.balanceDueCents;
    }

    return {
      toValidateCount: toValidate.length,
      toValidateCents: toValidate.reduce((s, i) => s + i.totalCents, 0),
      unpaidCount: unpaid.length,
      unpaidCents: unpaid.reduce((s, i) => s + i.balanceDueCents, 0),
      lateCount: late.length,
      lateCents: late.reduce((s, i) => s + i.balanceDueCents, 0),
      totalBilledCents: initialInvoices.reduce((s, i) => s + i.totalCents, 0),
      totalCollectedCents: initialInvoices.reduce(
        (s, i) => s + i.amountPaidCents,
        0
      ),
      buckets,
      maxBucket: Math.max(...buckets, 1),
    };
  }, [initialInvoices, referenceNow]);

  // Vendor Bill Journal Aggregates
  const billStats = useMemo(() => {
    const toValidate = vendorBills.filter((b) => b.status === "draft");
    const toPay = vendorBills.filter((b) => b.status === "posted");
    const late = vendorBills.filter(
      (b) =>
        b.status === "posted" && new Date(b.dueDate).getTime() < referenceNow
    );
    const buckets = [0, 0, 0, 0, 0, 0];

    for (const bill of toPay) {
      const idx = getDueBucketIndex(bill.dueDate, bill.status, referenceNow);
      buckets[idx] += bill.balanceDueCents;
    }

    return {
      toValidateCount: toValidate.length,
      toValidateCents: toValidate.reduce((s, b) => s + b.totalCents, 0),
      toPayCount: toPay.length,
      toPayCents: toPay.reduce((s, b) => s + b.balanceDueCents, 0),
      lateCount: late.length,
      lateCents: late.reduce((s, b) => s + b.balanceDueCents, 0),
      totalPostedAndPaidCents: vendorBills
        .filter((b) => b.status === "posted" || b.status === "paid")
        .reduce((s, b) => s + b.totalCents, 0),
      totalPaidCents: vendorBills
        .filter((b) => b.status === "paid")
        .reduce((s, b) => s + b.amountPaidCents, 0),
      buckets,
      maxBucket: Math.max(...buckets, 1),
    };
  }, [vendorBills, referenceNow]);

  // Real Bank & Cash Treasury Aggregates (Invoice Payments + BankTransaction collection)
  const treasuryStats = useMemo(() => {
    const invoicePayments = initialInvoices.flatMap((inv) =>
      inv.payments.map((p) => ({
        ...p,
        invoiceNumber: inv.invoiceNumber,
        customerCompany: inv.customerCompany,
      }))
    );

    const bankInvoiceInflows = invoicePayments
      .filter((p) => p.method === "bank_transfer" || p.method === "card")
      .reduce((s, p) => s + p.amountCents, 0);

    const cashInvoiceInflows = invoicePayments
      .filter((p) => p.method === "cash")
      .reduce((s, p) => s + p.amountCents, 0);

    const bankTx = bankTransactions.filter((t) => t.journal === "bank");
    const cashTx = bankTransactions.filter((t) => t.journal === "cash");

    const bankManualNet = bankTx.reduce((s, t) => s + t.amountCents, 0);
    const cashManualNet = cashTx.reduce((s, t) => s + t.amountCents, 0);

    const bankOutflows = bankTx
      .filter((t) => t.amountCents < 0)
      .reduce((s, t) => s + Math.abs(t.amountCents), 0);

    const unreconciledTxCount = bankTransactions.filter(
      (t) => !t.reconciled
    ).length;

    return {
      bankBalanceCents: bankInvoiceInflows + bankManualNet,
      bankPaymentsInCents:
        bankInvoiceInflows +
        bankTx
          .filter((t) => t.amountCents > 0)
          .reduce((s, t) => s + t.amountCents, 0),
      bankOutflowsCents: bankOutflows,
      unreconciledCount:
        unreconciledTxCount +
        initialInvoices.filter(
          (i) => i.status === "sent" || i.status === "partial"
        ).length,
      cashBalanceCents: cashInvoiceInflows + cashManualNet,
      cashReceiptsCents:
        cashInvoiceInflows +
        cashTx
          .filter((t) => t.amountCents > 0)
          .reduce((s, t) => s + t.amountCents, 0),
      cashOutflowsCents: cashTx
        .filter((t) => t.amountCents < 0)
        .reduce((s, t) => s + Math.abs(t.amountCents), 0),
    };
  }, [initialInvoices, bankTransactions]);

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return initialInvoices;
    return initialInvoices.filter(
      (i) =>
        i.invoiceNumber.toLowerCase().includes(q) ||
        i.customerCompany.toLowerCase().includes(q) ||
        i.salesOrderNumber.toLowerCase().includes(q)
    );
  }, [initialInvoices, search]);

  const filteredBills = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return vendorBills;
    return vendorBills.filter(
      (b) =>
        b.billNumber.toLowerCase().includes(q) ||
        b.vendorName.toLowerCase().includes(q) ||
        b.billReference.toLowerCase().includes(q)
    );
  }, [vendorBills, search]);

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return bankTransactions;
    return bankTransactions.filter(
      (t) =>
        t.label.toLowerCase().includes(q) ||
        t.partnerName.toLowerCase().includes(q) ||
        t.reference.toLowerCase().includes(q)
    );
  }, [bankTransactions, search]);

  const visibleDashboardJournals = useMemo(() => {
    const q = search.trim().toLowerCase();
    const cards = [
      { id: "customer_invoices", label: "Customer Invoices" },
      { id: "vendor_bills", label: "Vendor Bills" },
      { id: "bank", label: "Bank" },
      { id: "cash", label: "Cash" },
    ];
    if (!q) return new Set(cards.map((c) => c.id));
    return new Set(
      cards.filter((c) => c.label.toLowerCase().includes(q)).map((c) => c.id)
    );
  }, [search]);

  const selectedVendorBill = useMemo(
    () =>
      activeDoc?.kind === "bill"
        ? (vendorBills.find((b) => b.id === activeDoc.id) ?? null)
        : null,
    [activeDoc, vendorBills]
  );

  const selectedCustomerInvoice = useMemo(
    () =>
      activeDoc?.kind === "invoice"
        ? (initialInvoices.find((i) => i.id === activeDoc.id) ?? null)
        : null,
    [activeDoc, initialInvoices]
  );

  // Double-entry Journal Lines aggregated across Invoices + Vendor Bills
  const journalEntries = useMemo(() => {
    const entries: Array<{
      id: string;
      date: string;
      entryNumber: string;
      partner: string;
      reference: string;
      account: string;
      debitCents: number;
      creditCents: number;
    }> = [];

    for (const inv of initialInvoices) {
      entries.push({
        id: `${inv.id}-ar`,
        date: inv.createdAt,
        entryNumber: inv.invoiceNumber,
        partner: inv.customerCompany,
        reference: inv.salesOrderNumber,
        account: "121000 Accounts Receivable",
        debitCents: inv.totalCents,
        creditCents: 0,
      });
      entries.push({
        id: `${inv.id}-rev`,
        date: inv.createdAt,
        entryNumber: inv.invoiceNumber,
        partner: inv.customerCompany,
        reference: inv.salesOrderNumber,
        account: "400000 Product Sales",
        debitCents: 0,
        creditCents: inv.subtotalCents,
      });
      if (inv.taxCents > 0) {
        entries.push({
          id: `${inv.id}-tax`,
          date: inv.createdAt,
          entryNumber: inv.invoiceNumber,
          partner: inv.customerCompany,
          reference: `${inv.taxRatePercent}% Output Tax`,
          account: "251000 Tax Payable",
          debitCents: 0,
          creditCents: inv.taxCents,
        });
      }
    }

    for (const bill of vendorBills) {
      entries.push({
        id: `${bill.id}-exp`,
        date: bill.accountingDate,
        entryNumber: bill.billNumber,
        partner: bill.vendorName,
        reference: bill.billReference || "Vendor Expense",
        account: "600000 Expenses",
        debitCents: bill.untaxedCents,
        creditCents: 0,
      });
      if (bill.taxCents > 0) {
        entries.push({
          id: `${bill.id}-itax`,
          date: bill.accountingDate,
          entryNumber: bill.billNumber,
          partner: bill.vendorName,
          reference: "Input Tax",
          account: "141000 Tax Receivable",
          debitCents: bill.taxCents,
          creditCents: 0,
        });
      }
      entries.push({
        id: `${bill.id}-ap`,
        date: bill.accountingDate,
        entryNumber: bill.billNumber,
        partner: bill.vendorName,
        reference: bill.billReference || "Vendor Payable",
        account: "211000 Accounts Payable",
        debitCents: 0,
        creditCents: bill.totalCents,
      });
    }

    const q = search.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.entryNumber.toLowerCase().includes(q) ||
        e.partner.toLowerCase().includes(q) ||
        e.account.toLowerCase().includes(q) ||
        e.reference.toLowerCase().includes(q)
    );
  }, [initialInvoices, vendorBills, search]);

  const openCreateBillModal = () => {
    setEditingBillId(null);
    setBillVendor("");
    setBillAddress("");
    setBillReference("");
    const defaultDue = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    setBillDueDate(defaultDue);
    setBillPaymentTerms("End of Following Month");
    setBillLines([defaultLineFromProducts(products)]);
    setBillModalMode("create");
  };

  const openEditBillModal = (bill: VendorBillDTO) => {
    setEditingBillId(bill.id);
    setBillVendor(bill.vendorName);
    setBillAddress(bill.vendorAddress);
    setBillReference(bill.billReference);
    setBillDueDate(bill.dueDate.slice(0, 10));
    setBillPaymentTerms(bill.paymentTerms);
    setBillLines(
      bill.lines.map((l) => ({
        productSku: l.productSku,
        productName: l.productName,
        account: l.account,
        quantity: String(l.quantity),
        unitPriceDollars: centsToDollarsInput(l.unitPriceCents),
        taxPercent: String(l.taxPercent),
      }))
    );
    setBillModalMode("edit");
  };

  const handleSaveVendorBill = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsedLines = billLines.map((line) => ({
      productSku: line.productSku.trim(),
      productName: line.productName.trim(),
      account: line.account.trim() || "600000 Expenses",
      quantity: Math.max(1, Number.parseInt(line.quantity, 10) || 1),
      unitPriceCents: dollarsToCents(line.unitPriceDollars),
      taxPercent: Math.max(
        0,
        Math.min(50, Number.parseFloat(line.taxPercent) || 0)
      ),
    }));

    if (
      !billVendor.trim() ||
      parsedLines.some((l) => !l.productName || l.unitPriceCents <= 0)
    ) {
      toast.error(
        "Enter a vendor name and ensure all lines have a product and unit cost > $0.00."
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        vendorName: billVendor.trim(),
        vendorAddress: billAddress.trim(),
        billReference: billReference.trim(),
        dueDate: billDueDate || undefined,
        paymentTerms: billPaymentTerms.trim(),
        lines: parsedLines,
      };

      const url =
        billModalMode === "edit" && editingBillId
          ? `/api/accounting/bills/${editingBillId}`
          : "/api/accounting/bills";
      const method = billModalMode === "edit" ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        vendorBill?: VendorBillDTO;
        error?: string;
      };

      if (!res.ok || !data.vendorBill) {
        toast.error(data.error ?? "Failed to save vendor bill.");
        return;
      }

      if (billModalMode === "edit") {
        setVendorBills((prev) =>
          prev.map((b) => (b.id === data.vendorBill!.id ? data.vendorBill! : b))
        );
        toast.success(`Updated ${data.vendorBill.billNumber}.`);
      } else {
        setVendorBills((prev) => [data.vendorBill!, ...prev]);
        setSection("vendors");
        setActiveDoc({ kind: "bill", id: data.vendorBill.id });
        setDocTab("lines");
        toast.success(`Created draft bill ${data.vendorBill.billNumber}.`);
      }

      setBillModalMode(null);
      router.refresh();
    } catch {
      toast.error("Network error while saving vendor bill.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleBillTransition = async (
    billId: string,
    action: "post" | "pay"
  ) => {
    setSubmitting(true);
    try {
      const payCents =
        action === "pay" && payAmountDollars.trim()
          ? dollarsToCents(payAmountDollars)
          : undefined;
      if (action === "pay" && payCents !== undefined && payCents <= 0) {
        toast.error("Enter a valid payment amount greater than $0.00.");
        setSubmitting(false);
        return;
      }

      const res = await fetch(`/api/accounting/bills/${billId}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "post"
            ? { action: "post" }
            : { action: "pay", journal: payChannel, amountCents: payCents }
        ),
      });

      const data = (await res.json()) as {
        bill?: VendorBillDTO;
        transaction?: BankTransactionDTO;
        error?: string;
      };

      if (!res.ok || !data.bill) {
        toast.error(data.error ?? "Failed to update vendor bill.");
        return;
      }

      setVendorBills((prev) =>
        prev.map((b) => (b.id === data.bill!.id ? data.bill! : b))
      );
      if (data.bill.status === "posted") {
        setPayAmountDollars(centsToDollarsInput(data.bill.balanceDueCents));
      } else {
        setPayAmountDollars("");
      }
      if (data.transaction) {
        setBankTransactions((prev) => [data.transaction!, ...prev]);
      }

      toast.success(
        action === "post"
          ? `Posted ${data.bill.billNumber}.`
          : `Recorded payment on ${data.bill.billNumber} via ${payChannel}.`
      );
      router.refresh();
    } catch {
      toast.error("Network error while updating vendor bill.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateAccount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!accCode.trim() || !accName.trim()) {
      toast.error("Account code and name are required.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/accounting/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: accCode.trim(),
          name: accName.trim(),
          type: accType,
        }),
      });
      const data = (await res.json()) as {
        account?: AccountDTO;
        error?: string;
      };
      if (!res.ok || !data.account) {
        toast.error(data.error ?? "Failed to create GL account.");
        return;
      }
      setAccounts((prev) =>
        [...prev, data.account!].sort((a, b) => a.code.localeCompare(b.code))
      );
      setAccountModalOpen(false);
      setAccCode("");
      setAccName("");
      toast.success(`Added account ${data.account.code} ${data.account.name}.`);
      router.refresh();
    } catch {
      toast.error("Network error while creating GL account.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportReportCsv = () => {
    const netMargin =
      invoiceStats.totalBilledCents - billStats.totalPostedAndPaidCents;
    const outputTax = initialInvoices.reduce((s, i) => s + i.taxCents, 0);
    const inputTax = vendorBills
      .filter((b) => b.status !== "draft")
      .reduce((s, b) => s + b.taxCents, 0);
    const rows = [
      ["Metric", "Amount USD"],
      ["Operating Income (Invoiced)", formatCurrency(invoiceStats.totalBilledCents)],
      ["Vendor Bills (Posted + Paid)", formatCurrency(billStats.totalPostedAndPaidCents)],
      ["Net Operating Margin", formatCurrency(netMargin)],
      ["Output Tax (Customer Invoices)", formatCurrency(outputTax)],
      ["Input Tax (Vendor Bills)", formatCurrency(inputTax)],
      ["Bank Balance", formatCurrency(treasuryStats.bankBalanceCents)],
      ["Cash Balance", formatCurrency(treasuryStats.cashBalanceCents)],
    ];
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "bizflow-accounting-report.csv";
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded financial summary CSV.");
  };

  const handleDeleteBill = async (billId: string) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/accounting/bills/${billId}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete vendor bill.");
        return;
      }
      setVendorBills((prev) => prev.filter((b) => b.id !== billId));
      setActiveDoc(null);
      setConfirmDeleteBill(false);
      toast.success("Deleted draft vendor bill.");
      router.refresh();
    } catch {
      toast.error("Network error while deleting vendor bill.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordTransaction = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const absCents = dollarsToCents(txAmount);
    if (!txLabel.trim() || absCents <= 0) {
      toast.error("Enter a description and amount greater than $0.00.");
      return;
    }

    const signedCents = txDirection === "outflow" ? -absCents : absCents;
    setSubmitting(true);
    try {
      const res = await fetch("/api/accounting/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: txLabel.trim(),
          partnerName: txPartner.trim(),
          journal: txJournal,
          amountCents: signedCents,
          reference: txReference.trim(),
        }),
      });
      const data = (await res.json()) as {
        transaction?: BankTransactionDTO;
        error?: string;
      };
      if (!res.ok || !data.transaction) {
        toast.error(data.error ?? "Failed to record transaction.");
        return;
      }
      setBankTransactions((prev) => [data.transaction!, ...prev]);
      setTxModalOpen(false);
      setTxLabel("");
      setTxPartner("");
      setTxAmount("");
      setTxReference("");
      toast.success("Recorded bank/cash statement line.");
      router.refresh();
    } catch {
      toast.error("Network error while recording transaction.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleReconcile = async (tx: BankTransactionDTO) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/accounting/transactions/${tx.id}/reconcile`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reconciled: !tx.reconciled }),
      });
      const data = (await res.json()) as {
        transaction?: BankTransactionDTO;
        error?: string;
      };
      if (!res.ok || !data.transaction) {
        toast.error(data.error ?? "Failed to update reconciliation.");
        return;
      }
      setBankTransactions((prev) =>
        prev.map((item) =>
          item.id === data.transaction!.id ? data.transaction! : item
        )
      );
      toast.success(
        data.transaction.reconciled
          ? "Marked transaction reconciled."
          : "Marked transaction unreconciled."
      );
      router.refresh();
    } catch {
      toast.error("Network error while toggling reconciliation.");
    } finally {
      setSubmitting(false);
    }
  };

  const sectionLabel: Record<AccountingSection, string> = {
    dashboard: "Dashboard",
    customers: "Customer Invoices",
    vendors: "Vendor Bills",
    accounting:
      ledgerTab === "treasury" ? "Bank & Cash Statements" : "Journal Items",
    reporting: "Financial Reporting",
    configuration: "Journals & Taxes",
  };

  const pagerCount =
    section === "dashboard"
      ? visibleDashboardJournals.size
      : section === "customers"
        ? filteredInvoices.length
        : section === "vendors"
          ? filteredBills.length
          : section === "accounting"
            ? ledgerTab === "treasury"
              ? filteredTransactions.length
              : journalEntries.length
            : 4;

  return (
    <div className="space-y-4">
      {/* Odoo Accounting Top Module Sub-Navigation */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1">
          <div className="mr-3 flex items-center gap-2 border-r border-slate-200 pr-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#F5EFF3]">
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" aria-hidden="true">
                <circle cx="7.5" cy="7.5" r="2.6" fill="#F59E0B" />
                <circle cx="16.5" cy="16.5" r="2.6" fill="#14B8A6" />
                <path
                  d="M7 17L17 7"
                  stroke="#714B67"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <span className="text-sm font-semibold text-slate-900">
              Accounting
            </span>
          </div>

          {(
            [
              ["dashboard", "Dashboard"],
              ["customers", "Customers"],
              ["vendors", "Vendors"],
              ["accounting", "Accounting"],
              ["reporting", "Reporting"],
              ["configuration", "Configuration"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setSection(key);
                setActiveDoc(null);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                section === key && !activeDoc
                  ? "bg-[#F5EFF3] text-[#714B67]"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <Link
          href="/invoices"
          className="text-xs font-medium text-[#714B67] hover:underline"
        >
          Invoicing Workspace &rarr;
        </Link>
      </div>

      {!canManage && (
        <div className="no-print flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
          <Shield className="h-4 w-4 shrink-0 text-slate-400" />
          <span>
            Read-only accounting mode ({ROLE_LABELS[currentUser.role]}). Only
            Administrators and Accountants can create or post bills and statement
            entries.
          </span>
        </div>
      )}

      {/* Odoo Control Panel */}
      {!activeDoc && (
        <div className="no-print flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-slate-800">
              {sectionLabel[section]}
            </h2>
            <Settings className="h-3.5 w-3.5 text-slate-400" />
          </div>

          <div className="flex min-h-9 w-full items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 focus-within:border-[#714B67] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#714B67]/20 lg:max-w-md">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            {favoritesOnly && (
              <span className="inline-flex shrink-0 items-center overflow-hidden rounded border border-[#714B67]/30 bg-white text-[11px] font-medium text-slate-700">
                <span className="flex items-center bg-[#714B67] px-1.5 py-0.5 text-white">
                  <Filter className="h-3 w-3" />
                </span>
                <span className="px-1.5 py-0.5">Favorites</span>
                <button
                  type="button"
                  onClick={() => setFavoritesOnly(false)}
                  aria-label="Remove Favorites filter"
                  className="pr-1.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              className="w-full min-w-[100px] bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setFavoritesOnly((prev) => !prev)}
              title="Toggle Favorites chip"
              className="rounded p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-600"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end">
            {section === "vendors" && canManage && (
              <button
                type="button"
                onClick={openCreateBillModal}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#714B67] px-3 text-xs font-medium text-white shadow-xs hover:bg-[#5E3D55]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Bill</span>
              </button>
            )}

            {section === "accounting" && (
              <div className="flex items-center gap-2">
                <div className="inline-flex h-8 rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setLedgerTab("journal")}
                    className={`rounded px-2.5 font-medium ${
                      ledgerTab === "journal"
                        ? "bg-white text-[#714B67] shadow-2xs"
                        : "text-slate-600"
                    }`}
                  >
                    Journal Items
                  </button>
                  <button
                    type="button"
                    onClick={() => setLedgerTab("treasury")}
                    className={`rounded px-2.5 font-medium ${
                      ledgerTab === "treasury"
                        ? "bg-white text-[#714B67] shadow-2xs"
                        : "text-slate-600"
                    }`}
                  >
                    Bank &amp; Cash ({bankTransactions.length})
                  </button>
                </div>

                {ledgerTab === "treasury" && canManage && (
                  <button
                    type="button"
                    onClick={() => setTxModalOpen(true)}
                    className="inline-flex h-8 items-center gap-1 rounded-md bg-[#714B67] px-3 text-xs font-medium text-white shadow-xs hover:bg-[#5E3D55]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>New Statement</span>
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <span>
                {pagerCount > 0 ? `1-${pagerCount} / ${pagerCount}` : "0 / 0"}
              </span>
              <div className="inline-flex rounded-md border border-slate-200 bg-slate-50">
                <button
                  type="button"
                  disabled
                  aria-label="Previous page"
                  className="p-1 text-slate-400"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled
                  aria-label="Next page"
                  className="border-l border-slate-200 p-1 text-slate-400"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 1: ODOO ACCOUNTING 2x2 JOURNAL DASHBOARD */}
      {!activeDoc && section === "dashboard" && (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Card 1: Customer Invoices */}
          {visibleDashboardJournals.has("customer_invoices") && (
            <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 border-l-2 border-l-[#714B67] bg-white p-5 shadow-2xs">
              <div>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <button
                      type="button"
                      onClick={() => setSection("customers")}
                      className="text-left text-base font-semibold text-teal-700 hover:underline"
                    >
                      Customer Invoices
                    </button>
                    <div className="mt-3 flex items-center gap-2">
                      <Link
                        href="/invoices"
                        className="inline-flex h-8 items-center rounded-md bg-[#714B67] px-3.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-[#5E3D55]"
                      >
                        New
                      </Link>
                      <button
                        type="button"
                        onClick={() => setSection("customers")}
                        className="inline-flex h-8 items-center rounded-md bg-slate-100 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-200"
                      >
                        View All
                      </button>
                    </div>
                  </div>

                  <div className="min-w-[205px] space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-6">
                      <button
                        type="button"
                        onClick={() => setSection("customers")}
                        className="font-medium text-teal-700 hover:underline"
                      >
                        {invoiceStats.toValidateCount} To Validate
                      </button>
                      <span className="font-mono text-slate-700">
                        {formatCurrency(invoiceStats.toValidateCents)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-6">
                      <button
                        type="button"
                        onClick={() => setSection("customers")}
                        className="font-medium text-teal-700 hover:underline"
                      >
                        {invoiceStats.unpaidCount} Unpaid
                      </button>
                      <span className="font-mono text-slate-700">
                        {formatCurrency(invoiceStats.unpaidCents)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-6">
                      <button
                        type="button"
                        onClick={() => setSection("customers")}
                        className="font-medium text-teal-700 hover:underline"
                      >
                        {invoiceStats.lateCount} Late
                      </button>
                      <span className="font-mono text-slate-700">
                        {formatCurrency(invoiceStats.lateCents)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 6-Bucket Aged Receivables Bar Chart */}
                <div className="mt-6 grid grid-cols-6 items-end gap-2 border-b border-slate-200 pt-2">
                  {invoiceStats.buckets.map((val, idx) => {
                    const pct =
                      val > 0
                        ? Math.max(
                            18,
                            Math.round((val / invoiceStats.maxBucket) * 100)
                          )
                        : 6;
                    const isFuture = idx === 5;
                    return (
                      <div
                        key={BUCKET_LABELS[idx]}
                        title={`${BUCKET_LABELS[idx]}: ${formatCurrency(val)}`}
                        className="flex h-24 flex-col justify-end border-x border-slate-100/80 px-1.5 pb-1"
                      >
                        <div
                          className={`w-full rounded-t-xs ${
                            val === 0
                              ? "bg-slate-100"
                              : isFuture
                                ? "bg-teal-400/55"
                                : "bg-[#714B67]/25"
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="mt-1.5 grid grid-cols-6 gap-2 text-center text-[10px] font-medium text-slate-500">
                  {BUCKET_LABELS.map((lbl) => (
                    <span key={lbl} className="truncate">
                      {lbl}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Card 2: Vendor Bills */}
          {visibleDashboardJournals.has("vendor_bills") && (
            <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 border-l-2 border-l-indigo-600 bg-white p-5 shadow-2xs">
              <div>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <button
                      type="button"
                      onClick={() => setSection("vendors")}
                      className="text-left text-base font-semibold text-teal-700 hover:underline"
                    >
                      Vendor Bills
                    </button>
                    <div className="mt-3 flex items-center gap-2">
                      {canManage ? (
                        <>
                          <button
                            type="button"
                            onClick={openCreateBillModal}
                            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#714B67] px-3.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-[#5E3D55]"
                          >
                            <Upload className="h-3.5 w-3.5" />
                            <span>Upload</span>
                          </button>
                          <button
                            type="button"
                            onClick={openCreateBillModal}
                            className="inline-flex h-8 items-center rounded-md bg-slate-100 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-200"
                          >
                            New
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSection("vendors")}
                          className="inline-flex h-8 items-center rounded-md bg-slate-100 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-200"
                        >
                          View Bills
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="min-w-[205px] space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-6">
                      <button
                        type="button"
                        onClick={() => setSection("vendors")}
                        className="font-medium text-teal-700 hover:underline"
                      >
                        {billStats.toValidateCount} To Validate
                      </button>
                      <span className="font-mono text-slate-700">
                        {formatCurrency(billStats.toValidateCents)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-6">
                      <button
                        type="button"
                        onClick={() => setSection("vendors")}
                        className="font-medium text-teal-700 hover:underline"
                      >
                        {billStats.toPayCount} To Pay
                      </button>
                      <span className="font-mono text-slate-700">
                        {formatCurrency(billStats.toPayCents)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-6">
                      <button
                        type="button"
                        onClick={() => setSection("vendors")}
                        className="font-medium text-teal-700 hover:underline"
                      >
                        {billStats.lateCount} Late
                      </button>
                      <span className="font-mono text-slate-700">
                        {formatCurrency(billStats.lateCents)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 6-Bucket Aged Payables Bar Chart */}
                <div className="mt-6 grid grid-cols-6 items-end gap-2 border-b border-slate-200 pt-2">
                  {billStats.buckets.map((val, idx) => {
                    const pct =
                      val > 0
                        ? Math.max(
                            18,
                            Math.round((val / billStats.maxBucket) * 100)
                          )
                        : 6;
                    const isFuture = idx === 5;
                    return (
                      <div
                        key={BUCKET_LABELS[idx]}
                        title={`${BUCKET_LABELS[idx]}: ${formatCurrency(val)}`}
                        className="flex h-24 flex-col justify-end border-x border-slate-100/80 px-1.5 pb-1"
                      >
                        <div
                          className={`w-full rounded-t-xs ${
                            val === 0
                              ? "bg-slate-100"
                              : isFuture
                                ? "bg-teal-400/60"
                                : "bg-[#714B67]/25"
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="mt-1.5 grid grid-cols-6 gap-2 text-center text-[10px] font-medium text-slate-500">
                  {BUCKET_LABELS.map((lbl) => (
                    <span key={lbl} className="truncate">
                      {lbl}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Card 3: Bank */}
          {visibleDashboardJournals.has("bank") && (
            <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        setSection("accounting");
                        setLedgerTab("treasury");
                      }}
                      className="text-left text-base font-semibold text-teal-700 hover:underline"
                    >
                      Bank
                    </button>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSection("accounting");
                          setLedgerTab("treasury");
                        }}
                        className="inline-flex h-8 items-center rounded-md bg-[#714B67] px-3.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-[#5E3D55]"
                      >
                        Transactions
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSection("accounting");
                          setLedgerTab("treasury");
                        }}
                        className="inline-flex h-8 items-center rounded-md bg-slate-100 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-200"
                      >
                        {treasuryStats.unreconciledCount} to reconcile
                      </button>
                    </div>
                  </div>

                  <div className="min-w-[205px] space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-6">
                      <span className="font-medium text-teal-700">Balance</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {formatCurrency(treasuryStats.bankBalanceCents)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-6">
                      <span className="font-medium text-teal-700">
                        Payments In
                      </span>
                      <span className="font-mono text-slate-700">
                        {formatCurrency(treasuryStats.bankPaymentsInCents)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-6">
                      <span className="font-medium text-teal-700">
                        Bill Outflows
                      </span>
                      <span className="font-mono text-slate-700">
                        {formatCurrency(treasuryStats.bankOutflowsCents)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Bank Balance Trend Area Chart */}
                <div className="mt-6 h-24 w-full border-b border-slate-200">
                  <svg
                    viewBox="0 0 400 90"
                    preserveAspectRatio="none"
                    className="h-full w-full overflow-visible"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="bankGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#714B67" stopOpacity="0.24" />
                        <stop offset="100%" stopColor="#714B67" stopOpacity="0.04" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M 4 82 L 185 26 L 396 26 L 396 88 L 4 88 Z"
                      fill="url(#bankGrad)"
                    />
                    <polyline
                      points="4,82 185,26 396,26"
                      fill="none"
                      stroke="#714B67"
                      strokeWidth="2"
                    />
                    <circle cx="4" cy="82" r="3" fill="#714B67" />
                    <circle cx="185" cy="26" r="3" fill="#714B67" />
                    <circle cx="396" cy="26" r="3" fill="#714B67" />
                  </svg>
                </div>
              </div>
            </div>
          )}

          {/* Card 4: Cash */}
          {visibleDashboardJournals.has("cash") && (
            <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        setSection("accounting");
                        setLedgerTab("treasury");
                      }}
                      className="text-left text-base font-semibold text-teal-700 hover:underline"
                    >
                      Cash
                    </button>
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSection("accounting");
                          setLedgerTab("treasury");
                        }}
                        className="inline-flex h-8 items-center rounded-md bg-[#714B67] px-3.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-[#5E3D55]"
                      >
                        Transactions
                      </button>
                    </div>
                  </div>

                  <div className="min-w-[205px] space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-6">
                      <span className="font-medium text-teal-700">
                        Cash On Hand
                      </span>
                      <span className="font-mono font-semibold text-slate-800">
                        {formatCurrency(treasuryStats.cashBalanceCents)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-6">
                      <span className="font-medium text-teal-700">
                        Cash Receipts
                      </span>
                      <span className="font-mono text-slate-700">
                        {formatCurrency(treasuryStats.cashReceiptsCents)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-6">
                      <span className="font-medium text-teal-700">
                        Cash Outflows
                      </span>
                      <span className="font-mono text-slate-700">
                        {formatCurrency(treasuryStats.cashOutflowsCents)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Cash Flow Subtle Area Chart */}
                <div className="mt-6 h-24 w-full border-b border-slate-200">
                  <svg
                    viewBox="0 0 400 90"
                    preserveAspectRatio="none"
                    className="h-full w-full overflow-visible"
                    aria-hidden="true"
                  >
                    <path
                      d="M 4 22 L 80 86 L 160 22 L 240 42 L 320 86 L 396 86 L 396 88 L 4 88 Z"
                      fill="#714B67"
                      fillOpacity="0.06"
                    />
                    <polyline
                      points="4,22 80,86 160,22 240,42 320,86 396,86"
                      fill="none"
                      stroke="#CBD5E1"
                      strokeWidth="1.8"
                    />
                    {[
                      [4, 22],
                      [80, 86],
                      [160, 22],
                      [240, 42],
                      [320, 86],
                      [396, 86],
                    ].map(([cx, cy]) => (
                      <circle key={cx} cx={cx} cy={cy} r="2.5" fill="#CBD5E1" />
                    ))}
                  </svg>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: CUSTOMERS */}
      {!activeDoc && section === "customers" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Number</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Invoice Date</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Amount Due</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInvoices.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-10 text-center text-sm text-slate-500"
                    >
                      No customer invoices found. Generate invoices from Sales
                      Orders in{" "}
                      <Link
                        href="/invoices"
                        className="font-medium text-[#714B67] hover:underline"
                      >
                        Invoicing
                      </Link>
                      .
                    </td>
                  </tr>
                ) : (
                  filteredInvoices.map((inv) => (
                    <tr
                      key={inv.id}
                      onClick={() => {
                        setActiveDoc({ kind: "invoice", id: inv.id });
                        setDocTab("lines");
                      }}
                      className="cursor-pointer hover:bg-[#F5EFF3]/40"
                    >
                      <td className="px-4 py-3 font-mono font-semibold text-[#714B67]">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {inv.customerCompany}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatShortDate(inv.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatShortDate(inv.dueDate)}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-900">
                        {formatCurrency(inv.totalCents)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-800">
                        {formatCurrency(inv.balanceDueCents)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-700">
                          {inv.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 3: VENDORS */}
      {!activeDoc && section === "vendors" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Number</th>
                  <th className="px-4 py-3">Vendor</th>
                  <th className="px-4 py-3">Bill Reference</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3 text-right">Tax Excluded</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBills.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-12 text-center text-sm text-slate-500"
                    >
                      No vendor bills recorded yet. Click{" "}
                      <strong>New Bill</strong> above to record your first bill.
                    </td>
                  </tr>
                ) : (
                  filteredBills.map((bill) => (
                    <tr
                      key={bill.id}
                      onClick={() => {
                        setActiveDoc({ kind: "bill", id: bill.id });
                        setDocTab("lines");
                        setConfirmDeleteBill(false);
                        setPayAmountDollars(
                          centsToDollarsInput(bill.balanceDueCents)
                        );
                      }}
                      className="cursor-pointer hover:bg-[#F5EFF3]/40"
                    >
                      <td className="px-4 py-3 font-mono font-semibold text-[#714B67]">
                        {bill.billNumber}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {bill.vendorName}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {bill.billReference}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatShortDate(bill.dueDate)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700">
                        {formatCurrency(bill.untaxedCents)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">
                        {formatCurrency(bill.totalCents)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            bill.status === "paid"
                              ? "bg-emerald-50 text-emerald-700"
                              : bill.status === "posted"
                                ? "bg-[#F5EFF3] text-[#714B67]"
                                : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {VENDOR_BILL_STATUS_LABELS[bill.status]}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 4: ACCOUNTING (Journal Items + Bank & Cash Statement Ledger) */}
      {!activeDoc && section === "accounting" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
          {ledgerTab === "journal" ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Journal Entry</th>
                    <th className="px-4 py-3">Account</th>
                    <th className="px-4 py-3">Partner</th>
                    <th className="px-4 py-3">Reference</th>
                    <th className="px-4 py-3 text-right">Debit</th>
                    <th className="px-4 py-3 text-right">Credit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {journalEntries.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-10 text-center text-sm text-slate-500"
                      >
                        No journal items yet.
                      </td>
                    </tr>
                  ) : (
                    journalEntries.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {formatShortDate(item.date)}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-[#714B67]">
                          {item.entryNumber}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-slate-800">
                          {item.account}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {item.partner}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {item.reference}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs font-medium text-slate-900">
                          {item.debitCents > 0
                            ? formatCurrency(item.debitCents)
                            : "-"}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs font-medium text-slate-900">
                          {item.creditCents > 0
                            ? formatCurrency(item.creditCents)
                            : "-"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Journal</th>
                    <th className="px-4 py-3">Label</th>
                    <th className="px-4 py-3">Partner</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3 text-right">Reconcile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTransactions.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-10 text-center text-sm text-slate-500"
                      >
                        No bank or cash statement lines yet.
                      </td>
                    </tr>
                  ) : (
                    filteredTransactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {formatShortDate(tx.date)}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium uppercase text-slate-700">
                          {tx.journal}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-slate-900">
                          {tx.label}
                          {tx.reference && (
                            <span className="ml-2 font-mono text-slate-400">
                              ({tx.reference})
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {tx.partnerName || "-"}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-mono text-xs font-semibold ${
                            tx.amountCents >= 0
                              ? "text-emerald-700"
                              : "text-rose-600"
                          }`}
                        >
                          {tx.amountCents >= 0 ? "+" : ""}
                          {formatCurrency(tx.amountCents)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {canManage ? (
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => void handleToggleReconcile(tx)}
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors ${
                                tx.reconciled
                                  ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                  : "bg-amber-50 text-amber-700 hover:bg-amber-100"
                              }`}
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              <span>
                                {tx.reconciled ? "Reconciled" : "Reconcile"}
                              </span>
                            </button>
                          ) : (
                            <span className="text-xs text-slate-500">
                              {tx.reconciled ? "Reconciled" : "Pending"}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* VIEW 5: REPORTING */}
      {!activeDoc && section === "reporting" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-3 shadow-2xs">
            <p className="text-xs text-slate-500">
              Live Profit &amp; Loss and Tax summary calculated from MongoDB
              invoices, vendor bills, and treasury statements.
            </p>
            <button
              type="button"
              onClick={handleExportReportCsv}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <FileSpreadsheet className="h-4 w-4 text-[#714B67]" />
              <span>Profit &amp; Loss Summary</span>
            </div>
            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Operating Income (Invoiced)</span>
                <span className="font-mono font-semibold text-slate-900">
                  {formatCurrency(invoiceStats.totalBilledCents)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Vendor Bills (Posted + Paid)</span>
                <span className="font-mono font-semibold text-rose-600">
                  -{formatCurrency(billStats.totalPostedAndPaidCents)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2.5 font-semibold text-slate-900">
                <span>Net Operating Margin</span>
                <span className="font-mono text-emerald-700">
                  {formatCurrency(
                    invoiceStats.totalBilledCents -
                      billStats.totalPostedAndPaidCents
                  )}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Landmark className="h-4 w-4 text-teal-600" />
              <span>Tax &amp; Treasury Summary</span>
            </div>
            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Output Tax (Customer Invoices)</span>
                <span className="font-mono font-medium text-slate-900">
                  {formatCurrency(
                    initialInvoices.reduce((s, i) => s + i.taxCents, 0)
                  )}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Input Tax (Posted/Paid Bills)</span>
                <span className="font-mono font-medium text-slate-900">
                  {formatCurrency(
                    vendorBills
                      .filter((b) => b.status !== "draft")
                      .reduce((s, b) => s + b.taxCents, 0)
                  )}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2.5 font-semibold text-slate-900">
                <span>Bank + Cash Balance</span>
                <span className="font-mono text-[#714B67]">
                  {formatCurrency(
                    treasuryStats.bankBalanceCents +
                      treasuryStats.cashBalanceCents
                  )}
                </span>
              </div>
            </div>
          </div>
          </div>
        </div>
      )}

      {/* VIEW 6: CONFIGURATION (Journals & Persistent Chart of Accounts) */}
      {!activeDoc && section === "configuration" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              title: "Customer Invoices",
              code: "INV",
              type: "Sale",
              icon: Receipt,
              accent: "text-[#714B67] bg-[#F5EFF3]",
            },
            {
              title: "Vendor Bills",
              code: "BILL",
              type: "Purchase",
              icon: BookOpen,
              accent: "text-indigo-700 bg-indigo-50",
            },
            {
              title: "Bank",
              code: "BNK1",
              type: "Bank",
              icon: Landmark,
              accent: "text-teal-700 bg-teal-50",
            },
            {
              title: "Cash",
              code: "CSH1",
              type: "Cash",
              icon: Wallet,
              accent: "text-amber-700 bg-amber-50",
            },
          ].map((journal) => {
            const Icon = journal.icon;
            return (
              <div
                key={journal.code}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${journal.accent}`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-600">
                    {journal.code}
                  </span>
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-900">
                  {journal.title}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Journal Type: {journal.type}
                </p>
              </div>
            );
          })}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Chart of Accounts ({accounts.length})
                </h3>
                <p className="text-xs text-slate-500">
                  General ledger accounts persisted in MongoDB.
                </p>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => setAccountModalOpen(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#714B67] px-3 text-xs font-medium text-white shadow-xs hover:bg-[#5E3D55]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Account</span>
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-2.5">Code</th>
                    <th className="px-4 py-2.5">Account Name</th>
                    <th className="px-4 py-2.5">Type</th>
                    <th className="px-4 py-2.5">Reconcile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {accounts.map((acc) => (
                    <tr key={acc.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-mono text-xs font-semibold text-[#714B67]">
                        {acc.code}
                      </td>
                      <td className="px-4 py-2.5 text-xs font-medium text-slate-900">
                        {acc.name}
                      </td>
                      <td className="px-4 py-2.5 text-xs capitalize text-slate-600">
                        {acc.type}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-500">
                        {acc.reconcile ? "Enabled" : "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ODOO DOCUMENT FORM VIEW */}
      {activeDoc && (selectedVendorBill || selectedCustomerInvoice) && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveDoc(null)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>

              {selectedVendorBill?.status === "draft" && canManage && (
                <>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() =>
                      void handleBillTransition(selectedVendorBill.id, "post")
                    }
                    className="inline-flex h-8 items-center rounded-md bg-[#714B67] px-3 text-xs font-medium text-white hover:bg-[#5E3D55] disabled:opacity-50"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditBillModal(selectedVendorBill)}
                    className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteBill((p) => !p)}
                    className="inline-flex h-8 items-center gap-1 rounded-md border border-rose-200 bg-white px-2.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </>
              )}

              {selectedVendorBill?.status === "posted" && canManage && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    aria-label="Payment amount USD"
                    value={payAmountDollars}
                    onChange={(e) => setPayAmountDollars(e.target.value)}
                    className="h-8 w-24 rounded-md border border-slate-200 bg-white px-2 font-mono text-xs text-slate-800"
                  />
                  <select
                    value={payChannel}
                    onChange={(e) =>
                      setPayChannel(e.target.value as JournalChannel)
                    }
                    aria-label="Payment journal"
                    className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700"
                  >
                    <option value="bank">Bank</option>
                    <option value="cash">Cash</option>
                  </select>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() =>
                      void handleBillTransition(selectedVendorBill.id, "pay")
                    }
                    className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#714B67] px-3 text-xs font-medium text-white hover:bg-[#5E3D55] disabled:opacity-50"
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    <span>Register Payment</span>
                  </button>
                </div>
              )}

              {selectedCustomerInvoice && (
                <Link
                  href="/invoices"
                  className="inline-flex h-8 items-center rounded-md bg-[#714B67] px-3 text-xs font-medium text-white hover:bg-[#5E3D55]"
                >
                  Open in Invoicing
                </Link>
              )}

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              {(selectedVendorBill
                ? ["draft", "posted", "paid"]
                : ["draft", "sent", "partial", "paid"]
              ).map((step) => {
                const current = selectedVendorBill
                  ? selectedVendorBill.status
                  : selectedCustomerInvoice?.status;
                const isActive = current === step;
                return (
                  <span
                    key={step}
                    className={`rounded-md px-2.5 py-1 font-medium capitalize ${
                      isActive
                        ? "bg-[#714B67] text-white"
                        : "border border-slate-200 bg-white text-slate-500"
                    }`}
                  >
                    {step}
                  </span>
                );
              })}
            </div>
          </div>

          {confirmDeleteBill && selectedVendorBill?.status === "draft" && (
            <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-rose-200 bg-rose-50 px-6 py-3 text-xs text-rose-800">
              <span>
                Delete draft bill{" "}
                <strong>{selectedVendorBill.billNumber}</strong>?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteBill(false)}
                  className="rounded-md border border-rose-200 bg-white px-3 py-1 font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleDeleteBill(selectedVendorBill.id)}
                  className="rounded-md bg-rose-600 px-3 py-1 font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          )}

          <div className="p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {selectedVendorBill ? "Vendor Bill" : "Customer Invoice"}
            </p>
            <h3 className="mt-1 font-mono text-2xl font-bold text-slate-900">
              {selectedVendorBill
                ? selectedVendorBill.billNumber
                : selectedCustomerInvoice?.invoiceNumber}
            </h3>

            <div className="mt-6 grid gap-6 border-b border-slate-100 pb-6 md:grid-cols-2">
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-3 gap-2">
                  <span className="font-semibold text-slate-600">
                    {selectedVendorBill ? "Vendor" : "Customer"}
                  </span>
                  <div className="col-span-2 text-slate-800">
                    <p className="font-semibold text-teal-700">
                      {selectedVendorBill
                        ? selectedVendorBill.vendorName
                        : selectedCustomerInvoice?.customerCompany}
                    </p>
                    <p className="mt-0.5 text-slate-500">
                      {selectedVendorBill
                        ? selectedVendorBill.vendorAddress || "Vendor Partner"
                        : selectedCustomerInvoice?.customerName}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <span className="font-semibold text-slate-600">
                    {selectedVendorBill ? "Bill Reference" : "Sales Order"}
                  </span>
                  <span className="col-span-2 font-mono text-slate-700">
                    {selectedVendorBill
                      ? selectedVendorBill.billReference
                      : selectedCustomerInvoice?.salesOrderNumber}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="grid grid-cols-3 gap-2">
                  <span className="font-semibold text-slate-600">
                    {selectedVendorBill ? "Bill Date" : "Invoice Date"}
                  </span>
                  <span className="col-span-2 text-slate-800">
                    {selectedVendorBill
                      ? formatShortDate(selectedVendorBill.billDate)
                      : selectedCustomerInvoice
                        ? formatShortDate(selectedCustomerInvoice.createdAt)
                        : ""}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <span className="font-semibold text-slate-600">Due Date</span>
                  <span className="col-span-2 text-slate-800">
                    {selectedVendorBill
                      ? formatShortDate(selectedVendorBill.dueDate)
                      : selectedCustomerInvoice
                        ? formatShortDate(selectedCustomerInvoice.dueDate)
                        : ""}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <span className="font-semibold text-slate-600">Journal</span>
                  <span className="col-span-2 text-slate-800">
                    {selectedVendorBill
                      ? selectedVendorBill.journal
                      : "Customer Invoices"}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5 flex border-b border-slate-200 text-xs font-medium">
              {(
                [
                  ["lines", "Invoice Lines"],
                  ["journal", "Journal Items"],
                  ["other", "Other Info"],
                ] as const
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setDocTab(tabKey)}
                  className={`border-b-2 px-4 py-2.5 transition-colors ${
                    docTab === tabKey
                      ? "border-[#714B67] text-[#714B67]"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {docTab === "lines" && (
              <div className="mt-4">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3 font-semibold">Product</th>
                        <th className="py-2 pr-3 font-semibold">Account</th>
                        <th className="py-2 pr-3 text-right font-semibold">
                          Quantity
                        </th>
                        <th className="py-2 pr-3 text-right font-semibold">
                          Price
                        </th>
                        <th className="py-2 pr-3 font-semibold">Taxes</th>
                        <th className="py-2 text-right font-semibold">
                          Tax excl.
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedVendorBill
                        ? selectedVendorBill.lines.map((line, i) => (
                            <tr key={`${line.productSku}-${i}`}>
                              <td className="py-2.5 pr-3 font-medium text-teal-700">
                                {line.label}
                              </td>
                              <td className="py-2.5 pr-3 text-slate-700">
                                {line.account}
                              </td>
                              <td className="py-2.5 pr-3 text-right text-slate-800">
                                {line.quantity.toFixed(2)}
                              </td>
                              <td className="py-2.5 pr-3 text-right text-slate-800">
                                {formatCurrency(line.unitPriceCents)}
                              </td>
                              <td className="py-2.5 pr-3">
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                  {line.taxPercent}%
                                </span>
                              </td>
                              <td className="py-2.5 text-right font-medium text-slate-900">
                                {formatCurrency(line.lineSubtotalCents)}
                              </td>
                            </tr>
                          ))
                        : selectedCustomerInvoice?.items.map((item) => (
                            <tr key={item.productId}>
                              <td className="py-2.5 pr-3 font-medium text-teal-700">
                                [{item.sku}] {item.name}
                              </td>
                              <td className="py-2.5 pr-3 text-slate-700">
                                400000 Product Sales
                              </td>
                              <td className="py-2.5 pr-3 text-right text-slate-800">
                                {item.quantity.toFixed(2)}
                              </td>
                              <td className="py-2.5 pr-3 text-right text-slate-800">
                                {formatCurrency(item.unitPriceCents)}
                              </td>
                              <td className="py-2.5 pr-3">
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                  {selectedCustomerInvoice.taxRatePercent}%
                                </span>
                              </td>
                              <td className="py-2.5 text-right font-medium text-slate-900">
                                {formatCurrency(item.lineTotalCents)}
                              </td>
                            </tr>
                          ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
                  {selectedVendorBill ? (
                    <div className="w-60 space-y-1.5 text-xs">
                      <div className="flex justify-between text-slate-600">
                        <span>Untaxed Amount:</span>
                        <span className="font-mono font-medium text-slate-900">
                          {formatCurrency(selectedVendorBill.untaxedCents)}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>Tax:</span>
                        <span className="font-mono font-medium text-slate-900">
                          {formatCurrency(selectedVendorBill.taxCents)}
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
                        <span>Total:</span>
                        <span className="font-mono">
                          {formatCurrency(selectedVendorBill.totalCents)}
                        </span>
                      </div>
                      <div className="flex justify-between text-emerald-700">
                        <span>Paid:</span>
                        <span className="font-mono">
                          -{formatCurrency(selectedVendorBill.amountPaidCents)}
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-slate-200 pt-1.5 font-semibold text-slate-900">
                        <span>Balance Due:</span>
                        <span className="font-mono">
                          {formatCurrency(selectedVendorBill.balanceDueCents)}
                        </span>
                      </div>
                    </div>
                  ) : (
                    selectedCustomerInvoice && (
                      <div className="w-60 space-y-1.5 text-xs">
                        <div className="flex justify-between text-slate-600">
                          <span>Untaxed Amount:</span>
                          <span className="font-mono font-medium text-slate-900">
                            {formatCurrency(
                              selectedCustomerInvoice.subtotalCents
                            )}
                          </span>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>
                            Tax ({selectedCustomerInvoice.taxRatePercent}%):
                          </span>
                          <span className="font-mono font-medium text-slate-900">
                            {formatCurrency(selectedCustomerInvoice.taxCents)}
                          </span>
                        </div>
                        <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
                          <span>Total:</span>
                          <span className="font-mono">
                            {formatCurrency(selectedCustomerInvoice.totalCents)}
                          </span>
                        </div>
                      </div>
                    )
                  )}
                </div>
              </div>
            )}

            {docTab === "journal" && (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-semibold">Account</th>
                      <th className="py-2 pr-3 font-semibold">Label</th>
                      <th className="py-2 pr-3 text-right font-semibold">
                        Debit
                      </th>
                      <th className="py-2 text-right font-semibold">Credit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedVendorBill ? (
                      <>
                        <tr>
                          <td className="py-2.5 pr-3 font-medium text-slate-800">
                            600000 Expenses
                          </td>
                          <td className="py-2.5 pr-3 text-slate-600">
                            {selectedVendorBill.billNumber}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono text-slate-900">
                            {formatCurrency(selectedVendorBill.untaxedCents)}
                          </td>
                          <td className="py-2.5 text-right font-mono text-slate-400">
                            $0.00
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 pr-3 font-medium text-slate-800">
                            141000 Tax Receivable
                          </td>
                          <td className="py-2.5 pr-3 text-slate-600">
                            Input Tax
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono text-slate-900">
                            {formatCurrency(selectedVendorBill.taxCents)}
                          </td>
                          <td className="py-2.5 text-right font-mono text-slate-400">
                            $0.00
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 pr-3 font-medium text-slate-800">
                            211000 Accounts Payable
                          </td>
                          <td className="py-2.5 pr-3 text-slate-600">
                            {selectedVendorBill.vendorName}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono text-slate-400">
                            $0.00
                          </td>
                          <td className="py-2.5 text-right font-mono font-semibold text-slate-900">
                            {formatCurrency(selectedVendorBill.totalCents)}
                          </td>
                        </tr>
                      </>
                    ) : (
                      selectedCustomerInvoice && (
                        <>
                          <tr>
                            <td className="py-2.5 pr-3 font-medium text-slate-800">
                              121000 Accounts Receivable
                            </td>
                            <td className="py-2.5 pr-3 text-slate-600">
                              {selectedCustomerInvoice.customerCompany}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-mono font-semibold text-slate-900">
                              {formatCurrency(
                                selectedCustomerInvoice.totalCents
                              )}
                            </td>
                            <td className="py-2.5 text-right font-mono text-slate-400">
                              $0.00
                            </td>
                          </tr>
                          <tr>
                            <td className="py-2.5 pr-3 font-medium text-slate-800">
                              400000 Product Sales
                            </td>
                            <td className="py-2.5 pr-3 text-slate-600">
                              {selectedCustomerInvoice.invoiceNumber}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-mono text-slate-400">
                              $0.00
                            </td>
                            <td className="py-2.5 text-right font-mono text-slate-900">
                              {formatCurrency(
                                selectedCustomerInvoice.subtotalCents
                              )}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-2.5 pr-3 font-medium text-slate-800">
                              251000 Tax Payable
                            </td>
                            <td className="py-2.5 pr-3 text-slate-600">
                              Output Tax (
                              {selectedCustomerInvoice.taxRatePercent}%)
                            </td>
                            <td className="py-2.5 pr-3 text-right font-mono text-slate-400">
                              $0.00
                            </td>
                            <td className="py-2.5 text-right font-mono text-slate-900">
                              {formatCurrency(selectedCustomerInvoice.taxCents)}
                            </td>
                          </tr>
                        </>
                      )
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {docTab === "other" && (
              <div className="mt-4 grid gap-4 text-xs text-slate-600 sm:grid-cols-2">
                <div className="space-y-1.5 rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
                  <p className="font-semibold text-slate-800">Accounting Info</p>
                  <p>
                    Created By:{" "}
                    {selectedVendorBill
                      ? selectedVendorBill.createdByName
                      : currentUser.name}
                  </p>
                  <p>
                    Recipient Bank:{" "}
                    {selectedVendorBill
                      ? selectedVendorBill.recipientBank
                      : "BizFlow Operating Account"}
                  </p>
                </div>
                <div className="space-y-1.5 rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
                  <p className="font-semibold text-slate-800">
                    Reference &amp; Payment Terms
                  </p>
                  <p>
                    Reference:{" "}
                    {selectedVendorBill
                      ? selectedVendorBill.billReference
                      : selectedCustomerInvoice?.salesOrderNumber}
                  </p>
                  <p>
                    Terms:{" "}
                    {selectedVendorBill
                      ? selectedVendorBill.paymentTerms
                      : "Standard Terms"}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Create / Edit Vendor Bill */}
      {billModalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                {billModalMode === "edit"
                  ? "Edit Draft Vendor Bill"
                  : "Create Vendor Bill"}
              </h2>
              <button
                type="button"
                onClick={() => !submitting && setBillModalMode(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveVendorBill} className="space-y-4 p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Vendor Name
                  </label>
                  <input
                    type="text"
                    required
                    value={billVendor}
                    onChange={(e) => setBillVendor(e.target.value)}
                    placeholder="e.g. Azure Interior"
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Bill Reference
                  </label>
                  <input
                    type="text"
                    value={billReference}
                    onChange={(e) => setBillReference(e.target.value)}
                    placeholder="e.g. SUP-9041"
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Vendor Address (Optional)
                </label>
                <input
                  type="text"
                  value={billAddress}
                  onChange={(e) => setBillAddress(e.target.value)}
                  placeholder="Street, City, Postal Code"
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={billDueDate}
                    onChange={(e) => setBillDueDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Payment Terms
                  </label>
                  <input
                    type="text"
                    value={billPaymentTerms}
                    onChange={(e) => setBillPaymentTerms(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Bill Lines
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setBillLines((prev) => [
                        ...prev,
                        defaultLineFromProducts(products),
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#714B67] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Line</span>
                  </button>
                </div>

                {billLines.map((line, index) => (
                  <div
                    key={index}
                    className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {products.length > 0 && (
                        <select
                          aria-label="Fill from product catalog"
                          defaultValue=""
                          onChange={(e) => {
                            const found = products.find(
                              (p) => p.id === e.target.value
                            );
                            if (!found) return;
                            setBillLines((prev) =>
                              prev.map((row, idx) =>
                                idx === index
                                  ? {
                                      ...row,
                                      productSku: found.sku,
                                      productName: found.name,
                                      unitPriceDollars: centsToDollarsInput(
                                        found.costPriceCents
                                      ),
                                    }
                                  : row
                              )
                            );
                          }}
                          className="h-7 max-w-[230px] rounded border border-slate-200 bg-white px-2 text-[11px] text-slate-700"
                        >
                          <option value="">
                            Pick from Product Catalog (Optional)
                          </option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.sku} — {p.name}
                            </option>
                          ))}
                        </select>
                      )}
                      {billLines.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setBillLines((prev) =>
                              prev.filter((_, idx) => idx !== index)
                            )
                          }
                          aria-label="Remove line"
                          className="inline-flex h-7 items-center gap-1 rounded px-2 text-xs text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>

                    <div className="grid gap-2 sm:grid-cols-12">
                      <input
                        type="text"
                        required
                        placeholder="SKU"
                        value={line.productSku}
                        onChange={(e) =>
                          setBillLines((prev) =>
                            prev.map((row, idx) =>
                              idx === index
                                ? { ...row, productSku: e.target.value }
                                : row
                            )
                          )
                        }
                        className="h-8 rounded border border-slate-200 bg-white px-2 font-mono text-xs sm:col-span-2"
                      />
                      <input
                        type="text"
                        required
                        placeholder="Item / Expense"
                        value={line.productName}
                        onChange={(e) =>
                          setBillLines((prev) =>
                            prev.map((row, idx) =>
                              idx === index
                                ? { ...row, productName: e.target.value }
                                : row
                            )
                          )
                        }
                        className="h-8 rounded border border-slate-200 bg-white px-2 text-xs sm:col-span-3"
                      />
                      <select
                        aria-label="Expense account"
                        value={line.account}
                        onChange={(e) =>
                          setBillLines((prev) =>
                            prev.map((row, idx) =>
                              idx === index
                                ? { ...row, account: e.target.value }
                                : row
                            )
                          )
                        }
                        className="h-8 rounded border border-slate-200 bg-white px-2 text-xs sm:col-span-3"
                      >
                        {accounts.map((acc) => {
                          const label = `${acc.code} ${acc.name}`;
                          return (
                            <option key={acc.id} value={label}>
                              {label}
                            </option>
                          );
                        })}
                      </select>
                      <input
                        type="number"
                        min="1"
                        required
                        placeholder="Qty"
                        value={line.quantity}
                        onChange={(e) =>
                          setBillLines((prev) =>
                            prev.map((row, idx) =>
                              idx === index
                                ? { ...row, quantity: e.target.value }
                                : row
                            )
                          )
                        }
                        className="h-8 rounded border border-slate-200 bg-white px-2 text-xs sm:col-span-1"
                      />
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        placeholder="Cost $"
                        value={line.unitPriceDollars}
                        onChange={(e) =>
                          setBillLines((prev) =>
                            prev.map((row, idx) =>
                              idx === index
                                ? { ...row, unitPriceDollars: e.target.value }
                                : row
                            )
                          )
                        }
                        className="h-8 rounded border border-slate-200 bg-white px-2 text-xs sm:col-span-2"
                      />
                      <input
                        type="number"
                        min="0"
                        max="50"
                        step="0.5"
                        placeholder="Tax%"
                        value={line.taxPercent}
                        onChange={(e) =>
                          setBillLines((prev) =>
                            prev.map((row, idx) =>
                              idx === index
                                ? { ...row, taxPercent: e.target.value }
                                : row
                            )
                          )
                        }
                        className="h-8 rounded border border-slate-200 bg-white px-2 text-xs sm:col-span-1"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setBillModalMode(null)}
                  className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#714B67] px-4 text-sm font-medium text-white shadow-xs hover:bg-[#5E3D55] disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  <span>
                    {submitting
                      ? "Saving..."
                      : billModalMode === "edit"
                        ? "Save Draft"
                        : "Create Bill"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Record Bank / Cash Statement Line */}
      {txModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Record Bank / Cash Statement
              </h2>
              <button
                type="button"
                onClick={() => !submitting && setTxModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRecordTransaction} className="space-y-4 p-6">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Description
                </label>
                <input
                  type="text"
                  required
                  value={txLabel}
                  onChange={(e) => setTxLabel(e.target.value)}
                  placeholder="e.g. Bank Fee, Opening Float, Wire Transfer"
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Journal
                  </label>
                  <select
                    value={txJournal}
                    onChange={(e) =>
                      setTxJournal(e.target.value as JournalChannel)
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                  >
                    <option value="bank">Bank</option>
                    <option value="cash">Cash</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Direction
                  </label>
                  <select
                    value={txDirection}
                    onChange={(e) =>
                      setTxDirection(e.target.value as "inflow" | "outflow")
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                  >
                    <option value="inflow">Deposit (+)</option>
                    <option value="outflow">Withdrawal (-)</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Amount (USD)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Partner (Optional)
                  </label>
                  <input
                    type="text"
                    value={txPartner}
                    onChange={(e) => setTxPartner(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setTxModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#714B67] px-4 text-sm font-medium text-white hover:bg-[#5E3D55] disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  <span>{submitting ? "Saving..." : "Record Statement"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Chart of Accounts Entry */}
      {accountModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Add General Ledger Account
              </h2>
              <button
                type="button"
                onClick={() => !submitting && setAccountModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateAccount} className="space-y-4 p-6">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Code
                  </label>
                  <input
                    type="text"
                    required
                    value={accCode}
                    onChange={(e) => setAccCode(e.target.value)}
                    placeholder="e.g. 630000"
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Type
                  </label>
                  <select
                    value={accType}
                    onChange={(e) =>
                      setAccType(e.target.value as AccountDTO["type"])
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                  >
                    <option value="asset">Asset</option>
                    <option value="liability">Liability</option>
                    <option value="equity">Equity</option>
                    <option value="income">Income</option>
                    <option value="expense">Expense</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Account Name
                </label>
                <input
                  type="text"
                  required
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  placeholder="e.g. Cloud Hosting & Infrastructure"
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>
              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setAccountModalOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#714B67] px-4 text-sm font-medium text-white hover:bg-[#5E3D55] disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  <span>{submitting ? "Saving..." : "Save Account"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
