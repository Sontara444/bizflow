import {
  CRM_ACTIVITY_FILTER_OPTIONS,
  LEAD_GROUP_BY_OPTIONS,
  LEAD_PRIORITIES,
  LEAD_SORT_OPTIONS,
  LEAD_STAGES,
  type CrmActivityFilter,
  type LeadGroupBy,
  type LeadPriority,
  type LeadSortOption,
  type LeadStage,
} from "@/modules/crm/crm.types";

export interface CrmFilterState {
  search: string;
  stage: LeadStage | "all";
  priority: LeadPriority | "all";
  assignedToId: string; // "all" or employee ObjectId
  customerId: string; // "all" | "unlinked" or customer ObjectId
  closingFrom: string; // "" or YYYY-MM-DD
  closingTo: string; // "" or YYYY-MM-DD
  minRevenueDollars: string; // "" or numeric string in dollars
  maxRevenueDollars: string; // "" or numeric string in dollars
  minProbability: string; // "" or 0..100 numeric string
  maxProbability: string; // "" or 0..100 numeric string
  activityStatus: CrmActivityFilter | "all";
  sortBy: LeadSortOption;
  groupBy: LeadGroupBy;
  view: "pipeline" | "list" | "customers";
}

export const CRM_FILTER_DEFAULTS: CrmFilterState = {
  search: "",
  stage: "all",
  priority: "all",
  assignedToId: "all",
  customerId: "all",
  closingFrom: "",
  closingTo: "",
  minRevenueDollars: "",
  maxRevenueDollars: "",
  minProbability: "",
  maxProbability: "",
  activityStatus: "all",
  sortBy: "newest",
  groupBy: "stage",
  view: "pipeline",
};

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;
const YMD_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function parseValidYmd(value: string | undefined): string {
  if (!value) return "";
  const trimmed = value.trim();
  if (!YMD_REGEX.test(trimmed)) return "";
  const [y, m, d] = trimmed.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
    ? trimmed
    : "";
}

function parseNonNegNumberStr(value: string | undefined, maxVal?: number): string {
  if (!value || !value.trim()) return "";
  const num = Number(value.trim());
  if (!Number.isFinite(num) || num < 0) return "";
  if (maxVal !== undefined && num > maxVal) return "";
  return String(num);
}

export function parsePriorityParam(
  raw: string | undefined
): LeadPriority | "all" {
  if (!raw) return "all";
  const normalized = raw.trim().toLowerCase();
  if (normalized === "low" || normalized === "0") return 0;
  if (normalized === "normal" || normalized === "medium" || normalized === "1") {
    return 1;
  }
  if (normalized === "high" || normalized === "2") return 2;
  if (normalized === "urgent" || normalized === "3") return 3;
  const asNum = Number(normalized);
  if ((LEAD_PRIORITIES as readonly number[]).includes(asNum)) {
    return asNum as LeadPriority;
  }
  return "all";
}

function firstParam(
  params: Record<string, string | string[] | undefined>,
  key: string
): string | undefined {
  const val = params[key];
  return Array.isArray(val) ? val[0] : val;
}

/**
 * Safely parses URL searchParams on `/crm` without throwing on malformed query strings.
 */
export function parseCrmUrlSearchParams(
  rawParams: Record<string, string | string[] | undefined>
): CrmFilterState {
  const rawSearch = firstParam(rawParams, "search")?.slice(0, 120) ?? "";
  const rawStage = firstParam(rawParams, "stage");
  const stage: LeadStage | "all" =
    rawStage && (LEAD_STAGES as readonly string[]).includes(rawStage)
      ? (rawStage as LeadStage)
      : "all";

  const priority = parsePriorityParam(firstParam(rawParams, "priority"));

  const rawSalesperson = firstParam(rawParams, "salesperson")?.trim() ?? "";
  const assignedToId = OBJECT_ID_REGEX.test(rawSalesperson)
    ? rawSalesperson
    : "all";

  const rawCustomer = firstParam(rawParams, "customer")?.trim() ?? "";
  const customerId =
    rawCustomer === "unlinked" || OBJECT_ID_REGEX.test(rawCustomer)
      ? rawCustomer
      : "all";

  const closingFrom = parseValidYmd(firstParam(rawParams, "closingFrom"));
  const closingTo = parseValidYmd(firstParam(rawParams, "closingTo"));
  const safeClosingTo =
    closingFrom && closingTo && closingTo < closingFrom ? "" : closingTo;

  const minRevenueDollars = parseNonNegNumberStr(
    firstParam(rawParams, "minRevenue")
  );
  const maxRevenueDollars = parseNonNegNumberStr(
    firstParam(rawParams, "maxRevenue")
  );
  const safeMaxRev =
    minRevenueDollars &&
    maxRevenueDollars &&
    Number(maxRevenueDollars) < Number(minRevenueDollars)
      ? ""
      : maxRevenueDollars;

  const minProbability = parseNonNegNumberStr(
    firstParam(rawParams, "minProb"),
    100
  );
  const maxProbability = parseNonNegNumberStr(
    firstParam(rawParams, "maxProb"),
    100
  );
  const safeMaxProb =
    minProbability &&
    maxProbability &&
    Number(maxProbability) < Number(minProbability)
      ? ""
      : maxProbability;

  const rawActivity = firstParam(rawParams, "activity");
  const activityStatus: CrmActivityFilter | "all" =
    rawActivity &&
    (CRM_ACTIVITY_FILTER_OPTIONS as readonly string[]).includes(rawActivity)
      ? (rawActivity as CrmActivityFilter)
      : "all";

  const rawSort = firstParam(rawParams, "sort");
  const sortBy: LeadSortOption =
    rawSort && (LEAD_SORT_OPTIONS as readonly string[]).includes(rawSort)
      ? (rawSort as LeadSortOption)
      : "newest";

  const rawGroup = firstParam(rawParams, "groupBy");
  const groupBy: LeadGroupBy =
    rawGroup && (LEAD_GROUP_BY_OPTIONS as readonly string[]).includes(rawGroup)
      ? (rawGroup as LeadGroupBy)
      : "stage";

  const rawView = firstParam(rawParams, "view");
  const view: CrmFilterState["view"] =
    rawView === "list" || rawView === "customers" ? rawView : "pipeline";

  return {
    search: rawSearch,
    stage,
    priority,
    assignedToId,
    customerId,
    closingFrom,
    closingTo: safeClosingTo,
    minRevenueDollars,
    maxRevenueDollars: safeMaxRev,
    minProbability,
    maxProbability: safeMaxProb,
    activityStatus,
    sortBy,
    groupBy,
    view,
  };
}

