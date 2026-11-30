"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  Columns3,
  DollarSign,
  Handshake,
  List,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  Search,
  Shield,
  Sparkles,
  Trophy,
  UserCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { dollarsToCents, formatCurrency } from "@/lib/format";
import {
  LEAD_STAGE_LABELS,
  LEAD_STAGES,
  type CustomerDTO,
  type LeadDTO,
  type LeadStage,
} from "@/modules/crm/crm.types";
import {
  ROLE_LABELS,
  type EmployeeDTO,
} from "@/modules/employees/employee.types";

interface CrmWorkspaceProps {
  currentUser: EmployeeDTO;
  initialLeads: LeadDTO[];
  initialCustomers: CustomerDTO[];
  employees: EmployeeDTO[];
}

const STAGE_BADGE_STYLES: Record<LeadStage, string> = {
  new: "border-slate-200 bg-slate-100 text-slate-700",
  qualified: "border-sky-200 bg-sky-50 text-sky-700",
  proposal: "border-amber-200 bg-amber-50 text-amber-700",
  won: "border-emerald-200 bg-emerald-50 text-emerald-700",
  lost: "border-rose-200 bg-rose-50 text-rose-700",
};

const STAGE_HEADER_ACCENTS: Record<LeadStage, string> = {
  new: "border-t-slate-400",
  qualified: "border-t-sky-500",
  proposal: "border-t-amber-500",
  won: "border-t-emerald-500",
  lost: "border-t-rose-400",
};

