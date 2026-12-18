"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Calendar,
  ExternalLink,
  Globe,
  Handshake,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Shield,
  ShoppingCart,
  Smartphone,
  Trash2,
  User,
} from "lucide-react";
import { toast } from "sonner";
import {
  CustomerFormModal,
  type CustomerFormValues,
} from "@/components/crm/CustomerFormModal";
import {
  OpportunityFormModal,
  type OpportunityFormValues,
} from "@/components/crm/OpportunityFormModal";
import { formatCurrency } from "@/lib/format";
import {
  CUSTOMER_TYPE_LABELS,
  LEAD_STAGE_LABELS,
  type CustomerDTO,
  type LeadDTO,
  type LeadStage,
} from "@/modules/crm/crm.types";
import {
  ROLE_LABELS,
  type EmployeeDTO,
  type WorkspaceUser,
} from "@/modules/employees/employee.types";
import {
  SALES_STATUS_LABELS,
  type SalesOrderDTO,
  type SalesOrderStatus,
} from "@/modules/sales/sales.types";

interface CustomerDetailViewProps {
  currentUser: WorkspaceUser;
  initialCustomer: CustomerDTO;
  initialOpportunities: LeadDTO[];
  initialSalesOrders?: SalesOrderDTO[];
  employees: EmployeeDTO[];
  customers: CustomerDTO[];
}

const ORDER_STATUS_BADGE_STYLES: Record<SalesOrderStatus, string> = {
  quotation: "border-slate-200 bg-slate-100 text-slate-700",
  confirmed: "border-amber-200 bg-amber-50 text-amber-700",
  fulfilled: "border-emerald-200 bg-emerald-50 text-emerald-700",
  cancelled: "border-rose-200 bg-rose-50 text-rose-700",
};

const STAGE_BADGE_STYLES: Record<LeadStage, string> = {
  new: "border-slate-200 bg-slate-100 text-slate-700",
  qualified: "border-sky-200 bg-sky-50 text-sky-700",
  proposal: "border-amber-200 bg-amber-50 text-amber-700",
  won: "border-emerald-200 bg-emerald-50 text-emerald-700",
  lost: "border-rose-200 bg-rose-50 text-rose-700",
};

async function requestCustomerDetail(
  customerId: string,
  signal?: AbortSignal
): Promise<{
  customer?: CustomerDTO;
  opportunities?: LeadDTO[];
  salesOrders?: SalesOrderDTO[];
  error?: string;
}> {
  const res = await fetch(`/api/crm/customers/${customerId}`, {
    cache: "no-store",
    signal,
  });
  const data = (await res.json()) as {
    customer?: CustomerDTO;
    opportunities?: LeadDTO[];
    salesOrders?: SalesOrderDTO[];
    error?: string;
  };
  if (!res.ok || !data.customer) {
    return { error: data.error ?? "Unable to load customer profile." };
  }
  return {
    customer: data.customer,
    opportunities: Array.isArray(data.opportunities) ? data.opportunities : [],
    salesOrders: Array.isArray(data.salesOrders) ? data.salesOrders : [],
  };
}

