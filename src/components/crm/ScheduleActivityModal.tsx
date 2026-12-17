"use client";

import { useState, type FormEvent } from "react";
import { CalendarCheck2, Mail, PhoneCall, Users, X } from "lucide-react";
import {
  CRM_ACTIVITY_TYPE_LABELS,
  CRM_ACTIVITY_TYPES,
  type CrmActivityDTO,
  type CrmActivityType,
} from "@/modules/crm/crm.types";
import type { EmployeeDTO } from "@/modules/employees/employee.types";

export interface ScheduleActivityFormValues {
  activityType: CrmActivityType;
  summary: string;
  dueDate: string;
  dueTime: string;
  assignedToId: string;
  notes: string;
}

interface ScheduleActivityModalProps {
  mode: "create" | "edit";
  initialActivity?: CrmActivityDTO;
  defaultDate: string;
  defaultAssigneeId: string;
  employees: EmployeeDTO[];
  submitting: boolean;
  onClose: () => void;
  onSubmit: (values: ScheduleActivityFormValues) => Promise<void>;
}

interface FormErrors {
  summary?: string;
  dueDate?: string;
}

const ACTIVITY_ICONS: Record<CrmActivityType, typeof CalendarCheck2> = {
  todo: CalendarCheck2,
  call: PhoneCall,
  email: Mail,
  meeting: Users,
};

export function ScheduleActivityModal({
  mode,
  initialActivity,
  defaultDate,
  defaultAssigneeId,
  employees,
  submitting,
  onClose,
  onSubmit,
}: ScheduleActivityModalProps) {
  const activeEmployees = employees.filter((e) => e.isActive);
  const initialAssignee =
    initialActivity?.assignedToId ||
    activeEmployees.find((e) => e.id === defaultAssigneeId)?.id ||
    activeEmployees[0]?.id ||
    defaultAssigneeId;

  const [activityType, setActivityType] = useState<CrmActivityType>(
    initialActivity?.activityType ?? "call"
  );
  const [summary, setSummary] = useState(initialActivity?.summary ?? "");
  const [dueDate, setDueDate] = useState(
    initialActivity?.dueDate ?? defaultDate
  );
  const [dueTime, setDueTime] = useState(initialActivity?.dueTime ?? "");
  const [assignedToId, setAssignedToId] = useState(initialAssignee);
  const [notes, setNotes] = useState(initialActivity?.notes ?? "");
  const [errors, setErrors] = useState<FormErrors>({});

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (!summary.trim()) {
      next.summary = "Activity summary is required.";
    } else if (summary.trim().length < 2) {
      next.summary = "Summary must be at least 2 characters.";
    }

    if (!dueDate.trim()) {
      next.dueDate = "Due date is required.";
    }
    return next;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validate();
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }
    setErrors({});
    await onSubmit({
      activityType,
      summary: summary.trim(),
      dueDate: dueDate.trim(),
      dueTime: dueTime.trim(),
      assignedToId,
      notes: notes.trim(),
    });
  };

  return (
    <div className="bf-modal-backdrop z-60">
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {mode === "create" ? "Schedule Activity" : "Edit Activity"}
            </h2>
            <p className="text-xs text-slate-500">
              {mode === "create"
                ? "Plan a follow-up to-do, call, email, or meeting for this opportunity."
                : "Update the scheduled activity details or assignee."}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close activity modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          className="flex-1 space-y-4 overflow-y-auto p-6"
        >
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Activity Type
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {CRM_ACTIVITY_TYPES.map((type) => {
                const Icon = ACTIVITY_ICONS[type];
                const selected = activityType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setActivityType(type)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      selected
                        ? "border-[#714B67] bg-[#F5EFF3] text-[#714B67]"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{CRM_ACTIVITY_TYPE_LABELS[type]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="activity-summary"
              className="block text-xs font-medium text-slate-700"
            >
              Summary <span className="text-rose-500">*</span>
            </label>
            <input
              id="activity-summary"
              type="text"
              required
              value={summary}
              onChange={(e) => {
                setSummary(e.target.value);
                if (errors.summary) {
                  setErrors((p) => ({ ...p, summary: undefined }));
                }
              }}
              placeholder="Follow-up call to finalize pricing proposal"
              className={`h-9 w-full rounded-lg border px-3 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                errors.summary
                  ? "border-rose-300 focus:border-rose-500 focus:ring-rose-200"
                  : "border-slate-200 focus:border-[#714B67] focus:ring-[#714B67]/20"
              }`}
            />
            {errors.summary && (
              <p className="text-xs text-rose-600">{errors.summary}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="activity-due-date"
                className="block text-xs font-medium text-slate-700"
              >
                Due Date <span className="text-rose-500">*</span>
              </label>
              <input
                id="activity-due-date"
                type="date"
                required
                value={dueDate}
                onChange={(e) => {
                  setDueDate(e.target.value);
                  if (errors.dueDate) {
                    setErrors((p) => ({ ...p, dueDate: undefined }));
                  }
                }}
                className={`h-9 w-full rounded-lg border px-3 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                  errors.dueDate
                    ? "border-rose-300 focus:border-rose-500 focus:ring-rose-200"
                    : "border-slate-200 focus:border-[#714B67] focus:ring-[#714B67]/20"
                }`}
              />
              {errors.dueDate && (
                <p className="text-xs text-rose-600">{errors.dueDate}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="activity-due-time"
                className="block text-xs font-medium text-slate-700"
              >
                Due Time (Optional)
              </label>
              <input
                id="activity-due-time"
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="activity-assigned"
              className="block text-xs font-medium text-slate-700"
            >
              Assigned To
            </label>
            <select
              id="activity-assigned"
              value={assignedToId}
              onChange={(e) => setAssignedToId(e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
            >
              {activeEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="activity-notes"
              className="block text-xs font-medium text-slate-700"
            >
              Notes
            </label>
            <textarea
              id="activity-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Agenda, talking points, or preparation checklist..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-9 rounded-lg bg-[#714B67] px-4 text-sm font-medium text-white shadow-xs hover:bg-[#5E3D55] disabled:opacity-60"
            >
              {submitting
                ? mode === "create"
                  ? "Scheduling..."
                  : "Saving..."
                : mode === "create"
                  ? "Schedule Activity"
                  : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
