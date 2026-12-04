"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  CreditCard,
  FileText,
  Pencil,
  Plus,
  Printer,
  Search,
  Send,
  Shield,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  centsToDollarsInput,
  dollarsToCents,
  formatCurrency,
} from "@/lib/format";
import {
  ROLE_LABELS,
  type EmployeeDTO,
} from "@/modules/employees/employee.types";
import {
  INVOICE_STATUS_LABELS,
  INVOICE_STATUSES,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  type InvoiceDTO,
  type InvoiceStatus,
  type PaymentMethod,
} from "@/modules/invoices/invoice.types";
import type { SalesOrderDTO } from "@/modules/sales/sales.types";

interface InvoicesWorkspaceProps {
  currentUser: EmployeeDTO;
  initialInvoices: InvoiceDTO[];
  billableOrders: SalesOrderDTO[];
  prefillSalesOrderId?: string;
}

const STATUS_BADGE_STYLES: Record<InvoiceStatus, string> = {
  draft: "border-slate-200 bg-slate-100 text-slate-700",
  sent: "border-sky-200 bg-sky-50 text-sky-700",
  partial: "border-amber-200 bg-amber-50 text-amber-700",
  paid: "border-emerald-200 bg-emerald-50 text-emerald-700",
  overdue: "border-rose-200 bg-rose-50 text-rose-700",
};

