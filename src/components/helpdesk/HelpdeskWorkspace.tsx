"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Handshake,
  Kanban,
  LifeBuoy,
  List,
  MessageSquare,
  Plus,
  Search,
  Send,
  Shield,
  ShoppingCart,
  Trash2,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { CustomerDTO } from "@/modules/crm/crm.types";
import {
  ROLE_LABELS,
  type EmployeeDTO,
  type WorkspaceUser,
} from "@/modules/employees/employee.types";
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_PRIORITY_LABELS,
  TICKET_STAGE_LABELS,
  TICKET_STAGES,
  type SupportTicketDTO,
  type TicketCategory,
  type TicketPriority,
  type TicketStage,
} from "@/modules/helpdesk/helpdesk.types";
import type { SalesOrderDTO } from "@/modules/sales/sales.types";

interface HelpdeskWorkspaceProps {
  currentUser: WorkspaceUser;
  initialTickets: SupportTicketDTO[];
  customers: CustomerDTO[];
  salesOrders: SalesOrderDTO[];
  employees: EmployeeDTO[];
}

const STAGE_STYLES: Record<TicketStage, string> = {
  new: "border-slate-200 bg-slate-100 text-slate-700",
  in_progress: "border-[#714B67]/25 bg-[#F5EFF3] text-[#714B67]",
  waiting: "border-amber-200 bg-amber-50 text-amber-800",
  resolved: "border-emerald-200 bg-emerald-50 text-emerald-700",
};

const PRIORITY_STYLES: Record<TicketPriority, string> = {
  low: "bg-slate-100 text-slate-600",
  medium: "bg-sky-50 text-sky-700",
  high: "bg-amber-100 text-amber-800",
  urgent: "bg-rose-100 text-rose-700",
};

const SHORT_DATETIME = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "-" : SHORT_DATETIME.format(d);
}

