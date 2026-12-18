"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Calendar,
  CalendarCheck2,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  DollarSign,
  ExternalLink,
  Handshake,
  Mail,
  MessageSquare,
  Pencil,
  Phone,
  PhoneCall,
  RotateCcw,
  Shield,
  ShoppingCart,
  Sparkles,
  Star,
  Trash2,
  User,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  OpportunityFormModal,
  type OpportunityFormValues,
} from "@/components/crm/OpportunityFormModal";
import {
  ScheduleActivityModal,
  type ScheduleActivityFormValues,
} from "@/components/crm/ScheduleActivityModal";
import { formatCurrency } from "@/lib/format";
import {
  CRM_ACTIVITY_TYPE_LABELS,
  LEAD_PRIORITY_LABELS,
  LEAD_STAGE_LABELS,
  LEAD_STAGES,
  type CrmActivityDTO,
  type CrmActivityType,
  type CustomerDTO,
  type LeadDTO,
  type LeadNoteDTO,
  type LeadPriority,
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

interface OpportunityDetailViewProps {
  currentUser: WorkspaceUser;
  initialLead: LeadDTO;
  initialActivities: CrmActivityDTO[];
  employees: EmployeeDTO[];
  customers?: CustomerDTO[];
  serverTodayYmd: string;
  serverNowHm: string;
}

const STAGE_BADGE_STYLES: Record<LeadStage, string> = {
  new: "border-slate-200 bg-slate-100 text-slate-700",
  qualified: "border-sky-200 bg-sky-50 text-sky-700",
  proposal: "border-amber-200 bg-amber-50 text-amber-700",
  won: "border-emerald-200 bg-emerald-50 text-emerald-700",
  lost: "border-rose-200 bg-rose-50 text-rose-700",
};

const PRIORITY_BADGE_STYLES: Record<LeadPriority, string> = {
  0: "bg-slate-100 text-slate-600",
  1: "bg-sky-50 text-sky-700",
  2: "bg-amber-50 text-amber-700",
  3: "bg-rose-50 text-rose-700",
};

const ACTIVITY_TYPE_STYLES: Record<
  CrmActivityType,
  { badge: string; icon: typeof CalendarCheck2 }
> = {
  todo: { badge: "bg-slate-100 text-slate-700", icon: CalendarCheck2 },
  call: { badge: "bg-sky-50 text-sky-700", icon: PhoneCall },
  email: { badge: "bg-violet-50 text-violet-700", icon: Mail },
  meeting: { badge: "bg-amber-50 text-amber-700", icon: Users },
};

function normalizePriority(value: number | undefined): LeadPriority {
  if (value === 0 || value === 1 || value === 2 || value === 3) {
    return value;
  }
  return 1;
}

function isActivityOverdue(
  activity: CrmActivityDTO,
  todayYmd: string,
  nowHm: string
): boolean {
  if (activity.status === "completed") return false;
  if (activity.dueDate < todayYmd) return true;
  if (
    activity.dueDate === todayYmd &&
    activity.dueTime &&
    activity.dueTime < nowHm
  ) {
    return true;
  }
  return false;
}

async function requestLeadDetail(
  leadId: string,
  signal?: AbortSignal
): Promise<{ lead?: LeadDTO; error?: string }> {
  const res = await fetch(`/api/crm/leads/${leadId}`, {
    cache: "no-store",
    signal,
  });
  const data = (await res.json()) as { lead?: LeadDTO; error?: string };
  if (!res.ok || !data.lead) {
    return { error: data.error ?? "Unable to load opportunity details." };
  }
  return { lead: data.lead };
}

async function requestLeadActivities(
  leadId: string,
  signal?: AbortSignal
): Promise<{ activities?: CrmActivityDTO[]; error?: string }> {
  const res = await fetch(`/api/crm/leads/${leadId}/activities`, {
    cache: "no-store",
    signal,
  });
  const data = (await res.json()) as {
    activities?: CrmActivityDTO[];
    error?: string;
  };
  if (!res.ok || !Array.isArray(data.activities)) {
    return { error: data.error ?? "Unable to load scheduled activities." };
  }
  return { activities: data.activities };
}

export function OpportunityDetailView({
  currentUser,
  initialLead,
  initialActivities,
  employees,
  customers = [],
  serverTodayYmd,
  serverNowHm,
}: OpportunityDetailViewProps) {
  const router = useRouter();
  const [lead, setLead] = useState<LeadDTO>(initialLead);
  const [prevInitialLead, setPrevInitialLead] = useState<LeadDTO>(initialLead);
  const [activities, setActivities] =
    useState<CrmActivityDTO[]>(initialActivities);
  const [prevInitialActivities, setPrevInitialActivities] =
    useState<CrmActivityDTO[]>(initialActivities);

  if (initialLead !== prevInitialLead) {
    setPrevInitialLead(initialLead);
    setLead(initialLead);
  }
  if (initialActivities !== prevInitialActivities) {
    setPrevInitialActivities(initialActivities);
    setActivities(initialActivities);
  }

  const [activityFilter, setActivityFilter] = useState<
    "all" | "upcoming" | "overdue" | "completed"
  >("all");
  const [expandedActivityIds, setExpandedActivityIds] = useState<
    Record<string, boolean>
  >({});

  const [editOpen, setEditOpen] = useState(false);
  const [confirmDeleteLead, setConfirmDeleteLead] = useState(false);

  const [activityModal, setActivityModal] = useState<
    | { mode: "create" }
    | { mode: "edit"; activity: CrmActivityDTO }
    | null
  >(null);
  const [activityToDelete, setActivityToDelete] =
    useState<CrmActivityDTO | null>(null);

  const [newNoteText, setNewNoteText] = useState("");
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState("");
  const [noteToDelete, setNoteToDelete] = useState<LeadNoteDTO | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const syncSeqRef = useRef(0);

  const canManage =
    currentUser.role === "admin" || currentUser.role === "sales";

  const refreshFromServer = useCallback(
    async (signal?: AbortSignal) => {
      const seq = ++syncSeqRef.current;
      try {
        const [leadResult, actResult] = await Promise.all([
          requestLeadDetail(initialLead.id, signal),
          requestLeadActivities(initialLead.id, signal),
        ]);
        if (seq !== syncSeqRef.current) return;

        if (leadResult.lead) {
          setLead(leadResult.lead);
        }
        if (actResult.activities) {
          setActivities(actResult.activities);
        }
        if (leadResult.error || actResult.error) {
          setSyncError(leadResult.error ?? actResult.error ?? null);
        } else {
          setSyncError(null);
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (seq === syncSeqRef.current) {
          setSyncError("Unable to sync latest opportunity data from server.");
        }
      }
    },
    [initialLead.id]
  );

  useEffect(() => {
    const controller = new AbortController();
    const seq = ++syncSeqRef.current;

    async function syncOnLoad() {
      try {
        const [leadResult, actResult] = await Promise.all([
          requestLeadDetail(initialLead.id, controller.signal),
          requestLeadActivities(initialLead.id, controller.signal),
        ]);
        if (seq !== syncSeqRef.current) return;
        if (leadResult.lead) setLead(leadResult.lead);
        if (actResult.activities) setActivities(actResult.activities);
        setSyncError(leadResult.error ?? actResult.error ?? null);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (seq === syncSeqRef.current) {
          setSyncError("Unable to sync latest opportunity data from server.");
        }
      }
    }

    void syncOnLoad();
    return () => controller.abort();
  }, [initialLead.id]);

  const overdueActivities = useMemo(
    () =>
      activities.filter((a) =>
        isActivityOverdue(a, serverTodayYmd, serverNowHm)
      ),
    [activities, serverTodayYmd, serverNowHm]
  );

  const upcomingActivities = useMemo(
    () =>
      activities.filter(
        (a) =>
          a.status === "pending" &&
          !isActivityOverdue(a, serverTodayYmd, serverNowHm)
      ),
    [activities, serverTodayYmd, serverNowHm]
  );

  const completedActivities = useMemo(
    () => activities.filter((a) => a.status === "completed"),
    [activities]
  );

  const handleStageChange = async (nextStage: LeadStage) => {
    if (!canManage || nextStage === lead.stage) return;
    const prevLead = lead;
    syncSeqRef.current += 1;
    setLead({ ...lead, stage: nextStage });

    try {
      const res = await fetch(`/api/crm/leads/${lead.id}`, {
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
        setLead(prevLead);
        toast.error(data.error ?? "Failed to update stage.");
        return;
      }

      syncSeqRef.current += 1;
      setLead(data.lead);
      if (nextStage === "won" && data.customer) {
        toast.success(
          data.customerCreated
            ? `Deal won! Created customer "${data.customer.companyName}".`
            : `Deal won! Linked to customer "${data.customer.companyName}".`
        );
      } else {
        toast.success(`Stage moved to ${LEAD_STAGE_LABELS[nextStage]}.`);
      }
      router.refresh();
    } catch {
      setLead(prevLead);
      toast.error("Network error while updating stage.");
    }
  };

  const handlePriorityClick = async (star: number) => {
    if (!canManage) return;
    const nextPriority = lead.priority === star ? Math.max(0, star - 1) : star;
    try {
      const res = await fetch(`/api/crm/leads/${lead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priority: nextPriority }),
      });
      const data = (await res.json()) as { lead?: LeadDTO; error?: string };
      if (!res.ok || !data.lead) {
        toast.error(data.error ?? "Failed to update priority.");
        return;
      }
      syncSeqRef.current += 1;
      setLead(data.lead);
      router.refresh();
    } catch {
      toast.error("Network error while updating priority.");
    }
  };

  const handleEditOpportunitySubmit = async (values: OpportunityFormValues) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/crm/leads/${lead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = (await res.json()) as {
        lead?: LeadDTO;
        customer?: CustomerDTO;
        customerCreated?: boolean;
        error?: string;
      };
      if (!res.ok || !data.lead) {
        toast.error(data.error ?? "Failed to save opportunity.");
        return;
      }

      syncSeqRef.current += 1;
      setLead(data.lead);
      setEditOpen(false);
      if (values.stage === "won" && data.customer) {
        toast.success(`Saved & linked to customer "${data.customer.companyName}".`);
      } else {
        toast.success("Opportunity details saved.");
      }
      router.refresh();
    } catch {
      toast.error("Network error while saving opportunity.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteOpportunity = async () => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/crm/leads/${lead.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete opportunity.");
        return;
      }
      toast.success(`Deleted "${lead.title}".`);
      router.push("/crm");
      router.refresh();
    } catch {
      toast.error("Network error while deleting opportunity.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConvertToCustomer = async () => {
    if (!canManage) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/crm/leads/${lead.id}/convert`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        lead?: LeadDTO;
        customer?: CustomerDTO;
        customerCreated?: boolean;
        error?: string;
      };
      if (!res.ok || !data.lead) {
        toast.error(data.error ?? "Failed to convert to customer.");
        return;
      }
      syncSeqRef.current += 1;
      setLead(data.lead);
      toast.success(
        data.customerCreated
          ? `Converted! Created customer "${data.customer?.companyName ?? ""}".`
          : `Linked to customer "${data.customer?.companyName ?? ""}".`
      );
      router.refresh();
    } catch {
      toast.error("Network error while converting opportunity.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateSalesOrder = async () => {
    if (!canManage || lead.stage !== "won" || lead.linkedSalesOrder) return;
    setCreatingOrder(true);
    try {
      const res = await fetch(`/api/crm/leads/${lead.id}/sales-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await res.json()) as {
        order?: SalesOrderDTO;
        lead?: LeadDTO;
        error?: string;
      };
      if (!res.ok || !data.order) {
        toast.error(data.error ?? "Failed to create sales order.");
        if (res.status === 409) {
          void refreshFromServer();
        }
        return;
      }
      if (data.lead) {
        syncSeqRef.current += 1;
        setLead(data.lead);
      } else {
        void refreshFromServer();
      }
      toast.success(`Created Sales Order ${data.order.orderNumber}.`);
      router.refresh();
    } catch {
      toast.error("Network error while creating sales order.");
    } finally {
      setCreatingOrder(false);
    }
  };

  const handleActivityModalSubmit = async (
    values: ScheduleActivityFormValues
  ) => {
    if (!activityModal) return;
    setSubmitting(true);
    try {
      if (activityModal.mode === "create") {
        const res = await fetch(`/api/crm/leads/${lead.id}/activities`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        });
        const data = (await res.json()) as {
          activity?: CrmActivityDTO;
          error?: string;
        };
        if (!res.ok || !data.activity) {
          toast.error(data.error ?? "Failed to schedule activity.");
          return;
        }
        toast.success(`Scheduled "${data.activity.summary}".`);
        setActivityModal(null);
        await refreshFromServer();
        router.refresh();
      } else {
        const res = await fetch(
          `/api/crm/activities/${activityModal.activity.id}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(values),
          }
        );
        const data = (await res.json()) as {
          activity?: CrmActivityDTO;
          error?: string;
        };
        if (!res.ok || !data.activity) {
          toast.error(data.error ?? "Failed to update activity.");
          return;
        }
        toast.success(`Updated "${data.activity.summary}".`);
        setActivityModal(null);
        await refreshFromServer();
        router.refresh();
      }
    } catch {
      toast.error("Network error while saving activity.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActivityStatus = async (activity: CrmActivityDTO) => {
    if (!canManage) return;
    const nextStatus =
      activity.status === "completed" ? "pending" : "completed";
    try {
      const res = await fetch(`/api/crm/activities/${activity.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await res.json()) as {
        activity?: CrmActivityDTO;
        error?: string;
      };
      if (!res.ok || !data.activity) {
        toast.error(data.error ?? "Failed to update activity status.");
        return;
      }
      toast.success(
        nextStatus === "completed"
          ? `Marked "${data.activity.summary}" completed.`
          : `Reopened "${data.activity.summary}".`
      );
      await refreshFromServer();
      router.refresh();
    } catch {
      toast.error("Network error while updating activity.");
    }
  };

  const handleDeleteActivity = async () => {
    if (!activityToDelete) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/crm/activities/${activityToDelete.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete activity.");
        return;
      }
      syncSeqRef.current += 1;
      setActivities((prev) =>
        prev.filter((a) => a.id !== activityToDelete.id)
      );
      toast.success(`Deleted "${activityToDelete.summary}".`);
      setActivityToDelete(null);
      router.refresh();
    } catch {
      toast.error("Network error while deleting activity.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddNote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!newNoteText.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/crm/leads/${lead.id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: newNoteText.trim() }),
      });
      const data = (await res.json()) as { lead?: LeadDTO; error?: string };
      if (!res.ok || !data.lead) {
        toast.error(data.error ?? "Failed to add note.");
        return;
      }
      syncSeqRef.current += 1;
      setLead(data.lead);
      setNewNoteText("");
      toast.success("Internal note added.");
      router.refresh();
    } catch {
      toast.error("Network error while adding note.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEditedNote = async (noteId: string) => {
    if (!editingNoteText.trim()) {
      toast.error("Note text cannot be empty.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/crm/leads/${lead.id}/notes/${noteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: editingNoteText.trim() }),
      });
      const data = (await res.json()) as { lead?: LeadDTO; error?: string };
      if (!res.ok || !data.lead) {
        toast.error(data.error ?? "Failed to update note.");
        return;
      }
      syncSeqRef.current += 1;
      setLead(data.lead);
      setEditingNoteId(null);
      setEditingNoteText("");
      toast.success("Internal note updated.");
      router.refresh();
    } catch {
      toast.error("Network error while updating note.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteNote = async () => {
    if (!noteToDelete) return;
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/crm/leads/${lead.id}/notes/${noteToDelete.id}`,
        { method: "DELETE" }
      );
      const data = (await res.json()) as { lead?: LeadDTO; error?: string };
      if (!res.ok || !data.lead) {
        toast.error(data.error ?? "Failed to delete note.");
        return;
      }
      syncSeqRef.current += 1;
      setLead(data.lead);
      toast.success("Internal note deleted.");
      setNoteToDelete(null);
      router.refresh();
    } catch {
      toast.error("Network error while deleting note.");
    } finally {
      setSubmitting(false);
    }
  };

  const priorityKey = normalizePriority(lead.priority);

  const renderActivityCard = (
    activity: CrmActivityDTO,
    bucket: "overdue" | "upcoming" | "completed"
  ) => {
    const TypeIcon = ACTIVITY_TYPE_STYLES[activity.activityType].icon;
    const isExpanded = Boolean(expandedActivityIds[activity.id]);

    return (
      <div
        key={activity.id}
        className={`rounded-xl border p-3.5 transition-colors ${
          bucket === "overdue"
            ? "border-rose-200/90 bg-rose-50/40"
            : bucket === "completed"
              ? "border-slate-200/70 bg-slate-50/70 opacity-85"
              : "border-slate-200/90 bg-white"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium ${
                  ACTIVITY_TYPE_STYLES[activity.activityType].badge
                }`}
              >
                <TypeIcon className="h-3 w-3" />
                {CRM_ACTIVITY_TYPE_LABELS[activity.activityType]}
              </span>

              {bucket === "overdue" && (
                <span className="inline-flex items-center gap-1 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                  <AlertCircle className="h-3 w-3" />
                  Overdue
                </span>
              )}
              {bucket === "completed" && (
                <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" />
                  Completed
                </span>
              )}
            </div>

            <p
              className={`text-sm font-semibold ${
                bucket === "completed"
                  ? "text-slate-500 line-through"
                  : "text-slate-900"
              }`}
            >
              {activity.summary}
            </p>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                {activity.dueDate}
                {activity.dueTime ? ` · ${activity.dueTime}` : ""}
              </span>
              <span className="inline-flex items-center gap-1">
                <User className="h-3.5 w-3.5 text-slate-400" />
                {activity.assignedToName}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => void handleToggleActivityStatus(activity)}
                  title={
                    activity.status === "completed"
                      ? "Reopen activity"
                      : "Mark activity completed"
                  }
                  aria-label={
                    activity.status === "completed"
                      ? `Reopen ${activity.summary}`
                      : `Complete ${activity.summary}`
                  }
                  className={`rounded-lg p-1.5 transition-colors ${
                    activity.status === "completed"
                      ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      : "text-slate-400 hover:bg-emerald-50 hover:text-emerald-700"
                  }`}
                >
                  {activity.status === "completed" ? (
                    <RotateCcw className="h-4 w-4" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setActivityModal({ mode: "edit", activity })}
                  title="Edit activity"
                  aria-label={`Edit ${activity.summary}`}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#714B67]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActivityToDelete(activity)}
                  title="Delete activity"
                  aria-label={`Delete ${activity.summary}`}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() =>
                setExpandedActivityIds((prev) => ({
                  ...prev,
                  [activity.id]: !prev[activity.id],
                }))
              }
              title="Toggle details"
              aria-label="Toggle activity details"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              {isExpanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        {(isExpanded || activity.notes) && (
          <div
            className={`mt-2.5 border-t border-slate-200/70 pt-2 text-xs text-slate-600 ${
              isExpanded ? "block" : "line-clamp-2"
            }`}
          >
            {activity.notes && (
              <p className="whitespace-pre-line">{activity.notes}</p>
            )}
            {isExpanded && (
              <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-400">
                <span>Scheduled by {activity.createdByName}</span>
                {activity.completedAt && (
                  <span>
                    Completed {new Date(activity.completedAt).toLocaleString()}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Odoo CRM Breadcrumb & Control Bar */}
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
              <span>Pipeline</span>
            </Link>
          </div>
          <span className="truncate text-sm font-medium text-slate-900">
            {lead.title}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManage && (
            <>
              <button
                type="button"
                onClick={() => setActivityModal({ mode: "create" })}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#714B67] px-3.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-[#5E3D55]"
              >
                <CalendarPlus className="h-4 w-4" />
                <span>Schedule Activity</span>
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
                onClick={() => setConfirmDeleteLead(true)}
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
            Admin or Sales to edit opportunities, schedule activities, or manage
            notes.
          </span>
        </div>
      )}

      {syncError && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          <span>{syncError}</span>
          <button
            type="button"
            onClick={() => void refreshFromServer()}
            className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-50"
          >
            Retry
          </button>
        </div>
      )}

      {/* Odoo Statusbar + Conversion Action */}
      <div className="bf-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {LEAD_STAGES.map((stage) => {
            const active = lead.stage === stage;
            return (
              <button
                key={stage}
                type="button"
                disabled={!canManage}
                onClick={() => void handleStageChange(stage)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-default ${
                  active
                    ? "border-[#714B67] bg-[#714B67] text-white shadow-2xs"
                    : "border-slate-200 bg-white text-slate-600 hover:border-[#714B67]/35 hover:text-[#714B67]"
                }`}
              >
                {LEAD_STAGE_LABELS[stage]}
              </button>
            );
          })}
        </div>

        <div>
          {lead.linkedSalesOrder ? (
            <Link
              href={`/sales?orderId=${lead.linkedSalesOrder.id}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>Converted: {lead.linkedSalesOrder.orderNumber}</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          ) : lead.stage === "won" ? (
            canManage && (
              <button
                type="button"
                disabled={creatingOrder || submitting}
                onClick={() => void handleCreateSalesOrder()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#714B67] px-3.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-[#5E3D55] disabled:opacity-60"
              >
                <ShoppingCart className="h-3.5 w-3.5" />
                <span>
                  {creatingOrder ? "Creating Order..." : "Create Sales Order"}
                </span>
              </button>
            )
          ) : !lead.convertedCustomerId ? (
            canManage && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleConvertToCustomer()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-medium text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Mark Won &amp; Convert to Customer</span>
              </button>
            )
          ) : null}
        </div>
      </div>

      {/* Main Split Sheet: Opportunity Form Details (Left) + Activity Timeline & Notes Chatter (Right) */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Opportunity Sheet */}
        <div className="space-y-5 lg:col-span-7">
          <div className="bf-card space-y-6 p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                      STAGE_BADGE_STYLES[lead.stage]
                    }`}
                  >
                    {LEAD_STAGE_LABELS[lead.stage]}
                  </span>
                  <span
                    className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold ${PRIORITY_BADGE_STYLES[priorityKey]}`}
                  >
                    {LEAD_PRIORITY_LABELS[priorityKey]} Priority
                  </span>
                  {lead.convertedCustomerId && (
                    <Link
                      href={`/crm/customers/${lead.convertedCustomerId}`}
                      className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Customer:{" "}
                      {lead.linkedCustomer?.name || lead.convertedCustomerName}
                    </Link>
                  )}
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  {lead.title}
                </h1>
                <p className="flex items-center gap-1.5 text-sm text-slate-600">
                  <Building2 className="h-4 w-4 text-slate-400" />
                  <span>{lead.companyName || "No company specified"}</span>
                </p>
              </div>

              <div className="flex items-center gap-1">
                {[1, 2, 3].map((star) => (
                  <button
                    key={star}
                    type="button"
                    disabled={!canManage}
                    onClick={() => void handlePriorityClick(star)}
                    title={`Set priority ${star}/3`}
                    className="rounded p-0.5 disabled:cursor-default"
                  >
                    <Star
                      className={`h-4 w-4 transition-colors ${
                        star <= (lead.priority ?? 1)
                          ? "fill-amber-400 text-amber-400"
                          : "text-slate-300 hover:text-amber-300"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Financial Metrics Strip */}
            <div className="grid gap-3 rounded-xl border border-slate-200/80 bg-[#F8F9FB] p-4 sm:grid-cols-3">
              <div>
                <p className="flex items-center gap-1 text-xs font-medium text-slate-500">
                  <DollarSign className="h-3.5 w-3.5 text-slate-400" />
                  Expected Revenue
                </p>
                <p className="mt-1 text-lg font-bold text-slate-900">
                  {formatCurrency(lead.estimatedValueCents)}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-500">
                  Probability
                </p>
                <p className="mt-1 text-lg font-bold text-slate-900">
                  {lead.probability}%
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-[#5E3D55]">
                  Expected Value
                </p>
                <p className="mt-1 text-lg font-bold text-[#714B67]">
                  {formatCurrency(lead.expectedValueCents)}
                </p>
              </div>
            </div>

            {/* Opportunity Details Grid */}
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Customer &amp; Contact
                </h2>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="text-xs text-slate-500">
                      Customer / Company
                    </span>
                    <p className="font-medium text-slate-900">
                      {lead.companyName || lead.linkedCustomer?.name || "—"}
                    </p>
                  </div>
                  {lead.linkedCustomer && (
                    <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/50 p-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          href={`/crm/customers/${lead.linkedCustomer.id}`}
                          className="font-semibold text-emerald-800 hover:underline"
                        >
                          {lead.linkedCustomer.name}
                        </Link>
                        <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                          {lead.linkedCustomer.customerType === "individual"
                            ? "Individual"
                            : "Company"}
                        </span>
                      </div>
                      {(lead.linkedCustomer.email ||
                        lead.linkedCustomer.phone) && (
                        <p className="mt-1 text-slate-600">
                          {[
                            lead.linkedCustomer.email,
                            lead.linkedCustomer.phone,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      )}
                    </div>
                  )}
                  <div>
                    <span className="text-xs text-slate-500">
                      Contact Person
                    </span>
                    <p className="font-medium text-slate-900">
                      {lead.contactName || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">Email</span>
                    <p className="flex items-center gap-1.5 font-medium text-slate-900">
                      <Mail className="h-3.5 w-3.5 text-slate-400" />
                      {lead.contactEmail ? (
                        <a
                          href={`mailto:${lead.contactEmail}`}
                          className="text-[#714B67] hover:underline"
                        >
                          {lead.contactEmail}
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
                      {lead.contactPhone || "—"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Pipeline Ownership
                </h2>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="text-xs text-slate-500">Salesperson</span>
                    <p className="flex items-center gap-1.5 font-medium text-slate-900">
                      <User className="h-3.5 w-3.5 text-slate-400" />
                      {lead.assignedToName}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">
                      Expected Closing Date
                    </span>
                    <p className="flex items-center gap-1.5 font-medium text-slate-900">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      {lead.expectedClosingDate ?? "Not scheduled"}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">Stage</span>
                    <p className="font-medium text-slate-900">
                      {LEAD_STAGE_LABELS[lead.stage]}
                    </p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500">Priority</span>
                    <p className="font-medium text-slate-900">
                      {LEAD_PRIORITY_LABELS[priorityKey]}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Description */}
            <div className="border-t border-slate-100 pt-5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Description
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {lead.description ||
                  "No description provided. Click Edit to add opportunity scope, deliverables, or closing notes."}
              </p>
            </div>

            {/* Linked Sales Order Integration */}
            <div className="border-t border-slate-100 pt-5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Sales Order Conversion
              </h2>
              {lead.linkedSalesOrder ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" />
                        Converted to Sales Order
                      </span>
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {lead.linkedSalesOrder.orderNumber}
                      </span>
                      <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {SALES_STATUS_LABELS[
                          lead.linkedSalesOrder.status as SalesOrderStatus
                        ] ?? lead.linkedSalesOrder.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      Amount:{" "}
                      <strong className="text-slate-900">
                        {formatCurrency(lead.linkedSalesOrder.totalCents)}
                      </strong>{" "}
                      &middot; Date:{" "}
                      {lead.linkedSalesOrder.createdAt.slice(0, 10)}
                    </p>
                  </div>
                  <Link
                    href={`/sales?orderId=${lead.linkedSalesOrder.id}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 text-xs font-medium text-emerald-800 shadow-2xs hover:bg-emerald-50"
                  >
                    <span>Open Sales Order</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ) : lead.stage === "won" ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#714B67]/25 bg-[#F5EFF3]/60 p-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Ready to Convert to Sales Order
                    </p>
                    <p className="text-xs text-slate-600">
                      Carry over customer details and{" "}
                      {formatCurrency(lead.estimatedValueCents)} expected revenue
                      to a new Sales Order.
                    </p>
                  </div>
                  {canManage && (
                    <button
                      type="button"
                      disabled={creatingOrder || submitting}
                      onClick={() => void handleCreateSalesOrder()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#714B67] px-3.5 text-xs font-medium text-white shadow-xs hover:bg-[#5E3D55] disabled:opacity-60"
                    >
                      <ShoppingCart className="h-3.5 w-3.5" />
                      <span>
                        {creatingOrder
                          ? "Creating Order..."
                          : "Create Sales Order"}
                      </span>
                    </button>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-500">
                  Move this opportunity to <strong>Won</strong> to convert it
                  into a linked Sales Order.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Right: Chatter — Activity Timeline + Internal Notes */}
        <div className="space-y-5 lg:col-span-5">
          {/* Activity Timeline Panel */}
          <div className="bf-card space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#714B67]" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Activity Timeline ({activities.length})
                </h2>
              </div>

              {canManage && (
                <button
                  type="button"
                  onClick={() => setActivityModal({ mode: "create" })}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#714B67]/30 bg-[#F5EFF3] px-2.5 py-1 text-xs font-medium text-[#714B67] hover:bg-[#ebd9e6]"
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  <span>Schedule</span>
                </button>
              )}
            </div>

            {/* Filter Pills */}
            <div className="flex flex-wrap gap-1.5 border-b border-slate-100 pb-3">
              {(
                [
                  ["all", `All (${activities.length})`],
                  ["overdue", `Overdue (${overdueActivities.length})`],
                  ["upcoming", `Upcoming (${upcomingActivities.length})`],
                  ["completed", `Completed (${completedActivities.length})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActivityFilter(key)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    activityFilter === key
                      ? "bg-[#F5EFF3] text-[#714B67]"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {activities.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center">
                <CalendarCheck2 className="mx-auto h-6 w-6 text-slate-300" />
                <p className="mt-2 text-xs font-medium text-slate-600">
                  No activities scheduled yet
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Schedule a To-do, Call, Email, or Meeting to stay on top of
                  follow-ups.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {(activityFilter === "all" || activityFilter === "overdue") &&
                  overdueActivities.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-600">
                        Overdue ({overdueActivities.length})
                      </p>
                      <div className="space-y-2">
                        {overdueActivities.map((act) =>
                          renderActivityCard(act, "overdue")
                        )}
                      </div>
                    </div>
                  )}

                {(activityFilter === "all" || activityFilter === "upcoming") &&
                  upcomingActivities.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Upcoming ({upcomingActivities.length})
                      </p>
                      <div className="space-y-2">
                        {upcomingActivities.map((act) =>
                          renderActivityCard(act, "upcoming")
                        )}
                      </div>
                    </div>
                  )}

                {(activityFilter === "all" ||
                  activityFilter === "completed") &&
                  completedActivities.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                        Completed ({completedActivities.length})
                      </p>
                      <div className="space-y-2">
                        {completedActivities.map((act) =>
                          renderActivityCard(act, "completed")
                        )}
                      </div>
                    </div>
                  )}

                {activityFilter === "overdue" &&
                  overdueActivities.length === 0 && (
                    <p className="py-6 text-center text-xs text-slate-400">
                      No overdue activities.
                    </p>
                  )}
                {activityFilter === "upcoming" &&
                  upcomingActivities.length === 0 && (
                    <p className="py-6 text-center text-xs text-slate-400">
                      No upcoming activities.
                    </p>
                  )}
                {activityFilter === "completed" &&
                  completedActivities.length === 0 && (
                    <p className="py-6 text-center text-xs text-slate-400">
                      No completed activities yet.
                    </p>
                  )}
              </div>
            )}
          </div>

          {/* Internal Notes Panel */}
          <div className="bf-card space-y-4 p-5">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-[#714B67]" />
              <h2 className="text-sm font-semibold text-slate-900">
                Internal Notes ({lead.notes.length})
              </h2>
            </div>

            <div className="space-y-2.5">
              {lead.notes.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
                  No internal notes added yet.
                </p>
              ) : (
                lead.notes.map((note) => {
                  const isEditingThis = editingNoteId === note.id;
                  return (
                    <div
                      key={note.id}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span>
                          <strong className="text-slate-700">
                            {note.authorName}
                          </strong>{" "}
                          &middot;{" "}
                          {new Date(note.createdAt).toLocaleString()}
                          {note.updatedAt ? " (edited)" : ""}
                        </span>

                        {canManage && !isEditingThis && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => {
                                setEditingNoteId(note.id);
                                setEditingNoteText(note.text);
                              }}
                              title="Edit note"
                              aria-label="Edit internal note"
                              className="rounded p-1 text-slate-400 hover:bg-white hover:text-[#714B67]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => setNoteToDelete(note)}
                              title="Delete note"
                              aria-label="Delete internal note"
                              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      {isEditingThis ? (
                        <div className="mt-2 space-y-2">
                          <textarea
                            rows={2}
                            value={editingNoteText}
                            onChange={(e) => setEditingNoteText(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => {
                                setEditingNoteId(null);
                                setEditingNoteText("");
                              }}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={submitting || !editingNoteText.trim()}
                              onClick={() => void handleSaveEditedNote(note.id)}
                              className="rounded-lg bg-[#714B67] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#5E3D55] disabled:opacity-50"
                            >
                              Save Note
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-1.5 whitespace-pre-line text-sm text-slate-700">
                          {note.text}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {canManage && (
              <form
                onSubmit={(e) => void handleAddNote(e)}
                className="space-y-2 border-t border-slate-100 pt-3"
              >
                <textarea
                  rows={2}
                  value={newNoteText}
                  onChange={(e) => setNewNoteText(e.target.value)}
                  placeholder="Write an internal team note..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting || !newNoteText.trim()}
                    className="h-8 rounded-lg bg-[#714B67] px-3.5 text-xs font-medium text-white hover:bg-[#5E3D55] disabled:opacity-50"
                  >
                    Add Internal Note
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Modal: Edit Opportunity */}
      {editOpen && (
        <OpportunityFormModal
          mode="edit"
          initialLead={lead}
          customers={customers}
          defaultAssigneeId={currentUser.id}
          employees={employees}
          submitting={submitting}
          onClose={() => !submitting && setEditOpen(false)}
          onSubmit={handleEditOpportunitySubmit}
        />
      )}

      {/* Modal: Schedule / Edit Activity */}
      {activityModal && (
        <ScheduleActivityModal
          mode={activityModal.mode}
          initialActivity={
            activityModal.mode === "edit" ? activityModal.activity : undefined
          }
          defaultDate={serverTodayYmd}
          defaultAssigneeId={lead.assignedToId || currentUser.id}
          employees={employees}
          submitting={submitting}
          onClose={() => !submitting && setActivityModal(null)}
          onSubmit={handleActivityModalSubmit}
        />
      )}

      {/* Modal: Delete Opportunity Confirm */}
      {confirmDeleteLead && (
        <div className="bf-modal-backdrop z-70">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              Delete Opportunity?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Permanently delete <strong>{lead.title}</strong> and all linked
              activities? Opportunities linked to a Sales Order cannot be
              deleted.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmDeleteLead(false)}
                className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDeleteOpportunity()}
                className="h-9 rounded-lg bg-rose-600 px-4 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {submitting ? "Deleting..." : "Delete Opportunity"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Delete Activity Confirm */}
      {activityToDelete && (
        <div className="bf-modal-backdrop z-70">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              Delete Activity?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Remove <strong>{activityToDelete.summary}</strong> from this
              opportunity&apos;s timeline?
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setActivityToDelete(null)}
                className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDeleteActivity()}
                className="h-9 rounded-lg bg-rose-600 px-4 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {submitting ? "Deleting..." : "Delete Activity"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Delete Internal Note Confirm */}
      {noteToDelete && (
        <div className="bf-modal-backdrop z-70">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              Delete Internal Note?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Permanently delete this note by{" "}
              <strong>{noteToDelete.authorName}</strong>?
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setNoteToDelete(null)}
                className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDeleteNote()}
                className="h-9 rounded-lg bg-rose-600 px-4 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {submitting ? "Deleting..." : "Delete Note"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
