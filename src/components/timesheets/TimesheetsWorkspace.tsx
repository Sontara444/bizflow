"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  DollarSign,
  Edit3,
  FolderKanban,
  Plus,
  Search,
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
import type { EmployeeDTO, WorkspaceUser } from "@/modules/employees/employee.types";
import type {
  ProjectDTO,
  ProjectTaskDTO,
} from "@/modules/projects/project.types";
import {
  TIMESHEET_STATUS_LABELS,
  TIMESHEET_STATUSES,
  type TimesheetEntryDTO,
  type TimesheetStatus,
} from "@/modules/timesheets/timesheet.types";

interface TimesheetsWorkspaceProps {
  currentUser: WorkspaceUser;
  initialEntries: TimesheetEntryDTO[];
  projects: ProjectDTO[];
  tasks: ProjectTaskDTO[];
  employees: EmployeeDTO[];
  defaultWorkDate: string;
}

const STATUS_BADGE_STYLES: Record<TimesheetStatus, string> = {
  draft: "border-slate-200 bg-slate-100 text-slate-700",
  submitted: "border-sky-200 bg-sky-50 text-sky-700",
  approved: "border-emerald-200 bg-emerald-50 text-emerald-700",
};

const SHORT_DATE = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function formatDate(iso: string): string {
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? "-" : SHORT_DATE.format(parsed);
}

function toDateInputValue(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return "";
  }
  return parsed.toISOString().slice(0, 10);
}

