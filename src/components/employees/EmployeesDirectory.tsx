"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  LayoutGrid,
  List,
  Mail,
  Pencil,
  Phone,
  Plus,
  Power,
  Search,
  Shield,
  Trash2,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  EMPLOYEE_ROLES,
  LEAVE_STATUS_LABELS,
  LEAVE_TYPE_LABELS,
  LEAVE_TYPES,
  ROLE_LABELS,
  type EmployeeDTO,
  type EmployeeRole,
  type LeaveRequestDTO,
  type LeaveStatus,
  type LeaveType,
  type WorkspaceUser,
} from "@/modules/employees/employee.types";

interface EmployeesDirectoryProps {
  currentUser: WorkspaceUser;
  initialEmployees: EmployeeDTO[];
  initialLeaves?: LeaveRequestDTO[];
}

const ROLE_BADGE_STYLES: Record<EmployeeRole, string> = {
  admin: "border-[#714B67]/25 bg-[#F5EFF3] text-[#714B67]",
  sales: "border-emerald-200 bg-emerald-50 text-emerald-700",
  warehouse: "border-amber-200 bg-amber-50 text-amber-700",
  accountant: "border-sky-200 bg-sky-50 text-sky-700",
};

interface EmployeeFormState {
  name: string;
  email: string;
  password: string;
  role: EmployeeRole;
  department: string;
  jobTitle: string;
  phone: string;
  isActive: boolean;
}

const EMPTY_FORM: EmployeeFormState = {
  name: "",
  email: "",
  password: "",
  role: "sales",
  department: "Sales",
  jobTitle: "Sales Representative",
  phone: "",
  isActive: true,
};

