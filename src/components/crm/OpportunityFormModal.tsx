"use client";

import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import {
  centsToDollarsInput,
  dollarsToCents,
  formatCurrency,
} from "@/lib/format";
import {
  calculateExpectedValueCents,
  DEFAULT_STAGE_PROBABILITY,
  LEAD_PRIORITIES,
  LEAD_PRIORITY_LABELS,
  LEAD_STAGE_LABELS,
  LEAD_STAGES,
  type CustomerDTO,
  type LeadDTO,
  type LeadPriority,
  type LeadStage,
} from "@/modules/crm/crm.types";
import type { EmployeeDTO } from "@/modules/employees/employee.types";

export interface OpportunityFormValues {
  title: string;
  companyName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  estimatedValueCents: number;
  probability: number;
  expectedClosingDate: string | null;
  priority: number;
  stage: LeadStage;
  description: string;
  assignedToId: string;
  customerId: string | null;
}

interface OpportunityFormModalProps {
  mode: "create" | "edit";
  initialStage?: LeadStage;
  initialLead?: LeadDTO;
  initialCustomerId?: string | null;
  customers?: CustomerDTO[];
  defaultAssigneeId: string;
  employees: EmployeeDTO[];
  submitting: boolean;
  onClose: () => void;
  onSubmit: (values: OpportunityFormValues) => Promise<void>;
}

interface FormErrors {
  title?: string;
  contactEmail?: string;
  estimatedValue?: string;
  probability?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function OpportunityFormModal({
  mode,
  initialStage = "new",
  initialLead,
  initialCustomerId = null,
  customers = [],
  defaultAssigneeId,
  employees,
  submitting,
  onClose,
  onSubmit,
}: OpportunityFormModalProps) {
  const activeEmployees = employees.filter((e) => e.isActive);
  const initialAssignee =
    initialLead?.assignedToId ||
    activeEmployees.find((e) => e.id === defaultAssigneeId)?.id ||
    activeEmployees[0]?.id ||
    defaultAssigneeId;

  const resolvedInitialCustomerId =
    initialLead?.convertedCustomerId ?? initialCustomerId ?? "";
  const prelinkedCustomer = resolvedInitialCustomerId
    ? customers.find((c) => c.id === resolvedInitialCustomerId)
    : undefined;

  const [customerId, setCustomerId] = useState(resolvedInitialCustomerId);
  const [title, setTitle] = useState(initialLead?.title ?? "");
  const [companyName, setCompanyName] = useState(
    initialLead?.companyName ??
      (prelinkedCustomer
        ? prelinkedCustomer.companyName || prelinkedCustomer.name
        : "")
  );
  const [contactName, setContactName] = useState(
    initialLead?.contactName ??
      (prelinkedCustomer
        ? prelinkedCustomer.contactPerson || prelinkedCustomer.name
        : "")
  );
  const [contactEmail, setContactEmail] = useState(
    initialLead?.contactEmail ?? prelinkedCustomer?.email ?? ""
  );
  const [contactPhone, setContactPhone] = useState(
    initialLead?.contactPhone ??
      (prelinkedCustomer
        ? prelinkedCustomer.phone || prelinkedCustomer.mobile
        : "")
  );
  const [estimatedValue, setEstimatedValue] = useState(
    initialLead ? centsToDollarsInput(initialLead.estimatedValueCents) : "0.00"
  );
  const [probability, setProbability] = useState(
    initialLead
      ? String(initialLead.probability)
      : String(DEFAULT_STAGE_PROBABILITY[initialStage])
  );
  const [probabilityTouched, setProbabilityTouched] = useState(
    mode === "edit"
  );
  const [expectedClosingDate, setExpectedClosingDate] = useState(
    initialLead?.expectedClosingDate ?? ""
  );
  const [priority, setPriority] = useState<number>(initialLead?.priority ?? 1);
  const [stage, setStage] = useState<LeadStage>(
    initialLead?.stage ?? initialStage
  );
  const [assignedToId, setAssignedToId] = useState(initialAssignee);
  const [description, setDescription] = useState(
    initialLead?.description ?? ""
  );
  const [errors, setErrors] = useState<FormErrors>({});

  const parsedRevenueCents = dollarsToCents(estimatedValue);
  const parsedProbNum = Number(probability);
  const previewExpectedCents = calculateExpectedValueCents(
    Number.isFinite(parsedRevenueCents) ? parsedRevenueCents : 0,
    Number.isFinite(parsedProbNum) ? parsedProbNum : 0
  );

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};

