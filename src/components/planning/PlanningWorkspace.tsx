"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  List,
  Plus,
  Search,
  Send,
  Shield,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  EmployeeDTO,
  LeaveRequestDTO,
  WorkspaceUser,
} from "@/modules/employees/employee.types";
import {
  SHIFT_STATUS_LABELS,
  SHIFT_STATUSES,
  type PlanningShiftDTO,
  type ShiftStatus,
} from "@/modules/planning/planning.types";
import type { ProjectDTO } from "@/modules/projects/project.types";

interface PlanningWorkspaceProps {
  currentUser: WorkspaceUser;
  initialShifts: PlanningShiftDTO[];
  employees: EmployeeDTO[];
  projects: ProjectDTO[];
  approvedLeaves: LeaveRequestDTO[];
  initialWeekStartIso: string;
}

const STATUS_BADGE_STYLES: Record<ShiftStatus, string> = {
  draft: "border-slate-200 bg-slate-100 text-slate-700",
  published: "border-emerald-200 bg-emerald-50 text-emerald-700",
  completed: "border-sky-200 bg-sky-50 text-sky-700",
  cancelled: "border-rose-200 bg-rose-50 text-rose-700",
};

const SHIFT_CHIP_STYLES: Record<ShiftStatus, string> = {
  draft: "border-dashed border-amber-300 bg-amber-50/80 text-amber-900",
  published: "border-[#714B67]/30 bg-[#F5EFF3] text-[#714B67]",
  completed: "border-emerald-200 bg-emerald-50 text-emerald-800",
  cancelled: "border-slate-200 bg-slate-100 text-slate-400 line-through",
};

const SHORT_DATE = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

