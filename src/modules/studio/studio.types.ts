export const STUDIO_MODULES = [
  "crm",
  "sales",
  "products",
  "inventory",
  "invoices",
  "projects",
  "helpdesk",
  "employees",
] as const;
export type StudioTargetModule = (typeof STUDIO_MODULES)[number];

export const STUDIO_MODULE_LABELS: Record<StudioTargetModule, string> = {
  crm: "CRM Leads & Customers",
  sales: "Sales Orders",
  products: "Products & eCommerce",
  inventory: "Inventory & Warehouse",
  invoices: "Invoices & Billing",
  projects: "Projects & Tasks",
  helpdesk: "Helpdesk Tickets",
  employees: "HR & Employees",
};

export const STUDIO_FIELD_TYPES = [
  "text",
  "number",
  "currency",
  "date",
  "boolean",
  "select",
] as const;
export type StudioFieldType = (typeof STUDIO_FIELD_TYPES)[number];

export const STUDIO_FIELD_TYPE_LABELS: Record<StudioFieldType, string> = {
  text: "Text / Short String",
  number: "Numeric Value",
  currency: "Currency Amount",
  date: "Date Picker",
  boolean: "Checkbox (Yes/No)",
  select: "Dropdown Choices",
};

export const AUTOMATION_TRIGGERS = [
  "low_stock_detected",
  "overdue_invoice_alert",
  "sla_breach_escalation",
  "won_deal_notification",
  "pending_leave_summary",
] as const;
export type StudioAutomationTrigger = (typeof AUTOMATION_TRIGGERS)[number];

export const AUTOMATION_TRIGGER_LABELS: Record<
  StudioAutomationTrigger,
  string
> = {
  low_stock_detected: "When Inventory SKU drops below reorder level",
  overdue_invoice_alert: "When Customer Invoices become overdue",
  sla_breach_escalation: "When Helpdesk Tickets pass SLA due date",
  won_deal_notification: "When CRM Deals reach Won stage",
  pending_leave_summary: "When HR Leave Requests await approval",
};

export const AUTOMATION_ACTIONS = [
  "post_to_discuss",
  "log_audit_report",
] as const;
export type StudioAutomationAction = (typeof AUTOMATION_ACTIONS)[number];

export const AUTOMATION_ACTION_LABELS: Record<StudioAutomationAction, string> = {
  post_to_discuss: "Post Alert to Discuss (#general)",
  log_audit_report: "Generate Live Studio Execution Summary",
};

export interface StudioFieldDTO {
  id: string;
  fieldCode: string;
  targetModule: StudioTargetModule;
  fieldKey: string;
  label: string;
  fieldType: StudioFieldType;
  selectOptions: string[];
  required: boolean;
  showInTable: boolean;
  isActive: boolean;
  createdByName: string;
  createdAt: string;
}

export interface StudioAutomationDTO {
  id: string;
  ruleCode: string;
  name: string;
  targetModule: StudioTargetModule;
  triggerEvent: StudioAutomationTrigger;
  actionType: StudioAutomationAction;
  isActive: boolean;
  runCount: number;
  lastRunAt: string | null;
  lastRunSummary: string;
  createdByName: string;
  createdAt: string;
}
