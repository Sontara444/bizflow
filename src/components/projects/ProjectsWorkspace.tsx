"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Edit3,
  FolderKanban,
  Handshake,
  Kanban,
  List,
  Plus,
  Search,
  Shield,
  Trash2,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  centsToDollarsInput,
  dollarsToCents,
  formatCurrency,
} from "@/lib/format";
import type { CustomerDTO } from "@/modules/crm/crm.types";
import {
  ROLE_LABELS,
  type EmployeeDTO,
  type WorkspaceUser,
} from "@/modules/employees/employee.types";
import {
  PROJECT_STATUS_LABELS,
  PROJECT_STATUSES,
  TASK_PRIORITIES,
  TASK_STAGE_LABELS,
  TASK_STAGES,
  type ProjectDTO,
  type ProjectStatus,
  type ProjectTaskDTO,
  type TaskPriority,
  type TaskStage,
} from "@/modules/projects/project.types";

interface ProjectsWorkspaceProps {
  currentUser: WorkspaceUser;
  initialProjects: ProjectDTO[];
  initialTasks: ProjectTaskDTO[];
  customers: CustomerDTO[];
  employees: EmployeeDTO[];
}

const PROJECT_BADGE_STYLES: Record<ProjectStatus, string> = {
  planned: "border-slate-200 bg-slate-100 text-slate-700",
  active: "border-[#714B67]/25 bg-[#F7F1F5] text-[#714B67]",
  on_hold: "border-amber-200 bg-amber-50 text-amber-800",
  completed: "border-emerald-200 bg-emerald-50 text-emerald-700",
};

const TASK_PRIORITY_STYLES: Record<TaskPriority, string> = {
  low: "bg-slate-100 text-slate-600",
  medium: "bg-sky-50 text-sky-700",
  high: "bg-rose-100 text-rose-700",
};

const SHORT_DATE = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "-" : SHORT_DATE.format(d);
}