export function EmployeesDirectory({
  currentUser,
  initialEmployees,
  initialLeaves = [],
}: EmployeesDirectoryProps) {
  const router = useRouter();
  const [employees, setEmployees] = useState<EmployeeDTO[]>(initialEmployees);
  const [leaves, setLeaves] = useState<LeaveRequestDTO[]>(initialLeaves);
  const [hrSection, setHrSection] = useState<
    "directory" | "leaves" | "departments"
  >("directory");
  const [leaveStatusFilter, setLeaveStatusFilter] = useState<
    LeaveStatus | "all"
  >("all");
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveEmpId, setLeaveEmpId] = useState(
    currentUser.isGuest ? (initialEmployees[0]?.id ?? "") : currentUser.id
  );
  const [leaveType, setLeaveType] = useState<LeaveType>("vacation");
  const [leaveStart, setLeaveStart] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [leaveEnd, setLeaveEnd] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [leaveReason, setLeaveReason] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<EmployeeRole | "all">("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [viewMode, setViewMode] = useState<"cards" | "list">("cards");

  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteEmp, setConfirmDeleteEmp] = useState<EmployeeDTO | null>(
    null
  );
  const [form, setForm] = useState<EmployeeFormState>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);

  const isAdmin = currentUser.role === "admin";

  const filteredEmployees = useMemo(() => {
    const query = search.trim().toLowerCase();
    return employees.filter((emp) => {
      if (roleFilter !== "all" && emp.role !== roleFilter) return false;
      if (statusFilter === "active" && !emp.isActive) return false;
      if (statusFilter === "inactive" && emp.isActive) return false;
      if (!query) return true;
      return (
        emp.name.toLowerCase().includes(query) ||
        emp.email.toLowerCase().includes(query) ||
        emp.department.toLowerCase().includes(query) ||
        emp.jobTitle.toLowerCase().includes(query)
      );
    });
  }, [employees, search, roleFilter, statusFilter]);

  const stats = useMemo(() => {
    const activeCount = employees.filter((e) => e.isActive).length;
    const adminCount = employees.filter(
      (e) => e.role === "admin" && e.isActive
    ).length;
    const departments = new Set(employees.map((e) => e.department.trim())).size;
    return {
      total: employees.length,
      active: activeCount,
      admins: adminCount,
      departments,
      pendingLeaves: leaves.filter((l) => l.status === "pending").length,
    };
  }, [employees, leaves]);

  const filteredLeaves = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leaves.filter((l) => {
      if (leaveStatusFilter !== "all" && l.status !== leaveStatusFilter)
        return false;
      if (!q) return true;
      return (
        l.leaveNumber.toLowerCase().includes(q) ||
        l.employeeName.toLowerCase().includes(q) ||
        l.department.toLowerCase().includes(q)
      );
    });
  }, [leaves, leaveStatusFilter, search]);

  const departmentSummaries = useMemo(() => {
    const map = new Map<
      string,
      { name: string; total: number; active: number; roles: string[] }
    >();
    for (const emp of employees) {
      const dept = emp.department.trim() || "General";
      const existing = map.get(dept) ?? {
        name: dept,
        total: 0,
        active: 0,
        roles: [],
      };
      existing.total += 1;
      if (emp.isActive) existing.active += 1;
      if (!existing.roles.includes(ROLE_LABELS[emp.role])) {
        existing.roles.push(ROLE_LABELS[emp.role]);
      }
      map.set(dept, existing);
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [employees]);

  const handleSubmitLeave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (currentUser.isGuest || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/employees/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: isAdmin ? leaveEmpId : currentUser.id,
          leaveType,
          startDate: leaveStart,
          endDate: leaveEnd,
          reason: leaveReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to submit leave request.");
        return;
      }
      setLeaves((prev) => [data.leave, ...prev]);
      setLeaveModalOpen(false);
      setLeaveReason("");
      toast.success(`Submitted leave request ${data.leave.leaveNumber}.`);
      router.refresh();
    } catch {
      toast.error("Network error submitting leave request.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewLeave = async (
    id: string,
    action: "approve" | "reject"
  ) => {
    if (!isAdmin || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/employees/leaves/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to review request.");
        return;
      }
      setLeaves((prev) => prev.map((l) => (l.id === id ? data.leave : l)));
      toast.success(
        `${data.leave.leaveNumber} ${action === "approve" ? "approved" : "rejected"}.`
      );
      router.refresh();
    } catch {
      toast.error("Network error updating leave status.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteLeave = async (id: string) => {
    if (currentUser.isGuest || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/employees/leaves/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Unable to cancel leave request.");
        return;
      }
      setLeaves((prev) => prev.filter((l) => l.id !== id));
      toast.success("Leave request cancelled.");
      router.refresh();
    } catch {
      toast.error("Network error deleting leave request.");
    } finally {
      setSubmitting(false);
    }
  };

  const openCreateModal = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setModalMode("create");
  };

  const openEditModal = (employee: EmployeeDTO) => {
    setForm({
      name: employee.name,
      email: employee.email,
      password: "",
      role: employee.role,
      department: employee.department,
      jobTitle: employee.jobTitle,
      phone: employee.phone,
      isActive: employee.isActive,
    });
    setEditingId(employee.id);
    setModalMode("edit");
  };

  const closeModal = () => {
    if (submitting) return;
    setModalMode(null);
    setEditingId(null);
  };

  const handleToggleStatus = async (emp: EmployeeDTO) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/employees/${emp.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !emp.isActive }),
      });
      const data = (await res.json()) as {
        employee?: EmployeeDTO;
        error?: string;
      };
      if (!res.ok || !data.employee) {
        toast.error(data.error ?? "Failed to update employee status.");
        return;
      }
      setEmployees((prev) =>
        prev.map((item) =>
          item.id === data.employee!.id ? data.employee! : item
        )
      );
      toast.success(
        data.employee.isActive
          ? `Activated ${data.employee.name}.`
          : `Deactivated ${data.employee.name}.`
      );
      router.refresh();
    } catch {
      toast.error("Network error while updating status.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteEmployee = async () => {
    if (!confirmDeleteEmp) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/employees/${confirmDeleteEmp.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete employee.");
        return;
      }
      setEmployees((prev) =>
        prev.filter((emp) => emp.id !== confirmDeleteEmp.id)
      );
      toast.success(`Deleted ${confirmDeleteEmp.name}.`);
      setConfirmDeleteEmp(null);
      router.refresh();
    } catch {
      toast.error("Network error while deleting employee.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);

    try {
      if (modalMode === "create") {
        const res = await fetch("/api/employees", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });
        const data = (await res.json()) as {
          employee?: EmployeeDTO;
          error?: string;
        };

        if (!res.ok || !data.employee) {
          toast.error(data.error ?? "Failed to create employee.");
          return;
        }

        setEmployees((prev) => [data.employee!, ...prev]);
        toast.success(`Added ${data.employee.name} to Employees.`);
        setModalMode(null);
        router.refresh();
      } else if (modalMode === "edit" && editingId) {
        const payload: Record<string, unknown> = {
          name: form.name,
          role: form.role,
          department: form.department,
          jobTitle: form.jobTitle,
          phone: form.phone,
          isActive: form.isActive,
        };
        if (form.password.trim()) {
          payload.password = form.password;
        }

        const res = await fetch(`/api/employees/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as {
          employee?: EmployeeDTO;
          error?: string;
        };

        if (!res.ok || !data.employee) {
          toast.error(data.error ?? "Failed to update employee.");
          return;
        }

        setEmployees((prev) =>
          prev.map((emp) =>
            emp.id === data.employee!.id ? data.employee! : emp
          )
        );
        toast.success(`Updated ${data.employee.name}.`);
        setModalMode(null);
        router.refresh();
      }
    } catch {
      toast.error("Network error while saving employee.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Odoo Top Module Sub-Navigation Strip */}
      <div className="bf-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="mr-3 flex items-center gap-2 border-r border-slate-200 pr-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-indigo-600/15 text-indigo-700">
              <Users className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold text-slate-900">
              Employees
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setHrSection("directory");
              setStatusFilter("all");
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              hrSection === "directory" && statusFilter === "all"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Directory ({stats.total})
          </button>

          <button
            type="button"
            onClick={() => {
              setHrSection("directory");
              setStatusFilter("active");
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              hrSection === "directory" && statusFilter === "active"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Active ({stats.active})
          </button>

          <button
            type="button"
            onClick={() => {
              setHrSection("directory");
              setStatusFilter("inactive");
            }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              hrSection === "directory" && statusFilter === "inactive"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Inactive ({stats.total - stats.active})
          </button>

          <button
            type="button"
            onClick={() => setHrSection("leaves")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              hrSection === "leaves"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Time Off ({leaves.length})
          </button>

          <button
            type="button"
            onClick={() => setHrSection("departments")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              hrSection === "departments"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Departments ({stats.departments})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
          <span>
            <strong className="text-slate-900">{stats.pendingLeaves}</strong>{" "}
            Pending Leaves
          </span>
          <span className="text-slate-300">·</span>
          <span>
            <strong className="text-[#714B67]">{stats.admins}</strong>{" "}
            Admin(s)
          </span>
        </div>
      </div>

      {/* RBAC Info Banner for Guest / non-admin users */}
      {!isAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
          <div className="flex items-center gap-2.5">
            <Shield className="h-4 w-4 shrink-0 text-slate-400" />
            <span>
              {currentUser.isGuest ? (
                <>
                  <strong>Guest Preview Mode</strong> — Browse HR staff, time-off
                  requests, and departments freely. Sign in to submit or approve requests.
                </>
              ) : (
                <>
                  Viewing in <strong>{ROLE_LABELS[currentUser.role]}</strong>{" "}
                  mode. You can request time off; only Administrators can add staff or approve leaves.
                </>
              )}
            </span>
          </div>
          {currentUser.isGuest && (
            <Link
              href="/login"
              className="rounded-lg bg-[#714B67] px-3 py-1 font-semibold text-white hover:bg-[#5E3C55]"
            >
              Sign In
            </Link>
          )}
        </div>
      )}

      {hrSection === "directory" && (
        <>

      {/* Odoo Control Panel */}
      <div className="bf-card flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          {isAdmin && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#714B67] px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#5E3D55]"
            >
              <Plus className="h-4 w-4" />
              <span>Add Employee</span>
            </button>
          )}
          <div>
            <p className="text-sm font-semibold text-slate-900">
              {statusFilter === "all"
                ? "Staff Directory"
                : statusFilter === "active"
                  ? "Active Staff"
                  : "Inactive Staff"}
            </p>
            <p className="text-[11px] text-slate-500">
              {filteredEmployees.length} employee(s)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-h-9 flex-1 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 focus-within:border-[#714B67] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#714B67]/20 sm:w-64">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            {roleFilter !== "all" && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#714B67] px-2 py-0.5 text-[11px] font-medium text-white">
                {ROLE_LABELS[roleFilter]}
                <button
                  type="button"
                  onClick={() => setRoleFilter("all")}
                  aria-label="Clear role filter"
                  className="hover:opacity-80"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {statusFilter !== "all" && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded bg-slate-700 px-2 py-0.5 text-[11px] font-medium text-white capitalize">
                {statusFilter}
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
              placeholder="Search name, email, dept..."
              className="w-full min-w-[100px] bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) =>
              setRoleFilter(e.target.value as EmployeeRole | "all")
            }
            aria-label="Filter by role"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#714B67] focus:outline-none"
          >
            <option value="all">All Roles</option>
            {EMPLOYEE_ROLES.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role]}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | "active" | "inactive")
            }
            aria-label="Filter by status"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#714B67] focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

          <div className="inline-flex h-9 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              title="Badge card view"
              className={`inline-flex items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors ${
                viewMode === "cards"
                  ? "bg-white text-[#714B67] shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              title="List view"
              className={`inline-flex items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors ${
                viewMode === "list"
                  ? "bg-white text-[#714B67] shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>List</span>
            </button>
          </div>
        </div>
      </div>

      {/* Odoo HR Badge Card Grid */}
      {viewMode === "cards" && (
        <>
          {filteredEmployees.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-white py-12 text-center text-sm text-slate-500">
              No employees match the current filter.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredEmployees.map((emp) => {
                const initials = emp.name
                  .split(" ")
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((n) => n[0]?.toUpperCase())
                  .join("");
                return (
                  <div
                    key={emp.id}
                    className={`flex flex-col justify-between rounded-xl border bg-white p-4 shadow-2xs transition-all hover:border-slate-300 ${
                      emp.isActive
                        ? "border-slate-200"
                        : "border-slate-200 bg-slate-50/70 opacity-80"
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#F5EFF3] text-base font-bold text-[#714B67]">
                        {initials}
                        <span
                          title={emp.isActive ? "Active" : "Inactive"}
                          className={`absolute -right-1 -bottom-1 h-3.5 w-3.5 rounded-full border-2 border-white ${
                            emp.isActive ? "bg-emerald-500" : "bg-slate-400"
                          }`}
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="truncate text-sm font-semibold text-slate-900">
                            {emp.name}
                            {emp.id === currentUser.id && (
                              <span className="ml-1.5 text-xs font-normal text-[#714B67]">
                                (You)
                              </span>
                            )}
                          </h3>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                              ROLE_BADGE_STYLES[emp.role]
                            }`}
                          >
                            {ROLE_LABELS[emp.role]}
                          </span>
                        </div>

                        <p className="truncate text-xs font-medium text-slate-600">
                          {emp.jobTitle}
                        </p>

                        <p className="mt-1 flex items-center gap-1 truncate text-xs text-slate-500">
                          <Building2 className="h-3 w-3 shrink-0 text-slate-400" />
                          <span className="truncate">{emp.department}</span>
                        </p>
                      </div>
                    </div>

                    <div className="mt-3.5 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-600">
                      <p className="flex items-center gap-1.5 truncate">
                        <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{emp.email}</span>
                      </p>
                      {emp.phone && (
                        <p className="flex items-center gap-1.5 truncate text-slate-500">
                          <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate">{emp.phone}</span>
                        </p>
                      )}
                    </div>

                    {isAdmin && (
                      <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-slate-100 pt-2.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(emp)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Edit</span>
                        </button>

                        {emp.id !== currentUser.id && (
                          <>
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => void handleToggleStatus(emp)}
                              title={
                                emp.isActive
                                  ? "Deactivate account"
                                  : "Activate account"
                              }
                              className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-50"
                            >
                              <Power className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => setConfirmDeleteEmp(emp)}
                              title="Delete employee"
                              className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* List Table View */}
      {viewMode === "list" && (
        <div className="bf-card overflow-hidden">

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Status</th>
                {isAdmin && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td
                    colSpan={isAdmin ? 5 : 4}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    No employees match the current filter.
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F5EFF3] text-xs font-semibold text-[#714B67]">
                          {emp.name
                            .split(" ")
                            .filter(Boolean)
                            .slice(0, 2)
                            .map((n) => n[0]?.toUpperCase())
                            .join("")}
                        </div>
                        <div>
                          <p className="font-medium text-slate-900">
                            {emp.name}
                            {emp.id === currentUser.id && (
                              <span className="ml-2 text-xs font-normal text-[#714B67]">
                                (You)
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-slate-500">{emp.email}</p>
                          {emp.phone && (
                            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                              <Phone className="h-3 w-3" />
                              {emp.phone}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          ROLE_BADGE_STYLES[emp.role]
                        }`}
                      >
                        {ROLE_LABELS[emp.role]}
                      </span>
                    </td>

                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-800">
                        {emp.department}
                      </p>
                      <p className="text-xs text-slate-500">{emp.jobTitle}</p>
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          emp.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            emp.isActive ? "bg-emerald-500" : "bg-slate-400"
                          }`}
                        />
                        {emp.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>

                    {isAdmin && (
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(emp)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>

                          {emp.id !== currentUser.id && (
                            <>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => void handleToggleStatus(emp)}
                                title={
                                  emp.isActive
                                    ? "Deactivate account"
                                    : "Activate account"
                                }
                                className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-50"
                              >
                                <Power className="h-3.5 w-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => setConfirmDeleteEmp(emp)}
                                title="Delete employee"
                                className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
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
        </>
      )}

      {/* Time Off & Leaves View */}
      {hrSection === "leaves" && (
        <div className="space-y-4">
          <div className="bf-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {!currentUser.isGuest && (
                <button
                  type="button"
                  onClick={() => setLeaveModalOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#714B67] px-4 text-xs font-semibold text-white shadow-xs hover:bg-[#5E3D55]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Request Time Off
                </button>
              )}
              {(["all", "pending", "approved", "rejected"] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setLeaveStatusFilter(st)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize ${
                      leaveStatusFilter === st
                        ? "bg-[#F5EFF3] text-[#714B67]"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {st}
                  </button>
                )
              )}
            </div>

            <div className="relative max-w-xs flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search leave #, employee..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm focus:border-[#714B67] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="bf-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200/80 text-left text-xs">
                <thead className="bg-slate-50/70 font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Ref</th>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Leave Type</th>
                    <th className="px-4 py-3">Dates</th>
                    <th className="px-4 py-3">Days</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLeaves.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-10 text-center text-slate-500"
                      >
                        No time-off requests found.
                      </td>
                    </tr>
                  ) : (
                    filteredLeaves.map((lv) => (
                      <tr key={lv.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono font-semibold text-[#714B67]">
                          {lv.leaveNumber}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">
                            {lv.employeeName}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {lv.department}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {LEAVE_TYPE_LABELS[lv.leaveType]}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {lv.startDate.slice(0, 10)} → {lv.endDate.slice(0, 10)}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {lv.daysCount}d
                        </td>
                        <td className="max-w-xs truncate px-4 py-3 text-slate-500">
                          {lv.reason || "-"}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              lv.status === "approved"
                                ? "bg-emerald-50 text-emerald-700"
                                : lv.status === "rejected"
                                  ? "bg-rose-50 text-rose-700"
                                  : "bg-amber-50 text-amber-800"
                            }`}
                          >
                            {LEAVE_STATUS_LABELS[lv.status]}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {isAdmin && lv.status === "pending" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleReviewLeave(lv.id, "approve")
                                  }
                                  className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                                >
                                  <CheckCircle2 className="h-3 w-3" />
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleReviewLeave(lv.id, "reject")
                                  }
                                  className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                                >
                                  <XCircle className="h-3 w-3" />
                                  Reject
                                </button>
                              </>
                            )}
                            {!currentUser.isGuest &&
                              (isAdmin ||
                                (lv.employeeId === currentUser.id &&
                                  lv.status === "pending")) && (
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteLeave(lv.id)}
                                  className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                  aria-label="Cancel leave"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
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
        </div>
      )}

      {/* Departments Summary View */}
      {hrSection === "departments" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {departmentSummaries.map((dept) => (
            <div
              key={dept.name}
              className="bf-card bf-card-interactive flex flex-col justify-between p-5"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="bf-icon-badge">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    {dept.active} active / {dept.total}
                  </span>
                </div>
                <h3 className="mt-3 text-base font-bold text-slate-900">
                  {dept.name}
                </h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {dept.roles.map((r) => (
                    <span
                      key={r}
                      className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                    >
                      {r}
                    </span>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSearch(dept.name);
                  setHrSection("directory");
                }}
                className="mt-4 inline-flex items-center justify-center rounded-xl border border-slate-200 py-2 text-xs font-semibold text-[#714B67] hover:bg-[#F7F1F5]"
              >
                View Department Staff →
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Request Time Off Modal */}
      {leaveModalOpen && (
        <div className="bf-modal-backdrop">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-[#714B67]" />
                <h3 className="text-base font-semibold text-slate-900">
                  Request Time Off
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLeaveModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitLeave} className="mt-4 space-y-4">
              {isAdmin && (
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Employee
                  </label>
                  <select
                    value={leaveEmpId}
                    onChange={(e) => setLeaveEmpId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  >
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name} ({e.department})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Leave Type
                </label>
                <select
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  {LEAVE_TYPES.map((lt) => (
                    <option key={lt} value={lt}>
                      {LEAVE_TYPE_LABELS[lt]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Start Date
                  </label>
                  <input
                    type="date"
                    required
                    value={leaveStart}
                    onChange={(e) => setLeaveStart(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    End Date
                  </label>
                  <input
                    type="date"
                    required
                    value={leaveEnd}
                    onChange={(e) => setLeaveEnd(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Reason / Handover Note
                </label>
                <textarea
                  rows={2}
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setLeaveModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#714B67] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5E3C55] disabled:opacity-50"
                >
                  {submitting ? "Submitting..." : "Submit Request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalMode && (
        <div className="bf-modal-backdrop">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                {modalMode === "create" ? "Add New Employee" : "Edit Employee"}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Work Email
                  </label>
                  <input
                    type="email"
                    required
                    disabled={modalMode === "edit"}
                    value={form.email}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, email: e.target.value }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Role
                  </label>
                  <select
                    value={form.role}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        role: e.target.value as EmployeeRole,
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
                  >
                    {EMPLOYEE_ROLES.map((role) => (
                      <option key={role} value={role}>
                        {ROLE_LABELS[role]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Department
                  </label>
                  <input
                    type="text"
                    required
                    value={form.department}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        department: e.target.value,
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Job Title
                  </label>
                  <input
                    type="text"
                    required
                    value={form.jobTitle}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, jobTitle: e.target.value }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Phone (Optional)
                  </label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, phone: e.target.value }))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  {modalMode === "create"
                    ? "Initial Password (min 8 characters)"
                    : "Reset Password (leave blank to keep current)"}
                </label>
                <input
                  type="password"
                  required={modalMode === "create"}
                  minLength={modalMode === "create" ? 8 : undefined}
                  value={form.password}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, password: e.target.value }))
                  }
                  placeholder={
                    modalMode === "create"
                      ? "At least 8 characters"
                      : "Optional new password"
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
                />
              </div>

              {modalMode === "edit" && (
                <label className="flex items-center gap-2.5 pt-1 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        isActive: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-[#714B67] focus:ring-[#714B67]"
                  />
                  <span>Account is active (can sign in to BizFlow)</span>
                </label>
              )}

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={closeModal}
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
                    : modalMode === "create"
                      ? "Create Employee"
                      : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteEmp && (
        <div className="bf-modal-backdrop">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              Delete Employee?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to delete{" "}
              <strong>{confirmDeleteEmp.name}</strong> ({confirmDeleteEmp.email}
              )? Employees referenced by historical deals, orders, or movements
              cannot be deleted and should be deactivated instead.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmDeleteEmp(null)}
                className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDeleteEmployee()}
                className="h-9 rounded-lg bg-rose-600 px-4 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {submitting ? "Deleting..." : "Delete Employee"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