export function CrmWorkspace({
  currentUser,
  initialLeads,
  initialCustomers,
  employees,
}: CrmWorkspaceProps) {
  const [leads, setLeads] = useState<LeadDTO[]>(initialLeads);
  const [customers, setCustomers] = useState<CustomerDTO[]>(initialCustomers);

  const [activeView, setActiveView] = useState<
    "pipeline" | "list" | "customers"
  >("pipeline");
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<LeadStage | "all">("all");
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);

  // Modals
  const [newLeadOpen, setNewLeadOpen] = useState(false);
  const [newCustomerOpen, setNewCustomerOpen] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // New Lead Form
  const [leadForm, setLeadForm] = useState({
    title: "",
    companyName: "",
    contactName: "",
    contactEmail: "",
    contactPhone: "",
    estimatedValue: "0.00",
    stage: "new" as LeadStage,
    assignedToId: currentUser.id,
  });

  // New Customer Form
  const [customerForm, setCustomerForm] = useState({
    name: "",
    companyName: "",
    email: "",
    phone: "",
    address: "",
  });

  // Note input in detail modal
  const [noteText, setNoteText] = useState("");

  const canManage =
    currentUser.role === "admin" || currentUser.role === "sales";

  const selectedLead = useMemo(
    () => leads.find((l) => l.id === selectedLeadId) ?? null,
    [leads, selectedLeadId]
  );

  const stats = useMemo(() => {
    const openDeals = leads.filter(
      (l) => l.stage === "new" || l.stage === "qualified" || l.stage === "proposal"
    );
    const wonDeals = leads.filter((l) => l.stage === "won");
    const openValueCents = openDeals.reduce(
      (sum, l) => sum + l.estimatedValueCents,
      0
    );
    const wonValueCents = wonDeals.reduce(
      (sum, l) => sum + l.estimatedValueCents,
      0
    );

    return {
      openCount: openDeals.length,
      openValueCents,
      wonValueCents,
      customerCount: customers.length,
    };
  }, [leads, customers]);

  const filteredLeads = useMemo(() => {
    const query = search.trim().toLowerCase();
    return leads.filter((lead) => {
      if (stageFilter !== "all" && lead.stage !== stageFilter) return false;
      if (!query) return true;
      return (
        lead.title.toLowerCase().includes(query) ||
        lead.companyName.toLowerCase().includes(query) ||
        lead.contactName.toLowerCase().includes(query) ||
        lead.contactEmail.toLowerCase().includes(query)
      );
    });
  }, [leads, search, stageFilter]);

  const filteredCustomers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return customers;
    return customers.filter(
      (c) =>
        c.companyName.toLowerCase().includes(query) ||
        c.name.toLowerCase().includes(query) ||
        c.email.toLowerCase().includes(query)
    );
  }, [customers, search]);

  const mergeConvertedCustomer = (
    customer?: CustomerDTO,
    customerCreated?: boolean
  ) => {
    if (!customer) return;
    setCustomers((prev) => {
      const exists = prev.some((c) => c.id === customer.id);
      if (exists) {
        return prev.map((c) => (c.id === customer.id ? customer : c));
      }
      return [customer, ...prev];
    });
    if (customerCreated) {
      toast.success(
        `Deal won! Created customer "${customer.companyName}".`
      );
    } else {
      toast.success(`Deal won! Linked to customer "${customer.companyName}".`);
    }
  };

  const handleStageChange = async (leadId: string, nextStage: LeadStage) => {
    if (!canManage) return;

    try {
      const res = await fetch(`/api/crm/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: nextStage }),
      });

      const data = (await res.json()) as {
        lead?: LeadDTO;
        customer?: CustomerDTO;
        customerCreated?: boolean;
        error?: string;
      };

      if (!res.ok || !data.lead) {
        toast.error(data.error ?? "Failed to update lead stage.");
        return;
      }

      setLeads((prev) =>
        prev.map((l) => (l.id === data.lead!.id ? data.lead! : l))
      );

      if (nextStage === "won") {
        mergeConvertedCustomer(data.customer, data.customerCreated);
      } else {
        toast.success(`Moved to ${LEAD_STAGE_LABELS[nextStage]}.`);
      }
    } catch {
      toast.error("Network error while updating stage.");
    }
  };

  const handleConvertLead = async (leadId: string) => {
    if (!canManage) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/crm/leads/${leadId}/convert`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        lead?: LeadDTO;
        customer?: CustomerDTO;
        customerCreated?: boolean;
        error?: string;
      };

      if (!res.ok || !data.lead) {
        toast.error(data.error ?? "Failed to convert lead.");
        return;
      }

      setLeads((prev) =>
        prev.map((l) => (l.id === data.lead!.id ? data.lead! : l))
      );
      mergeConvertedCustomer(data.customer, data.customerCreated);
    } catch {
      toast.error("Network error while converting lead.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateLead = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/crm/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: leadForm.title,
          companyName: leadForm.companyName,
          contactName: leadForm.contactName,
          contactEmail: leadForm.contactEmail,
          contactPhone: leadForm.contactPhone,
          estimatedValueCents: dollarsToCents(leadForm.estimatedValue),
          stage: leadForm.stage,
          assignedToId: leadForm.assignedToId,
        }),
      });

      const data = (await res.json()) as { lead?: LeadDTO; error?: string };
      if (!res.ok || !data.lead) {
        toast.error(data.error ?? "Failed to create lead.");
        return;
      }

      setLeads((prev) => [data.lead!, ...prev]);
      toast.success(`Created opportunity "${data.lead.title}".`);
      setLeadForm({
        title: "",
        companyName: "",
        contactName: "",
        contactEmail: "",
        contactPhone: "",
        estimatedValue: "0.00",
        stage: "new",
        assignedToId: currentUser.id,
      });
      setNewLeadOpen(false);
    } catch {
      toast.error("Network error while creating lead.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCustomer = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/crm/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(customerForm),
      });

      const data = (await res.json()) as {
        customer?: CustomerDTO;
        error?: string;
      };
      if (!res.ok || !data.customer) {
        toast.error(data.error ?? "Failed to create customer.");
        return;
      }

      setCustomers((prev) => [data.customer!, ...prev]);
      toast.success(`Added customer "${data.customer.companyName}".`);
      setCustomerForm({
        name: "",
        companyName: "",
        email: "",
        phone: "",
        address: "",
      });
      setNewCustomerOpen(false);
    } catch {
      toast.error("Network error while creating customer.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddNote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedLead || !noteText.trim()) return;

    setSubmitting(true);
    try {
      const res = await fetch(`/api/crm/leads/${selectedLead.id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: noteText }),
      });

      const data = (await res.json()) as { lead?: LeadDTO; error?: string };
      if (!res.ok || !data.lead) {
        toast.error(data.error ?? "Failed to add note.");
        return;
      }

      setLeads((prev) =>
        prev.map((l) => (l.id === data.lead!.id ? data.lead! : l))
      );
      setNoteText("");
      toast.success("Note added.");
    } catch {
      toast.error("Network error while adding note.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Active Pipeline
            </span>
            <DollarSign className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {formatCurrency(stats.openValueCents)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Open Deals
            </span>
            <Handshake className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {stats.openCount}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Won Revenue
            </span>
            <Trophy className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {formatCurrency(stats.wonValueCents)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Customers
            </span>
            <UserCheck className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {stats.customerCount}
          </p>
        </div>
      </div>

      {!canManage && (
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
          <Shield className="h-4 w-4 shrink-0 text-slate-400" />
          <span>
            Read-only CRM view ({ROLE_LABELS[currentUser.role]}). Only
            Administrators and Sales staff can create or update leads and
            customers.
          </span>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setActiveView("pipeline")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                activeView === "pipeline"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Columns3 className="h-4 w-4" />
              <span>Pipeline</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView("list")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                activeView === "list"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <List className="h-4 w-4" />
              <span>Leads ({leads.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView("customers")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                activeView === "customers"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Building2 className="h-4 w-4" />
              <span>Customers ({customers.length})</span>
            </button>
          </div>

          <div className="relative min-w-[200px] flex-1 sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeView === "customers"
                  ? "Search company, contact, email..."
                  : "Search deals, companies..."
              }
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          {activeView === "list" && (
            <select
              value={stageFilter}
              onChange={(e) =>
                setStageFilter(e.target.value as LeadStage | "all")
              }
              aria-label="Filter stage"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            >
              <option value="all">All Stages</option>
              {LEAD_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {LEAD_STAGE_LABELS[stage]}
                </option>
              ))}
            </select>
          )}
        </div>

        {canManage && (
          <div className="flex items-center gap-2.5">
            {activeView === "customers" ? (
              <button
                type="button"
                onClick={() => setNewCustomerOpen(true)}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                <span>Add Customer</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setNewLeadOpen(true)}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                <span>New Opportunity</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* View 1: Kanban Pipeline */}
      {activeView === "pipeline" && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {LEAD_STAGES.map((stage) => {
            const stageLeads = filteredLeads.filter((l) => l.stage === stage);
            const stageTotal = stageLeads.reduce(
              (sum, l) => sum + l.estimatedValueCents,
              0
            );

            return (
              <div
                key={stage}
                onDragOver={(e) => {
                  if (canManage) e.preventDefault();
                }}
                onDrop={() => {
                  if (canManage && draggedLeadId) {
                    const dropped = leads.find((l) => l.id === draggedLeadId);
                    if (dropped && dropped.stage !== stage) {
                      void handleStageChange(dropped.id, stage);
                    }
                  }
                  setDraggedLeadId(null);
                }}
                className={`flex min-h-[340px] flex-col rounded-xl border border-t-4 border-slate-200 bg-slate-100/70 p-3 ${STAGE_HEADER_ACCENTS[stage]}`}
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {LEAD_STAGE_LABELS[stage]}
                    </h3>
                    <p className="text-xs font-medium text-slate-500">
                      {formatCurrency(stageTotal)}
                    </p>
                  </div>
                  <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-white px-2 text-xs font-semibold text-slate-700 shadow-2xs">
                    {stageLeads.length}
                  </span>
                </div>

                <div className="flex-1 space-y-2.5">
                  {stageLeads.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-300/80 px-3 py-6 text-center text-xs text-slate-400">
                      No deals in {LEAD_STAGE_LABELS[stage]}
                    </div>
                  ) : (
                    stageLeads.map((lead) => (
                      <div
                        key={lead.id}
                        draggable={canManage}
                        onDragStart={() => setDraggedLeadId(lead.id)}
                        onDragEnd={() => setDraggedLeadId(null)}
                        className="group rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs transition-shadow hover:shadow-sm"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedLeadId(lead.id)}
                          className="w-full text-left"
                        >
                          <p className="text-sm font-semibold text-slate-900 group-hover:text-indigo-600">
                            {lead.title}
                          </p>
                          <p className="mt-0.5 text-xs font-medium text-slate-500">
                            {lead.companyName}
                          </p>
                        </button>

                        <div className="mt-3 flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-900">
                            {formatCurrency(lead.estimatedValueCents)}
                          </span>
                          <span className="inline-flex items-center gap-1 text-slate-400">
                            <MessageSquare className="h-3.5 w-3.5" />
                            {lead.notes.length}
                          </span>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2.5">
                          <span className="truncate text-[11px] text-slate-500">
                            {lead.assignedToName}
                          </span>

                          {lead.convertedCustomerName ? (
                            <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3 w-3" />
                              Customer
                            </span>
                          ) : canManage ? (
                            <select
                              value={lead.stage}
                              onChange={(e) =>
                                void handleStageChange(
                                  lead.id,
                                  e.target.value as LeadStage
                                )
                              }
                              aria-label={`Move ${lead.title} stage`}
                              className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none"
                            >
                              {LEAD_STAGES.map((s) => (
                                <option key={s} value={s}>
                                  {LEAD_STAGE_LABELS[s]}
                                </option>
                              ))}
                            </select>
                          ) : null}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* View 2: Leads List */}
      {activeView === "list" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Opportunity</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3 text-right">Est. Value</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLeads.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-12 text-center text-sm text-slate-500"
                    >
                      No opportunities match the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredLeads.map((lead) => (
                    <tr key={lead.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-900">
                          {lead.title}
                        </p>
                        <p className="text-xs text-slate-500">
                          {lead.companyName}
                        </p>
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="text-slate-800">{lead.contactName}</p>
                        <p className="text-xs text-slate-500">
                          {lead.contactEmail}
                        </p>
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            STAGE_BADGE_STYLES[lead.stage]
                          }`}
                        >
                          {LEAD_STAGE_LABELS[lead.stage]}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-right font-medium text-slate-900">
                        {formatCurrency(lead.estimatedValueCents)}
                      </td>

                      <td className="px-4 py-3.5 text-slate-700">
                        {lead.assignedToName}
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedLeadId(lead.id)}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Open ({lead.notes.length})
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* View 3: Customers Directory */}
      {activeView === "customers" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Primary Contact</th>
                  <th className="px-4 py-3">Contact Details</th>
                  <th className="px-4 py-3">Added By</th>
                  <th className="px-4 py-3 text-right">Sales</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCustomers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-12 text-center text-sm text-slate-500"
                    >
                      No customers yet. Mark a CRM opportunity as Won or add a
                      customer directly.
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.map((customer) => (
                    <tr key={customer.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-900">
                          {customer.companyName}
                        </p>
                        {customer.address && (
                          <p className="text-xs text-slate-500">
                            {customer.address}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5 font-medium text-slate-800">
                        {customer.name}
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="space-y-0.5 text-xs text-slate-600">
                          <p className="flex items-center gap-1.5">
                            <Mail className="h-3.5 w-3.5 text-slate-400" />
                            {customer.email}
                          </p>
                          {customer.phone && (
                            <p className="flex items-center gap-1.5">
                              <Phone className="h-3.5 w-3.5 text-slate-400" />
                              {customer.phone}
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-slate-700">
                        {customer.createdByName}
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <Link
                          href="/sales"
                          className="inline-flex items-center rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                        >
                          Sales Orders
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: New Lead */}
      {newLeadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                New CRM Opportunity
              </h2>
              <button
                type="button"
                onClick={() => !submitting && setNewLeadOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateLead} className="space-y-4 p-6">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Opportunity Title
                </label>
                <input
                  type="text"
                  required
                  value={leadForm.title}
                  onChange={(e) =>
                    setLeadForm((p) => ({ ...p, title: e.target.value }))
                  }
                  placeholder="TechStart Office - 10 Ergonomic Chairs"
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Company Name
                  </label>
                  <input
                    type="text"
                    required
                    value={leadForm.companyName}
                    onChange={(e) =>
                      setLeadForm((p) => ({ ...p, companyName: e.target.value }))
                    }
                    placeholder="TechStart Co."
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Contact Person
                  </label>
                  <input
                    type="text"
                    required
                    value={leadForm.contactName}
                    onChange={(e) =>
                      setLeadForm((p) => ({ ...p, contactName: e.target.value }))
                    }
                    placeholder="Maya Lin"
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    required
                    value={leadForm.contactEmail}
                    onChange={(e) =>
                      setLeadForm((p) => ({
                        ...p,
                        contactEmail: e.target.value,
                      }))
                    }
                    placeholder="maya@techstart.co"
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Phone (Optional)
                  </label>
                  <input
                    type="text"
                    value={leadForm.contactPhone}
                    onChange={(e) =>
                      setLeadForm((p) => ({
                        ...p,
                        contactPhone: e.target.value,
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Est. Value (USD)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={leadForm.estimatedValue}
                    onChange={(e) =>
                      setLeadForm((p) => ({
                        ...p,
                        estimatedValue: e.target.value,
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Initial Stage
                  </label>
                  <select
                    value={leadForm.stage}
                    onChange={(e) =>
                      setLeadForm((p) => ({
                        ...p,
                        stage: e.target.value as LeadStage,
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  >
                    <option value="new">New</option>
                    <option value="qualified">Qualified</option>
                    <option value="proposal">Proposal</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Assigned To
                  </label>
                  <select
                    value={leadForm.assignedToId}
                    onChange={(e) =>
                      setLeadForm((p) => ({
                        ...p,
                        assignedToId: e.target.value,
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  >
                    {employees
                      .filter((e) => e.isActive)
                      .map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => !submitting && setNewLeadOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
                >
                  {submitting ? "Creating..." : "Create Opportunity"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: New Customer */}
      {newCustomerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Add Customer
              </h2>
              <button
                type="button"
                onClick={() => !submitting && setNewCustomerOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomer} className="space-y-4 p-6">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Company Name
                </label>
                <input
                  type="text"
                  required
                  value={customerForm.companyName}
                  onChange={(e) =>
                    setCustomerForm((p) => ({
                      ...p,
                      companyName: e.target.value,
                    }))
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Primary Contact Name
                </label>
                <input
                  type="text"
                  required
                  value={customerForm.name}
                  onChange={(e) =>
                    setCustomerForm((p) => ({ ...p, name: e.target.value }))
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={customerForm.email}
                    onChange={(e) =>
                      setCustomerForm((p) => ({ ...p, email: e.target.value }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={customerForm.phone}
                    onChange={(e) =>
                      setCustomerForm((p) => ({ ...p, phone: e.target.value }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Billing / Shipping Address
                </label>
                <input
                  type="text"
                  value={customerForm.address}
                  onChange={(e) =>
                    setCustomerForm((p) => ({ ...p, address: e.target.value }))
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => !submitting && setNewCustomerOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
                >
                  {submitting ? "Saving..." : "Save Customer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Lead Detail & Notes */}
      {selectedLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-slate-900">
                    {selectedLead.title}
                  </h2>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                      STAGE_BADGE_STYLES[selectedLead.stage]
                    }`}
                  >
                    {LEAD_STAGE_LABELS[selectedLead.stage]}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {selectedLead.companyName} &middot;{" "}
                  {formatCurrency(selectedLead.estimatedValueCents)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLeadId(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              {/* Contact & Owner Info */}
              <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-2">
                <div>
                  <span className="font-medium text-slate-500">Contact</span>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {selectedLead.contactName}
                  </p>
                  <p className="text-slate-600">{selectedLead.contactEmail}</p>
                  {selectedLead.contactPhone && (
                    <p className="text-slate-600">{selectedLead.contactPhone}</p>
                  )}
                </div>
                <div>
                  <span className="font-medium text-slate-500">
                    Sales Owner
                  </span>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {selectedLead.assignedToName}
                  </p>
                  {selectedLead.convertedCustomerName && (
                    <p className="mt-1 inline-flex items-center gap-1 font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Customer: {selectedLead.convertedCustomerName}
                    </p>
                  )}
                </div>
              </div>

              {/* Stage & Convert Controls */}
              {canManage && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-600">
                      Stage:
                    </span>
                    <select
                      value={selectedLead.stage}
                      onChange={(e) =>
                        void handleStageChange(
                          selectedLead.id,
                          e.target.value as LeadStage
                        )
                      }
                      className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
                    >
                      {LEAD_STAGES.map((stage) => (
                        <option key={stage} value={stage}>
                          {LEAD_STAGE_LABELS[stage]}
                        </option>
                      ))}
                    </select>
                  </div>

                  {!selectedLead.convertedCustomerId ? (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleConvertLead(selectedLead.id)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-medium text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Mark Won &amp; Convert to Customer</span>
                    </button>
                  ) : (
                    <Link
                      href={`/sales?customerId=${selectedLead.convertedCustomerId}&leadId=${selectedLead.id}`}
                      className="inline-flex h-8 items-center rounded-lg bg-indigo-600 px-3 text-xs font-medium text-white hover:bg-indigo-700"
                    >
                      Create Quotation
                    </Link>
                  )}
                </div>
              )}

              {/* Activity Notes */}
              <div className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Activity Notes ({selectedLead.notes.length})
                </h3>

                {canManage && (
                  <form onSubmit={handleAddNote} className="flex gap-2">
                    <input
                      type="text"
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Log a call summary, meeting note, or follow-up..."
                      className="h-9 flex-1 rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={submitting || !noteText.trim()}
                      className="h-9 rounded-lg bg-indigo-600 px-4 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      Add Note
                    </button>
                  </form>
                )}

                <div className="space-y-2.5">
                  {selectedLead.notes.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
                      No notes logged for this opportunity yet.
                    </p>
                  ) : (
                    selectedLead.notes.map((note) => (
                      <div
                        key={note.id}
                        className="rounded-lg border border-slate-200/80 bg-slate-50/50 p-3"
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span className="font-semibold text-slate-700">
                            {note.authorName}
                          </span>
                          <span>
                            {new Date(note.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-slate-700">
                          {note.text}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