export function HelpdeskWorkspace({
  currentUser,
  initialTickets,
  customers,
  salesOrders,
  employees,
}: HelpdeskWorkspaceProps) {
  const router = useRouter();
  const canOperate = !currentUser.isGuest;
  const canDelete =
    currentUser.role === "admin" || currentUser.role === "sales";

  const [tickets, setTickets] = useState<SupportTicketDTO[]>(initialTickets);
  const [view, setView] = useState<"kanban" | "list">("kanban");
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | "all">(
    "all"
  );
  const [categoryFilter, setCategoryFilter] = useState<TicketCategory | "all">(
    "all"
  );
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Comment box
  const [commentText, setCommentText] = useState("");

  // Create modal
  const [modalOpen, setModalOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TicketPriority>("medium");
  const [category, setCategory] = useState<TicketCategory>("General");
  const [customerId, setCustomerId] = useState("");
  const [salesOrderId, setSalesOrderId] = useState("");
  const [assigneeId, setAssigneeId] = useState(currentUser.id);

  const stats = useMemo(() => {
    const open = tickets.filter((t) => t.stage !== "resolved");
    const highUrgent = open.filter(
      (t) => t.priority === "high" || t.priority === "urgent"
    );
    const overdue = open.filter((t) => t.isSlaOverdue);
    const resolved = tickets.filter((t) => t.stage === "resolved");
    return {
      openCount: open.length,
      highUrgentCount: highUrgent.length,
      overdueCount: overdue.length,
      resolvedCount: resolved.length,
    };
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (priorityFilter !== "all" && t.priority !== priorityFilter)
        return false;
      if (categoryFilter !== "all" && t.category !== categoryFilter)
        return false;
      if (assigneeFilter === "mine" && t.assigneeId !== currentUser.id)
        return false;
      if (assigneeFilter === "unassigned" && t.assigneeId !== null)
        return false;
      if (!q) return true;
      return (
        t.ticketNumber.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.customerCompany.toLowerCase().includes(q) ||
        t.customerName.toLowerCase().includes(q)
      );
    });
  }, [
    tickets,
    search,
    priorityFilter,
    categoryFilter,
    assigneeFilter,
    currentUser.id,
  ]);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedId) ?? null,
    [tickets, selectedId]
  );

  const selectableOrders = useMemo(() => {
    if (!customerId) return salesOrders;
    return salesOrders.filter((o) => o.customerId === customerId);
  }, [salesOrders, customerId]);

  async function handleCreateTicket(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/helpdesk/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: subject.trim(),
          description: description.trim(),
          priority,
          category,
          customerId: customerId || null,
          salesOrderId: salesOrderId || null,
          assigneeId: assigneeId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to create ticket.");
        return;
      }

      const created: SupportTicketDTO = data.ticket;
      setTickets((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setModalOpen(false);
      setSubject("");
      setDescription("");
      setCustomerId("");
      setSalesOrderId("");
      toast.success(`Ticket ${created.ticketNumber} created.`);
      router.refresh();
    } catch {
      toast.error("Network error while creating ticket.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateTicket(
    id: string,
    patch: Partial<{
      stage: TicketStage;
      priority: TicketPriority;
      assigneeId: string | null;
    }>
  ) {
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/helpdesk/tickets/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to update ticket.");
        return;
      }
      const updated: SupportTicketDTO = data.ticket;
      setTickets((prev) =>
        prev.map((t) => (t.id === updated.id ? updated : t))
      );
      if (patch.stage) {
        toast.success(
          `${updated.ticketNumber} moved to ${TICKET_STAGE_LABELS[updated.stage]}.`
        );
      }
      router.refresh();
    } catch {
      toast.error("Network error updating ticket.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddComment(e: FormEvent) {
    e.preventDefault();
    if (!selectedTicket || !commentText.trim() || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/helpdesk/tickets/${selectedTicket.id}/comments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: commentText.trim() }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to post comment.");
        return;
      }
      const updated: SupportTicketDTO = data.ticket;
      setTickets((prev) =>
        prev.map((t) => (t.id === updated.id ? updated : t))
      );
      setCommentText("");
      router.refresh();
    } catch {
      toast.error("Network error posting comment.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteTicket(id: string) {
    if (!canDelete || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/helpdesk/tickets/${id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to delete ticket.");
        return;
      }
      setTickets((prev) => prev.filter((t) => t.id !== id));
      if (selectedId === id) setSelectedId(null);
      toast.success("Support ticket deleted.");
      router.refresh();
    } catch {
      toast.error("Network error deleting ticket.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bf-card px-5 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="bf-icon-badge">
              <LifeBuoy className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-semibold tracking-tight text-slate-900">
                  Helpdesk
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#714B67]/15 bg-[#F7F1F5] px-2.5 py-0.5 text-xs font-medium text-[#714B67]">
                  <Shield className="h-3 w-3" />
                  {ROLE_LABELS[currentUser.role]}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Track SLA tickets, assign agents, and resolve customer issues linked to Sales & CRM.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/crm"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#714B67]/30 hover:bg-[#F7F1F5]/50 hover:text-[#714B67]"
            >
              <Handshake className="h-3.5 w-3.5 text-[#714B67]" />
              Customers
            </Link>
            <Link
              href="/sales"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#714B67]/30 hover:bg-[#F7F1F5]/50 hover:text-[#714B67]"
            >
              <ShoppingCart className="h-3.5 w-3.5 text-[#714B67]" />
              Sales Orders
            </Link>
            <Link
              href="/employees"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:border-[#714B67]/30 hover:bg-[#F7F1F5]/50 hover:text-[#714B67]"
            >
              <Users className="h-3.5 w-3.5 text-[#714B67]" />
              Agents
            </Link>
            {canOperate && (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#714B67] px-4 text-xs font-semibold text-white shadow-[0_2px_6px_rgba(113,75,103,0.2)] transition-colors hover:bg-[#5E3C55]"
              >
                <Plus className="h-3.5 w-3.5" />
                New Ticket
              </button>
            )}
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="bf-card bf-card-interactive p-5">
          <p className="text-xs font-medium text-slate-500">Open Tickets</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
            {stats.openCount}
          </p>
        </div>
        <div className="bf-card bf-card-interactive p-5">
          <p className="text-xs font-medium text-slate-500">High & Urgent</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-amber-700">
            {stats.highUrgentCount}
          </p>
        </div>
        <div className="bf-card bf-card-interactive p-5">
          <p className="text-xs font-medium text-slate-500">SLA Breached</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-rose-600">
            {stats.overdueCount}
          </p>
        </div>
        <div className="bf-card bf-card-interactive p-5">
          <p className="text-xs font-medium text-slate-500">Resolved</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-emerald-700">
            {stats.resolvedCount}
          </p>
        </div>
      </div>

      {/* Filter & View Bar */}
      <div className="bf-card flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative max-w-xs flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search TKT #, subject, customer..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm focus:border-[#714B67] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as TicketPriority | "all")
            }
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="all">All Priorities</option>
            {TICKET_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {TICKET_PRIORITY_LABELS[p]}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as TicketCategory | "all")
            }
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="all">All Categories</option>
            {TICKET_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="all">All Agents</option>
            <option value="mine">Assigned to Me</option>
            <option value="unassigned">Unassigned</option>
          </select>

          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setView("kanban")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                view === "kanban"
                  ? "bg-white text-[#714B67] shadow-sm"
                  : "text-slate-600"
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              Kanban
            </button>
            <button
              type="button"
              onClick={() => setView("list")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                view === "list"
                  ? "bg-white text-[#714B67] shadow-sm"
                  : "text-slate-600"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
          </div>
        </div>
      </div>

      {/* Kanban Board */}
      {view === "kanban" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {TICKET_STAGES.map((stage) => {
            const colTickets = filteredTickets.filter((t) => t.stage === stage);
            return (
              <div
                key={stage}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggingId) {
                    handleUpdateTicket(draggingId, { stage });
                    setDraggingId(null);
                  }
                }}
                className="flex min-h-[260px] flex-col rounded-2xl border border-slate-200/75 bg-slate-100/55 p-3.5"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
                    {TICKET_STAGE_LABELS[stage]}
                  </span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 shadow-xs">
                    {colTickets.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colTickets.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                      No tickets
                    </div>
                  ) : (
                    colTickets.map((ticket) => (
                      <div
                        key={ticket.id}
                        draggable
                        onDragStart={() => setDraggingId(ticket.id)}
                        onClick={() => setSelectedId(ticket.id)}
                        className={`cursor-pointer rounded-xl border bg-white/95 p-3.5 shadow-[0_2px_8px_rgba(15,23,42,0.03)] transition-all hover:border-[#714B67]/35 hover:shadow-sm ${
                          selectedId === ticket.id
                            ? "border-[#714B67] ring-1 ring-[#714B67]/30"
                            : "border-slate-200/75"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-[#714B67]">
                            {ticket.ticketNumber}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${PRIORITY_STYLES[ticket.priority]}`}
                          >
                            {ticket.priority}
                          </span>
                        </div>

                        <p className="mt-1.5 line-clamp-2 text-xs font-semibold text-slate-900">
                          {ticket.subject}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                          <span>{ticket.category}</span>
                          {ticket.customerCompany && (
                            <span>· {ticket.customerCompany}</span>
                          )}
                        </div>

                        <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px]">
                          <span className="inline-flex items-center gap-1 text-slate-600">
                            <UserCheck className="h-3 w-3 text-slate-400" />
                            {ticket.assigneeName}
                          </span>
                          <div className="flex items-center gap-2">
                            {ticket.isSlaOverdue && (
                              <span
                                className="inline-flex items-center gap-0.5 font-semibold text-rose-600"
                                title="SLA overdue"
                              >
                                <AlertTriangle className="h-3 w-3" />
                                SLA
                              </span>
                            )}
                            {ticket.comments.length > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-slate-400">
                                <MessageSquare className="h-3 w-3" />
                                {ticket.comments.length}
                              </span>
                            )}
                          </div>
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

      {/* List View */}
      {view === "list" && (
        <div className="bf-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200/80 text-left text-xs">
              <thead className="bg-slate-50/60 font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Ticket #</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Assignee</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">SLA Target</th>
                  <th className="px-4 py-3">Stage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTickets.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      No tickets match the current filters.
                    </td>
                  </tr>
                ) : (
                  filteredTickets.map((ticket) => (
                    <tr
                      key={ticket.id}
                      onClick={() => setSelectedId(ticket.id)}
                      className="cursor-pointer hover:bg-slate-50"
                    >
                      <td className="px-4 py-3 font-mono font-semibold text-[#714B67]">
                        {ticket.ticketNumber}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {ticket.subject}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {ticket.customerCompany || ticket.customerName}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {ticket.assigneeName}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${PRIORITY_STYLES[ticket.priority]}`}
                        >
                          {ticket.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            ticket.isSlaOverdue
                              ? "font-semibold text-rose-600"
                              : "text-slate-500"
                          }
                        >
                          {formatDateTime(ticket.slaDueAt)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STAGE_STYLES[ticket.stage]}`}
                        >
                          {TICKET_STAGE_LABELS[ticket.stage]}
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

      {/* Slide-over Ticket Detail Drawer */}
      {selectedTicket && (
        <div className="bf-drawer-backdrop">
          <div className="flex h-full w-full max-w-lg flex-col border-l border-slate-200/75 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#714B67]">
                    {selectedTicket.ticketNumber}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STAGE_STYLES[selectedTicket.stage]}`}
                  >
                    {TICKET_STAGE_LABELS[selectedTicket.stage]}
                  </span>
                  {selectedTicket.isSlaOverdue && (
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                      SLA Breached
                    </span>
                  )}
                </div>
                <h2 className="mt-1 text-base font-bold text-slate-900">
                  {selectedTicket.subject}
                </h2>
              </div>

              <div className="flex items-center gap-1">
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => handleDeleteTicket(selectedTicket.id)}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Delete ticket"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {/* Quick Stage & Controls */}
              <div className="grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500">
                    Stage
                  </label>
                  <select
                    value={selectedTicket.stage}
                    onChange={(e) =>
                      handleUpdateTicket(selectedTicket.id, {
                        stage: e.target.value as TicketStage,
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium"
                  >
                    {TICKET_STAGES.map((s) => (
                      <option key={s} value={s}>
                        {TICKET_STAGE_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500">
                    Priority
                  </label>
                  <select
                    value={selectedTicket.priority}
                    onChange={(e) =>
                      handleUpdateTicket(selectedTicket.id, {
                        priority: e.target.value as TicketPriority,
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium"
                  >
                    {TICKET_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {TICKET_PRIORITY_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500">
                    Assignee
                  </label>
                  <select
                    value={selectedTicket.assigneeId ?? ""}
                    onChange={(e) =>
                      handleUpdateTicket(selectedTicket.id, {
                        assigneeId: e.target.value || null,
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium"
                  >
                    <option value="">Unassigned</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Linked Records & SLA */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-slate-200 p-2.5">
                  <span className="text-[11px] text-slate-500">Customer</span>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {selectedTicket.customerCompany ||
                      selectedTicket.customerName}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-2.5">
                  <span className="text-[11px] text-slate-500">
                    Linked Order
                  </span>
                  <p className="mt-0.5 font-mono font-semibold text-[#714B67]">
                    {selectedTicket.salesOrderNumber ?? "None"}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-2.5">
                  <span className="text-[11px] text-slate-500">Category</span>
                  <p className="mt-0.5 font-medium text-slate-900">
                    {selectedTicket.category}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-2.5">
                  <span className="text-[11px] text-slate-500">SLA Target</span>
                  <p className="mt-0.5 inline-flex items-center gap-1 font-medium text-slate-900">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    {formatDateTime(selectedTicket.slaDueAt)}
                  </p>
                </div>
              </div>

              {selectedTicket.description && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs leading-relaxed text-slate-700 whitespace-pre-line">
                  {selectedTicket.description}
                </div>
              )}

              {canOperate && selectedTicket.stage !== "resolved" && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() =>
                    handleUpdateTicket(selectedTicket.id, { stage: "resolved" })
                  }
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Mark as Resolved
                </button>
              )}

              {/* Activity & Comments Thread */}
              <div className="border-t border-slate-200 pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Resolution Notes & Replies ({selectedTicket.comments.length})
                </h3>

                <div className="mt-3 space-y-2.5">
                  {selectedTicket.comments.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-200 py-4 text-center text-xs text-slate-400">
                      No replies logged yet.
                    </p>
                  ) : (
                    selectedTicket.comments.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span className="font-semibold text-slate-800">
                            {c.authorName}
                          </span>
                          <span>{formatDateTime(c.createdAt)}</span>
                        </div>
                        <p className="mt-1 whitespace-pre-line text-slate-700">
                          {c.text}
                        </p>
                      </div>
                    ))
                  )}
                </div>

                {canOperate && (
                  <form onSubmit={handleAddComment} className="mt-3 flex gap-2">
                    <input
                      type="text"
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Add internal note or resolution reply..."
                      className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-[#714B67] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={submitting || !commentText.trim()}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#714B67] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#5E3C55] disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Post
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Ticket Modal */}
      {modalOpen && (
        <div className="bf-modal-backdrop">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200/75 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-slate-900">
                Create Support Ticket
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTicket} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Subject *
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Invoice discrepancy or delayed shipment..."
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as TicketCategory)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                  >
                    {TICKET_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as TicketPriority)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                  >
                    {TICKET_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {TICKET_PRIORITY_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Assignee
                  </label>
                  <select
                    value={assigneeId}
                    onChange={(e) => setAssigneeId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                  >
                    <option value="">Unassigned</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Customer (Optional)
                  </label>
                  <select
                    value={customerId}
                    onChange={(e) => {
                      setCustomerId(e.target.value);
                      setSalesOrderId("");
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                  >
                    <option value="">General / No Customer</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.companyName} ({c.name})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Linked Sales Order (Optional)
                  </label>
                  <select
                    value={salesOrderId}
                    onChange={(e) => setSalesOrderId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                  >
                    <option value="">None</option>
                    {selectableOrders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.orderNumber} — {o.customerCompany}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Issue Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#714B67] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5E3C55] disabled:opacity-50"
                >
                  {submitting ? "Creating..." : "Create Ticket"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