export function TimesheetsWorkspace({
  currentUser,
  initialEntries,
  projects,
  tasks,
  employees,
  defaultWorkDate,
}: TimesheetsWorkspaceProps) {
  const router = useRouter();
  const canEdit = !currentUser.isGuest;
  const canApprove =
    !currentUser.isGuest &&
    (currentUser.role === "admin" || currentUser.role === "accountant");

  const [entries, setEntries] = useState<TimesheetEntryDTO[]>(initialEntries);
  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [employeeFilter, setEmployeeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | TimesheetStatus>(
    "all"
  );
  const [billableFilter, setBillableFilter] = useState<
    "all" | "billable" | "non_billable"
  >("all");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TimesheetEntryDTO | null>(
    null
  );
  const [formEmployeeId, setFormEmployeeId] = useState(
    !currentUser.isGuest ? currentUser.id : (employees[0]?.id ?? "")
  );
  const [formProjectId, setFormProjectId] = useState(projects[0]?.id ?? "");
  const [formTaskId, setFormTaskId] = useState("");
  const [formWorkDate, setFormWorkDate] = useState(defaultWorkDate);
  const [formHours, setFormHours] = useState("2");
  const [formBillable, setFormBillable] = useState(true);
  const [formRateDollars, setFormRateDollars] = useState("75.00");
  const [formDescription, setFormDescription] = useState("");
  const [formStatus, setFormStatus] = useState<TimesheetStatus>("submitted");
  const [submitting, setSubmitting] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);

  const availableFormTasks = useMemo(() => {
    if (!formProjectId) return [];
    return tasks.filter((task) => task.projectId === formProjectId);
  }, [tasks, formProjectId]);

  const kpis = useMemo(() => {
    let totalHours = 0;
    let billableHours = 0;
    let approvedHours = 0;
    let pendingApprovalCount = 0;
    let totalBillableCents = 0;

    for (const entry of entries) {
      totalHours += entry.hours;
      if (entry.billable) {
        billableHours += entry.hours;
        totalBillableCents += entry.billableAmountCents;
      }
      if (entry.status === "approved") {
        approvedHours += entry.hours;
      } else if (entry.status === "submitted") {
        pendingApprovalCount += 1;
      }
    }

    const utilizationPercent =
      totalHours > 0 ? Math.round((billableHours / totalHours) * 100) : 0;

    return {
      totalHours: Math.round(totalHours * 100) / 100,
      billableHours: Math.round(billableHours * 100) / 100,
      approvedHours: Math.round(approvedHours * 100) / 100,
      pendingApprovalCount,
      totalBillableCents,
      utilizationPercent,
    };
  }, [entries]);

  const projectSummary = useMemo(() => {
    const hoursByProject = new Map<string, number>();
    for (const entry of entries) {
      hoursByProject.set(
        entry.projectId,
        (hoursByProject.get(entry.projectId) ?? 0) + entry.hours
      );
    }

    return projects.slice(0, 6).map((project) => {
      const projectTasks = tasks.filter((t) => t.projectId === project.id);
      const estimatedHours = projectTasks.reduce(
        (sum, t) => sum + t.estimatedHours,
        0
      );
      const loggedHours =
        Math.round((hoursByProject.get(project.id) ?? 0) * 100) / 100;
      const ratioPercent =
        estimatedHours > 0
          ? Math.min(100, Math.round((loggedHours / estimatedHours) * 100))
          : 0;

      return {
        id: project.id,
        projectCode: project.projectCode,
        name: project.name,
        loggedHours,
        estimatedHours,
        ratioPercent,
      };
    });
  }, [entries, projects, tasks]);

  const filteredEntries = useMemo(() => {
    const query = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (projectFilter !== "all" && entry.projectId !== projectFilter) {
        return false;
      }
      if (employeeFilter !== "all" && entry.employeeId !== employeeFilter) {
        return false;
      }
      if (statusFilter !== "all" && entry.status !== statusFilter) {
        return false;
      }
      if (billableFilter === "billable" && !entry.billable) {
        return false;
      }
      if (billableFilter === "non_billable" && entry.billable) {
        return false;
      }
      if (!query) return true;
      return (
        entry.entryCode.toLowerCase().includes(query) ||
        entry.description.toLowerCase().includes(query) ||
        entry.employeeName.toLowerCase().includes(query) ||
        entry.projectName.toLowerCase().includes(query) ||
        entry.projectCode.toLowerCase().includes(query) ||
        (entry.taskTitle?.toLowerCase().includes(query) ?? false)
      );
    });
  }, [
    entries,
    search,
    projectFilter,
    employeeFilter,
    statusFilter,
    billableFilter,
  ]);

  function openCreateModal() {
    if (!canEdit) {
      toast.error("Please sign in to log timesheets.");
      return;
    }
    if (projects.length === 0) {
      toast.error("Create a project in the Project module before logging time.");
      return;
    }
    const defaultProjId =
      projectFilter !== "all" ? projectFilter : (projects[0]?.id ?? "");
    setEditingEntry(null);
    setFormEmployeeId(
      !currentUser.isGuest ? currentUser.id : (employees[0]?.id ?? "")
    );
    setFormProjectId(defaultProjId);
    setFormTaskId("");
    setFormWorkDate(defaultWorkDate);
    setFormHours("2");
    setFormBillable(true);
    setFormRateDollars("75.00");
    setFormDescription("");
    setFormStatus("submitted");
    setModalOpen(true);
  }

  function openEditModal(entry: TimesheetEntryDTO) {
    if (!canEdit) {
      toast.error("Please sign in to edit timesheets.");
      return;
    }
    setEditingEntry(entry);
    setFormEmployeeId(entry.employeeId);
    setFormProjectId(entry.projectId);
    setFormTaskId(entry.taskId ?? "");
    setFormWorkDate(toDateInputValue(entry.workDate) || defaultWorkDate);
    setFormHours(String(entry.hours));
    setFormBillable(entry.billable);
    setFormRateDollars(centsToDollarsInput(entry.hourlyRateCents));
    setFormDescription(entry.description);
    setFormStatus(entry.status);
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canEdit) return;

    const hours = Number(formHours);
    if (!Number.isFinite(hours) || hours < 0.25 || hours > 24) {
      toast.error("Enter valid hours between 0.25 and 24.");
      return;
    }
    if (!formProjectId) {
      toast.error("Select a project.");
      return;
    }

    setSubmitting(true);
    try {
      const rateCents = dollarsToCents(formRateDollars);

      if (editingEntry) {
        const res = await fetch(`/api/timesheets/${editingEntry.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId: formProjectId,
            taskId: formTaskId || null,
            workDate: formWorkDate,
            hours,
            billable: formBillable,
            hourlyRateCents: rateCents,
            description: formDescription.trim(),
            status: canApprove ? formStatus : undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to update timesheet");
        }
        setEntries((prev) =>
          prev.map((item) => (item.id === editingEntry.id ? data.entry : item))
        );
        toast.success(`Updated ${data.entry.entryCode}`);
      } else {
        const res = await fetch("/api/timesheets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employeeId: formEmployeeId || undefined,
            projectId: formProjectId,
            taskId: formTaskId || null,
            workDate: formWorkDate,
            hours,
            billable: formBillable,
            hourlyRateCents: rateCents,
            description: formDescription.trim(),
            status: "submitted",
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to log timesheet");
        }
        setEntries((prev) => [data.entry, ...prev]);
        toast.success(`Logged ${data.entry.entryCode}`);
      }

      setModalOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save timesheet entry"
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleApprove(entry: TimesheetEntryDTO) {
    if (!canApprove) {
      toast.error("Only admins or accountants can approve timesheets.");
      return;
    }
    setActionId(entry.id);
    try {
      const res = await fetch(`/api/timesheets/${entry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "approved" }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to approve timesheet");
      }
      setEntries((prev) =>
        prev.map((item) => (item.id === entry.id ? data.entry : item))
      );
      toast.success(`Approved ${entry.entryCode}`);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not approve timesheet"
      );
    } finally {
      setActionId(null);
    }
  }

  async function handleDelete(entry: TimesheetEntryDTO) {
    if (!canEdit) return;
    setActionId(entry.id);
    try {
      const res = await fetch(`/api/timesheets/${entry.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete timesheet");
      }
      setEntries((prev) => prev.filter((item) => item.id !== entry.id));
      toast.success(`Removed ${entry.entryCode}`);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not delete timesheet"
      );
    } finally {
      setActionId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="bf-icon-badge flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#714B67]">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Timesheets
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Log employee work hours across projects & tasks with automatic task hour sync.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/projects"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:border-[#714B67]/30 hover:text-[#714B67]"
          >
            <FolderKanban className="h-4 w-4" />
            <span>Open Projects</span>
          </Link>

          <button
            type="button"
            onClick={openCreateModal}
            disabled={!canEdit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#714B67] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#5E3D55] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>Log Time</span>
          </button>
        </div>
      </div>

      {/* Guest Preview Notice */}
      {currentUser.isGuest && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#714B67]/25 bg-[#F5EFF3]/70 px-4 py-3 text-sm text-slate-700 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Shield className="h-4 w-4 shrink-0 text-[#714B67]" />
            <span>
              Viewing Timesheets in <strong>Guest Preview</strong> mode. Sign in to log, edit, or approve work hours.
            </span>
          </div>
          <Link
            href="/login"
            className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[#714B67] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#5E3D55]"
          >
            Sign In
          </Link>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Logged</span>
            <Clock className="h-4 w-4 text-[#714B67]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.totalHours.toFixed(2)} h
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Across {entries.length} {entries.length === 1 ? "entry" : "entries"}
          </p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Billable Hours</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.billableHours.toFixed(2)} h
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {kpis.utilizationPercent}% billable utilization
          </p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Approved Hours</span>
            <Shield className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.approvedHours.toFixed(2)} h
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {kpis.pendingApprovalCount} awaiting approval
          </p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Est. Billable Value</span>
            <DollarSign className="h-4 w-4 text-[#714B67]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(kpis.totalBillableCents)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Calculated from billable rates
          </p>
        </div>
      </div>

      {/* Project Hours Breakdown */}
      {projectSummary.length > 0 && (
        <section className="bf-card rounded-2xl p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Hours by Project
            </h2>
            <span className="text-xs text-slate-500">
              Synced with Project Task hours
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {projectSummary.map((proj) => (
              <div
                key={proj.id}
                className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-[#714B67]">
                    {proj.projectCode}
                  </span>
                  <span className="text-xs font-medium text-slate-600 tabular-nums">
                    {proj.loggedHours.toFixed(1)}h / {proj.estimatedHours.toFixed(1)}h
                  </span>
                </div>
                <p className="mt-0.5 truncate text-sm font-medium text-slate-800">
                  {proj.name}
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-[#714B67] transition-all"
                    style={{ width: `${proj.ratioPercent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Search & Filters */}
      <div className="bf-card rounded-2xl p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: "all", label: "All Entries" },
                { key: "submitted", label: "Submitted" },
                { key: "approved", label: "Approved" },
                { key: "draft", label: "Draft" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  statusFilter === tab.key
                    ? "bg-[#714B67] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search code, task, employee..."
                className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-9 text-sm text-slate-800 outline-none focus:border-[#714B67] sm:w-56"
              />
            </div>

            <select
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              aria-label="Filter by project"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700 outline-none focus:border-[#714B67]"
            >
              <option value="all">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectCode} - {p.name}
                </option>
              ))}
            </select>

            <select
              value={employeeFilter}
              onChange={(e) => setEmployeeFilter(e.target.value)}
              aria-label="Filter by employee"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700 outline-none focus:border-[#714B67]"
            >
              <option value="all">All Employees</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                </option>
              ))}
            </select>

            <select
              value={billableFilter}
              onChange={(e) =>
                setBillableFilter(
                  e.target.value as "all" | "billable" | "non_billable"
                )
              }
              aria-label="Filter by billable"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700 outline-none focus:border-[#714B67]"
            >
              <option value="all">All Billing</option>
              <option value="billable">Billable Only</option>
              <option value="non_billable">Non-Billable</option>
            </select>
          </div>
        </div>

        {/* Entries Table */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                <th className="py-2.5 pr-3">Entry</th>
                <th className="py-2.5 pr-3">Date</th>
                <th className="py-2.5 pr-3">Employee</th>
                <th className="py-2.5 pr-3">Project / Task</th>
                <th className="py-2.5 pr-3">Work Description</th>
                <th className="py-2.5 pr-3 text-right">Hours</th>
                <th className="py-2.5 pr-3 text-right">Billable Value</th>
                <th className="py-2.5 pr-3">Status</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    No timesheet entries match your filters. Click{" "}
                    <strong className="text-slate-700">Log Time</strong> to
                    record employee hours.
                  </td>
                </tr>
              ) : (
                filteredEntries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-3 font-mono text-xs font-semibold text-[#714B67]">
                      {entry.entryCode}
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap text-slate-600">
                      {formatDate(entry.workDate)}
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-medium text-slate-900">
                        {entry.employeeName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {entry.employeeDepartment}
                      </p>
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-medium text-slate-800">
                        {entry.projectCode} &middot; {entry.projectName}
                      </p>
                      {entry.taskTitle ? (
                        <p className="text-xs text-slate-500">
                          {entry.taskCode}: {entry.taskTitle}
                        </p>
                      ) : (
                        <p className="text-xs text-slate-400">General project work</p>
                      )}
                    </td>
                    <td className="max-w-xs py-3 pr-3 text-slate-700">
                      <p className="line-clamp-2">{entry.description}</p>
                    </td>
                    <td className="py-3 pr-3 text-right font-semibold text-slate-900 tabular-nums">
                      {entry.hours.toFixed(2)} h
                    </td>
                    <td className="py-3 pr-3 text-right tabular-nums">
                      {entry.billable ? (
                        <div>
                          <p className="font-medium text-slate-900">
                            {formatCurrency(entry.billableAmountCents)}
                          </p>
                          <p className="text-xs text-slate-400">
                            {formatCurrency(entry.hourlyRateCents)}/hr
                          </p>
                        </div>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">
                          Non-billable
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          STATUS_BADGE_STYLES[entry.status]
                        }`}
                      >
                        {TIMESHEET_STATUS_LABELS[entry.status]}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {canApprove && entry.status !== "approved" && (
                          <button
                            type="button"
                            onClick={() => handleApprove(entry)}
                            disabled={actionId === entry.id}
                            title="Approve timesheet"
                            className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                          >
                            Approve
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(entry)}
                          disabled={!canEdit || actionId === entry.id}
                          title="Edit entry"
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#714B67] disabled:opacity-40"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(entry)}
                          disabled={!canEdit || actionId === entry.id}
                          title="Delete entry"
                          className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Timesheet Modal */}
      {modalOpen && (
        <div
          className="bf-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="timesheet-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2
                id="timesheet-modal-title"
                className="text-lg font-bold text-slate-900"
              >
                {editingEntry
                  ? `Edit ${editingEntry.entryCode}`
                  : "Log Employee Time"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {!editingEntry && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Employee
                  </label>
                  <select
                    value={formEmployeeId}
                    onChange={(e) => setFormEmployeeId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.department})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Project *
                  </label>
                  <select
                    required
                    value={formProjectId}
                    onChange={(e) => {
                      setFormProjectId(e.target.value);
                      setFormTaskId("");
                    }}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    <option value="">Select project...</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.projectCode} - {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Task (Optional)
                  </label>
                  <select
                    value={formTaskId}
                    onChange={(e) => setFormTaskId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    <option value="">General project work</option>
                    {availableFormTasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.taskCode} - {t.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Work Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formWorkDate}
                    onChange={(e) => setFormWorkDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Hours *
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    min="0.25"
                    max="24"
                    required
                    value={formHours}
                    onChange={(e) => setFormHours(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Hourly Rate ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    disabled={!formBillable}
                    value={formRateDollars}
                    onChange={(e) => setFormRateDollars(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67] disabled:bg-slate-50"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={formBillable}
                    onChange={(e) => setFormBillable(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#714B67] focus:ring-[#714B67]"
                  />
                  <span>Billable to client / project</span>
                </label>

                {editingEntry && canApprove && (
                  <select
                    value={formStatus}
                    onChange={(e) =>
                      setFormStatus(e.target.value as TimesheetStatus)
                    }
                    aria-label="Entry status"
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#714B67]"
                  >
                    {TIMESHEET_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {TIMESHEET_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Work Description *
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={2}
                  maxLength={500}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Describe the milestone or engineering work completed..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#714B67] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5E3D55] disabled:opacity-50"
                >
                  {submitting
                    ? "Saving..."
                    : editingEntry
                      ? "Save Changes"
                      : "Save Time Entry"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