export function ProjectsWorkspace({
  currentUser,
  initialProjects,
  initialTasks,
  customers,
  employees,
}: ProjectsWorkspaceProps) {
  const router = useRouter();
  const canEdit = !currentUser.isGuest;
  const canDeleteProject =
    currentUser.role === "admin" || currentUser.role === "sales";

  const [projects, setProjects] = useState<ProjectDTO[]>(initialProjects);
  const [tasks, setTasks] = useState<ProjectTaskDTO[]>(initialTasks);
  const [view, setView] = useState<"board" | "projects" | "list">("board");
  const [selectedProjectId, setSelectedProjectId] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "all">(
    "all"
  );
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Project Modal
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectDTO | null>(null);
  const [pName, setPName] = useState("");
  const [pDesc, setPDesc] = useState("");
  const [pStatus, setPStatus] = useState<ProjectStatus>("active");
  const [pCustomerId, setPCustomerId] = useState("");
  const [pManagerId, setPManagerId] = useState(
    currentUser.isGuest ? (employees[0]?.id ?? "") : currentUser.id
  );
  const [pTargetDate, setPTargetDate] = useState("");
  const [pBudget, setPBudget] = useState("5000.00");

  // Task Modal
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<ProjectTaskDTO | null>(null);
  const [tProjectId, setTProjectId] = useState(initialProjects[0]?.id ?? "");
  const [tTitle, setTTitle] = useState("");
  const [tDesc, setTDesc] = useState("");
  const [tStage, setTStage] = useState<TaskStage>("todo");
  const [tPriority, setTPriority] = useState<TaskPriority>("medium");
  const [tAssigneeId, setTAssigneeId] = useState("");
  const [tEstHours, setTEstHours] = useState("4");
  const [tDueDate, setTDueDate] = useState("");

  const stats = useMemo(() => {
    const activeProjects = projects.filter((p) => p.status === "active").length;
    const doneTasks = tasks.filter((t) => t.stage === "done").length;
    const openTasks = tasks.length - doneTasks;
    const completionPct =
      tasks.length > 0 ? Math.round((doneTasks / tasks.length) * 100) : 0;
    return { activeProjects, openTasks, doneTasks, completionPct };
  }, [projects, tasks]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (selectedProjectId !== "all" && t.projectId !== selectedProjectId)
        return false;
      if (priorityFilter !== "all" && t.priority !== priorityFilter)
        return false;
      if (!q) return true;
      return (
        t.taskCode.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.projectName.toLowerCase().includes(q) ||
        t.assigneeName.toLowerCase().includes(q)
      );
    });
  }, [tasks, selectedProjectId, priorityFilter, search]);

  function openCreateProject() {
    setEditingProject(null);
    setPName("");
    setPDesc("");
    setPStatus("active");
    setPCustomerId("");
    setPManagerId(
      currentUser.isGuest ? (employees[0]?.id ?? "") : currentUser.id
    );
    setPTargetDate("");
    setPBudget("5000.00");
    setProjectModalOpen(true);
  }

  function openEditProject(p: ProjectDTO) {
    setEditingProject(p);
    setPName(p.name);
    setPDesc(p.description);
    setPStatus(p.status);
    setPCustomerId(p.customerId ?? "");
    setPManagerId(p.managerId);
    setPTargetDate(p.targetDate ? p.targetDate.slice(0, 10) : "");
    setPBudget(centsToDollarsInput(p.budgetCents));
    setProjectModalOpen(true);
  }

  function openCreateTask(defaultProject?: string) {
    setEditingTask(null);
    setTProjectId(
      defaultProject ??
        (selectedProjectId !== "all"
          ? selectedProjectId
          : (projects[0]?.id ?? ""))
    );
    setTTitle("");
    setTDesc("");
    setTStage("todo");
    setTPriority("medium");
    setTAssigneeId("");
    setTEstHours("4");
    setTDueDate("");
    setTaskModalOpen(true);
  }

  function openEditTask(t: ProjectTaskDTO) {
    setEditingTask(t);
    setTProjectId(t.projectId);
    setTTitle(t.title);
    setTDesc(t.description);
    setTStage(t.stage);
    setTPriority(t.priority);
    setTAssigneeId(t.assigneeId ?? "");
    setTEstHours(String(t.estimatedHours));
    setTDueDate(t.dueDate ? t.dueDate.slice(0, 10) : "");
    setTaskModalOpen(true);
  }

  async function syncProjectStats() {
    const res = await fetch("/api/projects", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setProjects(data.projects);
      setTasks(data.tasks);
    }
  }

  async function handleSaveProject(e: FormEvent) {
    e.preventDefault();
    if (!canEdit || submitting) return;
    setSubmitting(true);
    try {
      const url = editingProject
        ? `/api/projects/${editingProject.id}`
        : "/api/projects";
      const method = editingProject ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: pName.trim(),
          description: pDesc.trim(),
          status: pStatus,
          customerId: pCustomerId || null,
          managerId: pManagerId,
          targetDate: pTargetDate || null,
          budgetCents: dollarsToCents(pBudget || "0"),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to save project.");
        return;
      }
      await syncProjectStats();
      setProjectModalOpen(false);
      toast.success(
        editingProject
          ? `Updated ${data.project.projectCode}.`
          : `Created ${data.project.projectCode}.`
      );
      router.refresh();
    } catch {
      toast.error("Network error saving project.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteProject(id: string) {
    if (!canDeleteProject || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Unable to delete project.");
        return;
      }
      await syncProjectStats();
      if (selectedProjectId === id) setSelectedProjectId("all");
      toast.success("Project deleted.");
      router.refresh();
    } catch {
      toast.error("Network error deleting project.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveTask(e: FormEvent) {
    e.preventDefault();
    if (!canEdit || submitting) return;
    setSubmitting(true);
    try {
      const url = editingTask
        ? `/api/projects/tasks/${editingTask.id}`
        : "/api/projects/tasks";
      const method = editingTask ? "PATCH" : "POST";
      const payload = editingTask
        ? {
            title: tTitle.trim(),
            description: tDesc.trim(),
            stage: tStage,
            priority: tPriority,
            assigneeId: tAssigneeId || null,
            estimatedHours: Number(tEstHours) || 0,
            dueDate: tDueDate || null,
          }
        : {
            projectId: tProjectId,
            title: tTitle.trim(),
            description: tDesc.trim(),
            stage: tStage,
            priority: tPriority,
            assigneeId: tAssigneeId || null,
            estimatedHours: Number(tEstHours) || 0,
            dueDate: tDueDate || null,
          };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to save task.");
        return;
      }
      await syncProjectStats();
      setTaskModalOpen(false);
      toast.success(
        editingTask
          ? `Updated ${data.task.taskCode}.`
          : `Created ${data.task.taskCode}.`
      );
      router.refresh();
    } catch {
      toast.error("Network error saving task.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMoveTask(taskId: string, nextStage: TaskStage) {
    if (!canEdit || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/projects/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: nextStage }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Unable to move task.");
        return;
      }
      await syncProjectStats();
      toast.success(`Moved task to ${TASK_STAGE_LABELS[nextStage]}.`);
      router.refresh();
    } catch {
      toast.error("Network error updating task.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteTask(taskId: string) {
    if (!canEdit || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/projects/tasks/${taskId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Unable to delete task.");
        return;
      }
      await syncProjectStats();
      toast.success("Task deleted.");
      router.refresh();
    } catch {
      toast.error("Network error deleting task.");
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
              <FolderKanban className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-semibold tracking-tight text-slate-900">
                  Projects
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#714B67]/15 bg-[#F7F1F5] px-2.5 py-0.5 text-xs font-medium text-[#714B67]">
                  <Shield className="h-3 w-3" />
                  {ROLE_LABELS[currentUser.role]}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Manage client delivery projects, task Kanban boards, milestones, and team assignments.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/crm"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 text-xs font-medium text-slate-700 hover:border-[#714B67]/30 hover:bg-[#F7F1F5]/50 hover:text-[#714B67]"
            >
              <Handshake className="h-3.5 w-3.5 text-[#714B67]" />
              Customers
            </Link>
            <Link
              href="/employees"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 text-xs font-medium text-slate-700 hover:border-[#714B67]/30 hover:bg-[#F7F1F5]/50 hover:text-[#714B67]"
            >
              <Users className="h-3.5 w-3.5 text-[#714B67]" />
              Team
            </Link>
            {canEdit && (
              <>
                <button
                  type="button"
                  onClick={openCreateProject}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 text-xs font-medium text-slate-700 hover:border-[#714B67]/30 hover:bg-[#F7F1F5]/50 hover:text-[#714B67]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Project
                </button>
                <button
                  type="button"
                  disabled={projects.length === 0}
                  onClick={() => openCreateTask()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#714B67] px-4 text-xs font-semibold text-white shadow-xs hover:bg-[#5E3C55] disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Task
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Guest Banner */}
      {currentUser.isGuest && (
        <div className="bf-card flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#714B67]" />
            <span>
              <strong>Guest Preview Mode</strong> — Browse projects, Kanban tasks,
              and progress freely. Sign in to create or update tasks.
            </span>
          </div>
          <Link
            href="/login"
            className="rounded-lg bg-[#714B67] px-3 py-1 font-semibold text-white hover:bg-[#5E3C55]"
          >
            Sign In
          </Link>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="bf-card bf-card-interactive p-5">
          <p className="text-xs font-medium text-slate-500">Active Projects</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900">
            {stats.activeProjects}{" "}
            <span className="text-sm font-normal text-slate-400">
              / {projects.length}
            </span>
          </p>
        </div>
        <div className="bf-card bf-card-interactive p-5">
          <p className="text-xs font-medium text-slate-500">Open Tasks</p>
          <p className="mt-1.5 text-2xl font-semibold text-[#714B67]">
            {stats.openTasks}
          </p>
        </div>
        <div className="bf-card bf-card-interactive p-5">
          <p className="text-xs font-medium text-slate-500">Completed Tasks</p>
          <p className="mt-1.5 text-2xl font-semibold text-emerald-700">
            {stats.doneTasks}
          </p>
        </div>
        <div className="bf-card bf-card-interactive p-5">
          <p className="text-xs font-medium text-slate-500">Delivery Progress</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900">
            {stats.completionPct}%
          </p>
        </div>
      </div>

      {/* Filter & View Strip */}
      <div className="bf-card flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            aria-label="Filter by project"
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
          >
            <option value="all">All Projects ({projects.length})</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.projectCode} — {p.name}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as TaskPriority | "all")
            }
            aria-label="Filter by priority"
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
          >
            <option value="all">All Priorities</option>
            {TASK_PRIORITIES.map((p) => (
              <option key={p} value={p} className="capitalize">
                {p.toUpperCase()}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks or assignees..."
              className="h-9 w-56 rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs focus:border-[#714B67] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="inline-flex rounded-xl bg-slate-100/80 p-1">
          <button
            type="button"
            onClick={() => setView("board")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              view === "board"
                ? "bg-white text-[#714B67] shadow-xs"
                : "text-slate-600"
            }`}
          >
            <Kanban className="h-3.5 w-3.5" />
            Task Board
          </button>
          <button
            type="button"
            onClick={() => setView("projects")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              view === "projects"
                ? "bg-white text-[#714B67] shadow-xs"
                : "text-slate-600"
            }`}
          >
            <FolderKanban className="h-3.5 w-3.5" />
            All Projects ({projects.length})
          </button>
          <button
            type="button"
            onClick={() => setView("list")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              view === "list"
                ? "bg-white text-[#714B67] shadow-xs"
                : "text-slate-600"
            }`}
          >
            <List className="h-3.5 w-3.5" />
            Task List
          </button>
        </div>
      </div>

      {/* View 1: Task Kanban Board */}
      {view === "board" && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {TASK_STAGES.map((stage) => {
            const colTasks = filteredTasks.filter((t) => t.stage === stage);
            return (
              <div
                key={stage}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggingTaskId && canEdit) {
                    void handleMoveTask(draggingTaskId, stage);
                    setDraggingTaskId(null);
                  }
                }}
                className="flex min-h-[280px] flex-col rounded-2xl border border-slate-200/75 bg-slate-100/55 p-3.5"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
                    {TASK_STAGE_LABELS[stage]}
                  </span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 shadow-2xs">
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colTasks.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                      No tasks in stage
                    </div>
                  ) : (
                    colTasks.map((task) => (
                      <div
                        key={task.id}
                        draggable={canEdit}
                        onDragStart={() => setDraggingTaskId(task.id)}
                        className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs transition-all hover:border-[#714B67]/40 hover:shadow-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-[#714B67]">
                            {task.taskCode}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${TASK_PRIORITY_STYLES[task.priority]}`}
                          >
                            {task.priority}
                          </span>
                        </div>

                        <p className="mt-1.5 text-xs font-semibold text-slate-900">
                          {task.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {task.projectCode} · {task.projectName}
                        </p>

                        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <UserCheck className="h-3 w-3 text-slate-400" />
                            {task.assigneeName}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3 text-slate-400" />
                            {task.estimatedHours}h
                          </span>
                        </div>

                        {canEdit && (
                          <div className="mt-2 flex items-center justify-between gap-1 pt-1">
                            <select
                              value={task.stage}
                              onChange={(e) =>
                                void handleMoveTask(
                                  task.id,
                                  e.target.value as TaskStage
                                )
                              }
                              className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] text-slate-700"
                            >
                              {TASK_STAGES.map((st) => (
                                <option key={st} value={st}>
                                  {TASK_STAGE_LABELS[st]}
                                </option>
                              ))}
                            </select>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditTask(task)}
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                aria-label="Edit task"
                              >
                                <Edit3 className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteTask(task.id)}
                                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                aria-label="Delete task"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* View 2: All Projects Grid */}
      {view === "projects" && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {projects.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              No projects yet. Create a project to organize tasks and milestones.
            </div>
          ) : (
            projects.map((p) => (
              <div
                key={p.id}
                className="bf-card bf-card-interactive flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#714B67]">
                      {p.projectCode}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${PROJECT_BADGE_STYLES[p.status]}`}
                    >
                      {PROJECT_STATUS_LABELS[p.status]}
                    </span>
                  </div>

                  <h3 className="mt-2 text-base font-bold text-slate-900">
                    {p.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {p.customerCompany
                      ? `${p.customerCompany} · `
                      : "Internal · "}
                    Lead: {p.managerName}
                  </p>
                  {p.description && (
                    <p className="mt-2 line-clamp-2 text-xs text-slate-600">
                      {p.description}
                    </p>
                  )}

                  <div className="mt-4">
                    <div className="flex justify-between text-[11px] font-medium text-slate-600">
                      <span>
                        {p.completedTasks}/{p.totalTasks} tasks done
                      </span>
                      <span>{p.progressPercent}%</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#714B67] transition-all"
                        style={{ width: `${p.progressPercent}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                  <div className="text-slate-600">
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(p.budgetCents)}
                    </span>{" "}
                    · Due {formatDate(p.targetDate)}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedProjectId(p.id);
                        setView("board");
                      }}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#714B67] hover:bg-[#F7F1F5]"
                    >
                      Board
                    </button>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => openEditProject(p)}
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        aria-label="Edit project"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {canDeleteProject && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteProject(p.id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Delete project"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* View 3: Task Table List */}
      {view === "list" && (
        <div className="bf-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200/80 text-left text-xs">
              <thead className="bg-slate-50/70 font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Task #</th>
                  <th className="px-4 py-3">Title & Project</th>
                  <th className="px-4 py-3">Assignee</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Est. Hours</th>
                  <th className="px-4 py-3">Due</th>
                  <th className="px-4 py-3">Stage</th>
                  {canEdit && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTasks.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canEdit ? 8 : 7}
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      No tasks match your filters.
                    </td>
                  </tr>
                ) : (
                  filteredTasks.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-[#714B67]">
                        {t.taskCode}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">
                          {t.title}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {t.projectCode} · {t.projectName}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {t.assigneeName}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${TASK_PRIORITY_STYLES[t.priority]}`}
                        >
                          {t.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-700">
                        {t.estimatedHours}h
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {formatDate(t.dueDate)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
                          {t.stage === "done" && (
                            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                          )}
                          {TASK_STAGE_LABELS[t.stage]}
                        </span>
                      </td>
                      {canEdit && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditTask(t)}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteTask(t.id)}
                              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Project Modal */}
      {projectModalOpen && (
        <div className="bf-modal-backdrop">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-slate-900">
                {editingProject
                  ? `Edit ${editingProject.projectCode}`
                  : "New Project"}
              </h3>
              <button
                type="button"
                onClick={() => setProjectModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveProject} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Project Name *
                </label>
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Status
                  </label>
                  <select
                    value={pStatus}
                    onChange={(e) =>
                      setPStatus(e.target.value as ProjectStatus)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  >
                    {PROJECT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {PROJECT_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Project Manager
                  </label>
                  <select
                    value={pManagerId}
                    onChange={(e) => setPManagerId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  >
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-1">
                  <label className="block text-xs font-medium text-slate-700">
                    Budget ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={pBudget}
                    onChange={(e) => setPBudget(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Target Date
                  </label>
                  <input
                    type="date"
                    value={pTargetDate}
                    onChange={(e) => setPTargetDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Customer (Optional)
                </label>
                <select
                  value={pCustomerId}
                  onChange={(e) => setPCustomerId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="">Internal Project</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.companyName} ({c.name})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProjectModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#714B67] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5E3C55] disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Save Project"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Task Modal */}
      {taskModalOpen && (
        <div className="bf-modal-backdrop">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-slate-900">
                {editingTask ? `Edit ${editingTask.taskCode}` : "New Task"}
              </h3>
              <button
                type="button"
                onClick={() => setTaskModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveTask} className="mt-4 space-y-4">
              {!editingTask && (
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Project *
                  </label>
                  <select
                    required
                    value={tProjectId}
                    onChange={(e) => setTProjectId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.projectCode} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Task Title *
                </label>
                <input
                  type="text"
                  required
                  value={tTitle}
                  onChange={(e) => setTTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Stage
                  </label>
                  <select
                    value={tStage}
                    onChange={(e) => setTStage(e.target.value as TaskStage)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm"
                  >
                    {TASK_STAGES.map((st) => (
                      <option key={st} value={st}>
                        {TASK_STAGE_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Priority
                  </label>
                  <select
                    value={tPriority}
                    onChange={(e) =>
                      setTPriority(e.target.value as TaskPriority)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm"
                  >
                    {TASK_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Est. Hours
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={tEstHours}
                    onChange={(e) => setTEstHours(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Assignee
                  </label>
                  <select
                    value={tAssigneeId}
                    onChange={(e) => setTAssigneeId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="">Unassigned</option>
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={tDueDate}
                    onChange={(e) => setTDueDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={tDesc}
                  onChange={(e) => setTDesc(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTaskModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#714B67] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5E3C55] disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Save Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