const DAY_HEADER_FORMAT = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function addDaysIso(isoDate: string, days: number): string {
  const dt = new Date(`${isoDate}T00:00:00.000Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

function formatDate(iso: string): string {
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime()) ? "-" : SHORT_DATE.format(dt);
}

function toDayIso(iso: string): string {
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime()) ? "" : dt.toISOString().slice(0, 10);
}

export function PlanningWorkspace({
  currentUser,
  initialShifts,
  employees,
  projects,
  approvedLeaves,
  initialWeekStartIso,
}: PlanningWorkspaceProps) {
  const router = useRouter();
  const canEdit = !currentUser.isGuest;

  const [shifts, setShifts] = useState<PlanningShiftDTO[]>(initialShifts);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [weekStartIso, setWeekStartIso] = useState(initialWeekStartIso);
  const [search, setSearch] = useState("");
  const [employeeFilter, setEmployeeFilter] = useState<string>("all");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | ShiftStatus>("all");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<PlanningShiftDTO | null>(
    null
  );
  const [formEmployeeId, setFormEmployeeId] = useState<string>("");
  const [formProjectId, setFormProjectId] = useState<string>("");
  const [formRoleTitle, setFormRoleTitle] = useState("");
  const [formStartDate, setFormStartDate] = useState(initialWeekStartIso);
  const [formEndDate, setFormEndDate] = useState(initialWeekStartIso);
  const [formHours, setFormHours] = useState("8");
  const [formStatus, setFormStatus] = useState<ShiftStatus>("draft");
  const [formNotes, setFormNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [publishingAll, setPublishingAll] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, idx) => {
      const iso = addDaysIso(weekStartIso, idx);
      const label = DAY_HEADER_FORMAT.format(new Date(`${iso}T00:00:00.000Z`));
      return { iso, label };
    });
  }, [weekStartIso]);

  const kpis = useMemo(() => {
    let activeShifts = 0;
    let draftCount = 0;
    let publishedCount = 0;
    let plannedHours = 0;
    let openShifts = 0;
    let conflictCount = 0;

    for (const shift of shifts) {
      if (shift.status !== "cancelled") {
        activeShifts += 1;
        plannedHours += shift.allocatedHours;
        if (!shift.employeeId) openShifts += 1;
      }
      if (shift.status === "draft") draftCount += 1;
      if (shift.status === "published") publishedCount += 1;
      if (shift.hasLeaveConflict) conflictCount += 1;
    }

    return {
      activeShifts,
      draftCount,
      publishedCount,
      plannedHours: Math.round(plannedHours * 100) / 100,
      openShifts,
      conflictCount,
    };
  }, [shifts]);

  const filteredShifts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return shifts.filter((shift) => {
      if (employeeFilter === "open" && shift.employeeId !== null) {
        return false;
      }
      if (
        employeeFilter !== "all" &&
        employeeFilter !== "open" &&
        shift.employeeId !== employeeFilter
      ) {
        return false;
      }
      if (projectFilter !== "all" && shift.projectId !== projectFilter) {
        return false;
      }
      if (statusFilter !== "all" && shift.status !== statusFilter) {
        return false;
      }
      if (!query) return true;
      return (
        shift.shiftCode.toLowerCase().includes(query) ||
        shift.roleTitle.toLowerCase().includes(query) ||
        shift.employeeName.toLowerCase().includes(query) ||
        (shift.projectName?.toLowerCase().includes(query) ?? false) ||
        shift.notes.toLowerCase().includes(query)
      );
    });
  }, [shifts, search, employeeFilter, projectFilter, statusFilter]);

  function openCreateModal(presetEmployeeId = "", presetDateIso = weekStartIso) {
    if (!canEdit) {
      toast.error("Please sign in to schedule shifts.");
      return;
    }
    setEditingShift(null);
    setFormEmployeeId(presetEmployeeId);
    setFormProjectId(projects[0]?.id ?? "");
    setFormRoleTitle("");
    setFormStartDate(presetDateIso);
    setFormEndDate(presetDateIso);
    setFormHours("8");
    setFormStatus("draft");
    setFormNotes("");
    setModalOpen(true);
  }

  function openEditModal(shift: PlanningShiftDTO) {
    if (!canEdit) {
      toast.error("Please sign in to modify shifts.");
      return;
    }
    setEditingShift(shift);
    setFormEmployeeId(shift.employeeId ?? "");
    setFormProjectId(shift.projectId ?? "");
    setFormRoleTitle(shift.roleTitle);
    setFormStartDate(toDayIso(shift.startDate) || weekStartIso);
    setFormEndDate(toDayIso(shift.endDate) || weekStartIso);
    setFormHours(String(shift.allocatedHours));
    setFormStatus(shift.status);
    setFormNotes(shift.notes);
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canEdit) return;

    const hours = Number(formHours);
    if (!Number.isFinite(hours) || hours < 0.5 || hours > 240) {
      toast.error("Allocated hours must be between 0.5 and 240.");
      return;
    }

    setSubmitting(true);
    try {
      if (editingShift) {
        const res = await fetch(`/api/planning/${editingShift.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employeeId: formEmployeeId || null,
            projectId: formProjectId || null,
            roleTitle: formRoleTitle.trim(),
            startDate: formStartDate,
            endDate: formEndDate,
            allocatedHours: hours,
            status: formStatus,
            notes: formNotes.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to update shift");
        }
        setShifts((prev) =>
          prev.map((item) => (item.id === editingShift.id ? data.shift : item))
        );
        toast.success(`Updated ${data.shift.shiftCode}`);
      } else {
        const res = await fetch("/api/planning", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employeeId: formEmployeeId || null,
            projectId: formProjectId || null,
            roleTitle: formRoleTitle.trim(),
            startDate: formStartDate,
            endDate: formEndDate,
            allocatedHours: hours,
            status: formStatus,
            notes: formNotes.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to create shift");
        }
        setShifts((prev) => [...prev, data.shift]);
        toast.success(`Scheduled ${data.shift.shiftCode}`);
      }

      setModalOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save shift");
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePublishShift(shift: PlanningShiftDTO) {
    if (!canEdit) return;
    setActionId(shift.id);
    try {
      const res = await fetch(`/api/planning/${shift.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "published" }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to publish shift");
      }
      setShifts((prev) =>
        prev.map((item) => (item.id === shift.id ? data.shift : item))
      );
      toast.success(`Published ${shift.shiftCode}`);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not publish shift"
      );
    } finally {
      setActionId(null);
    }
  }

  async function handlePublishAllDrafts() {
    if (!canEdit) return;
    setPublishingAll(true);
    try {
      const res = await fetch("/api/planning", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "publish_all" }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to publish draft shifts");
      }
      setShifts(data.shifts);
      toast.success(
        `Published ${data.publishedCount} draft ${data.publishedCount === 1 ? "shift" : "shifts"}`
      );
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not publish drafts"
      );
    } finally {
      setPublishingAll(false);
    }
  }

  async function handleDeleteShift(shift: PlanningShiftDTO) {
    if (!canEdit) return;
    setActionId(shift.id);
    try {
      const res = await fetch(`/api/planning/${shift.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete shift");
      }
      setShifts((prev) => prev.filter((item) => item.id !== shift.id));
      toast.success(`Removed ${shift.shiftCode}`);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not delete shift"
      );
    } finally {
      setActionId(null);
    }
  }

  const gridRows = useMemo(() => {
    const rows: Array<{
      id: string | null;
      name: string;
      subtitle: string;
    }> = [{ id: null, name: "Open Shifts", subtitle: "Unassigned capacity" }];

    for (const emp of employees) {
      if (
        employeeFilter !== "all" &&
        employeeFilter !== emp.id
      ) {
        continue;
      }
      rows.push({
        id: emp.id,
        name: emp.name,
        subtitle: `${emp.department} · ${emp.jobTitle}`,
      });
    }

    return employeeFilter !== "all" && employeeFilter !== "open"
      ? rows.filter((r) => r.id !== null)
      : employeeFilter === "open"
        ? rows.filter((r) => r.id === null)
        : rows;
  }, [employees, employeeFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="bf-icon-badge flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#714B67]">
            <CalendarRange className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Planning
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Manage employee shift schedules, project allocations, and HR time-off conflicts.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {kpis.draftCount > 0 && (
            <button
              type="button"
              onClick={handlePublishAllDrafts}
              disabled={!canEdit || publishingAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span>
                {publishingAll
                  ? "Publishing..."
                  : `Publish Drafts (${kpis.draftCount})`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => openCreateModal()}
            disabled={!canEdit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#714B67] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#5E3D55] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>New Shift</span>
          </button>
        </div>
      </div>

      {/* Guest Preview Notice */}
      {currentUser.isGuest && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#714B67]/25 bg-[#F5EFF3]/70 px-4 py-3 text-sm text-slate-700 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Shield className="h-4 w-4 shrink-0 text-[#714B67]" />
            <span>
              Viewing Planning in <strong>Guest Preview</strong> mode. Sign in to create, publish, or update employee shifts.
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
            <span>Scheduled Shifts</span>
            <CalendarRange className="h-4 w-4 text-[#714B67]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.activeShifts}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {kpis.publishedCount} published &middot; {kpis.draftCount} draft
          </p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Planned Hours</span>
            <Clock className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.plannedHours.toFixed(1)} h
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Active shift &amp; project allocation
          </p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Open Shifts</span>
            <Users className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.openShifts}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Awaiting employee assignment
          </p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Leave Conflicts</span>
            <AlertTriangle
              className={`h-4 w-4 ${
                kpis.conflictCount > 0 ? "text-rose-600" : "text-emerald-600"
              }`}
            />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.conflictCount}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Overlaps with approved HR Time Off
          </p>
        </div>
      </div>

      {/* Controls & Views */}
      <div className="bf-card rounded-2xl p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === "grid"
                    ? "bg-white text-[#714B67] shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <CalendarRange className="h-3.5 w-3.5" />
                <span>Schedule Grid</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === "list"
                    ? "bg-white text-[#714B67] shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>Shift List</span>
              </button>
            </div>

            {viewMode === "grid" && (
              <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700">
                <button
                  type="button"
                  onClick={() => setWeekStartIso((d) => addDaysIso(d, -7))}
                  className="rounded p-1 hover:bg-slate-100"
                  aria-label="Previous week"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-1.5">
                  {weekDays[0]?.label} &ndash; {weekDays[6]?.label}
                </span>
                <button
                  type="button"
                  onClick={() => setWeekStartIso((d) => addDaysIso(d, 7))}
                  className="rounded p-1 hover:bg-slate-100"
                  aria-label="Next week"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setWeekStartIso(initialWeekStartIso)}
                  className="ml-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                >
                  Today
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search role, shift, employee..."
                className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-9 text-sm text-slate-800 outline-none focus:border-[#714B67] sm:w-52"
              />
            </div>

            <select
              value={employeeFilter}
              onChange={(e) => setEmployeeFilter(e.target.value)}
              aria-label="Filter by employee"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700 outline-none focus:border-[#714B67]"
            >
              <option value="all">All Resources</option>
              <option value="open">Open Shifts Only</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                </option>
              ))}
            </select>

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
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | ShiftStatus)
              }
              aria-label="Filter by status"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700 outline-none focus:border-[#714B67]"
            >
              <option value="all">All Statuses</option>
              {SHIFT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {SHIFT_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Weekly Grid View */}
        {viewMode === "grid" ? (
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200/80">
            <table className="w-full min-w-[920px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-slate-600">
                  <th className="w-48 px-3 py-2.5 font-semibold">
                    Resource / Team Member
                  </th>
                  {weekDays.map((day) => (
                    <th
                      key={day.iso}
                      className="border-l border-slate-200/70 px-2.5 py-2.5 text-center font-semibold"
                    >
                      {day.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70">
                {gridRows.map((row) => (
                  <tr key={row.id ?? "open"} className="align-top">
                    <td className="bg-slate-50/40 px-3 py-3">
                      <p className="font-semibold text-slate-900">{row.name}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {row.subtitle}
                      </p>
                    </td>

                    {weekDays.map((day) => {
                      const dayShifts = filteredShifts.filter((s) => {
                        const matchesEmp = s.employeeId === row.id;
                        if (!matchesEmp) return false;
                        const sStart = toDayIso(s.startDate);
                        const sEnd = toDayIso(s.endDate);
                        return sStart <= day.iso && sEnd >= day.iso;
                      });

                      const dayLeaves = row.id
                        ? approvedLeaves.filter((lv) => {
                            if (lv.employeeId !== row.id) return false;
                            const lStart = toDayIso(lv.startDate);
                            const lEnd = toDayIso(lv.endDate);
                            return lStart <= day.iso && lEnd >= day.iso;
                          })
                        : [];

                      return (
                        <td
                          key={day.iso}
                          className="min-h-[74px] border-l border-slate-200/70 p-1.5 transition-colors hover:bg-slate-50/70"
                        >
                          <div className="space-y-1">
                            {dayLeaves.map((lv) => (
                              <div
                                key={lv.id}
                                className="rounded border border-rose-200 bg-rose-50 px-1.5 py-1 text-[10px] font-medium text-rose-700"
                              >
                                Time Off ({lv.leaveNumber})
                              </div>
                            ))}

                            {dayShifts.map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => openEditModal(s)}
                                className={`block w-full rounded border px-1.5 py-1 text-left transition-shadow hover:shadow-2xs ${
                                  SHIFT_CHIP_STYLES[s.status]
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="truncate font-semibold">
                                    {s.roleTitle}
                                  </span>
                                  {s.hasLeaveConflict && (
                                    <AlertTriangle
                                      className="h-3 w-3 shrink-0 text-rose-600"
                                      aria-label="Leave conflict"
                                    />
                                  )}
                                </div>
                                <p className="truncate text-[10px] opacity-80">
                                  {s.allocatedHours}h
                                  {s.projectCode ? ` · ${s.projectCode}` : ""}
                                </p>
                              </button>
                            ))}

                            {dayShifts.length === 0 && canEdit && (
                              <button
                                type="button"
                                onClick={() =>
                                  openCreateModal(row.id ?? "", day.iso)
                                }
                                className="flex h-7 w-full items-center justify-center rounded border border-transparent text-slate-300 transition-colors hover:border-dashed hover:border-[#714B67]/30 hover:bg-[#F5EFF3]/40 hover:text-[#714B67]"
                                title={`Schedule shift on ${day.label}`}
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          /* List View */
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  <th className="py-2.5 pr-3">Shift</th>
                  <th className="py-2.5 pr-3">Role / Assignment</th>
                  <th className="py-2.5 pr-3">Resource</th>
                  <th className="py-2.5 pr-3">Project</th>
                  <th className="py-2.5 pr-3">Dates</th>
                  <th className="py-2.5 pr-3 text-right">Hours</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredShifts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="py-10 text-center text-sm text-slate-500"
                    >
                      No shifts scheduled matching your filters. Click{" "}
                      <strong className="text-slate-700">New Shift</strong> to
                      allocate team capacity.
                    </td>
                  </tr>
                ) : (
                  filteredShifts.map((shift) => (
                    <tr key={shift.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3 font-mono text-xs font-semibold text-[#714B67]">
                        {shift.shiftCode}
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-medium text-slate-900">
                          {shift.roleTitle}
                        </p>
                        {shift.notes && (
                          <p className="line-clamp-1 text-xs text-slate-500">
                            {shift.notes}
                          </p>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`font-medium ${
                              shift.employeeId
                                ? "text-slate-900"
                                : "text-amber-700"
                            }`}
                          >
                            {shift.employeeName}
                          </span>
                          {shift.hasLeaveConflict && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                              <AlertTriangle className="h-3 w-3" />
                              Leave ({shift.leaveConflictCode})
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          {shift.employeeDepartment}
                        </p>
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {shift.projectCode ? (
                          <span>
                            {shift.projectCode} &middot; {shift.projectName}
                          </span>
                        ) : (
                          <span className="text-slate-400">General Shift</span>
                        )}
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap text-slate-600">
                        {formatDate(shift.startDate)} &ndash;{" "}
                        {formatDate(shift.endDate)}
                      </td>
                      <td className="py-3 pr-3 text-right font-semibold text-slate-900 tabular-nums">
                        {shift.allocatedHours.toFixed(1)} h
                      </td>
                      <td className="py-3 pr-3">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            STATUS_BADGE_STYLES[shift.status]
                          }`}
                        >
                          {SHIFT_STATUS_LABELS[shift.status]}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {canEdit && shift.status === "draft" && (
                            <button
                              type="button"
                              onClick={() => handlePublishShift(shift)}
                              disabled={actionId === shift.id}
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              <span>Publish</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(shift)}
                            disabled={!canEdit || actionId === shift.id}
                            title="Edit shift"
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#714B67] disabled:opacity-40"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteShift(shift)}
                            disabled={!canEdit || actionId === shift.id}
                            title="Delete shift"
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
        )}
      </div>

      {/* Create / Edit Shift Modal */}
      {modalOpen && (
        <div
          className="bf-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="planning-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2
                id="planning-modal-title"
                className="text-lg font-bold text-slate-900"
              >
                {editingShift
                  ? `Edit Shift ${editingShift.shiftCode}`
                  : "Schedule Shift Allocation"}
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
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Role / Shift Title *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={formRoleTitle}
                  onChange={(e) => setFormRoleTitle(e.target.value)}
                  placeholder="e.g., Frontend Lead, Warehouse Morning Shift"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Assigned Employee
                  </label>
                  <select
                    value={formEmployeeId}
                    onChange={(e) => setFormEmployeeId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    <option value="">Open Shift (Unassigned)</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.department})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Project (Optional)
                  </label>
                  <select
                    value={formProjectId}
                    onChange={(e) => setFormProjectId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    <option value="">General Operations</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.projectCode} - {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formStartDate}
                    onChange={(e) => setFormStartDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    End Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formEndDate}
                    onChange={(e) => setFormEndDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Allocated Hours *
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="240"
                    required
                    value={formHours}
                    onChange={(e) => setFormHours(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Status
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) =>
                      setFormStatus(e.target.value as ShiftStatus)
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    {SHIFT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {SHIFT_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Notes
                  </label>
                  <input
                    type="text"
                    maxLength={500}
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="Optional coverage instructions"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  />
                </div>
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
                    : editingShift
                      ? "Save Changes"
                      : "Create Shift"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