export function InvoicesWorkspace({
  currentUser,
  initialInvoices,
  billableOrders,
  prefillSalesOrderId,
}: InvoicesWorkspaceProps) {
  const router = useRouter();
  const [invoices, setInvoices] = useState<InvoiceDTO[]>(initialInvoices);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    InvoiceStatus | "all" | "unpaid"
  >("all");

  const canCreateInvoice =
    currentUser.role === "admin" ||
    currentUser.role === "accountant" ||
    currentUser.role === "sales";
  const canRecordPayment =
    currentUser.role === "admin" || currentUser.role === "accountant";

  const uninvoicedOrders = useMemo(() => {
    const invoicedOrderIds = new Set(invoices.map((inv) => inv.salesOrderId));
    return billableOrders.filter((o) => !invoicedOrderIds.has(o.id));
  }, [billableOrders, invoices]);

  const prefillInvoice = useMemo(
    () =>
      prefillSalesOrderId
        ? invoices.find((inv) => inv.salesOrderId === prefillSalesOrderId)
        : undefined,
    [invoices, prefillSalesOrderId]
  );

  const hasValidPrefillOrder = Boolean(
    prefillSalesOrderId &&
      uninvoicedOrders.some((o) => o.id === prefillSalesOrderId)
  );

  const [createModalOpen, setCreateModalOpen] = useState(
    hasValidPrefillOrder && canCreateInvoice
  );
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(
    prefillInvoice?.id ?? null
  );
  const [editingDraft, setEditingDraft] = useState(false);
  const [confirmDeleteDraft, setConfirmDeleteDraft] = useState(false);
  const [draftDueDate, setDraftDueDate] = useState("");
  const [draftNotes, setDraftNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Create Invoice Form
  const [selectedOrderId, setSelectedOrderId] = useState(
    hasValidPrefillOrder
      ? prefillSalesOrderId!
      : (uninvoicedOrders[0]?.id ?? "")
  );
  const [dueDays, setDueDays] = useState("14");
  const [sendImmediately, setSendImmediately] = useState(true);
  const [invoiceNotes, setInvoiceNotes] = useState("");

  // Payment Form
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("bank_transfer");
  const [paymentNote, setPaymentNote] = useState("");

  const selectedInvoice = useMemo(
    () => invoices.find((inv) => inv.id === selectedInvoiceId) ?? null,
    [invoices, selectedInvoiceId]
  );

  const selectedBillableOrder = useMemo(
    () => uninvoicedOrders.find((o) => o.id === selectedOrderId) ?? null,
    [uninvoicedOrders, selectedOrderId]
  );

  const stats = useMemo(() => {
    const totalBilledCents = invoices.reduce((s, i) => s + i.totalCents, 0);
    const collectedCents = invoices.reduce((s, i) => s + i.amountPaidCents, 0);
    const outstandingCents = invoices.reduce(
      (s, i) => s + i.balanceDueCents,
      0
    );
    const overdueCount = invoices.filter((i) => i.status === "overdue").length;

    return {
      totalBilledCents,
      collectedCents,
      outstandingCents,
      overdueCount,
    };
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter === "unpaid") {
        if (
          inv.status !== "sent" &&
          inv.status !== "partial" &&
          inv.status !== "overdue"
        ) {
          return false;
        }
      } else if (statusFilter !== "all" && inv.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.salesOrderNumber.toLowerCase().includes(q) ||
        inv.customerCompany.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q)
      );
    });
  }, [invoices, search, statusFilter]);

  const unpaidCount = useMemo(
    () =>
      invoices.filter(
        (i) =>
          i.status === "sent" || i.status === "partial" || i.status === "overdue"
      ).length,
    [invoices]
  );

  const openCreateModal = () => {
    setSelectedOrderId(uninvoicedOrders[0]?.id ?? "");
    setDueDays("14");
    setSendImmediately(true);
    setInvoiceNotes("");
    setCreateModalOpen(true);
  };

  const openInvoiceDetail = (invoice: InvoiceDTO) => {
    setSelectedInvoiceId(invoice.id);
    setEditingDraft(false);
    setConfirmDeleteDraft(false);
    setDraftDueDate(invoice.dueDate.slice(0, 10));
    setDraftNotes(invoice.notes);
    setPaymentAmount(centsToDollarsInput(invoice.balanceDueCents));
    setPaymentMethod("bank_transfer");
    setPaymentNote("");
  };

  const handleCreateInvoice = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedOrderId) {
      toast.error("Please select a sales order.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          salesOrderId: selectedOrderId,
          dueDays: Math.max(1, parseInt(dueDays || "14", 10)),
          sendImmediately,
          notes: invoiceNotes,
        }),
      });

      const data = (await res.json()) as {
        invoice?: InvoiceDTO;
        error?: string;
      };
      if (!res.ok || !data.invoice) {
        toast.error(data.error ?? "Failed to generate invoice.");
        return;
      }

      setInvoices((prev) => [data.invoice!, ...prev]);
      toast.success(`Generated invoice ${data.invoice.invoiceNumber}.`);
      setCreateModalOpen(false);
      openInvoiceDetail(data.invoice);
      router.refresh();
    } catch {
      toast.error("Network error while generating invoice.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveDraft = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedInvoice) return;

    setSubmitting(true);
    try {
      const res = await fetch(`/api/invoices/${selectedInvoice.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dueDate: draftDueDate,
          notes: draftNotes,
        }),
      });
      const data = (await res.json()) as {
        invoice?: InvoiceDTO;
        error?: string;
      };

      if (!res.ok || !data.invoice) {
        toast.error(data.error ?? "Failed to update draft invoice.");
        return;
      }

      setInvoices((prev) =>
        prev.map((inv) => (inv.id === data.invoice!.id ? data.invoice! : inv))
      );
      setEditingDraft(false);
      toast.success(`Updated ${data.invoice.invoiceNumber}.`);
      router.refresh();
    } catch {
      toast.error("Network error while updating draft.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteDraft = async () => {
    if (!selectedInvoice) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/invoices/${selectedInvoice.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete draft invoice.");
        return;
      }
      setInvoices((prev) =>
        prev.filter((inv) => inv.id !== selectedInvoice.id)
      );
      toast.success(`Deleted draft ${selectedInvoice.invoiceNumber}.`);
      setSelectedInvoiceId(null);
      router.refresh();
    } catch {
      toast.error("Network error while deleting draft.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkSent = async (invoiceId: string) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/invoices/${invoiceId}/send`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        invoice?: InvoiceDTO;
        error?: string;
      };

      if (!res.ok || !data.invoice) {
        toast.error(data.error ?? "Failed to mark invoice as sent.");
        return;
      }

      setInvoices((prev) =>
        prev.map((inv) => (inv.id === data.invoice!.id ? data.invoice! : inv))
      );
      setEditingDraft(false);
      toast.success(`Invoice ${data.invoice.invoiceNumber} marked as Sent.`);
      router.refresh();
    } catch {
      toast.error("Network error while updating invoice.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordPayment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedInvoice) return;

    const amountCents = dollarsToCents(paymentAmount);
    if (amountCents <= 0) {
      toast.error("Enter a payment amount greater than $0.00.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/invoices/${selectedInvoice.id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountCents,
          method: paymentMethod,
          referenceNote: paymentNote,
        }),
      });

      const data = (await res.json()) as {
        invoice?: InvoiceDTO;
        error?: string;
      };

      if (!res.ok || !data.invoice) {
        toast.error(data.error ?? "Failed to record payment.");
        return;
      }

      setInvoices((prev) =>
        prev.map((inv) => (inv.id === data.invoice!.id ? data.invoice! : inv))
      );
      setPaymentAmount(centsToDollarsInput(data.invoice.balanceDueCents));
      setPaymentNote("");
      toast.success(
        data.invoice.status === "paid"
          ? `${data.invoice.invoiceNumber} is now fully paid!`
          : `Recorded ${formatCurrency(amountCents)} payment.`
      );
      router.refresh();
    } catch {
      toast.error("Network error while recording payment.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Odoo Top Module Sub-Navigation Strip */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="mr-3 flex items-center gap-2 border-r border-slate-200 pr-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-600/15 text-emerald-700">
              <FileText className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold text-slate-900">
              Invoicing
            </span>
          </div>

          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === "all"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            All Invoices ({invoices.length})
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter("unpaid")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === "unpaid"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Unpaid &amp; Overdue ({unpaidCount})
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter("paid")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === "paid"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Paid ({invoices.filter((i) => i.status === "paid").length})
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter("draft")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === "draft"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Drafts ({invoices.filter((i) => i.status === "draft").length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
          <span>
            Collected:{" "}
            <strong className="text-emerald-700">
              {formatCurrency(stats.collectedCents)}
            </strong>
          </span>
          <span className="text-slate-300">·</span>
          <span>
            Outstanding:{" "}
            <strong className="text-slate-900">
              {formatCurrency(stats.outstandingCents)}
            </strong>
          </span>
          {stats.overdueCount > 0 && (
            <>
              <span className="text-slate-300">·</span>
              <span className="rounded-full bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
                {stats.overdueCount} Overdue
              </span>
            </>
          )}
        </div>
      </div>

      {!canRecordPayment && (
        <div className="no-print flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
          <Shield className="h-4 w-4 shrink-0 text-slate-400" />
          <span>
            Signed in as <strong>{ROLE_LABELS[currentUser.role]}</strong>.
            Recording payments is restricted to Administrators and Accountants.
          </span>
        </div>
      )}

      {/* Odoo Control Panel */}
      <div className="no-print flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          {canCreateInvoice && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#714B67] px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#5E3D55]"
            >
              <Plus className="h-4 w-4" />
              <span>Generate Invoice</span>
            </button>
          )}
          <div>
            <p className="text-sm font-semibold text-slate-900">
              {statusFilter === "all"
                ? "Customer Invoices"
                : statusFilter === "unpaid"
                  ? "Unpaid & Overdue Invoices"
                  : `${INVOICE_STATUS_LABELS[statusFilter]} Invoices`}
            </p>
            <p className="text-[11px] text-slate-500">
              {filteredInvoices.length} invoice(s) · Total Billed{" "}
              {formatCurrency(stats.totalBilledCents)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-h-9 flex-1 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 focus-within:border-[#714B67] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#714B67]/20 sm:w-72">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            {statusFilter !== "all" && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#714B67] px-2 py-0.5 text-[11px] font-medium text-white">
                {statusFilter === "unpaid"
                  ? "Unpaid"
                  : INVOICE_STATUS_LABELS[statusFilter]}
                <button
                  type="button"
                  onClick={() => setStatusFilter("all")}
                  aria-label="Clear status filter"
                  className="hover:opacity-80"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search INV#, SO#, customer..."
              className="w-full min-w-[120px] bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(
                e.target.value as InvoiceStatus | "all" | "unpaid"
              )
            }
            aria-label="Filter invoice status"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#714B67] focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="unpaid">Unpaid &amp; Overdue</option>
            {INVOICE_STATUSES.map((status) => (
              <option key={status} value={status}>
                {INVOICE_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Invoices List Table */}
      <div className="no-print overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Invoice #</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Balance Due</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-12 text-center text-sm text-slate-500"
                  >
                    {invoices.length === 0
                      ? "No invoices generated yet. Confirm or fulfill a Sales Order to bill a customer."
                      : "No invoices match the current filters."}
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3.5">
                      <span className="font-mono font-semibold text-[#714B67]">
                        {inv.invoiceNumber}
                      </span>
                      <p className="font-mono text-xs text-slate-400">
                        {inv.salesOrderNumber}
                      </p>
                    </td>

                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-900">
                        {inv.customerCompany}
                      </p>
                      <p className="text-xs text-slate-500">
                        {inv.customerName}
                      </p>
                    </td>

                    <td className="px-4 py-3.5 text-slate-600">
                      {new Date(inv.dueDate).toLocaleDateString()}
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          STATUS_BADGE_STYLES[inv.status]
                        }`}
                      >
                        {INVOICE_STATUS_LABELS[inv.status]}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 text-right font-medium text-slate-900">
                      {formatCurrency(inv.totalCents)}
                    </td>

                    <td className="px-4 py-3.5 text-right font-semibold">
                      <span
                        className={
                          inv.balanceDueCents === 0
                            ? "text-emerald-600"
                            : "text-slate-900"
                        }
                      >
                        {formatCurrency(inv.balanceDueCents)}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openInvoiceDetail(inv)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        {inv.balanceDueCents > 0 && canRecordPayment
                          ? "View / Pay"
                          : "View"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Generate Invoice */}
      {createModalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Generate Invoice from Sales Order
              </h2>
              <button
                type="button"
                onClick={() => !submitting && setCreateModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {uninvoicedOrders.length === 0 ? (
              <div className="space-y-4 p-6 text-sm text-slate-600">
                <p>
                  All confirmed and fulfilled sales orders have already been
                  invoiced, or no eligible orders exist yet. Confirm a quotation
                  in{" "}
                  <Link
                    href="/sales"
                    className="font-medium text-[#714B67] hover:underline"
                  >
                    Sales
                  </Link>{" "}
                  first.
                </p>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setCreateModalOpen(false)}
                    className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateInvoice} className="space-y-4 p-6">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Sales Order
                  </label>
                  <select
                    value={selectedOrderId}
                    onChange={(e) => setSelectedOrderId(e.target.value)}
                    required
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                  >
                    {uninvoicedOrders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.orderNumber} — {o.customerCompany} (
                        {formatCurrency(o.totalCents)})
                      </option>
                    ))}
                  </select>
                </div>

                {selectedBillableOrder && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs text-slate-600">
                    <div className="flex items-center justify-between font-semibold text-slate-800">
                      <span>{selectedBillableOrder.customerCompany}</span>
                      <span>
                        {formatCurrency(selectedBillableOrder.totalCents)}
                      </span>
                    </div>
                    <p className="mt-1">
                      {selectedBillableOrder.items.length} line item(s) &middot;
                      Order status: {selectedBillableOrder.status}
                    </p>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700">
                      Payment Terms (Due in Days)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="180"
                      required
                      value={dueDays}
                      onChange={(e) => setDueDays(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                    />
                  </div>

                  <div className="flex items-end pb-1.5">
                    <label className="flex items-center gap-2 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={sendImmediately}
                        onChange={(e) => setSendImmediately(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-[#714B67] focus:ring-[#714B67]"
                      />
                      <span>Mark as Sent immediately</span>
                    </label>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Invoice Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={invoiceNotes}
                    onChange={(e) => setInvoiceNotes(e.target.value)}
                    placeholder="Bank transfer instructions or PO reference..."
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => !submitting && setCreateModalOpen(false)}
                    className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-9 rounded-lg bg-[#714B67] px-4 text-sm font-medium text-white shadow-xs hover:bg-[#5E3D55] disabled:opacity-60"
                  >
                    {submitting ? "Generating..." : "Create Invoice"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal: Invoice Detail, Edit Draft, Print & Payments */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs print:static print:bg-white print:p-0">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl print:max-h-none print:max-w-none print:rounded-none print:border-0 print:shadow-none">
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="font-mono text-lg font-semibold text-slate-900">
                    {selectedInvoice.invoiceNumber}
                  </h2>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                      STATUS_BADGE_STYLES[selectedInvoice.status]
                    }`}
                  >
                    {INVOICE_STATUS_LABELS[selectedInvoice.status]}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {selectedInvoice.customerCompany} (
                  {selectedInvoice.customerName}) &middot; Order{" "}
                  <span className="font-mono">
                    {selectedInvoice.salesOrderNumber}
                  </span>{" "}
                  &middot; Due{" "}
                  {new Date(selectedInvoice.dueDate).toLocaleDateString()}
                </p>
              </div>
              <div className="no-print flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => window.print()}
                  title="Print or Save PDF"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Print</span>
                </button>

                {selectedInvoice.status === "draft" && canCreateInvoice && (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditingDraft((prev) => !prev)}
                      title="Edit draft invoice"
                      className={`rounded-lg p-1.5 ${
                        editingDraft
                          ? "bg-[#F5EFF3] text-[#714B67]"
                          : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      }`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteDraft((prev) => !prev)}
                      title="Delete draft invoice"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedInvoiceId(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Odoo Invoice Statusbar Ribbon */}
            <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-6 py-2.5">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {(["draft", "sent", "partial", "paid"] as const).map(
                  (step, idx) => {
                    const orderIdx = ["draft", "sent", "partial", "paid"].indexOf(
                      selectedInvoice.status
                    );
                    const isCurrent = selectedInvoice.status === step;
                    const isPassed =
                      (orderIdx >= 0 && idx < orderIdx) ||
                      (selectedInvoice.status === "overdue" && idx <= 1);
                    return (
                      <span
                        key={step}
                        className={`rounded-md px-2.5 py-1 font-medium ${
                          isCurrent
                            ? "bg-[#714B67] text-white"
                            : isPassed
                              ? "bg-emerald-100 text-emerald-800"
                              : "border border-slate-200 bg-white text-slate-400"
                        }`}
                      >
                        {INVOICE_STATUS_LABELS[step]}
                      </span>
                    );
                  }
                )}
                {selectedInvoice.status === "overdue" && (
                  <span className="rounded-md bg-rose-100 px-2.5 py-1 font-medium text-rose-700">
                    Overdue
                  </span>
                )}
              </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6 print:overflow-visible">
              {/* Inline Delete Draft Confirm */}
              {confirmDeleteDraft && (
                <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
                  <span>
                    Delete draft invoice{" "}
                    <strong>{selectedInvoice.invoiceNumber}</strong>?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteDraft(false)}
                      className="rounded-lg border border-rose-200 bg-white px-3 py-1 font-medium text-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleDeleteDraft()}
                      className="rounded-lg bg-rose-600 px-3 py-1 font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                      Confirm Delete
                    </button>
                  </div>
                </div>
              )}

              {/* Edit Draft Form */}
              {editingDraft && selectedInvoice.status === "draft" && (
                <form
                  onSubmit={handleSaveDraft}
                  className="no-print space-y-3 rounded-xl border border-[#714B67]/25 bg-[#F5EFF3]/40 p-4"
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700">
                        Due Date
                      </label>
                      <input
                        type="date"
                        required
                        value={draftDueDate}
                        onChange={(e) => setDraftDueDate(e.target.value)}
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700">
                        Notes
                      </label>
                      <input
                        type="text"
                        value={draftNotes}
                        onChange={(e) => setDraftNotes(e.target.value)}
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingDraft(false)}
                      className="h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="h-8 rounded-lg bg-[#714B67] px-3.5 text-xs font-medium text-white hover:bg-[#5E3D55] disabled:opacity-50"
                    >
                      Save Draft
                    </button>
                  </div>
                </form>
              )}

              {/* Line Items */}
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-4 py-2.5">Item</th>
                      <th className="px-4 py-2.5 text-right">Price</th>
                      <th className="px-4 py-2.5 text-right">Qty</th>
                      <th className="px-4 py-2.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedInvoice.items.map((item) => (
                      <tr key={item.productId}>
                        <td className="px-4 py-2.5">
                          <p className="font-medium text-slate-900">
                            {item.name}
                          </p>
                          <span className="font-mono text-xs text-slate-500">
                            {item.sku}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-600">
                          {formatCurrency(item.unitPriceCents)}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-800">
                          {item.quantity}
                        </td>
                        <td className="px-4 py-2.5 text-right font-medium text-slate-900">
                          {formatCurrency(item.lineTotalCents)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Financial Summary */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>{formatCurrency(selectedInvoice.subtotalCents)}</span>
                </div>
                <div className="mt-1 flex justify-between text-slate-600">
                  <span>Tax ({selectedInvoice.taxRatePercent}%)</span>
                  <span>{formatCurrency(selectedInvoice.taxCents)}</span>
                </div>
                <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
                  <span>Invoice Total</span>
                  <span>{formatCurrency(selectedInvoice.totalCents)}</span>
                </div>
                <div className="mt-1 flex justify-between text-emerald-700">
                  <span>Amount Paid</span>
                  <span>
                    -{formatCurrency(selectedInvoice.amountPaidCents)}
                  </span>
                </div>
                <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                  <span>Balance Due</span>
                  <span>{formatCurrency(selectedInvoice.balanceDueCents)}</span>
                </div>
              </div>

              {selectedInvoice.notes && (
                <p className="text-xs text-slate-600">
                  <strong>Notes:</strong> {selectedInvoice.notes}
                </p>
              )}

              {/* Draft Send Action */}
              {selectedInvoice.status === "draft" && canCreateInvoice && (
                <div className="no-print flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3.5">
                  <span className="text-xs text-slate-600">
                    This invoice is currently a draft.
                  </span>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleMarkSent(selectedInvoice.id)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#714B67] px-3 text-xs font-medium text-white hover:bg-[#5E3D55] disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Mark as Sent</span>
                  </button>
                </div>
              )}

              {/* Record Payment Form */}
              {selectedInvoice.balanceDueCents > 0 && canRecordPayment && (
                <form
                  onSubmit={handleRecordPayment}
                  className="no-print space-y-3 rounded-xl border border-[#714B67]/25 bg-[#F5EFF3]/40 p-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#714B67]">
                      <CreditCard className="h-4 w-4" />
                      Record Payment
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        setPaymentAmount(
                          centsToDollarsInput(selectedInvoice.balanceDueCents)
                        )
                      }
                      className="text-xs font-medium text-[#714B67] hover:underline"
                    >
                      Pay Full Balance (
                      {formatCurrency(selectedInvoice.balanceDueCents)})
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700">
                        Amount (USD)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        value={paymentAmount}
                        onChange={(e) => setPaymentAmount(e.target.value)}
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700">
                        Method
                      </label>
                      <select
                        value={paymentMethod}
                        onChange={(e) =>
                          setPaymentMethod(e.target.value as PaymentMethod)
                        }
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                      >
                        {PAYMENT_METHODS.map((method) => (
                          <option key={method} value={method}>
                            {PAYMENT_METHOD_LABELS[method]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700">
                        Reference Note
                      </label>
                      <input
                        type="text"
                        value={paymentNote}
                        onChange={(e) => setPaymentNote(e.target.value)}
                        placeholder="Wire # / Receipt"
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-medium text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>
                        {submitting ? "Recording..." : "Record Payment"}
                      </span>
                    </button>
                  </div>
                </form>
              )}

              {/* Payment History */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Payment History ({selectedInvoice.payments.length})
                </h3>
                {selectedInvoice.payments.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 py-5 text-center text-xs text-slate-400">
                    No payments recorded against this invoice yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectedInvoice.payments.map((payment) => (
                      <div
                        key={payment.id}
                        className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">
                            {PAYMENT_METHOD_LABELS[payment.method]}
                            {payment.referenceNote && (
                              <span className="ml-2 font-normal text-slate-500">
                                ({payment.referenceNote})
                              </span>
                            )}
                          </p>
                          <p className="text-slate-500">
                            Recorded by {payment.recordedByName} &middot;{" "}
                            {new Date(payment.paidAt).toLocaleString()}
                          </p>
                        </div>
                        <span className="font-mono text-sm font-semibold text-emerald-700">
                          +{formatCurrency(payment.amountCents)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