export function CustomerDetailView({
  currentUser,
  initialCustomer,
  initialOpportunities,
  initialSalesOrders = [],
  employees,
  customers,
}: CustomerDetailViewProps) {
  const router = useRouter();
  const [customer, setCustomer] = useState<CustomerDTO>(initialCustomer);
  const [prevInitialCustomer, setPrevInitialCustomer] =
    useState<CustomerDTO>(initialCustomer);
  const [opportunities, setOpportunities] =
    useState<LeadDTO[]>(initialOpportunities);
  const [salesOrders, setSalesOrders] =
    useState<SalesOrderDTO[]>(initialSalesOrders);
  const [prevInitialSalesOrders, setPrevInitialSalesOrders] =
    useState<SalesOrderDTO[]>(initialSalesOrders);

  if (initialSalesOrders !== prevInitialSalesOrders) {
    setPrevInitialSalesOrders(initialSalesOrders);
    setSalesOrders(initialSalesOrders);
  }
  const [prevInitialOpportunities, setPrevInitialOpportunities] =
    useState<LeadDTO[]>(initialOpportunities);

  if (initialCustomer !== prevInitialCustomer) {
    setPrevInitialCustomer(initialCustomer);
    setCustomer(initialCustomer);
  }
  if (initialOpportunities !== prevInitialOpportunities) {
    setPrevInitialOpportunities(initialOpportunities);
    setOpportunities(initialOpportunities);
  }

  const [editOpen, setEditOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [newOppOpen, setNewOppOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const syncSeqRef = useRef(0);

  const canManage =
    currentUser.role === "admin" || currentUser.role === "sales";

  const totalOpportunityValueCents = useMemo(
    () =>
      opportunities.reduce((sum, opp) => sum + opp.estimatedValueCents, 0),
    [opportunities]
  );

  const refreshProfile = useCallback(
    async (signal?: AbortSignal) => {
      const seq = ++syncSeqRef.current;
      try {
        const result = await requestCustomerDetail(initialCustomer.id, signal);
        if (seq !== syncSeqRef.current) return;
        if (result.customer) {
          setCustomer(result.customer);
          if (result.opportunities) {
            setOpportunities(result.opportunities);
          }
          if (result.salesOrders) {
            setSalesOrders(result.salesOrders);
          }
          setSyncError(null);
        } else {
          setSyncError(result.error ?? "Unable to refresh customer details.");
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (seq === syncSeqRef.current) {
          setSyncError("Unable to reach CRM server.");
        }
      }
    },
    [initialCustomer.id]
  );

  useEffect(() => {
    const controller = new AbortController();
    const seq = ++syncSeqRef.current;

    async function syncOnLoad() {
      try {
        const result = await requestCustomerDetail(
          initialCustomer.id,
          controller.signal
        );
        if (seq !== syncSeqRef.current) return;
        if (result.customer) {
          setCustomer(result.customer);
          if (result.opportunities) {
            setOpportunities(result.opportunities);
          }
          if (result.salesOrders) {
            setSalesOrders(result.salesOrders);
          }
          setSyncError(null);
        } else {
          setSyncError(result.error ?? "Unable to refresh customer details.");
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (seq === syncSeqRef.current) {
          setSyncError("Unable to reach CRM server.");
        }
      }
    }

    void syncOnLoad();
    return () => controller.abort();
  }, [initialCustomer.id]);

  const handleEditCustomerSubmit = async (values: CustomerFormValues) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/crm/customers/${customer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = (await res.json()) as {
        customer?: CustomerDTO;
        error?: string;
      };
      if (!res.ok || !data.customer) {
        toast.error(data.error ?? "Failed to update customer.");
        return;
      }
      syncSeqRef.current += 1;
      setCustomer(data.customer);
      setEditOpen(false);
      toast.success(`Updated "${data.customer.name}".`);
      router.refresh();
    } catch {
      toast.error("Network error while saving customer.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCustomer = async () => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/crm/customers/${customer.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete customer.");
        return;
      }
      toast.success(`Deleted "${customer.name}".`);
      router.push("/crm");
      router.refresh();
    } catch {
      toast.error("Network error while deleting customer.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateLinkedOpportunity = async (
    values: OpportunityFormValues
  ) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/crm/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          customerId: values.customerId ?? customer.id,
        }),
      });
      const data = (await res.json()) as { lead?: LeadDTO; error?: string };
      if (!res.ok || !data.lead) {
        toast.error(data.error ?? "Failed to create opportunity.");
        return;
      }
      toast.success(`Created opportunity "${data.lead.title}".`);
      setNewOppOpen(false);
      await refreshProfile();
      router.refresh();
    } catch {
      toast.error("Network error while creating opportunity.");
    } finally {
      setSubmitting(false);
    }
  };

  const websiteHref =
    customer.website &&
    (customer.website.startsWith("http://") ||
      customer.website.startsWith("https://"))
      ? customer.website
      : customer.website
        ? `https://${customer.website}`
        : "";

  return (
    <div className="space-y-4">
      {/* Top Odoo Control Bar */}
      <div className="bf-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-1 flex items-center gap-2 border-r border-slate-200 pr-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-teal-500/15 text-teal-700">
              <Handshake className="h-4 w-4" />
            </div>
            <Link
              href="/crm"
              className="inline-flex items-center gap-1 text-sm font-semibold text-slate-700 hover:text-[#714B67]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>CRM Customers</span>
            </Link>
          </div>
          <span className="truncate text-sm font-medium text-slate-900">
            {customer.name}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManage && (
            <>
              <button
                type="button"
                onClick={() => setNewOppOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#714B67] px-3.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-[#5E3D55]"
              >
                <Plus className="h-4 w-4" />
                <span>New Opportunity</span>
              </button>

              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit</span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-rose-600 hover:border-rose-200 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            </>
          )}
        </div>
      </div>

      {!canManage && (
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
          <Shield className="h-4 w-4 shrink-0 text-slate-400" />
          <span>
            Read-only CRM view ({ROLE_LABELS[currentUser.role]}). Sign in as
            Admin or Sales to edit or delete customer records.
          </span>
        </div>
      )}

      {syncError && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          <span>{syncError}</span>
          <button
            type="button"
            onClick={() => void refreshProfile()}
            className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-50"
          >
            Retry
          </button>
        </div>
      )}

      {/* Main Split Grid */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Customer Sheet */}
        <div className="space-y-5 lg:col-span-7">
          <div className="bf-card space-y-6 p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
              <div className="space-y-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                    customer.customerType === "company"
                      ? "border-[#714B67]/25 bg-[#F5EFF3] text-[#714B67]"
                      : "border-sky-200 bg-sky-50 text-sky-700"
                  }`}
                >
                  {customer.customerType === "company" ? (
                    <Building2 className="h-3 w-3" />
                  ) : (
                    <User className="h-3 w-3" />
                  )}
                  <span>{CUSTOMER_TYPE_LABELS[customer.customerType]}</span>
                </span>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  {customer.name}
                </h1>
                {customer.companyName &&
                  customer.companyName !== customer.name && (
                    <p className="flex items-center gap-1.5 text-sm text-slate-600">
                      <Building2 className="h-4 w-4 text-slate-400" />
                      <span>{customer.companyName}</span>
                    </p>
                  )}
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-[#F8F9FB] px-4 py-2.5 text-right">
                <p className="text-[11px] font-medium text-slate-500">
                  Total Opportunity Value
                </p>
                <p className="text-lg font-bold text-[#714B67]">
                  {formatCurrency(totalOpportunityValueCents)}
                </p>
                <p className="text-[11px] text-slate-400">
                  {opportunities.length} linked opportunity(ies)
                </p>
              </div>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              <div className="space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Contact Information
                </h2>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="text-xs text-slate-500">
                      Contact Person
                    </span>
                    <p className="font-medium text-slate-900">
                      {customer.contactPerson || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">Email</span>
                    <p className="flex items-center gap-1.5 font-medium text-slate-900">
                      <Mail className="h-3.5 w-3.5 text-slate-400" />
                      {customer.email ? (
                        <a
                          href={`mailto:${customer.email}`}
                          className="text-[#714B67] hover:underline"
                        >
                          {customer.email}
                        </a>
                      ) : (
                        "—"
                      )}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">Phone</span>
                    <p className="flex items-center gap-1.5 font-medium text-slate-900">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      {customer.phone || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">Mobile</span>
                    <p className="flex items-center gap-1.5 font-medium text-slate-900">
                      <Smartphone className="h-3.5 w-3.5 text-slate-400" />
                      {customer.mobile || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">Website</span>
                    <p className="flex items-center gap-1.5 font-medium text-slate-900">
                      <Globe className="h-3.5 w-3.5 text-slate-400" />
                      {customer.website ? (
                        <a
                          href={websiteHref}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#714B67] hover:underline"
                        >
                          <span>{customer.website}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        "—"
                      )}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Address &amp; Metadata
                </h2>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="text-xs text-slate-500">Full Address</span>
                    <div className="mt-0.5 flex items-start gap-1.5 font-medium text-slate-900">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <div>
                        {customer.street ||
                        customer.city ||
                        customer.state ||
                        customer.zipCode ||
                        customer.country ||
                        customer.address ? (
                          <>
                            {customer.street && <p>{customer.street}</p>}
                            {(customer.city ||
                              customer.state ||
                              customer.zipCode) && (
                              <p>
                                {[
                                  customer.city,
                                  customer.state,
                                  customer.zipCode,
                                ]
                                  .filter(Boolean)
                                  .join(", ")}
                              </p>
                            )}
                            {customer.country && <p>{customer.country}</p>}
                            {!customer.street &&
                              !customer.city &&
                              customer.address && <p>{customer.address}</p>}
                          </>
                        ) : (
                          <span>—</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    <span className="text-xs text-slate-500">Added By</span>
                    <p className="font-medium text-slate-900">
                      {customer.createdByName}
                    </p>
                  </div>

                  <div>
                    <span className="text-xs text-slate-500">Created Date</span>
                    <p className="flex items-center gap-1.5 font-medium text-slate-900">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      {customer.createdAt.slice(0, 10)}
                    </p>
                  </div>

                  <div>
                    <span className="text-xs text-slate-500">Last Updated</span>
                    <p className="font-medium text-slate-900">
                      {customer.updatedAt.slice(0, 10)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Customer Notes
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {customer.notes ||
                  "No notes recorded for this customer yet. Click Edit to add account notes."}
              </p>
            </div>
          </div>
        </div>

        {/* Right: Related Opportunities & Customer Order History */}
        <div className="space-y-5 lg:col-span-5">
          <div className="bf-card space-y-4 p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Related Opportunities ({opportunities.length})
              </h2>
              <span className="text-xs font-semibold text-[#714B67]">
                {formatCurrency(totalOpportunityValueCents)}
              </span>
            </div>

            {opportunities.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center">
                <p className="text-xs font-medium text-slate-600">
                  No opportunities linked to this customer yet
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Create a new opportunity or link an existing pipeline deal to
                  this customer.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {opportunities.map((opp) => (
                  <Link
                    key={opp.id}
                    href={`/crm/${opp.id}`}
                    className="block rounded-xl border border-slate-200/90 bg-white p-3.5 transition-all hover:border-[#714B67]/35 hover:shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 hover:text-[#714B67]">
                        {opp.title}
                      </p>
                      <span
                        className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                          STAGE_BADGE_STYLES[opp.stage]
                        }`}
                      >
                        {LEAD_STAGE_LABELS[opp.stage]}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-800">
                        {formatCurrency(opp.estimatedValueCents)}
                      </span>
                      <span className="text-slate-500">
                        {opp.probability}% &middot; Exp{" "}
                        {formatCurrency(opp.expectedValueCents)}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                      <span>Owner: {opp.assignedToName}</span>
                      <span>
                        Close: {opp.expectedClosingDate ?? "Not scheduled"}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Customer-wise Sales Order History */}
          <div className="bf-card space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-[#714B67]" />
                <h2 className="text-sm font-semibold text-slate-900">
                  {`Order History (${salesOrders.length})`}
                </h2>
              </div>
              <div className="flex items-center gap-2.5 text-xs">
                <span className="font-semibold text-[#714B67]">
                  {formatCurrency(
                    salesOrders
                      .filter((o) => o.status !== "cancelled")
                      .reduce((sum, o) => sum + o.totalCents, 0)
                  )}
                </span>
                {salesOrders.length > 0 && (
                  <Link
                    href={`/sales?customerFilter=${customer.id}`}
                    className="font-medium text-slate-600 hover:text-[#714B67] hover:underline"
                  >
                    Filter in Sales &rarr;
                  </Link>
                )}
              </div>
            </div>

            {salesOrders.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center">
                <p className="text-xs font-medium text-slate-600">
                  No sales orders recorded for this customer yet
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Create a quote or convert a Won opportunity into a Sales
                  Order.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {salesOrders.map((order) => (
                  <Link
                    key={order.id}
                    href={`/sales?orderId=${order.id}`}
                    className="block rounded-xl border border-slate-200/90 bg-white p-3.5 transition-all hover:border-[#714B67]/35 hover:shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-[#714B67]">
                        {order.orderNumber}
                      </span>
                      <span
                        className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                          ORDER_STATUS_BADGE_STYLES[order.status]
                        }`}
                      >
                        {SALES_STATUS_LABELS[order.status]}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900">
                        {formatCurrency(order.totalCents)}
                      </span>
                      <span className="text-slate-500">
                        {order.orderDate.slice(0, 10)}
                      </span>
                    </div>

                    {(order.leadTitle || order.invoiceNumber) && (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                        {order.leadTitle ? (
                          <span className="truncate">
                            Opp: {order.leadTitle}
                          </span>
                        ) : (
                          <span />
                        )}
                        {order.invoiceNumber && (
                          <span className="font-mono text-slate-700">
                            {order.invoiceNumber}
                          </span>
                        )}
                      </div>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit Customer Modal */}
      {editOpen && (
        <CustomerFormModal
          mode="edit"
          initialCustomer={customer}
          submitting={submitting}
          onClose={() => !submitting && setEditOpen(false)}
          onSubmit={handleEditCustomerSubmit}
        />
      )}

      {/* Create Opportunity Linked to Customer */}
      {newOppOpen && (
        <OpportunityFormModal
          mode="create"
          initialStage="new"
          initialCustomerId={customer.id}
          customers={customers}
          defaultAssigneeId={currentUser.id}
          employees={employees}
          submitting={submitting}
          onClose={() => !submitting && setNewOppOpen(false)}
          onSubmit={handleCreateLinkedOpportunity}
        />
      )}

      {/* Delete Customer Confirm Modal */}
      {confirmDeleteOpen && (
        <div className="bf-modal-backdrop z-70">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              Delete Customer?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Permanently delete <strong>{customer.name}</strong>? Customers
              linked to existing opportunities, sales orders, or invoices cannot
              be deleted.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmDeleteOpen(false)}
                className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDeleteCustomer()}
                className="h-9 rounded-lg bg-rose-600 px-4 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {submitting ? "Deleting..." : "Delete Customer"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
