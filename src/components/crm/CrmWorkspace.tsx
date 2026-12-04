"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  Clock,
  Columns3,
  Filter,
  Handshake,
  Layers,
  List,
  Mail,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  Search,
  Shield,
  Sparkles,
  Star,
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

const STAGE_PROGRESS_COLORS: Record<LeadStage, string> = {
  new: "bg-emerald-500",
  qualified: "bg-sky-500",
  proposal: "bg-amber-500",
  won: "bg-emerald-600",
  lost: "bg-rose-400",
};

function getInitials(name: string): string {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "BF"
  );
}

export function CrmWorkspace({
  currentUser,
  initialLeads,
  initialCustomers,
  employees,
}: CrmWorkspaceProps) {
  const router = useRouter();
  const [leads, setLeads] = useState<LeadDTO[]>(initialLeads);
  const [customers, setCustomers] = useState<CustomerDTO[]>(initialCustomers);

  const [activeView, setActiveView] = useState<
    "pipeline" | "list" | "customers"
  >("pipeline");
  const [groupBy, setGroupBy] = useState<"stage" | "owner">("stage");
  const [onlyMyDeals, setOnlyMyDeals] = useState(false);
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<LeadStage | "all">("all");
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);

  // Modals
  const [newLeadOpen, setNewLeadOpen] = useState(false);
  const [customerModalMode, setCustomerModalMode] = useState<
    "create" | "edit" | null
  >(null);
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(
    null
  );
  const [confirmDeleteCustomer, setConfirmDeleteCustomer] =
    useState<CustomerDTO | null>(null);

  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [editingLead, setEditingLead] = useState(false);
  const [confirmDeleteLead, setConfirmDeleteLead] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // New Lead Form
  const [leadForm, setLeadForm] = useState({
    title: "",
    companyName: "",
    contactName: "",
    contactEmail: "",
    contactPhone: "",
    estimatedValue: "0.00",
    priority: 1,
    stage: "new" as LeadStage,
    assignedToId: currentUser.id,
  });

  // Edit Lead Form
  const [editLeadForm, setEditLeadForm] = useState({
    title: "",
    companyName: "",
    contactName: "",
    contactEmail: "",
    contactPhone: "",
    estimatedValue: "0.00",
    priority: 1,
    assignedToId: currentUser.id,
  });

  // Customer Form
  const [customerForm, setCustomerForm] = useState({
    name: "",
    companyName: "",
    email: "",
    phone: "",
    address: "",
  });

  const [noteText, setNoteText] = useState("");

  const canManage =
    currentUser.role === "admin" || currentUser.role === "sales";

  const selectedLead = useMemo(
    () => leads.find((l) => l.id === selectedLeadId) ?? null,
    [leads, selectedLeadId]
  );

  const filteredLeads = useMemo(() => {
    const query = search.trim().toLowerCase();
    return leads.filter((lead) => {
      if (onlyMyDeals && lead.assignedToId !== currentUser.id) return false;
      if (stageFilter !== "all" && lead.stage !== stageFilter) return false;
      if (!query) return true;
      return (
        lead.title.toLowerCase().includes(query) ||
        lead.companyName.toLowerCase().includes(query) ||
        lead.contactName.toLowerCase().includes(query) ||
        lead.contactEmail.toLowerCase().includes(query) ||
        lead.assignedToName.toLowerCase().includes(query)
      );
    });
  }, [leads, onlyMyDeals, currentUser.id, search, stageFilter]);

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

  const totalPipelineValue = useMemo(
    () =>
      filteredLeads
        .filter((l) => l.stage !== "lost")
        .reduce((sum, l) => sum + l.estimatedValueCents, 0),
    [filteredLeads]
  );

  const ownerColumns = useMemo(() => {
    const map = new Map<
      string,
      { id: string; label: string; leads: LeadDTO[] }
    >();
    for (const emp of employees.filter((e) => e.isActive)) {
      map.set(emp.id, { id: emp.id, label: emp.name, leads: [] });
    }
    for (const lead of filteredLeads) {
      const existing = map.get(lead.assignedToId);
      if (existing) {
        existing.leads.push(lead);
      } else {
        map.set(lead.assignedToId || "unassigned", {
          id: lead.assignedToId || "unassigned",
          label: lead.assignedToName || "Unassigned",
          leads: [lead],
        });
      }
    }
    return Array.from(map.values()).filter(
      (col) => col.leads.length > 0 || col.id === currentUser.id
    );
  }, [employees, filteredLeads, currentUser.id]);

  const openNewLeadInStage = (stage: LeadStage = "new") => {
    setLeadForm({
      title: "",
      companyName: "",
      contactName: "",
      contactEmail: "",
      contactPhone: "",
      estimatedValue: "0.00",
      priority: 1,
      stage: stage === "won" ? "proposal" : stage,
      assignedToId: currentUser.id,
    });
    setNewLeadOpen(true);
  };

  const openLeadDetail = (lead: LeadDTO) => {
    setSelectedLeadId(lead.id);
    setEditingLead(false);
    setConfirmDeleteLead(false);
    setNoteText("");
    setEditLeadForm({
      title: lead.title,
      companyName: lead.companyName,
      contactName: lead.contactName,
      contactEmail: lead.contactEmail,
      contactPhone: lead.contactPhone,
      estimatedValue: centsToDollarsInput(lead.estimatedValueCents),
      priority: lead.priority ?? 1,
      assignedToId: lead.assignedToId || currentUser.id,
    });
  };

  const openCreateCustomerModal = () => {
    setCustomerForm({
      name: "",
      companyName: "",
      email: "",
      phone: "",
      address: "",
    });
    setEditingCustomerId(null);
    setCustomerModalMode("create");
  };

  const openEditCustomerModal = (customer: CustomerDTO) => {
    setCustomerForm({
      name: customer.name,
      companyName: customer.companyName,
      email: customer.email,
      phone: customer.phone,
      address: customer.address,
    });
    setEditingCustomerId(customer.id);
    setCustomerModalMode("edit");
  };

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
      toast.success(`Deal won! Created customer "${customer.companyName}".`);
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
      router.refresh();
    } catch {
      toast.error("Network error while updating stage.");
    }
  };

  const handlePriorityChange = async (lead: LeadDTO, nextPriority: number) => {
    if (!canManage) return;
    const value = lead.priority === nextPriority ? nextPriority - 1 : nextPriority;
    try {
      const res = await fetch(`/api/crm/leads/${lead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priority: Math.max(0, Math.min(3, value)) }),
      });
      const data = (await res.json()) as { lead?: LeadDTO; error?: string };
      if (!res.ok || !data.lead) {
        toast.error(data.error ?? "Failed to update priority.");
        return;
      }
      setLeads((prev) =>
        prev.map((l) => (l.id === data.lead!.id ? data.lead! : l))
      );
    } catch {
      toast.error("Network error while updating priority.");
    }
  };

  const handleOwnerReassign = async (leadId: string, assignedToId: string) => {
    if (!canManage || assignedToId === "unassigned") return;
    try {
      const res = await fetch(`/api/crm/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignedToId }),
      });
      const data = (await res.json()) as { lead?: LeadDTO; error?: string };
      if (!res.ok || !data.lead) {
        toast.error(data.error ?? "Failed to reassign opportunity.");
        return;
      }
      setLeads((prev) =>
        prev.map((l) => (l.id === data.lead!.id ? data.lead! : l))
      );
      toast.success(`Assigned to ${data.lead.assignedToName}.`);
      router.refresh();
    } catch {
      toast.error("Network error while reassigning opportunity.");
    }
  };

  const handleSaveLeadDetails = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedLead) return;

    setSubmitting(true);
    try {
      const res = await fetch(`/api/crm/leads/${selectedLead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editLeadForm.title,
          companyName: editLeadForm.companyName,
          contactName: editLeadForm.contactName,
          contactEmail: editLeadForm.contactEmail,
          contactPhone: editLeadForm.contactPhone,
          estimatedValueCents: dollarsToCents(editLeadForm.estimatedValue),
          priority: editLeadForm.priority,
          assignedToId: editLeadForm.assignedToId,
        }),
      });

      const data = (await res.json()) as { lead?: LeadDTO; error?: string };
      if (!res.ok || !data.lead) {
        toast.error(data.error ?? "Failed to update opportunity.");
        return;
      }

      setLeads((prev) =>
        prev.map((l) => (l.id === data.lead!.id ? data.lead! : l))
      );
      setEditingLead(false);
      toast.success("Opportunity updated.");
      router.refresh();
    } catch {
      toast.error("Network error while saving opportunity.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteLead = async () => {
    if (!selectedLead) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/crm/leads/${selectedLead.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete opportunity.");
        return;
      }
      setLeads((prev) => prev.filter((l) => l.id !== selectedLead.id));
      toast.success(`Deleted "${selectedLead.title}".`);
      setSelectedLeadId(null);
      router.refresh();
    } catch {
      toast.error("Network error while deleting opportunity.");
    } finally {
      setSubmitting(false);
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
      router.refresh();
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
          priority: leadForm.priority,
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
      setNewLeadOpen(false);
      router.refresh();
    } catch {
      toast.error("Network error while creating lead.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveCustomer = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      if (customerModalMode === "create") {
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
        setCustomerModalMode(null);
        router.refresh();
      } else if (customerModalMode === "edit" && editingCustomerId) {
        const res = await fetch(`/api/crm/customers/${editingCustomerId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(customerForm),
        });

        const data = (await res.json()) as {
          customer?: CustomerDTO;
          error?: string;
        };
        if (!res.ok || !data.customer) {
          toast.error(data.error ?? "Failed to update customer.");
          return;
        }

        setCustomers((prev) =>
          prev.map((c) => (c.id === data.customer!.id ? data.customer! : c))
        );
        toast.success(`Updated "${data.customer.companyName}".`);
        setCustomerModalMode(null);
        router.refresh();
      }
    } catch {
      toast.error("Network error while saving customer.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCustomer = async () => {
    if (!confirmDeleteCustomer) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/crm/customers/${confirmDeleteCustomer.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete customer.");
        return;
      }
      setCustomers((prev) =>
        prev.filter((c) => c.id !== confirmDeleteCustomer.id)
      );
      toast.success(`Deleted "${confirmDeleteCustomer.companyName}".`);
      setConfirmDeleteCustomer(null);
      router.refresh();
    } catch {
      toast.error("Network error while deleting customer.");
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
      router.refresh();
    } catch {
      toast.error("Network error while adding note.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    if (!selectedLead) return;
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/crm/leads/${selectedLead.id}/notes/${noteId}`,
        { method: "DELETE" }
      );
      const data = (await res.json()) as { lead?: LeadDTO; error?: string };
      if (!res.ok || !data.lead) {
        toast.error(data.error ?? "Failed to delete note.");
        return;
      }
      setLeads((prev) =>
        prev.map((l) => (l.id === data.lead!.id ? data.lead! : l))
      );
      toast.success("Note deleted.");
      router.refresh();
    } catch {
      toast.error("Network error while deleting note.");
    } finally {
      setSubmitting(false);
    }
  };

  const renderLeadCard = (lead: LeadDTO) => (
    <div
      key={lead.id}
      draggable={canManage}
      onDragStart={() => setDraggedLeadId(lead.id)}
      onDragEnd={() => {
        setDraggedLeadId(null);
        setDragOverColumn(null);
      }}
      className={`group rounded-lg border border-slate-200/90 bg-white p-3.5 shadow-2xs transition-all hover:border-[#714B67]/35 hover:shadow-sm ${
        canManage ? "cursor-grab active:cursor-grabbing" : ""
      } ${draggedLeadId === lead.id ? "opacity-50" : ""}`}
    >
      {/* Title + Revenue */}
      <button
        type="button"
        onClick={() => openLeadDetail(lead)}
        className="w-full text-left"
      >
        <p className="text-sm font-semibold leading-snug text-slate-900 group-hover:text-[#714B67]">
          {lead.title}
        </p>
        <p className="mt-1 text-xs font-semibold text-slate-700">
          {formatCurrency(lead.estimatedValueCents)}
        </p>
        <p className="mt-0.5 truncate text-xs text-slate-500">
          {lead.companyName}
        </p>
      </button>

      {/* Tags */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {groupBy === "owner" && (
          <span
            className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium ${
              STAGE_BADGE_STYLES[lead.stage]
            }`}
          >
            {LEAD_STAGE_LABELS[lead.stage]}
          </span>
        )}
        {lead.convertedCustomerName ? (
          <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
            <CheckCircle2 className="h-3 w-3" />
            Customer
          </span>
        ) : (
          <span className="inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
            {lead.contactName}
          </span>
        )}
      </div>

      {/* Bottom Row: Priority Stars, Activity Clock/Notes, Assignee Avatar */}
      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
        <div className="flex items-center gap-2.5">
          <div
            className="flex items-center gap-0.5"
            aria-label="Opportunity priority"
          >
            {[1, 2, 3].map((star) => (
              <button
                key={star}
                type="button"
                disabled={!canManage}
                onClick={() => void handlePriorityChange(lead, star)}
                title={`Priority ${star}/3`}
                className="disabled:cursor-default"
              >
                <Star
                  className={`h-3.5 w-3.5 transition-colors ${
                    star <= (lead.priority ?? 1)
                      ? "fill-amber-400 text-amber-400"
                      : "text-slate-300 hover:text-amber-300"
                  }`}
                />
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => openLeadDetail(lead)}
            title="View activity notes"
            className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-[#714B67]"
          >
            {lead.notes.length > 0 ? (
              <MessageSquare className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Clock className="h-3.5 w-3.5" />
            )}
            <span>{lead.notes.length}</span>
          </button>
        </div>

        <div
          title={lead.assignedToName}
          className="flex h-6 w-6 items-center justify-center rounded-md bg-[#714B67] text-[10px] font-semibold text-white"
        >
          {getInitials(lead.assignedToName)}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Odoo Top Module Sub-Navigation Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="mr-3 flex items-center gap-2 pr-3 border-r border-slate-200">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-teal-500/15 text-teal-700">
              <Handshake className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold text-slate-900">CRM</span>
          </div>

          <button
            type="button"
            onClick={() => setActiveView("pipeline")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeView === "pipeline"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            Pipeline
          </button>

          <button
            type="button"
            onClick={() => setActiveView("list")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeView === "list"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            Opportunities ({leads.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveView("customers")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeView === "customers"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            Customers ({customers.length})
          </button>

          <Link
            href="/sales"
            className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            Sales Orders
          </Link>
        </div>

        <div className="hidden text-xs text-slate-500 sm:block">
          Expected Pipeline:{" "}
          <strong className="text-slate-900">
            {formatCurrency(totalPipelineValue)}
          </strong>
        </div>
      </div>

      {!canManage && (
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
          <Shield className="h-4 w-4 shrink-0 text-slate-400" />
          <span>
            Read-only CRM view ({ROLE_LABELS[currentUser.role]}). Only
            Administrators and Sales staff can create or update leads and
            customers.
          </span>
        </div>
      )}

      {/* Odoo Control Panel Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs lg:flex-row lg:items-center lg:justify-between">
        {/* Left: Primary New Action + Title */}
        <div className="flex items-center gap-3">
          {canManage &&
            (activeView === "customers" ? (
              <button
                type="button"
                onClick={openCreateCustomerModal}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#714B67] px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#5E3D55]"
              >
                <Plus className="h-4 w-4" />
                <span>New Customer</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openNewLeadInStage("new")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#714B67] px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#5E3D55]"
              >
                <Plus className="h-4 w-4" />
                <span>New Opportunity</span>
              </button>
            ))}

          <div>
            <p className="text-sm font-semibold text-slate-900">
              {activeView === "customers"
                ? "Customers"
                : activeView === "list"
                  ? "Opportunities"
                  : "Pipeline"}
            </p>
            <p className="text-[11px] text-slate-500">
              {activeView === "customers"
                ? `${filteredCustomers.length} customer record(s)`
                : `${filteredLeads.length} opportunity record(s)`}
            </p>
          </div>
        </div>

        {/* Center: Unified Odoo Search + Filter Chips */}
        <div className="flex flex-1 flex-wrap items-center gap-2 lg:max-w-xl">
          <div className="flex min-h-9 flex-1 flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 focus-within:border-[#714B67] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#714B67]/20">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />

            {activeView !== "customers" && onlyMyDeals && (
              <span className="inline-flex items-center gap-1 rounded bg-[#714B67] px-2 py-0.5 text-[11px] font-medium text-white">
                <span>My Deals</span>
                <button
                  type="button"
                  onClick={() => setOnlyMyDeals(false)}
                  aria-label="Remove My Deals filter"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            {activeView !== "customers" && stageFilter !== "all" && (
              <span className="inline-flex items-center gap-1 rounded bg-slate-700 px-2 py-0.5 text-[11px] font-medium text-white">
                <span>Stage: {LEAD_STAGE_LABELS[stageFilter]}</span>
                <button
                  type="button"
                  onClick={() => setStageFilter("all")}
                  aria-label="Remove Stage filter"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}

            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeView === "customers"
                  ? "Search customers..."
                  : "Search opportunities, customers, owners..."
              }
              className="min-w-[140px] flex-1 bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          {activeView !== "customers" && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setOnlyMyDeals((prev) => !prev)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                  onlyMyDeals
                    ? "border-[#714B67] bg-[#F5EFF3] text-[#714B67]"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Filter className="h-3.5 w-3.5" />
                <span>My Deals</span>
              </button>

              {activeView === "pipeline" && (
                <button
                  type="button"
                  onClick={() =>
                    setGroupBy((prev) =>
                      prev === "stage" ? "owner" : "stage"
                    )
                  }
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                    groupBy === "owner"
                      ? "border-[#714B67] bg-[#F5EFF3] text-[#714B67]"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>
                    Group: {groupBy === "stage" ? "Stage" : "Salesperson"}
                  </span>
                </button>
              )}

              {activeView === "list" && (
                <select
                  value={stageFilter}
                  onChange={(e) =>
                    setStageFilter(e.target.value as LeadStage | "all")
                  }
                  aria-label="Filter stage"
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#714B67] focus:outline-none"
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
          )}
        </div>

        {/* Right: View Switcher Icons */}
        <div className="inline-flex self-start rounded-lg border border-slate-200 bg-slate-50 p-1 lg:self-auto">
          <button
            type="button"
            onClick={() => setActiveView("pipeline")}
            title="Kanban Pipeline"
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
              activeView === "pipeline"
                ? "bg-white text-[#714B67] shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Columns3 className="h-4 w-4" />
            <span className="hidden sm:inline">Kanban</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveView("list")}
            title="List View"
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
              activeView === "list"
                ? "bg-white text-[#714B67] shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <List className="h-4 w-4" />
            <span className="hidden sm:inline">List</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveView("customers")}
            title="Customers"
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
              activeView === "customers"
                ? "bg-white text-[#714B67] shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Building2 className="h-4 w-4" />
            <span className="hidden sm:inline">Customers</span>
          </button>
        </div>
      </div>

      {/* View 1: Odoo Kanban Pipeline (Group by Stage OR Salesperson) */}
      {activeView === "pipeline" && groupBy === "stage" && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {LEAD_STAGES.map((stage) => {
            const stageLeads = filteredLeads.filter((l) => l.stage === stage);
            const stageTotal = stageLeads.reduce(
              (sum, l) => sum + l.estimatedValueCents,
              0
            );
            const sharePercent =
              totalPipelineValue > 0 && stage !== "lost"
                ? Math.min(
                    100,
                    Math.max(
                      stageLeads.length > 0 ? 15 : 0,
                      Math.round((stageTotal / totalPipelineValue) * 100)
                    )
                  )
                : stageLeads.length > 0
                  ? 35
                  : 0;

            return (
              <div
                key={stage}
                onDragOver={(e) => {
                  if (canManage) {
                    e.preventDefault();
                    setDragOverColumn(stage);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverColumn === stage) setDragOverColumn(null);
                }}
                onDrop={() => {
                  setDragOverColumn(null);
                  if (canManage && draggedLeadId) {
                    const dropped = leads.find((l) => l.id === draggedLeadId);
                    if (dropped && dropped.stage !== stage) {
                      void handleStageChange(dropped.id, stage);
                    }
                  }
                  setDraggedLeadId(null);
                }}
                className={`flex min-h-[420px] flex-col rounded-xl border border-slate-200/90 bg-slate-100/70 p-3 transition-all ${
                  dragOverColumn === stage
                    ? "ring-2 ring-[#714B67]/50 bg-[#F5EFF3]/40"
                    : ""
                }`}
              >
                {/* Odoo Stage Header + Quick Add + Segmented Bar */}
                <div className="mb-3 space-y-2 px-0.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {LEAD_STAGE_LABELS[stage]}
                      </h3>
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-[11px] font-semibold text-slate-600 shadow-2xs">
                        {stageLeads.length}
                      </span>
                    </div>

                    {canManage && stage !== "won" && (
                      <button
                        type="button"
                        onClick={() => openNewLeadInStage(stage)}
                        title={`Add deal in ${LEAD_STAGE_LABELS[stage]}`}
                        className="rounded p-1 text-slate-400 transition-colors hover:bg-white hover:text-[#714B67]"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {/* Odoo Segmented Progress Bar + Total */}
                  <div className="flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200/80">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${STAGE_PROGRESS_COLORS[stage]}`}
                        style={{ width: `${sharePercent}%` }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-slate-700">
                      {formatCurrency(stageTotal)}
                    </span>
                  </div>
                </div>

                {/* Cards */}
                <div className="flex-1 space-y-2.5">
                  {stageLeads.length === 0 ? (
                    <div className="flex h-28 items-center justify-center rounded-lg border border-dashed border-slate-300/80 px-3 text-center text-xs text-slate-400">
                      Drop deal here
                    </div>
                  ) : (
                    stageLeads.map(renderLeadCard)
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* View 1B: Kanban Grouped by Salesperson */}
      {activeView === "pipeline" && groupBy === "owner" && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {ownerColumns.map((col) => {
            const colTotal = col.leads.reduce(
              (sum, l) => sum + l.estimatedValueCents,
              0
            );

            return (
              <div
                key={col.id}
                onDragOver={(e) => {
                  if (canManage) {
                    e.preventDefault();
                    setDragOverColumn(col.id);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverColumn === col.id) setDragOverColumn(null);
                }}
                onDrop={() => {
                  setDragOverColumn(null);
                  if (canManage && draggedLeadId) {
                    const dropped = leads.find((l) => l.id === draggedLeadId);
                    if (dropped && dropped.assignedToId !== col.id) {
                      void handleOwnerReassign(dropped.id, col.id);
                    }
                  }
                  setDraggedLeadId(null);
                }}
                className={`flex min-h-[400px] flex-col rounded-xl border border-slate-200/90 bg-slate-100/70 p-3 transition-all ${
                  dragOverColumn === col.id
                    ? "ring-2 ring-[#714B67]/50 bg-[#F5EFF3]/40"
                    : ""
                }`}
              >
                <div className="mb-3 flex items-center justify-between px-0.5">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {col.label}
                    </h3>
                    <p className="text-xs font-semibold text-slate-500">
                      {formatCurrency(colTotal)}
                    </p>
                  </div>
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-[11px] font-semibold text-slate-600 shadow-2xs">
                    {col.leads.length}
                  </span>
                </div>

                <div className="flex-1 space-y-2.5">
                  {col.leads.length === 0 ? (
                    <div className="flex h-28 items-center justify-center rounded-lg border border-dashed border-slate-300/80 px-3 text-center text-xs text-slate-400">
                      No assigned deals
                    </div>
                  ) : (
                    col.leads.map(renderLeadCard)
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* View 2: Opportunities List */}
      {activeView === "list" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Opportunity</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3 text-right">Expected Revenue</th>
                  <th className="px-4 py-3">Salesperson</th>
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
                          onClick={() => openLeadDetail(lead)}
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
                  <th className="px-4 py-3 text-right">Actions</th>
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
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/sales?customerId=${customer.id}`}
                            className="inline-flex items-center rounded-lg border border-[#714B67]/25 bg-[#F5EFF3] px-2.5 py-1.5 text-xs font-medium text-[#714B67] hover:bg-[#ebd9e6]"
                          >
                            New Quote
                          </Link>

                          {canManage && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditCustomerModal(customer)}
                                title="Edit customer"
                                className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDeleteCustomer(customer)
                                }
                                title="Delete customer"
                                className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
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
                  placeholder="Office Design Project - 10 Chairs"
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Company / Customer
                  </label>
                  <input
                    type="text"
                    required
                    value={leadForm.companyName}
                    onChange={(e) =>
                      setLeadForm((p) => ({ ...p, companyName: e.target.value }))
                    }
                    placeholder="TechStart Co."
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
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
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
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
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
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
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Expected Revenue ($)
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
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Stage
                  </label>
                  <select
                    value={leadForm.stage}
                    onChange={(e) =>
                      setLeadForm((p) => ({
                        ...p,
                        stage: e.target.value as LeadStage,
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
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
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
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
                  className="h-9 rounded-lg bg-[#714B67] px-4 text-sm font-medium text-white shadow-xs hover:bg-[#5E3D55] disabled:opacity-60"
                >
                  {submitting ? "Creating..." : "Create Opportunity"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create / Edit Customer */}
      {customerModalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                {customerModalMode === "create"
                  ? "Add Customer"
                  : "Edit Customer"}
              </h2>
              <button
                type="button"
                onClick={() => !submitting && setCustomerModalMode(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomer} className="space-y-4 p-6">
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
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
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
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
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
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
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
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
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
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => !submitting && setCustomerModalMode(null)}
                  className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 rounded-lg bg-[#714B67] px-4 text-sm font-medium text-white shadow-xs hover:bg-[#5E3D55] disabled:opacity-60"
                >
                  {submitting
                    ? "Saving..."
                    : customerModalMode === "create"
                      ? "Save Customer"
                      : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Delete Customer Confirm */}
      {confirmDeleteCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              Delete Customer?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Delete <strong>{confirmDeleteCustomer.companyName}</strong>?
              Customers linked to CRM deals, sales orders, or invoices cannot be
              deleted.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmDeleteCustomer(null)}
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

      {/* Modal: Lead Detail, Edit & Notes */}
      {selectedLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="flex max-h-[92vh] w-full max-w-xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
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
              <div className="flex items-center gap-1.5">
                {canManage && (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditingLead((prev) => !prev)}
                      title="Edit opportunity"
                      className={`rounded-lg p-1.5 transition-colors ${
                        editingLead
                          ? "bg-[#F5EFF3] text-[#714B67]"
                          : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      }`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteLead((prev) => !prev)}
                      title="Delete opportunity"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedLeadId(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              {confirmDeleteLead && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
                  <span>
                    Permanently delete this opportunity? (Blocked if linked to a
                    Sales Order.)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteLead(false)}
                      className="rounded-lg border border-rose-200 bg-white px-3 py-1 font-medium text-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleDeleteLead()}
                      className="rounded-lg bg-rose-600 px-3 py-1 font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                      Confirm Delete
                    </button>
                  </div>
                </div>
              )}

              {editingLead ? (
                <form
                  onSubmit={handleSaveLeadDetails}
                  className="space-y-3 rounded-xl border border-[#714B67]/25 bg-[#F5EFF3]/30 p-4"
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1 sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-700">
                        Title
                      </label>
                      <input
                        type="text"
                        required
                        value={editLeadForm.title}
                        onChange={(e) =>
                          setEditLeadForm((p) => ({
                            ...p,
                            title: e.target.value,
                          }))
                        }
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700">
                        Company
                      </label>
                      <input
                        type="text"
                        required
                        value={editLeadForm.companyName}
                        onChange={(e) =>
                          setEditLeadForm((p) => ({
                            ...p,
                            companyName: e.target.value,
                          }))
                        }
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700">
                        Expected Revenue ($)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={editLeadForm.estimatedValue}
                        onChange={(e) =>
                          setEditLeadForm((p) => ({
                            ...p,
                            estimatedValue: e.target.value,
                          }))
                        }
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700">
                        Contact Name
                      </label>
                      <input
                        type="text"
                        required
                        value={editLeadForm.contactName}
                        onChange={(e) =>
                          setEditLeadForm((p) => ({
                            ...p,
                            contactName: e.target.value,
                          }))
                        }
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700">
                        Contact Email
                      </label>
                      <input
                        type="email"
                        required
                        value={editLeadForm.contactEmail}
                        onChange={(e) =>
                          setEditLeadForm((p) => ({
                            ...p,
                            contactEmail: e.target.value,
                          }))
                        }
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700">
                        Phone
                      </label>
                      <input
                        type="text"
                        value={editLeadForm.contactPhone}
                        onChange={(e) =>
                          setEditLeadForm((p) => ({
                            ...p,
                            contactPhone: e.target.value,
                          }))
                        }
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700">
                        Salesperson
                      </label>
                      <select
                        value={editLeadForm.assignedToId}
                        onChange={(e) =>
                          setEditLeadForm((p) => ({
                            ...p,
                            assignedToId: e.target.value,
                          }))
                        }
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:outline-none"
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

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditingLead(false)}
                      className="h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="h-8 rounded-lg bg-[#714B67] px-3.5 text-xs font-medium text-white hover:bg-[#5E3D55] disabled:opacity-50"
                    >
                      Save Details
                    </button>
                  </div>
                </form>
              ) : (
                <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-2">
                  <div>
                    <span className="font-medium text-slate-500">Contact</span>
                    <p className="mt-0.5 font-semibold text-slate-900">
                      {selectedLead.contactName}
                    </p>
                    <p className="text-slate-600">
                      {selectedLead.contactEmail}
                    </p>
                    {selectedLead.contactPhone && (
                      <p className="text-slate-600">
                        {selectedLead.contactPhone}
                      </p>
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
              )}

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
                      className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 focus:border-[#714B67] focus:outline-none"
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
                      className="inline-flex h-8 items-center rounded-lg bg-[#714B67] px-3 text-xs font-medium text-white hover:bg-[#5E3D55]"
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
                      className="h-9 flex-1 rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={submitting || !noteText.trim()}
                      className="h-9 rounded-lg bg-[#714B67] px-4 text-xs font-medium text-white hover:bg-[#5E3D55] disabled:opacity-50"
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
                            {note.authorName} &middot;{" "}
                            <span className="font-normal text-slate-400">
                              {new Date(note.createdAt).toLocaleString()}
                            </span>
                          </span>
                          {canManage && (
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => void handleDeleteNote(note.id)}
                              title="Delete note"
                              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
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
