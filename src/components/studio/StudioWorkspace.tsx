"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Eye,
  Layers,
  Play,
  Plus,
  Shield,
  Sliders,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import type { WorkspaceUser } from "@/modules/employees/employee.types";
import {
  AUTOMATION_ACTION_LABELS,
  AUTOMATION_ACTIONS,
  AUTOMATION_TRIGGER_LABELS,
  AUTOMATION_TRIGGERS,
  STUDIO_FIELD_TYPE_LABELS,
  STUDIO_FIELD_TYPES,
  STUDIO_MODULE_LABELS,
  STUDIO_MODULES,
  type StudioAutomationAction,
  type StudioAutomationDTO,
  type StudioAutomationTrigger,
  type StudioFieldDTO,
  type StudioFieldType,
  type StudioTargetModule,
} from "@/modules/studio/studio.types";

interface StudioWorkspaceProps {
  currentUser: WorkspaceUser;
  initialFields: StudioFieldDTO[];
  initialAutomations: StudioAutomationDTO[];
}

const SHORT_DATE = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

function formatDate(iso: string | null): string {
  if (!iso) return "Never run";
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime()) ? "-" : SHORT_DATE.format(dt);
}

const CORE_MODULE_PREVIEW_FIELDS: Record<StudioTargetModule, string[]> = {
  crm: ["Opportunity Title", "Contact Name", "Email", "Estimated Value", "Pipeline Stage"],
  sales: ["Order Number", "Customer", "Order Date", "Line Items", "Total"],
  products: ["SKU", "Product Name", "Category", "Sale Price", "On Hand"],
  inventory: ["Product SKU", "Movement Type", "Quantity Delta", "Warehouse Note"],
  invoices: ["Invoice Number", "Customer", "Due Date", "Balance Due", "Status"],
  projects: ["Project Code", "Project Name", "Customer", "Manager", "Budget"],
  helpdesk: ["Ticket Number", "Subject", "Priority", "Assigned Agent", "SLA Due"],
  employees: ["Full Name", "Email", "Role", "Department", "Job Title"],
};