    if (!title.trim()) {
      nextErrors.title = "Opportunity title is required.";
    } else if (title.trim().length < 2) {
      nextErrors.title = "Opportunity title must be at least 2 characters.";
    }

    if (contactEmail.trim() && !EMAIL_REGEX.test(contactEmail.trim())) {
      nextErrors.contactEmail = "Please enter a valid email address.";
    }

    const revNum = Number(estimatedValue);
    if (
      estimatedValue.trim() === "" ||
      Number.isNaN(revNum) ||
      revNum < 0
    ) {
      nextErrors.estimatedValue = "Expected revenue cannot be negative.";
    }

    const probNum = Number(probability);
    if (
      probability.trim() === "" ||
      Number.isNaN(probNum) ||
      probNum < 0 ||
      probNum > 100
    ) {
      nextErrors.probability = "Probability must be between 0% and 100%.";
    }

    return nextErrors;
  };

  const handleCustomerSelect = (nextCustomerId: string) => {
    setCustomerId(nextCustomerId);
    const chosen = customers.find((c) => c.id === nextCustomerId);
    if (!chosen) return;
    if (!companyName.trim()) {
      setCompanyName(chosen.companyName || chosen.name);
    }
    if (!contactName.trim()) {
      setContactName(chosen.contactPerson || chosen.name);
    }
    if (!contactEmail.trim() && chosen.email) {
      setContactEmail(chosen.email);
    }
    if (!contactPhone.trim() && (chosen.phone || chosen.mobile)) {
      setContactPhone(chosen.phone || chosen.mobile);
    }
  };

  const handleStageChange = (nextStage: LeadStage) => {
    setStage(nextStage);
    if (!probabilityTouched) {
      setProbability(String(DEFAULT_STAGE_PROBABILITY[nextStage]));
    }
  };

  const handleFormSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    await onSubmit({
      title: title.trim(),
      companyName: companyName.trim(),
      contactName: contactName.trim(),
      contactEmail: contactEmail.trim(),
      contactPhone: contactPhone.trim(),
      estimatedValueCents: Math.max(0, dollarsToCents(estimatedValue)),
      probability: Math.round(Math.min(100, Math.max(0, Number(probability)))),
      expectedClosingDate: expectedClosingDate.trim() || null,
      priority,
      stage,
      description: description.trim(),
      assignedToId,
      customerId: customerId || null,
    });
  };

  return (
    <div className="bf-modal-backdrop z-60">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {mode === "create" ? "New CRM Opportunity" : "Edit Opportunity"}
            </h2>
            <p className="text-xs text-slate-500">
              {mode === "create"
                ? "Create a sales opportunity and assign it to a pipeline stage."
                : "Update opportunity details, weighted probability, and stage."}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={(e) => void handleFormSubmit(e)}
          noValidate
          className="flex-1 space-y-4 overflow-y-auto p-6"
        >
          <div className="space-y-1.5">
            <label
              htmlFor="opp-title"
              className="block text-xs font-medium text-slate-700"
            >
              Opportunity Title <span className="text-rose-500">*</span>
            </label>
            <input
              id="opp-title"
              type="text"
              required
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) setErrors((p) => ({ ...p, title: undefined }));
              }}
              placeholder="Office Design Project - 10 Chairs"
              className={`h-9 w-full rounded-lg border px-3 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                errors.title
                  ? "border-rose-300 focus:border-rose-500 focus:ring-rose-200"
                  : "border-slate-200 focus:border-[#714B67] focus:ring-[#714B67]/20"
              }`}
            />
            {errors.title && (
              <p className="text-xs text-rose-600">{errors.title}</p>
            )}
          </div>

          {customers.length > 0 && (
            <div className="space-y-1.5">
              <label
                htmlFor="opp-customer"
                className="block text-xs font-medium text-slate-700"
              >
                Link Existing Customer (Optional)
              </label>
              <select
                id="opp-customer"
                value={customerId}
                onChange={(e) => handleCustomerSelect(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
              >
                <option value="">-- None / Create without link --</option>
                {customers.map((cust) => (
                  <option key={cust.id} value={cust.id}>
                    {cust.name}
                    {cust.companyName && cust.companyName !== cust.name
                      ? ` (${cust.companyName})`
                      : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="opp-company"
                className="block text-xs font-medium text-slate-700"
              >
                Customer / Company Name
              </label>
              <input
                id="opp-company"
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="TechStart Co."
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="opp-contact-name"
                className="block text-xs font-medium text-slate-700"
              >
                Contact Person
              </label>
              <input
                id="opp-contact-name"
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Maya Lin"
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="opp-email"
                className="block text-xs font-medium text-slate-700"
              >
                Email
              </label>
              <input
                id="opp-email"
                type="email"
                value={contactEmail}
                onChange={(e) => {
                  setContactEmail(e.target.value);
                  if (errors.contactEmail) {
                    setErrors((p) => ({ ...p, contactEmail: undefined }));
                  }
                }}
                placeholder="maya@techstart.co"
                className={`h-9 w-full rounded-lg border px-3 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                  errors.contactEmail
                    ? "border-rose-300 focus:border-rose-500 focus:ring-rose-200"
                    : "border-slate-200 focus:border-[#714B67] focus:ring-[#714B67]/20"
                }`}
              />
              {errors.contactEmail && (
                <p className="text-xs text-rose-600">{errors.contactEmail}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="opp-phone"
                className="block text-xs font-medium text-slate-700"
              >
                Phone
              </label>
              <input
                id="opp-phone"
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+1 (555) 234-5678"
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="opp-revenue"
                className="block text-xs font-medium text-slate-700"
              >
                Expected Revenue ($)
              </label>
              <input
                id="opp-revenue"
                type="number"
                step="0.01"
                min="0"
                value={estimatedValue}
                onChange={(e) => {
                  setEstimatedValue(e.target.value);
                  if (errors.estimatedValue) {
                    setErrors((p) => ({ ...p, estimatedValue: undefined }));
                  }
                }}
                className={`h-9 w-full rounded-lg border px-3 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                  errors.estimatedValue
                    ? "border-rose-300 focus:border-rose-500 focus:ring-rose-200"
                    : "border-slate-200 focus:border-[#714B67] focus:ring-[#714B67]/20"
                }`}
              />
              {errors.estimatedValue && (
                <p className="text-xs text-rose-600">{errors.estimatedValue}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="opp-probability"
                className="block text-xs font-medium text-slate-700"
              >
                Probability (%)
              </label>
              <input
                id="opp-probability"
                type="number"
                min="0"
                max="100"
                step="1"
                value={probability}
                onChange={(e) => {
                  setProbabilityTouched(true);
                  setProbability(e.target.value);
                  if (errors.probability) {
                    setErrors((p) => ({ ...p, probability: undefined }));
                  }
                }}
                className={`h-9 w-full rounded-lg border px-3 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                  errors.probability
                    ? "border-rose-300 focus:border-rose-500 focus:ring-rose-200"
                    : "border-slate-200 focus:border-[#714B67] focus:ring-[#714B67]/20"
                }`}
              />
              {errors.probability && (
                <p className="text-xs text-rose-600">{errors.probability}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="opp-closing-date"
                className="block text-xs font-medium text-slate-700"
              >
                Expected Closing Date
              </label>
              <input
                id="opp-closing-date"
                type="date"
                value={expectedClosingDate}
                onChange={(e) => setExpectedClosingDate(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#714B67]/15 bg-[#F7F1F5] px-4 py-2.5 text-xs">
            <span className="font-medium text-[#5E3D55]">
              Expected Value (Revenue × Probability / 100)
            </span>
            <span className="text-sm font-semibold text-[#714B67]">
              {formatCurrency(previewExpectedCents)}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="opp-salesperson"
                className="block text-xs font-medium text-slate-700"
              >
                Salesperson
              </label>
              <select
                id="opp-salesperson"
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
                htmlFor="opp-priority"
                className="block text-xs font-medium text-slate-700"
              >
                Priority
              </label>
              <select
                id="opp-priority"
                value={priority}
                onChange={(e) => setPriority(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
              >
                {LEAD_PRIORITIES.map((p: LeadPriority) => (
                  <option key={p} value={p}>
                    {LEAD_PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="opp-stage"
                className="block text-xs font-medium text-slate-700"
              >
                Stage
              </label>
              <select
                id="opp-stage"
                value={stage}
                onChange={(e) => handleStageChange(e.target.value as LeadStage)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 focus:outline-none"
              >
                {LEAD_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {LEAD_STAGE_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="opp-description"
              className="block text-xs font-medium text-slate-700"
            >
              Description
            </label>
            <textarea
              id="opp-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summarize customer requirements, scope, or next closing milestones..."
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
                  ? "Creating..."
                  : "Saving..."
                : mode === "create"
                  ? "Create Opportunity"
                  : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
