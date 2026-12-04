"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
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
} from "lucide-react";
import { toast } from "sonner";
import {
  EMPLOYEE_ROLES,
  ROLE_LABELS,
  type EmployeeDTO,
  type EmployeeRole,
} from "@/modules/employees/employee.types";

interface EmployeesDirectoryProps {
  currentUser: EmployeeDTO;
  initialEmployees: EmployeeDTO[];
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
}: EmployeesDirectoryProps) {
  const router = useRouter();
  const [employees, setEmployees] = useState<EmployeeDTO[]>(initialEmployees);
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
    };
  }, [employees]);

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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-2xs">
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
            onClick={() => setStatusFilter("all")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === "all"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Directory ({stats.total})
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter("active")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === "active"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Active ({stats.active})
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter("inactive")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === "inactive"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Inactive ({stats.total - stats.active})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
          <span>
            <strong className="text-slate-900">{stats.departments}</strong>{" "}
            Departments
          </span>
          <span className="text-slate-300">·</span>
          <span>
            <strong className="text-[#714B67]">{stats.admins}</strong>{" "}
            Admin(s)
          </span>
        </div>
      </div>

      {/* RBAC Info Banner for non-admin users */}
      {!isAdmin && (
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
          <Shield className="h-4 w-4 shrink-0 text-slate-400" />
          <span>
            You are viewing the directory in read-only mode (
            <strong>{ROLE_LABELS[currentUser.role]}</strong>). Only
            administrators can create or modify employee accounts.
          </span>
        </div>
      )}

      {/* Odoo Control Panel */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs lg:flex-row lg:items-center lg:justify-between">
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
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">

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

      {/* Create / Edit Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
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