export function StudioWorkspace({
  currentUser,
  initialFields,
  initialAutomations,
}: StudioWorkspaceProps) {
  const router = useRouter();
  const canEdit = !currentUser.isGuest;

  const [fields, setFields] = useState<StudioFieldDTO[]>(initialFields);
  const [automations, setAutomations] =
    useState<StudioAutomationDTO[]>(initialAutomations);
  const [activeTab, setActiveTab] = useState<
    "fields" | "automations" | "preview"
  >("fields");
  const [moduleFilter, setModuleFilter] = useState<"all" | StudioTargetModule>(
    "all"
  );
  const [previewModule, setPreviewModule] = useState<StudioTargetModule>("crm");

  // Field modal
  const [fieldModalOpen, setFieldModalOpen] = useState(false);
  const [fModule, setFModule] = useState<StudioTargetModule>("crm");
  const [fLabel, setFLabel] = useState("");
  const [fKey, setFKey] = useState("");
  const [fType, setFType] = useState<StudioFieldType>("text");
  const [fOptionsInput, setFOptionsInput] = useState("");
  const [fRequired, setFRequired] = useState(false);
  const [fShowInTable, setFShowInTable] = useState(true);
  const [savingField, setSavingField] = useState(false);

  // Automation modal
  const [autoModalOpen, setAutoModalOpen] = useState(false);
  const [aName, setAName] = useState("");
  const [aModule, setAModule] = useState<StudioTargetModule>("inventory");
  const [aTrigger, setATrigger] =
    useState<StudioAutomationTrigger>("low_stock_detected");
  const [aAction, setAAction] =
    useState<StudioAutomationAction>("post_to_discuss");
  const [savingAuto, setSavingAuto] = useState(false);

  const [actionId, setActionId] = useState<string | null>(null);

  const kpis = useMemo(() => {
    const activeFields = fields.filter((f) => f.isActive).length;
    const activeAutos = automations.filter((a) => a.isActive).length;
    const totalRuns = automations.reduce((sum, a) => sum + a.runCount, 0);
    const extendedModules = new Set([
      ...fields.map((f) => f.targetModule),
      ...automations.map((a) => a.targetModule),
    ]).size;

    return {
      totalFields: fields.length,
      activeFields,
      totalAutos: automations.length,
      activeAutos,
      totalRuns,
      extendedModules,
    };
  }, [fields, automations]);

  const filteredFields = useMemo(() => {
    if (moduleFilter === "all") return fields;
    return fields.filter((f) => f.targetModule === moduleFilter);
  }, [fields, moduleFilter]);

  const previewCustomFields = useMemo(
    () => fields.filter((f) => f.targetModule === previewModule && f.isActive),
    [fields, previewModule]
  );

  function openFieldModal() {
    if (!canEdit) {
      toast.error("Please sign in to customize ERP fields.");
      return;
    }
    setFModule(moduleFilter !== "all" ? moduleFilter : "crm");
    setFLabel("");
    setFKey("");
    setFType("text");
    setFOptionsInput("");
    setFRequired(false);
    setFShowInTable(true);
    setFieldModalOpen(true);
  }

  function openAutoModal() {
    if (!canEdit) {
      toast.error("Please sign in to create workflow automations.");
      return;
    }
    setAName("");
    setAModule("inventory");
    setATrigger("low_stock_detected");
    setAAction("post_to_discuss");
    setAutoModalOpen(true);
  }

  async function handleCreateField(e: FormEvent) {
    e.preventDefault();
    if (!canEdit) return;

    const selectOptions =
      fType === "select"
        ? fOptionsInput
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

    setSavingField(true);
    try {
      const res = await fetch("/api/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "field",
          targetModule: fModule,
          label: fLabel.trim(),
          fieldKey: fKey.trim() || undefined,
          fieldType: fType,
          selectOptions,
          required: fRequired,
          showInTable: fShowInTable,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to add custom field");
      }
      setFields((prev) => [...prev, data.field]);
      toast.success(`Added custom field ${data.field.fieldKey}`);
      setFieldModalOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not add custom field"
      );
    } finally {
      setSavingField(false);
    }
  }

  async function handleCreateAutomation(e: FormEvent) {
    e.preventDefault();
    if (!canEdit) return;

    setSavingAuto(true);
    try {
      const res = await fetch("/api/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "automation",
          name: aName.trim(),
          targetModule: aModule,
          triggerEvent: aTrigger,
          actionType: aAction,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create automation");
      }
      setAutomations((prev) => [data.automation, ...prev]);
      toast.success(`Created rule ${data.automation.ruleCode}`);
      setAutoModalOpen(false);
      setActiveTab("automations");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not create automation"
      );
    } finally {
      setSavingAuto(false);
    }
  }

  async function handleToggleItem(id: string, kind: "field" | "automation") {
    if (!canEdit) return;
    setActionId(id);
    try {
      const res = await fetch(`/api/studio/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, action: "toggle" }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update Studio item");
      }
      if (data.field) {
        setFields((prev) => prev.map((f) => (f.id === id ? data.field : f)));
      }
      if (data.automation) {
        setAutomations((prev) =>
          prev.map((a) => (a.id === id ? data.automation : a))
        );
      }
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update item");
    } finally {
      setActionId(null);
    }
  }

  async function handleRunAutomation(rule: StudioAutomationDTO) {
    if (!canEdit) return;
    setActionId(rule.id);
    try {
      const res = await fetch(`/api/studio/${rule.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "automation", action: "run_now" }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to execute automation");
      }
      setAutomations((prev) =>
        prev.map((a) => (a.id === rule.id ? data.automation : a))
      );
      toast.success(`Executed ${rule.ruleCode}: ${data.automation.lastRunSummary}`);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not execute automation"
      );
    } finally {
      setActionId(null);
    }
  }

  async function handleDeleteItem(id: string, kind: "field" | "automation") {
    if (!canEdit) return;
    setActionId(id);
    try {
      const res = await fetch(`/api/studio/${id}?kind=${kind}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to remove item");
      }
      if (kind === "field") {
        setFields((prev) => prev.filter((f) => f.id !== id));
      } else {
        setAutomations((prev) => prev.filter((a) => a.id !== id));
      }
      toast.success("Removed cleanly");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete item");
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
            <Wrench className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Studio
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Extend BizFlow ERP modules with custom fields, live view previews, and automated workflow triggers.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openAutoModal}
            disabled={!canEdit}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:border-[#714B67]/30 hover:text-[#714B67] disabled:opacity-50"
          >
            <Zap className="h-4 w-4 text-amber-500" />
            <span>New Automation</span>
          </button>

          <button
            type="button"
            onClick={openFieldModal}
            disabled={!canEdit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#714B67] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#5E3D55] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>Add Custom Field</span>
          </button>
        </div>
      </div>

      {/* Guest Preview Notice */}
      {currentUser.isGuest && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#714B67]/25 bg-[#F5EFF3]/70 px-4 py-3 text-sm text-slate-700 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Shield className="h-4 w-4 shrink-0 text-[#714B67]" />
            <span>
              Viewing Studio in <strong>Guest Preview</strong> mode. Sign in to add custom fields or run workflow automations.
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
            <span>Custom Fields</span>
            <Sliders className="h-4 w-4 text-[#714B67]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.totalFields}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {kpis.activeFields} active on forms
          </p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Automation Rules</span>
            <Zap className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.totalAutos}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {kpis.activeAutos} enabled
          </p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Rule Executions</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.totalRuns}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Live database evaluations
          </p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Extended Modules</span>
            <Layers className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.extendedModules}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Out of 8 core models</p>
        </div>
      </div>

      {/* Studio Tabs */}
      <div className="bf-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab("fields")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === "fields"
                  ? "bg-white text-[#714B67] shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Custom Fields ({fields.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("automations")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === "automations"
                  ? "bg-white text-[#714B67] shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Automation Rules ({automations.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("preview")}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === "preview"
                  ? "bg-white text-[#714B67] shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Form Designer Preview</span>
            </button>
          </div>

          {activeTab === "fields" && (
            <select
              value={moduleFilter}
              onChange={(e) =>
                setModuleFilter(e.target.value as "all" | StudioTargetModule)
              }
              aria-label="Filter fields by module"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700 outline-none focus:border-[#714B67]"
            >
              <option value="all">All Target Modules</option>
              {STUDIO_MODULES.map((m) => (
                <option key={m} value={m}>
                  {STUDIO_MODULE_LABELS[m]}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Tab 1: Custom Fields */}
        {activeTab === "fields" && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  <th className="py-2.5 pr-3">Code</th>
                  <th className="py-2.5 pr-3">Target Module</th>
                  <th className="py-2.5 pr-3">Field Label</th>
                  <th className="py-2.5 pr-3">Schema Key</th>
                  <th className="py-2.5 pr-3">Type</th>
                  <th className="py-2.5 pr-3">Options / Flags</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredFields.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-10 text-center text-sm text-slate-500"
                    >
                      No custom fields defined yet. Click{" "}
                      <strong className="text-slate-700">Add Custom Field</strong>{" "}
                      to extend any module schema.
                    </td>
                  </tr>
                ) : (
                  filteredFields.map((fld) => (
                    <tr key={fld.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3 font-mono text-xs font-semibold text-[#714B67]">
                        {fld.fieldCode}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">
                        {STUDIO_MODULE_LABELS[fld.targetModule]}
                      </td>
                      <td className="py-3 pr-3 font-medium text-slate-900">
                        {fld.label}
                      </td>
                      <td className="py-3 pr-3 font-mono text-xs text-slate-600">
                        {fld.fieldKey}
                      </td>
                      <td className="py-3 pr-3">
                        <span className="rounded bg-[#F5EFF3] px-2 py-0.5 text-xs font-semibold text-[#714B67]">
                          {fld.fieldType}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-500">
                        {fld.required ? "Required · " : "Optional · "}
                        {fld.showInTable ? "In List" : "Form Only"}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleToggleItem(fld.id, "field")}
                            disabled={!canEdit || actionId === fld.id}
                            title={fld.isActive ? "Disable field" : "Enable field"}
                            className={`rounded p-1.5 ${
                              fld.isActive
                                ? "text-emerald-600 hover:bg-emerald-50"
                                : "text-slate-400 hover:bg-slate-100"
                            }`}
                          >
                            {fld.isActive ? (
                              <ToggleRight className="h-5 w-5" />
                            ) : (
                              <ToggleLeft className="h-5 w-5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(fld.id, "field")}
                            disabled={!canEdit || actionId === fld.id}
                            title="Delete custom field"
                            className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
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

        {/* Tab 2: Automations */}
        {activeTab === "automations" && (
          <div className="mt-4 space-y-3">
            {automations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
                No workflow automation rules created yet. Click{" "}
                <strong className="text-slate-700">New Automation</strong> to
                trigger live MongoDB checks.
              </div>
            ) : (
              automations.map((rule) => (
                <div
                  key={rule.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#714B67]">
                        {rule.ruleCode}
                      </span>
                      <span className="font-bold text-slate-900">
                        {rule.name}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          rule.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {rule.isActive ? "Active" : "Paused"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      <strong>Trigger:</strong>{" "}
                      {AUTOMATION_TRIGGER_LABELS[rule.triggerEvent]} &rarr;{" "}
                      <strong>Action:</strong>{" "}
                      {AUTOMATION_ACTION_LABELS[rule.actionType]}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Runs: <strong>{rule.runCount}</strong> &middot; Last Run:{" "}
                      {formatDate(rule.lastRunAt)}
                      {rule.lastRunSummary
                        ? ` · Result: ${rule.lastRunSummary}`
                        : ""}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleRunAutomation(rule)}
                          disabled={actionId === rule.id}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#714B67] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#5E3D55] disabled:opacity-50"
                        >
                          <Play className="h-3.5 w-3.5" />
                          <span>Run Now</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleItem(rule.id, "automation")}
                          disabled={actionId === rule.id}
                          title={rule.isActive ? "Pause rule" : "Enable rule"}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
                        >
                          {rule.isActive ? (
                            <ToggleRight className="h-4 w-4 text-emerald-600" />
                          ) : (
                            <ToggleLeft className="h-4 w-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(rule.id, "automation")}
                          disabled={actionId === rule.id}
                          title="Delete rule"
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 3: Live Form Designer Previewer */}
        {activeTab === "preview" && (
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
              <span className="text-xs font-semibold text-slate-700">
                Inspecting Live View Schema For:
              </span>
              <select
                value={previewModule}
                onChange={(e) =>
                  setPreviewModule(e.target.value as StudioTargetModule)
                }
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 outline-none focus:border-[#714B67]"
              >
                {STUDIO_MODULES.map((m) => (
                  <option key={m} value={m}>
                    {STUDIO_MODULE_LABELS[m]}
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-sm font-bold text-slate-900">
                  {STUDIO_MODULE_LABELS[previewModule]} — Rendered Form Layout
                </h3>
                <span className="text-xs text-slate-500">
                  {CORE_MODULE_PREVIEW_FIELDS[previewModule].length} core +{" "}
                  {previewCustomFields.length} Studio fields
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {CORE_MODULE_PREVIEW_FIELDS[previewModule].map((coreLabel) => (
                  <div key={coreLabel}>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      {coreLabel}
                    </label>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-400">
                      Core module field ({coreLabel})
                    </div>
                  </div>
                ))}

                {previewCustomFields.map((cf) => (
                  <div key={cf.id}>
                    <label className="mb-1 flex items-center justify-between text-xs font-semibold text-[#714B67]">
                      <span>
                        {cf.label}
                        {cf.required ? " *" : ""}
                      </span>
                      <span className="font-mono text-[10px] font-normal text-slate-400">
                        {cf.fieldKey}
                      </span>
                    </label>
                    {cf.fieldType === "select" ? (
                      <select className="w-full rounded-lg border border-[#714B67]/30 bg-[#F5EFF3]/30 px-3 py-2 text-xs text-slate-700 outline-none">
                        {(cf.selectOptions.length > 0
                          ? cf.selectOptions
                          : ["Option 1", "Option 2"]
                        ).map((opt) => (
                          <option key={opt}>{opt}</option>
                        ))}
                      </select>
                    ) : cf.fieldType === "boolean" ? (
                      <label className="flex items-center gap-2 rounded-lg border border-[#714B67]/30 bg-[#F5EFF3]/30 px-3 py-2 text-xs text-slate-700">
                        <input type="checkbox" />
                        <span>Checked</span>
                      </label>
                    ) : (
                      <input
                        type={
                          cf.fieldType === "date"
                            ? "date"
                            : cf.fieldType === "number" ||
                                cf.fieldType === "currency"
                              ? "number"
                              : "text"
                        }
                        placeholder={`Custom ${cf.fieldType} value...`}
                        className="w-full rounded-lg border border-[#714B67]/30 bg-[#F5EFF3]/30 px-3 py-2 text-xs text-slate-700 outline-none"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add Custom Field Modal */}
      {fieldModalOpen && (
        <div
          className="bf-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                Add Custom Studio Field
              </h2>
              <button
                type="button"
                onClick={() => setFieldModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateField} className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Target Module *
                  </label>
                  <select
                    value={fModule}
                    onChange={(e) =>
                      setFModule(e.target.value as StudioTargetModule)
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    {STUDIO_MODULES.map((m) => (
                      <option key={m} value={m}>
                        {STUDIO_MODULE_LABELS[m]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Field Type *
                  </label>
                  <select
                    value={fType}
                    onChange={(e) =>
                      setFType(e.target.value as StudioFieldType)
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    {STUDIO_FIELD_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {STUDIO_FIELD_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Field Label *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={fLabel}
                    onChange={(e) => setFLabel(e.target.value)}
                    placeholder="e.g., Account Tier, VAT ID"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Schema Key (Auto `x_*`)
                  </label>
                  <input
                    type="text"
                    value={fKey}
                    onChange={(e) => setFKey(e.target.value)}
                    placeholder="e.g., x_account_tier"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-slate-800 outline-none focus:border-[#714B67]"
                  />
                </div>
              </div>

              {fType === "select" && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Dropdown Choices (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={fOptionsInput}
                    onChange={(e) => setFOptionsInput(e.target.value)}
                    placeholder="Enterprise, Mid-Market, Startup"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-5 text-sm text-slate-700">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={fRequired}
                    onChange={(e) => setFRequired(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#714B67]"
                  />
                  <span>Required field</span>
                </label>

                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={fShowInTable}
                    onChange={(e) => setFShowInTable(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#714B67]"
                  />
                  <span>Show column in list views</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setFieldModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingField}
                  className="rounded-lg bg-[#714B67] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5E3D55] disabled:opacity-50"
                >
                  {savingField ? "Saving..." : "Save Custom Field"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Automation Rule Modal */}
      {autoModalOpen && (
        <div
          className="bf-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                Create Workflow Automation
              </h2>
              <button
                type="button"
                onClick={() => setAutoModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAutomation} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Automation Name *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={aName}
                  onChange={(e) => setAName(e.target.value)}
                  placeholder="e.g., Daily Low Stock Alert to #general"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Target Module
                </label>
                <select
                  value={aModule}
                  onChange={(e) =>
                    setAModule(e.target.value as StudioTargetModule)
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                >
                  {STUDIO_MODULES.map((m) => (
                    <option key={m} value={m}>
                      {STUDIO_MODULE_LABELS[m]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Trigger Condition (Live MongoDB Check)
                </label>
                <select
                  value={aTrigger}
                  onChange={(e) =>
                    setATrigger(e.target.value as StudioAutomationTrigger)
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                >
                  {AUTOMATION_TRIGGERS.map((tr) => (
                    <option key={tr} value={tr}>
                      {AUTOMATION_TRIGGER_LABELS[tr]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Automated Action
                </label>
                <select
                  value={aAction}
                  onChange={(e) =>
                    setAAction(e.target.value as StudioAutomationAction)
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                >
                  {AUTOMATION_ACTIONS.map((ac) => (
                    <option key={ac} value={ac}>
                      {AUTOMATION_ACTION_LABELS[ac]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setAutoModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAuto}
                  className="rounded-lg bg-[#714B67] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5E3D55] disabled:opacity-50"
                >
                  {savingAuto ? "Creating..." : "Create Rule"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