/**
 * Builds clean URL query params reflecting non-default CRM filter/sort/view state.
 */
export function buildCrmUrlQueryString(state: CrmFilterState): string {
  const params = new URLSearchParams();
  if (state.search.trim()) params.set("search", state.search.trim());
  if (state.stage !== "all") params.set("stage", state.stage);
  if (state.priority !== "all") params.set("priority", String(state.priority));
  if (state.assignedToId !== "all") params.set("salesperson", state.assignedToId);
  if (state.customerId !== "all") params.set("customer", state.customerId);
  if (state.closingFrom) params.set("closingFrom", state.closingFrom);
  if (state.closingTo) params.set("closingTo", state.closingTo);
  if (state.minRevenueDollars.trim()) {
    params.set("minRevenue", state.minRevenueDollars.trim());
  }
  if (state.maxRevenueDollars.trim()) {
    params.set("maxRevenue", state.maxRevenueDollars.trim());
  }
  if (state.minProbability.trim()) {
    params.set("minProb", state.minProbability.trim());
  }
  if (state.maxProbability.trim()) {
    params.set("maxProb", state.maxProbability.trim());
  }
  if (state.activityStatus !== "all") {
    params.set("activity", state.activityStatus);
  }
  if (state.sortBy !== "newest") params.set("sort", state.sortBy);
  if (state.groupBy !== "stage") params.set("groupBy", state.groupBy);
  if (state.view !== "pipeline") params.set("view", state.view);
  return params.toString();
}

/**
 * Builds backend API query params for `/api/crm/leads` (converting dollar revenue to cents).
 */
export function buildLeadApiQueryString(state: CrmFilterState): string {
  const params = new URLSearchParams();
  if (state.search.trim()) params.set("search", state.search.trim());
  if (state.stage !== "all") params.set("stage", state.stage);
  if (state.priority !== "all") params.set("priority", String(state.priority));
  if (state.assignedToId !== "all") {
    params.set("assignedToId", state.assignedToId);
  }
  if (state.customerId !== "all") params.set("customerId", state.customerId);
  if (state.closingFrom) params.set("closingFrom", state.closingFrom);
  if (state.closingTo) params.set("closingTo", state.closingTo);

  const minRev = state.minRevenueDollars.trim();
  const maxRev = state.maxRevenueDollars.trim();
  const minRevNum = minRev ? Number(minRev) : NaN;
  const maxRevNum = maxRev ? Number(maxRev) : NaN;

  if (Number.isFinite(minRevNum) && minRevNum >= 0) {
    params.set("minRevenueCents", String(Math.round(minRevNum * 100)));
  }
  if (
    Number.isFinite(maxRevNum) &&
    maxRevNum >= 0 &&
    (!Number.isFinite(minRevNum) || maxRevNum >= minRevNum)
  ) {
    params.set("maxRevenueCents", String(Math.round(maxRevNum * 100)));
  }

  const minProb = state.minProbability.trim();
  const maxProb = state.maxProbability.trim();
  const minProbNum = minProb ? Number(minProb) : NaN;
  const maxProbNum = maxProb ? Number(maxProb) : NaN;

  if (Number.isFinite(minProbNum) && minProbNum >= 0 && minProbNum <= 100) {
    params.set("minProbability", String(minProbNum));
  }
  if (
    Number.isFinite(maxProbNum) &&
    maxProbNum >= 0 &&
    maxProbNum <= 100 &&
    (!Number.isFinite(minProbNum) || maxProbNum >= minProbNum)
  ) {
    params.set("maxProbability", String(maxProbNum));
  }

  if (state.activityStatus !== "all") {
    params.set("activityStatus", state.activityStatus);
  }
  if (state.sortBy !== "newest") {
    params.set("sortBy", state.sortBy);
  }

  return params.toString();
}

export function countActiveLeadFilters(state: CrmFilterState): number {
  let count = 0;
  if (state.stage !== "all") count += 1;
  if (state.priority !== "all") count += 1;
  if (state.assignedToId !== "all") count += 1;
  if (state.customerId !== "all") count += 1;
  if (state.closingFrom || state.closingTo) count += 1;
  if (state.minRevenueDollars.trim() || state.maxRevenueDollars.trim()) {
    count += 1;
  }
  if (state.minProbability.trim() || state.maxProbability.trim()) count += 1;
  if (state.activityStatus !== "all") count += 1;
  return count;
}

export function hasAnySearchOrLeadFilter(state: CrmFilterState): boolean {
  return (
    state.search.trim().length > 0 ||
    countActiveLeadFilters(state) > 0 ||
    state.sortBy !== "newest"
  );
}
