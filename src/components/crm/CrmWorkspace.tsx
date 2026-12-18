"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Columns3,
  Eye,
  Filter,
  Handshake,
  Layers,
  LayoutGrid,
  List,
  Mail,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Shield,
  ShoppingCart,
  SlidersHorizontal,
  Star,
  Trash2,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  CustomerFormModal,
  type CustomerFormValues,
} from "@/components/crm/CustomerFormModal";
import {
  OpportunityFormModal,
  type OpportunityFormValues,
} from "@/components/crm/OpportunityFormModal";
import { formatCurrency } from "@/lib/format";
import {
  buildCrmUrlQueryString,
  buildLeadApiQueryString,
  countActiveLeadFilters,
  CRM_FILTER_DEFAULTS,
  hasAnySearchOrLeadFilter,
  type CrmFilterState,
} from "@/modules/crm/crm-filters";
import {
  CRM_ACTIVITY_FILTER_LABELS,
  CRM_ACTIVITY_FILTER_OPTIONS,
  CUSTOMER_TYPE_LABELS,
  CUSTOMER_TYPES,
  LEAD_GROUP_BY_OPTIONS,
  LEAD_PRIORITIES,
  LEAD_PRIORITY_LABELS,
  LEAD_SORT_LABELS,
  LEAD_SORT_OPTIONS,
  LEAD_STAGE_LABELS,
  LEAD_STAGES,
  type CrmActivityFilter,
  type CustomerDTO,
  type CustomerType,
  type LeadDTO,
  type LeadGroupBy,
  type LeadPriority,
  type LeadSortOption,
  type LeadStage,
} from "@/modules/crm/crm.types";
import {
  ROLE_LABELS,
  type EmployeeDTO,
  type WorkspaceUser,
} from "@/modules/employees/employee.types";

interface CrmWorkspaceProps {
  currentUser: WorkspaceUser;
  initialLeads: LeadDTO[];
  initialCustomers: CustomerDTO[];
  employees: EmployeeDTO[];
  initialFilters?: CrmFilterState;
}

const STAGE_BADGE_STYLES: Record<LeadStage, string> = {
  new: "border-slate-200 bg-slate-100 text-slate-700",
  qualified: "border-sky-200 bg-sky-50 text-sky-700",
  proposal: "border-amber-200 bg-amber-50 text-amber-700",
  won: "border-emerald-200 bg-emerald-50 text-emerald-700",
  lost: "border-rose-200 bg-rose-50 text-rose-700",
};

const STAGE_PROGRESS_COLORS: Record<LeadStage, string> = {
  new: "bg-emerald-500",
  qualified: "bg-sky-500",
  proposal: "bg-amber-500",
  won: "bg-emerald-600",
  lost: "bg-rose-400",
};

const PRIORITY_BADGE_STYLES: Record<LeadPriority, string> = {
  0: "bg-slate-100 text-slate-600",
  1: "bg-sky-50 text-sky-700",
  2: "bg-amber-50 text-amber-700",
  3: "bg-rose-50 text-rose-700",
};

function normalizePriority(value: number | undefined): LeadPriority {
  if (value === 0 || value === 1 || value === 2 || value === 3) {
    return value;
  }
  return 1;
}

function getInitials(name: string): string {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "BF"
  );
}

const GROUP_BY_LABELS: Record<LeadGroupBy, string> = {
  stage: "Stage",
  owner: "Salesperson",
  customer: "Customer",
};

type CustomerSortKey = "created_desc" | "created_asc" | "name_asc" | "name_desc";

async function requestLeadsFromApi(
  queryString = "",
  signal?: AbortSignal
): Promise<{ leads?: LeadDTO[]; error?: string }> {
  const url = queryString ? `/api/crm/leads?${queryString}` : "/api/crm/leads";
  const res = await fetch(url, {
    cache: "no-store",
    signal,
  });
  const data = (await res.json()) as {
    leads?: LeadDTO[];
    error?: string;
  };
  if (!res.ok || !Array.isArray(data.leads)) {
    return {
      error: data.error ?? "Unable to load CRM opportunities from the server.",
    };
  }
  return { leads: data.leads };
}

async function requestCustomersFromApi(
  signal?: AbortSignal
): Promise<{ customers?: CustomerDTO[]; error?: string }> {
  const res = await fetch("/api/crm/customers", {
    cache: "no-store",
    signal,
  });
  const data = (await res.json()) as {
    customers?: CustomerDTO[];
    error?: string;
  };
  if (!res.ok || !Array.isArray(data.customers)) {
    return {
      error: data.error ?? "Unable to load CRM customers from the server.",
    };
  }
  return { customers: data.customers };
}

export function CrmWorkspace({
  currentUser,
  initialLeads,
  initialCustomers,
  employees,
  initialFilters,
}: CrmWorkspaceProps) {
  const router = useRouter();
  const resolvedInitialFilters = initialFilters ?? CRM_FILTER_DEFAULTS;
  const [leads, setLeads] = useState<LeadDTO[]>(initialLeads);
  const [prevInitialLeads, setPrevInitialLeads] =
    useState<LeadDTO[]>(initialLeads);
  const [customers, setCustomers] = useState<CustomerDTO[]>(initialCustomers);
  const [prevInitialCustomers, setPrevInitialCustomers] =
    useState<CustomerDTO[]>(initialCustomers);

  if (initialLeads !== prevInitialLeads) {
    setPrevInitialLeads(initialLeads);
    setLeads(initialLeads);
  }

  if (initialCustomers !== prevInitialCustomers) {
    setPrevInitialCustomers(initialCustomers);
    setCustomers(initialCustomers);
  }

  const [activeView, setActiveView] = useState<
    "pipeline" | "list" | "customers"
  >(resolvedInitialFilters.view);
  const [groupBy, setGroupBy] = useState<LeadGroupBy>(
    resolvedInitialFilters.groupBy
  );
  const [search, setSearch] = useState(resolvedInitialFilters.search);
  const [stageFilter, setStageFilter] = useState<LeadStage | "all">(
    resolvedInitialFilters.stage
  );
  const [priorityFilter, setPriorityFilter] = useState<LeadPriority | "all">(
    resolvedInitialFilters.priority
  );
  const [salespersonFilter, setSalespersonFilter] = useState<string>(
    resolvedInitialFilters.assignedToId
  );
  const [customerFilter, setCustomerFilter] = useState<string>(
    resolvedInitialFilters.customerId
  );
  const [closingFrom, setClosingFrom] = useState<string>(
    resolvedInitialFilters.closingFrom
  );
  const [closingTo, setClosingTo] = useState<string>(
    resolvedInitialFilters.closingTo
  );
  const [minRevenueDollars, setMinRevenueDollars] = useState<string>(
    resolvedInitialFilters.minRevenueDollars
  );
  const [maxRevenueDollars, setMaxRevenueDollars] = useState<string>(
    resolvedInitialFilters.maxRevenueDollars
  );
  const [minProbability, setMinProbability] = useState<string>(
    resolvedInitialFilters.minProbability
  );
  const [maxProbability, setMaxProbability] = useState<string>(
    resolvedInitialFilters.maxProbability
  );
  const [activityFilter, setActivityFilter] = useState<
    CrmActivityFilter | "all"
  >(resolvedInitialFilters.activityStatus);
  const [leadSort, setLeadSort] = useState<LeadSortOption>(
    resolvedInitialFilters.sortBy
  );
  const [showFiltersPanel, setShowFiltersPanel] = useState<boolean>(
    () => countActiveLeadFilters(resolvedInitialFilters) > 0
  );

  const [customerTypeFilter, setCustomerTypeFilter] = useState<
    CustomerType | "all"
  >("all");
  const [customerSort, setCustomerSort] =
    useState<CustomerSortKey>("created_desc");
  const [customerViewMode, setCustomerViewMode] = useState<"list" | "cards">(
    "list"
  );
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);

  // Modals
  const [opportunityModal, setOpportunityModal] = useState<
    | { mode: "create"; initialStage: LeadStage }
    | { mode: "edit"; lead: LeadDTO }
    | null
  >(null);
  const [leadToDelete, setLeadToDelete] = useState<LeadDTO | null>(null);
  const [customerModal, setCustomerModal] = useState<
    | { mode: "create" }
    | { mode: "edit"; customer: CustomerDTO }
    | null
  >(null);
  const [confirmDeleteCustomer, setConfirmDeleteCustomer] =
    useState<CustomerDTO | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [loadingLeads, setLoadingLeads] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const syncSeqRef = useRef(0);
  const customerSyncSeqRef = useRef(0);
  const isInitialMountRef = useRef(true);

  const currentCrmState = useMemo<CrmFilterState>(
    () => ({
      search,
      stage: stageFilter,
      priority: priorityFilter,
      assignedToId: salespersonFilter,
      customerId: customerFilter,
      closingFrom,
      closingTo,
      minRevenueDollars,
      maxRevenueDollars,
      minProbability,
      maxProbability,
      activityStatus: activityFilter,
      sortBy: leadSort,
      groupBy,
      view: activeView,
    }),
    [
      search,
      stageFilter,
      priorityFilter,
      salespersonFilter,
      customerFilter,
      closingFrom,
      closingTo,
      minRevenueDollars,
      maxRevenueDollars,
      minProbability,
      maxProbability,
      activityFilter,
      leadSort,
      groupBy,
      activeView,
    ]
  );

  const apiQueryString = useMemo(
    () => buildLeadApiQueryString(currentCrmState),
    [currentCrmState]
  );
  const urlQueryString = useMemo(
    () => buildCrmUrlQueryString(currentCrmState),
    [currentCrmState]
  );
  const activeFilterCount = useMemo(
    () => countActiveLeadFilters(currentCrmState),
    [currentCrmState]
  );
  const hasActiveLeadSearchOrFilters = useMemo(
    () => hasAnySearchOrLeadFilter(currentCrmState),
    [currentCrmState]
  );
  const onlyMyDeals = salespersonFilter === currentUser.id;

  const filterValidationMessage = useMemo(() => {
    if (closingFrom && closingTo && closingFrom > closingTo) {
      return "Closing From date cannot be later than To date.";
    }
    const minRev = minRevenueDollars.trim() ? Number(minRevenueDollars) : NaN;
    const maxRev = maxRevenueDollars.trim() ? Number(maxRevenueDollars) : NaN;
    if (Number.isFinite(minRev) && Number.isFinite(maxRev) && minRev > maxRev) {
      return "Minimum expected revenue cannot exceed maximum revenue.";
    }
    const minProb = minProbability.trim() ? Number(minProbability) : NaN;
    const maxProb = maxProbability.trim() ? Number(maxProbability) : NaN;
    if (
      Number.isFinite(minProb) &&
      Number.isFinite(maxProb) &&
      minProb > maxProb
    ) {
      return "Minimum probability cannot exceed maximum probability.";
    }
    return null;
  }, [
    closingFrom,
    closingTo,
    minRevenueDollars,
    maxRevenueDollars,
    minProbability,
    maxProbability,
  ]);

  const apiQueryStringRef = useRef(apiQueryString);
  useEffect(() => {
    apiQueryStringRef.current = apiQueryString;
  }, [apiQueryString]);

  const fetchLeadsFromApi = useCallback(
    async (signal?: AbortSignal, queryOverride?: string) => {
      const seq = ++syncSeqRef.current;
      const query = queryOverride ?? apiQueryStringRef.current;
      try {
        const result = await requestLeadsFromApi(query, signal);
        if (seq !== syncSeqRef.current) return;
        if (result.leads) {
          setLeads(result.leads);
          setLoadError(null);
        } else {
          setLoadError(
            result.error ?? "Unable to load CRM opportunities from the server."
          );
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (seq === syncSeqRef.current) {
          setLoadError("Unable to reach the CRM API to refresh opportunities.");
        }
      } finally {
        if (seq === syncSeqRef.current) {
          setLoadingLeads(false);
        }
      }
    },
    []
  );

  const fetchCustomersFromApi = useCallback(async (signal?: AbortSignal) => {
    const seq = ++customerSyncSeqRef.current;
    try {
      const result = await requestCustomersFromApi(signal);
      if (seq !== customerSyncSeqRef.current) return;
      if (result.customers) {
        setCustomers(result.customers);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
    }
  }, []);

  const handleRetryLoadLeads = () => {
    setLoadingLeads(true);
    void fetchLeadsFromApi(undefined, apiQueryString);
    void fetchCustomersFromApi();
  };

  const handleClearAllFilters = () => {
    setSearch("");
    setStageFilter("all");
    setPriorityFilter("all");
    setSalespersonFilter("all");
    setCustomerFilter("all");
    setClosingFrom("");
    setClosingTo("");
    setMinRevenueDollars("");
    setMaxRevenueDollars("");
    setMinProbability("");
    setMaxProbability("");
    setActivityFilter("all");
    setLeadSort("newest");
    setCustomerTypeFilter("all");
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const nextUrl = urlQueryString ? `/crm?${urlQueryString}` : "/crm";
    const currentRelative = `${window.location.pathname}${window.location.search}`;
    if (currentRelative !== nextUrl) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, [urlQueryString]);

  useEffect(() => {
    const controller = new AbortController();
    const seq = ++syncSeqRef.current;
    const delayMs = isInitialMountRef.current ? 0 : 200;
    isInitialMountRef.current = false;

    const timer = window.setTimeout(() => {
      async function syncLeads() {
        try {
          const result = await requestLeadsFromApi(
            apiQueryString,
            controller.signal
          );
          if (seq !== syncSeqRef.current) return;
          if (result.leads) {
            setLeads(result.leads);
            setLoadError(null);
          } else {
            setLoadError(
              result.error ?? "Unable to load CRM opportunities from the server."
            );
          }
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") {
            return;
          }
          if (seq === syncSeqRef.current) {
            setLoadError("Unable to reach the CRM API to refresh opportunities.");
          }
        } finally {
          if (seq === syncSeqRef.current) {
            setLoadingLeads(false);
          }
        }
      }

      void syncLeads();
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [apiQueryString]);

  useEffect(() => {
    const controller = new AbortController();
    const customerSeq = ++customerSyncSeqRef.current;

    async function syncCustomersOnMount() {
      try {
        const result = await requestCustomersFromApi(controller.signal);
        if (customerSeq === customerSyncSeqRef.current && result.customers) {
          setCustomers(result.customers);
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
      }
    }

    void syncCustomersOnMount();

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        void fetchLeadsFromApi();
        void fetchCustomersFromApi();
      }
    };
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      controller.abort();
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [fetchLeadsFromApi, fetchCustomersFromApi]);

  const canManage =
    currentUser.role === "admin" || currentUser.role === "sales";

  const filteredLeads = useMemo(() => {
    const query = search.trim().toLowerCase();
    const minRevNum = minRevenueDollars.trim()
      ? Number(minRevenueDollars)
      : NaN;
    const maxRevNum = maxRevenueDollars.trim()
      ? Number(maxRevenueDollars)
      : NaN;
    const minRevCents =
      Number.isFinite(minRevNum) && minRevNum >= 0
        ? Math.round(minRevNum * 100)
        : null;
    const maxRevCents =
      Number.isFinite(maxRevNum) && maxRevNum >= 0
        ? Math.round(maxRevNum * 100)
        : null;
    const safeMaxRevCents =
      minRevCents !== null && maxRevCents !== null && maxRevCents < minRevCents
        ? null
        : maxRevCents;

    const minProbNum = minProbability.trim() ? Number(minProbability) : NaN;
    const maxProbNum = maxProbability.trim() ? Number(maxProbability) : NaN;
    const minProbVal =
      Number.isFinite(minProbNum) && minProbNum >= 0 && minProbNum <= 100
        ? minProbNum
        : null;
    const maxProbVal =
      Number.isFinite(maxProbNum) && maxProbNum >= 0 && maxProbNum <= 100
        ? maxProbNum
        : null;
    const safeMaxProbVal =
      minProbVal !== null && maxProbVal !== null && maxProbVal < minProbVal
        ? null
        : maxProbVal;

    const safeClosingTo =
      closingFrom && closingTo && closingTo < closingFrom ? "" : closingTo;

    const matching = leads.filter((lead) => {
      if (stageFilter !== "all" && lead.stage !== stageFilter) return false;
      if (
        priorityFilter !== "all" &&
        normalizePriority(lead.priority) !== priorityFilter
      ) {
        return false;
      }
      if (
        salespersonFilter !== "all" &&
        lead.assignedToId !== salespersonFilter
      ) {
        return false;
      }
      if (customerFilter === "unlinked" && lead.convertedCustomerId !== null) {
        return false;
      }
      if (
        customerFilter !== "all" &&
        customerFilter !== "unlinked" &&
        lead.convertedCustomerId !== customerFilter
      ) {
        return false;
      }
      if (closingFrom) {
        if (!lead.expectedClosingDate || lead.expectedClosingDate < closingFrom) {
          return false;
        }
      }
      if (safeClosingTo) {
        if (
          !lead.expectedClosingDate ||
          lead.expectedClosingDate > safeClosingTo
        ) {
          return false;
        }
      }
      if (minRevCents !== null && lead.estimatedValueCents < minRevCents) {
        return false;
      }
      if (
        safeMaxRevCents !== null &&
        lead.estimatedValueCents > safeMaxRevCents
      ) {
        return false;
      }
      if (minProbVal !== null && lead.probability < minProbVal) return false;
      if (safeMaxProbVal !== null && lead.probability > safeMaxProbVal) {
        return false;
      }
      if (activityFilter !== "all") {
        const summary = lead.activitySummary ?? {
          totalCount: 0,
          upcomingCount: 0,
          overdueCount: 0,
          completedCount: 0,
          nextDueDate: null,
        };
        if (activityFilter === "no_activity" && summary.totalCount > 0) {
          return false;
        }
        if (activityFilter === "upcoming" && summary.upcomingCount === 0) {
          return false;
        }
        if (activityFilter === "overdue" && summary.overdueCount === 0) {
          return false;
        }
        if (activityFilter === "completed" && summary.completedCount === 0) {
          return false;
        }
      }
      if (!query) return true;
      return (
        lead.title.toLowerCase().includes(query) ||
        lead.companyName.toLowerCase().includes(query) ||
        lead.contactName.toLowerCase().includes(query) ||
        lead.contactEmail.toLowerCase().includes(query) ||
        lead.contactPhone.toLowerCase().includes(query) ||
        lead.assignedToName.toLowerCase().includes(query) ||
        (lead.linkedCustomer?.name ?? "").toLowerCase().includes(query) ||
        (lead.linkedCustomer?.companyName ?? "").toLowerCase().includes(query) ||
        (lead.linkedCustomer?.email ?? "").toLowerCase().includes(query) ||
        (lead.linkedCustomer?.phone ?? "").toLowerCase().includes(query)
      );
    });

    return [...matching].sort((a, b) => {
      if (leadSort === "oldest") {
        return a.createdAt.localeCompare(b.createdAt);
      }
      if (leadSort === "revenue_desc") {
        const diff = b.estimatedValueCents - a.estimatedValueCents;
        return diff !== 0 ? diff : b.createdAt.localeCompare(a.createdAt);
      }
      if (leadSort === "revenue_asc") {
        const diff = a.estimatedValueCents - b.estimatedValueCents;
        return diff !== 0 ? diff : b.createdAt.localeCompare(a.createdAt);
      }
      if (leadSort === "closing_asc") {
        if (a.expectedClosingDate && b.expectedClosingDate) {
          const cmp = a.expectedClosingDate.localeCompare(b.expectedClosingDate);
          return cmp !== 0 ? cmp : b.createdAt.localeCompare(a.createdAt);
        }
        if (a.expectedClosingDate) return -1;
        if (b.expectedClosingDate) return 1;
        return b.createdAt.localeCompare(a.createdAt);
      }
      if (leadSort === "closing_desc") {
        if (a.expectedClosingDate && b.expectedClosingDate) {
          const cmp = b.expectedClosingDate.localeCompare(a.expectedClosingDate);
          return cmp !== 0 ? cmp : b.createdAt.localeCompare(a.createdAt);
        }
        if (a.expectedClosingDate) return -1;
        if (b.expectedClosingDate) return 1;
        return b.createdAt.localeCompare(a.createdAt);
      }
      if (leadSort === "probability_desc") {
        const diff = b.probability - a.probability;
        if (diff !== 0) return diff;
        const revDiff = b.estimatedValueCents - a.estimatedValueCents;
        return revDiff !== 0 ? revDiff : b.createdAt.localeCompare(a.createdAt);
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [
    leads,
    search,
    stageFilter,
    priorityFilter,
    salespersonFilter,
    customerFilter,
    closingFrom,
    closingTo,
    minRevenueDollars,
    maxRevenueDollars,
    minProbability,
    maxProbability,
    activityFilter,
    leadSort,
  ]);

  const filteredCustomers = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = customers.filter((c) => {
      if (customerTypeFilter !== "all" && c.customerType !== customerTypeFilter) {
        return false;
      }
      if (!query) return true;
      return (
        c.name.toLowerCase().includes(query) ||
        c.companyName.toLowerCase().includes(query) ||
        c.contactPerson.toLowerCase().includes(query) ||
        c.email.toLowerCase().includes(query) ||
        c.phone.toLowerCase().includes(query) ||
        c.mobile.toLowerCase().includes(query)
      );
    });

    return [...list].sort((a, b) => {
      if (customerSort === "name_asc") {
        return a.name.localeCompare(b.name, undefined, {
          sensitivity: "base",
        });
      }
      if (customerSort === "name_desc") {
        return b.name.localeCompare(a.name, undefined, {
          sensitivity: "base",
        });
      }
      if (customerSort === "created_asc") {
        return a.createdAt.localeCompare(b.createdAt);
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [customers, search, customerTypeFilter, customerSort]);

  const totalRawPipelineValue = useMemo(
    () =>
      filteredLeads
        .filter((l) => l.stage !== "lost")
        .reduce((sum, l) => sum + l.estimatedValueCents, 0),
    [filteredLeads]
  );

  const totalExpectedPipelineValue = useMemo(
    () =>
      filteredLeads
        .filter((l) => l.stage !== "lost")
        .reduce((sum, l) => sum + l.expectedValueCents, 0),
    [filteredLeads]
  );

  const ownerColumns = useMemo(() => {
    const map = new Map<
      string,
      { id: string; label: string; leads: LeadDTO[] }
    >();
    for (const emp of employees.filter((e) => e.isActive)) {
      map.set(emp.id, { id: emp.id, label: emp.name, leads: [] });
    }
    for (const lead of filteredLeads) {
      const existing = map.get(lead.assignedToId);
      if (existing) {
        existing.leads.push(lead);
      } else {
        map.set(lead.assignedToId || "unassigned", {
          id: lead.assignedToId || "unassigned",
          label: lead.assignedToName || "Unassigned",
          leads: [lead],
        });
      }
    }
    return Array.from(map.values()).filter(
      (col) => col.leads.length > 0 || col.id === currentUser.id
    );
  }, [employees, filteredLeads, currentUser]);

  const customerColumns = useMemo(() => {
    const map = new Map<
      string,
      { id: string; label: string; leads: LeadDTO[] }
    >();
    for (const cust of customers) {
      map.set(cust.id, {
        id: cust.id,
        label: cust.name || cust.companyName,
        leads: [],
      });
    }
    const unlinkedLeads: LeadDTO[] = [];
    for (const lead of filteredLeads) {
      if (lead.convertedCustomerId) {
        const existing = map.get(lead.convertedCustomerId);
        if (existing) {
          existing.leads.push(lead);
        } else {
          map.set(lead.convertedCustomerId, {
            id: lead.convertedCustomerId,
            label:
              lead.linkedCustomer?.name ||
              lead.convertedCustomerName ||
              "Customer",
            leads: [lead],
          });
        }
      } else {
        unlinkedLeads.push(lead);
      }
    }

    const cols = Array.from(map.values()).filter((col) =>
      hasActiveLeadSearchOrFilters ? col.leads.length > 0 : true
    );

    if (unlinkedLeads.length > 0 || !hasActiveLeadSearchOrFilters) {
      cols.push({
        id: "unlinked",
        label: "Unlinked / Prospective",
        leads: unlinkedLeads,
      });
    }

    return cols;
  }, [customers, filteredLeads, hasActiveLeadSearchOrFilters]);

  const openNewLeadInStage = (stage: LeadStage = "new") => {
    setOpportunityModal({ mode: "create", initialStage: stage });
  };

  const openCreateCustomerModal = () => {
    setCustomerModal({ mode: "create" });
  };

  const openEditCustomerModal = (customer: CustomerDTO) => {
    setCustomerModal({ mode: "edit", customer });
  };

  const mergeConvertedCustomer = (
    customer?: CustomerDTO,
    customerCreated?: boolean
  ) => {
    if (!customer) return;
    customerSyncSeqRef.current += 1;
    setCustomers((prev) => {
      const exists = prev.some((c) => c.id === customer.id);
      if (exists) {
        return prev.map((c) => (c.id === customer.id ? customer : c));
      }
      return [customer, ...prev];
    });
    const label = customer.name || customer.companyName;
    if (customerCreated) {
      toast.success(`Deal won! Created customer "${label}".`);
    } else {
      toast.success(`Deal won! Linked to customer "${label}".`);
    }
  };

  const handleStageChange = async (leadId: string, nextStage: LeadStage) => {
    if (!canManage) return;

    const previousLeads = leads;
    syncSeqRef.current += 1;
    setLeads((prev) =>
      prev.map((l) => (l.id === leadId ? { ...l, stage: nextStage } : l))
    );

    try {
      const res = await fetch(`/api/crm/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: nextStage }),
      });

      const data = (await res.json()) as {
        lead?: LeadDTO;
        customer?: CustomerDTO;
        customerCreated?: boolean;
        error?: string;
      };

      if (!res.ok || !data.lead) {
        setLeads(previousLeads);
        toast.error(data.error ?? "Failed to update opportunity stage.");
        return;
      }

      syncSeqRef.current += 1;
      setLeads((prev) =>
        prev.map((l) => (l.id === data.lead!.id ? data.lead! : l))
      );

      if (nextStage === "won" && data.customer) {
        mergeConvertedCustomer(data.customer, data.customerCreated);
      } else {
        toast.success(`Moved to ${LEAD_STAGE_LABELS[nextStage]}.`);
      }
      void fetchLeadsFromApi();
      void fetchCustomersFromApi();
      router.refresh();
    } catch {
      setLeads(previousLeads);
      toast.error("Network error while updating stage.");
    }
  };

  const handlePriorityChange = async (lead: LeadDTO, nextPriority: number) => {
    if (!canManage) return;
    const value = lead.priority === nextPriority ? nextPriority - 1 : nextPriority;
    try {
      const res = await fetch(`/api/crm/leads/${lead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priority: Math.max(0, Math.min(3, value)) }),
      });
      const data = (await res.json()) as { lead?: LeadDTO; error?: string };
      if (!res.ok || !data.lead) {
        toast.error(data.error ?? "Failed to update priority.");
        return;
      }
      setLeads((prev) =>
        prev.map((l) => (l.id === data.lead!.id ? data.lead! : l))
      );
    } catch {
      toast.error("Network error while updating priority.");
    }
  };

  const handleOwnerReassign = async (leadId: string, assignedToId: string) => {
    if (!canManage || assignedToId === "unassigned") return;
    try {
      const res = await fetch(`/api/crm/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignedToId }),
      });
      const data = (await res.json()) as { lead?: LeadDTO; error?: string };
      if (!res.ok || !data.lead) {
        toast.error(data.error ?? "Failed to reassign opportunity.");
        return;
      }
      setLeads((prev) =>
        prev.map((l) => (l.id === data.lead!.id ? data.lead! : l))
      );
      toast.success(`Assigned to ${data.lead.assignedToName}.`);
      router.refresh();
    } catch {
      toast.error("Network error while reassigning opportunity.");
    }
  };

  const handleCustomerReassign = async (
    leadId: string,
    nextCustomerId: string
  ) => {
    if (!canManage) return;
    const customerIdValue =
      nextCustomerId === "unlinked" ? null : nextCustomerId;
    try {
      const res = await fetch(`/api/crm/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId: customerIdValue }),
      });
      const data = (await res.json()) as { lead?: LeadDTO; error?: string };
      if (!res.ok || !data.lead) {
        toast.error(data.error ?? "Failed to update linked customer.");
        return;
      }
      setLeads((prev) =>
        prev.map((l) => (l.id === data.lead!.id ? data.lead! : l))
      );
      toast.success(
        data.lead.convertedCustomerName
          ? `Linked to ${data.lead.convertedCustomerName}.`
          : "Removed linked customer."
      );
      void fetchCustomersFromApi();
      router.refresh();
    } catch {
      toast.error("Network error while updating linked customer.");
    }
  };

  const handleDeleteLead = async () => {
    if (!leadToDelete) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/crm/leads/${leadToDelete.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete opportunity.");
        return;
      }
      syncSeqRef.current += 1;
      setLeads((prev) => prev.filter((l) => l.id !== leadToDelete.id));
      toast.success(`Deleted "${leadToDelete.title}".`);
      setLeadToDelete(null);
      void fetchLeadsFromApi();
      void fetchCustomersFromApi();
      router.refresh();
    } catch {
      toast.error("Network error while deleting opportunity.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpportunitySubmit = async (values: OpportunityFormValues) => {
    if (!opportunityModal) return;
    setSubmitting(true);
    try {
      if (opportunityModal.mode === "create") {
        const res = await fetch("/api/crm/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        });

        const data = (await res.json()) as { lead?: LeadDTO; error?: string };
        if (!res.ok || !data.lead) {
          toast.error(data.error ?? "Failed to create opportunity.");
          return;
        }

        syncSeqRef.current += 1;
        setLeads((prev) => [data.lead!, ...prev]);
        toast.success(`Created opportunity "${data.lead.title}".`);
        setOpportunityModal(null);
        void fetchLeadsFromApi();
        void fetchCustomersFromApi();
        router.refresh();
      } else {
        const res = await fetch(`/api/crm/leads/${opportunityModal.lead.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        });

        const data = (await res.json()) as {
          lead?: LeadDTO;
          customer?: CustomerDTO;
          customerCreated?: boolean;
          error?: string;
        };
        if (!res.ok || !data.lead) {
          toast.error(data.error ?? "Failed to update opportunity.");
          return;
        }

        syncSeqRef.current += 1;
        setLeads((prev) =>
          prev.map((l) => (l.id === data.lead!.id ? data.lead! : l))
        );
        if (values.stage === "won" && data.customer) {
          mergeConvertedCustomer(data.customer, data.customerCreated);
        } else {
          toast.success(`Updated opportunity "${data.lead.title}".`);
        }
        setOpportunityModal(null);
        void fetchLeadsFromApi();
        void fetchCustomersFromApi();
        router.refresh();
      }
    } catch {
      toast.error("Network error while saving opportunity.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCustomerSubmit = async (values: CustomerFormValues) => {
    if (!customerModal) return;
    setSubmitting(true);
    try {
      if (customerModal.mode === "create") {
        const res = await fetch("/api/crm/customers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        });

        const data = (await res.json()) as {
          customer?: CustomerDTO;
          error?: string;
        };
        if (!res.ok || !data.customer) {
          toast.error(data.error ?? "Failed to create customer.");
          return;
        }

        customerSyncSeqRef.current += 1;
        setCustomers((prev) => [data.customer!, ...prev]);
        toast.success(`Added customer "${data.customer.name}".`);
        setCustomerModal(null);
        void fetchCustomersFromApi();
        router.refresh();
      } else {
        const res = await fetch(
          `/api/crm/customers/${customerModal.customer.id}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(values),
          }
        );

        const data = (await res.json()) as {
          customer?: CustomerDTO;
          error?: string;
        };
        if (!res.ok || !data.customer) {
          toast.error(data.error ?? "Failed to update customer.");
          return;
        }

        customerSyncSeqRef.current += 1;
        setCustomers((prev) =>
          prev.map((c) => (c.id === data.customer!.id ? data.customer! : c))
        );
        toast.success(`Updated "${data.customer.name}".`);
        setCustomerModal(null);
        void fetchCustomersFromApi();
        void fetchLeadsFromApi();
        router.refresh();
      }
    } catch {
      toast.error("Network error while saving customer.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCustomer = async () => {
    if (!confirmDeleteCustomer) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/crm/customers/${confirmDeleteCustomer.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to delete customer.");
        return;
      }
      customerSyncSeqRef.current += 1;
      setCustomers((prev) =>
        prev.filter((c) => c.id !== confirmDeleteCustomer.id)
      );
      toast.success(
        `Deleted "${confirmDeleteCustomer.name || confirmDeleteCustomer.companyName}".`
      );
      setConfirmDeleteCustomer(null);
      void fetchCustomersFromApi();
      router.refresh();
    } catch {
      toast.error("Network error while deleting customer.");
    } finally {
      setSubmitting(false);
    }
  };

  const renderLeadCard = (lead: LeadDTO) => {
    const priorityKey = normalizePriority(lead.priority);
    return (
      <div
        key={lead.id}
        draggable={canManage}
        onDragStart={(e) => {
          e.dataTransfer.setData("text/plain", lead.id);
          e.dataTransfer.effectAllowed = "move";
          setDraggedLeadId(lead.id);
        }}
        onDragEnd={() => {
          setDraggedLeadId(null);
          setDragOverColumn(null);
        }}
        className={`group rounded-lg border border-slate-200/90 bg-white p-3.5 shadow-2xs transition-all hover:border-[#714B67]/35 hover:shadow-sm ${
          canManage ? "cursor-grab active:cursor-grabbing" : ""
        } ${draggedLeadId === lead.id ? "opacity-50" : ""}`}
      >
        {/* Title + Revenue + Probability */}
        <Link
          href={`/crm/${lead.id}`}
          draggable={false}
          className="block w-full text-left"
        >
          <p className="text-sm font-semibold leading-snug text-slate-900 group-hover:text-[#714B67]">
            {lead.title}
          </p>
          <div className="mt-1 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-800">
              {formatCurrency(lead.estimatedValueCents)}
            </span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
              {lead.probability}% &middot; Exp{" "}
              {formatCurrency(lead.expectedValueCents)}
            </span>
          </div>
          <p className="mt-1 truncate text-xs text-slate-500">
            {lead.companyName || lead.contactName || "No company specified"}
          </p>
        </Link>

        {/* Tags */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {groupBy !== "stage" && (
            <span
              className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                STAGE_BADGE_STYLES[lead.stage]
              }`}
            >
              {LEAD_STAGE_LABELS[lead.stage]}
            </span>
          )}
          <span
            className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold ${PRIORITY_BADGE_STYLES[priorityKey]}`}
          >
            {LEAD_PRIORITY_LABELS[priorityKey]}
          </span>
          {lead.expectedClosingDate && (
            <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
              <Calendar className="h-2.5 w-2.5" />
              {lead.expectedClosingDate}
            </span>
          )}
          {lead.convertedCustomerName ? (
            <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
              <CheckCircle2 className="h-3 w-3" />
              Customer
            </span>
          ) : (
            lead.contactName && (
              <span className="inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                {lead.contactName}
              </span>
            )
          )}
          {lead.activitySummary && lead.activitySummary.overdueCount > 0 ? (
            <span className="inline-flex items-center gap-1 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
              <Clock className="h-2.5 w-2.5" />
              {lead.activitySummary.overdueCount} Overdue
            </span>
          ) : lead.activitySummary && lead.activitySummary.upcomingCount > 0 ? (
            <span className="inline-flex items-center gap-1 rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700">
              <Clock className="h-2.5 w-2.5" />
              {lead.activitySummary.upcomingCount} Upcoming
            </span>
          ) : lead.activitySummary &&
            lead.activitySummary.completedCount > 0 ? (
            <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
              <CheckCircle2 className="h-2.5 w-2.5" />
              Done
            </span>
          ) : null}
          {lead.linkedSalesOrder && (
            <Link
              href={`/sales?orderId=${lead.linkedSalesOrder.id}`}
              onClick={(e) => e.stopPropagation()}
              draggable={false}
              title={`Converted to Sales Order ${lead.linkedSalesOrder.orderNumber}`}
              className="inline-flex items-center gap-1 rounded bg-[#F5EFF3] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#714B67] hover:bg-[#ebd9e6]"
            >
              <ShoppingCart className="h-2.5 w-2.5" />
              <span>{lead.linkedSalesOrder.orderNumber}</span>
            </Link>
          )}
        </div>

        {/* Bottom Row: Priority Stars, Activity Clock/Notes, Quick Edit/Delete, Assignee Avatar */}
        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
          <div className="flex items-center gap-2">
            <div
              className="flex items-center gap-0.5"
              aria-label="Opportunity priority"
            >
              {[1, 2, 3].map((star) => (
                <button
                  key={star}
                  type="button"
                  disabled={!canManage}
                  onClick={() => void handlePriorityChange(lead, star)}
                  title={`Priority ${star}/3`}
                  className="disabled:cursor-default"
                >
                  <Star
                    className={`h-3.5 w-3.5 transition-colors ${
                      star <= (lead.priority ?? 1)
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-300 hover:text-amber-300"
                    }`}
                  />
                </button>
              ))}
            </div>

            <Link
              href={`/crm/${lead.id}`}
              draggable={false}
              title="Open opportunity details & notes"
              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-[#714B67]"
            >
              {lead.notes.length > 0 ? (
                <MessageSquare className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Clock className="h-3.5 w-3.5" />
              )}
              <span>{lead.notes.length}</span>
            </Link>
          </div>

          <div className="flex items-center gap-1">
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setOpportunityModal({ mode: "edit", lead })
                  }
                  title="Edit opportunity"
                  aria-label={`Edit ${lead.title}`}
                  className="rounded p-1 text-slate-400 opacity-0 transition-opacity hover:bg-slate-100 hover:text-[#714B67] group-hover:opacity-100 focus:opacity-100"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setLeadToDelete(lead)}
                  title="Delete opportunity"
                  aria-label={`Delete ${lead.title}`}
                  className="rounded p-1 text-slate-400 opacity-0 transition-opacity hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 focus:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
            <div
              title={lead.assignedToName}
              className="ml-0.5 flex h-6 w-6 items-center justify-center rounded-md bg-[#714B67] text-[10px] font-semibold text-white"
            >
              {getInitials(lead.assignedToName)}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Odoo Top Module Sub-Navigation Strip */}
      <div className="bf-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="mr-3 flex items-center gap-2 pr-3 border-r border-slate-200">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-teal-500/15 text-teal-700">
              <Handshake className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold text-slate-900">CRM</span>
          </div>

          <button
            type="button"
            onClick={() => setActiveView("pipeline")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeView === "pipeline"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            Pipeline
          </button>

          <button
            type="button"
            onClick={() => setActiveView("list")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeView === "list"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            Opportunities ({leads.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveView("customers")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeView === "customers"
                ? "bg-[#F5EFF3] text-[#714B67]"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            Customers ({customers.length})
          </button>

          <Link
            href="/sales"
            className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            Sales Orders
          </Link>
        </div>

        <div className="hidden text-xs text-slate-500 sm:block">
          Expected Pipeline:{" "}
          <strong className="text-slate-900">
            {formatCurrency(totalExpectedPipelineValue)}
          </strong>
          <span className="ml-2 text-slate-400">
            (Total: {formatCurrency(totalRawPipelineValue)})
          </span>
        </div>
      </div>

      {!canManage && (
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
          <Shield className="h-4 w-4 shrink-0 text-slate-400" />
          <span>
            Read-only CRM view ({ROLE_LABELS[currentUser.role]}). Only
            Administrators and Sales staff can create or update leads and
            customers.
          </span>
        </div>
      )}

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={handleRetryLoadLeads}
            className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-50"
          >
            Retry
          </button>
        </div>
      )}

      {/* Odoo Control Panel Bar */}
      <div className="bf-card space-y-3 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Left: Primary New Action + Title */}
          <div className="flex items-center gap-3">
            {canManage &&
              (activeView === "customers" ? (
                <button
                  type="button"
                  onClick={openCreateCustomerModal}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#714B67] px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#5E3D55]"
                >
                  <Plus className="h-4 w-4" />
                  <span>New Customer</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openNewLeadInStage("new")}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#714B67] px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#5E3D55]"
                >
                  <Plus className="h-4 w-4" />
                  <span>New Opportunity</span>
                </button>
              ))}

            <div>
              <p className="text-sm font-semibold text-slate-900">
                {activeView === "customers"
                  ? "Customers"
                  : activeView === "list"
                    ? "Opportunities"
                    : "Pipeline"}
              </p>
              <p className="text-[11px] text-slate-500">
                {activeView === "customers"
                  ? `${filteredCustomers.length} of ${customers.length} customer record(s)`
                  : `${filteredLeads.length} opportunity record(s)${hasActiveLeadSearchOrFilters ? " matching" : ""}${loadingLeads ? " · Syncing..." : ""}`}
              </p>
            </div>
          </div>

          {/* Center: Unified Odoo Search + Active Filter Chips */}
          <div className="flex flex-1 flex-wrap items-center gap-2 lg:max-w-3xl">
            <div className="flex min-h-9 min-w-[220px] flex-1 flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 focus-within:border-[#714B67] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#714B67]/20">
              <Search className="h-4 w-4 shrink-0 text-slate-400" />

              {activeView === "customers" && customerTypeFilter !== "all" && (
                <span className="inline-flex items-center gap-1 rounded bg-[#714B67] px-2 py-0.5 text-[11px] font-medium text-white">
                  <span>Type: {CUSTOMER_TYPE_LABELS[customerTypeFilter]}</span>
                  <button
                    type="button"
                    onClick={() => setCustomerTypeFilter("all")}
                    aria-label="Remove customer type filter"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              {activeView !== "customers" && onlyMyDeals && (
                <span className="inline-flex items-center gap-1 rounded bg-[#714B67] px-2 py-0.5 text-[11px] font-medium text-white">
                  <span>My Deals</span>
                  <button
                    type="button"
                    onClick={() => setSalespersonFilter("all")}
                    aria-label="Remove My Deals filter"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              {activeView !== "customers" && stageFilter !== "all" && (
                <span className="inline-flex items-center gap-1 rounded bg-slate-700 px-2 py-0.5 text-[11px] font-medium text-white">
                  <span>Stage: {LEAD_STAGE_LABELS[stageFilter]}</span>
                  <button
                    type="button"
                    onClick={() => setStageFilter("all")}
                    aria-label="Remove Stage filter"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              {activeView !== "customers" && priorityFilter !== "all" && (
                <span className="inline-flex items-center gap-1 rounded bg-amber-700 px-2 py-0.5 text-[11px] font-medium text-white">
                  <span>
                    Priority: {LEAD_PRIORITY_LABELS[priorityFilter]}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPriorityFilter("all")}
                    aria-label="Remove Priority filter"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              {activeView !== "customers" &&
                salespersonFilter !== "all" &&
                !onlyMyDeals && (
                  <span className="inline-flex items-center gap-1 rounded bg-sky-700 px-2 py-0.5 text-[11px] font-medium text-white">
                    <span>
                      Owner:{" "}
                      {employees.find((e) => e.id === salespersonFilter)
                        ?.name ?? "Selected"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSalespersonFilter("all")}
                      aria-label="Remove Salesperson filter"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}

              {activeView !== "customers" && customerFilter !== "all" && (
                <span className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2 py-0.5 text-[11px] font-medium text-white">
                  <span>
                    Customer:{" "}
                    {customerFilter === "unlinked"
                      ? "Unlinked"
                      : (customers.find((c) => c.id === customerFilter)?.name ??
                        "Selected")}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCustomerFilter("all")}
                    aria-label="Remove Customer filter"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              {activeView !== "customers" && (closingFrom || closingTo) && (
                <span className="inline-flex items-center gap-1 rounded bg-slate-700 px-2 py-0.5 text-[11px] font-medium text-white">
                  <span>
                    Close: {closingFrom || "Any"} – {closingTo || "Any"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setClosingFrom("");
                      setClosingTo("");
                    }}
                    aria-label="Remove Closing Date filter"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              {activeView !== "customers" &&
                (minRevenueDollars.trim() || maxRevenueDollars.trim()) && (
                  <span className="inline-flex items-center gap-1 rounded bg-slate-700 px-2 py-0.5 text-[11px] font-medium text-white">
                    <span>
                      Rev: ${minRevenueDollars || "0"} – $
                      {maxRevenueDollars || "Any"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setMinRevenueDollars("");
                        setMaxRevenueDollars("");
                      }}
                      aria-label="Remove Revenue filter"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}

              {activeView !== "customers" &&
                (minProbability.trim() || maxProbability.trim()) && (
                  <span className="inline-flex items-center gap-1 rounded bg-slate-700 px-2 py-0.5 text-[11px] font-medium text-white">
                    <span>
                      Prob: {minProbability || "0"}% – {maxProbability || "100"}
                      %
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setMinProbability("");
                        setMaxProbability("");
                      }}
                      aria-label="Remove Probability filter"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}

              {activeView !== "customers" && activityFilter !== "all" && (
                <span className="inline-flex items-center gap-1 rounded bg-purple-700 px-2 py-0.5 text-[11px] font-medium text-white">
                  <span>
                    Activity: {CRM_ACTIVITY_FILTER_LABELS[activityFilter]}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActivityFilter("all")}
                    aria-label="Remove Activity filter"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  activeView === "customers"
                    ? "Search name, company, email, phone..."
                    : "Search title, customer, company, email, phone, salesperson..."
                }
                aria-label="Search CRM records"
                className="min-w-[160px] flex-1 bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
              />
            </div>

            {activeView === "customers" ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  value={customerTypeFilter}
                  onChange={(e) =>
                    setCustomerTypeFilter(e.target.value as CustomerType | "all")
                  }
                  aria-label="Filter customer type"
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#714B67] focus:outline-none"
                >
                  <option value="all">All Types</option>
                  {CUSTOMER_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {CUSTOMER_TYPE_LABELS[type]}
                    </option>
                  ))}
                </select>

                <select
                  value={customerSort}
                  onChange={(e) =>
                    setCustomerSort(e.target.value as CustomerSortKey)
                  }
                  aria-label="Sort customers"
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#714B67] focus:outline-none"
                >
                  <option value="created_desc">Newest First</option>
                  <option value="created_asc">Oldest First</option>
                  <option value="name_asc">Name (A–Z)</option>
                  <option value="name_desc">Name (Z–A)</option>
                </select>

                <div className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                  <button
                    type="button"
                    onClick={() => setCustomerViewMode("list")}
                    title="Customer list view"
                    aria-label="Customer list view"
                    className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium transition-colors ${
                      customerViewMode === "list"
                        ? "bg-white text-[#714B67] shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <List className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomerViewMode("cards")}
                    title="Customer card view"
                    aria-label="Customer card view"
                    className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium transition-colors ${
                      customerViewMode === "cards"
                        ? "bg-white text-[#714B67] shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setSalespersonFilter((prev) =>
                      prev === currentUser.id ? "all" : currentUser.id
                    )
                  }
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                    onlyMyDeals
                      ? "border-[#714B67] bg-[#F5EFF3] text-[#714B67]"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Filter className="h-3.5 w-3.5" />
                  <span>My Deals</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowFiltersPanel((prev) => !prev)}
                  aria-expanded={showFiltersPanel}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                    showFiltersPanel || activeFilterCount > 0
                      ? "border-[#714B67] bg-[#F5EFF3] text-[#714B67]"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>
                    Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
                  </span>
                </button>

                <div className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2">
                  <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <select
                    value={leadSort}
                    onChange={(e) =>
                      setLeadSort(e.target.value as LeadSortOption)
                    }
                    aria-label="Sort opportunities"
                    className="h-full bg-transparent pr-1 text-xs font-medium text-slate-700 focus:outline-none"
                  >
                    {LEAD_SORT_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {LEAD_SORT_LABELS[opt]}
                      </option>
                    ))}
                  </select>
                </div>

                {activeView === "pipeline" && (
                  <div className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2">
                    <Layers className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <select
                      value={groupBy}
                      onChange={(e) => setGroupBy(e.target.value as LeadGroupBy)}
                      aria-label="Group opportunities by"
                      className="h-full bg-transparent pr-1 text-xs font-medium text-slate-700 focus:outline-none"
                    >
                      {LEAD_GROUP_BY_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          Group: {GROUP_BY_LABELS[opt]}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {hasActiveLeadSearchOrFilters && (
                  <button
                    type="button"
                    onClick={handleClearAllFilters}
                    title="Clear all filters"
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Clear All</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right: View Switcher Icons */}
          <div className="inline-flex self-start rounded-lg border border-slate-200 bg-slate-50 p-1 lg:self-auto">
            <button
              type="button"
              onClick={() => setActiveView("pipeline")}
              title="Kanban Pipeline"
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                activeView === "pipeline"
                  ? "bg-white text-[#714B67] shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Columns3 className="h-4 w-4" />
              <span className="hidden sm:inline">Kanban</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView("list")}
              title="List View"
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                activeView === "list"
                  ? "bg-white text-[#714B67] shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <List className="h-4 w-4" />
              <span className="hidden sm:inline">List</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView("customers")}
              title="Customers"
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                activeView === "customers"
                  ? "bg-white text-[#714B67] shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Building2 className="h-4 w-4" />
              <span className="hidden sm:inline">Customers</span>
            </button>
          </div>
        </div>

        {/* Collapsible Advanced Filters Panel */}
        {activeView !== "customers" && showFiltersPanel && (
          <div className="border-t border-slate-100 pt-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1">
                <label
                  htmlFor="crm-filter-stage"
                  className="block text-[11px] font-medium text-slate-600"
                >
                  Stage
                </label>
                <select
                  id="crm-filter-stage"
                  value={stageFilter}
                  onChange={(e) =>
                    setStageFilter(e.target.value as LeadStage | "all")
                  }
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-[#714B67] focus:outline-none"
                >
                  <option value="all">All Stages</option>
                  {LEAD_STAGES.map((stage) => (
                    <option key={stage} value={stage}>
                      {LEAD_STAGE_LABELS[stage]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="crm-filter-priority"
                  className="block text-[11px] font-medium text-slate-600"
                >
                  Priority
                </label>
                <select
                  id="crm-filter-priority"
                  value={priorityFilter === "all" ? "all" : String(priorityFilter)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPriorityFilter(
                      val === "all" ? "all" : (Number(val) as LeadPriority)
                    );
                  }}
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-[#714B67] focus:outline-none"
                >
                  <option value="all">All Priorities</option>
                  {LEAD_PRIORITIES.map((p) => (
                    <option key={p} value={String(p)}>
                      {LEAD_PRIORITY_LABELS[p]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="crm-filter-salesperson"
                  className="block text-[11px] font-medium text-slate-600"
                >
                  Salesperson
                </label>
                <select
                  id="crm-filter-salesperson"
                  value={salespersonFilter}
                  onChange={(e) => setSalespersonFilter(e.target.value)}
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-[#714B67] focus:outline-none"
                >
                  <option value="all">All Salespeople</option>
                  {employees
                    .filter((e) => e.isActive)
                    .map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="crm-filter-customer"
                  className="block text-[11px] font-medium text-slate-600"
                >
                  Customer
                </label>
                <select
                  id="crm-filter-customer"
                  value={customerFilter}
                  onChange={(e) => setCustomerFilter(e.target.value)}
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-[#714B67] focus:outline-none"
                >
                  <option value="all">All Customers</option>
                  <option value="unlinked">Unlinked Opportunities</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.companyName && c.companyName !== c.name
                        ? ` (${c.companyName})`
                        : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <span className="block text-[11px] font-medium text-slate-600">
                  Expected Closing Date (From – To)
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="date"
                    value={closingFrom}
                    onChange={(e) => setClosingFrom(e.target.value)}
                    aria-label="Closing date from"
                    className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800 focus:border-[#714B67] focus:outline-none"
                  />
                  <input
                    type="date"
                    value={closingTo}
                    onChange={(e) => setClosingTo(e.target.value)}
                    aria-label="Closing date to"
                    className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-800 focus:border-[#714B67] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <span className="block text-[11px] font-medium text-slate-600">
                  Expected Revenue ($ Min – Max)
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="number"
                    min="0"
                    step="100"
                    value={minRevenueDollars}
                    onChange={(e) => setMinRevenueDollars(e.target.value)}
                    placeholder="Min $"
                    aria-label="Minimum expected revenue"
                    className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-[#714B67] focus:outline-none"
                  />
                  <input
                    type="number"
                    min="0"
                    step="100"
                    value={maxRevenueDollars}
                    onChange={(e) => setMaxRevenueDollars(e.target.value)}
                    placeholder="Max $"
                    aria-label="Maximum expected revenue"
                    className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-[#714B67] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <span className="block text-[11px] font-medium text-slate-600">
                  Probability (% Min – Max)
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="5"
                    value={minProbability}
                    onChange={(e) => setMinProbability(e.target.value)}
                    placeholder="Min %"
                    aria-label="Minimum probability"
                    className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-[#714B67] focus:outline-none"
                  />
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="5"
                    value={maxProbability}
                    onChange={(e) => setMaxProbability(e.target.value)}
                    placeholder="Max %"
                    aria-label="Maximum probability"
                    className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-[#714B67] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="crm-filter-activity"
                  className="block text-[11px] font-medium text-slate-600"
                >
                  Activity Status
                </label>
                <select
                  id="crm-filter-activity"
                  value={activityFilter}
                  onChange={(e) =>
                    setActivityFilter(
                      e.target.value as CrmActivityFilter | "all"
                    )
                  }
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 focus:border-[#714B67] focus:outline-none"
                >
                  <option value="all">All Activities</option>
                  {CRM_ACTIVITY_FILTER_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {CRM_ACTIVITY_FILTER_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
              <div className="text-slate-500">
                {filterValidationMessage ? (
                  <span className="font-medium text-amber-700">
                    {filterValidationMessage}
                  </span>
                ) : (
                  <span>
                    Showing{" "}
                    <strong className="text-slate-800">
                      {filteredLeads.length}
                    </strong>{" "}
                    matching opportunity record(s)
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {hasActiveLeadSearchOrFilters && (
                  <button
                    type="button"
                    onClick={handleClearAllFilters}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Clear All Filters</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowFiltersPanel(false)}
                  className="rounded-md px-2.5 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                >
                  Hide
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {activeView === "pipeline" &&
        hasActiveLeadSearchOrFilters &&
        filteredLeads.length === 0 && (
          <div className="bf-card flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
            <p className="text-sm font-semibold text-slate-900">
              No opportunities match your search or active filters
            </p>
            <p className="max-w-md text-xs text-slate-500">
              Try broadening your date, revenue, probability, stage, or activity
              filters, or clear all filters to view the full CRM pipeline.
            </p>
            <button
              type="button"
              onClick={handleClearAllFilters}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Clear All Filters</span>
            </button>
          </div>
        )}

      {/* View 1: Odoo Kanban Pipeline (Group by Stage OR Salesperson) */}
      {activeView === "pipeline" && groupBy === "stage" && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {LEAD_STAGES.map((stage) => {
            const stageLeads = filteredLeads.filter((l) => l.stage === stage);
            const stageTotalRevenue = stageLeads.reduce(
              (sum, l) => sum + l.estimatedValueCents,
              0
            );
            const stageExpectedTotal = stageLeads.reduce(
              (sum, l) => sum + l.expectedValueCents,
              0
            );
            const sharePercent =
              totalRawPipelineValue > 0 && stage !== "lost"
                ? Math.min(
                    100,
                    Math.max(
                      stageLeads.length > 0 ? 15 : 0,
                      Math.round(
                        (stageTotalRevenue / totalRawPipelineValue) * 100
                      )
                    )
                  )
                : stageLeads.length > 0
                  ? 35
                  : 0;

            return (
              <div
                key={stage}
                onDragOver={(e) => {
                  if (canManage) {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    setDragOverColumn(stage);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverColumn === stage) setDragOverColumn(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverColumn(null);
                  const droppedLeadId =
                    draggedLeadId || e.dataTransfer.getData("text/plain");
                  if (canManage && droppedLeadId) {
                    const dropped = leads.find((l) => l.id === droppedLeadId);
                    if (dropped && dropped.stage !== stage) {
                      void handleStageChange(dropped.id, stage);
                    }
                  }
                  setDraggedLeadId(null);
                }}
                className={`flex min-h-[420px] flex-col rounded-xl border border-slate-200/90 bg-slate-100/70 p-3 transition-all ${
                  dragOverColumn === stage
                    ? "ring-2 ring-[#714B67]/50 bg-[#F5EFF3]/40"
                    : ""
                }`}
              >
                {/* Odoo Stage Header + Quick Add + Segmented Bar */}
                <div className="mb-3 space-y-2 px-0.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {LEAD_STAGE_LABELS[stage]}
                      </h3>
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-[11px] font-semibold text-slate-600 shadow-2xs">
                        {stageLeads.length}
                      </span>
                    </div>

                    {canManage && (
                      <button
                        type="button"
                        onClick={() => openNewLeadInStage(stage)}
                        title={`Add deal in ${LEAD_STAGE_LABELS[stage]}`}
                        className="rounded p-1 text-slate-400 transition-colors hover:bg-white hover:text-[#714B67]"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {/* Odoo Segmented Progress Bar + Total */}
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200/80">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${STAGE_PROGRESS_COLORS[stage]}`}
                          style={{ width: `${sharePercent}%` }}
                        />
                      </div>
                      <span
                        title="Total Expected Revenue in stage"
                        className="text-xs font-semibold text-slate-700"
                      >
                        {formatCurrency(stageTotalRevenue)}
                      </span>
                    </div>
                    {stageLeads.length > 0 && (
                      <p className="text-right text-[10px] text-slate-500">
                        Expected: {formatCurrency(stageExpectedTotal)}
                      </p>
                    )}
                  </div>
                </div>

                {/* Cards */}
                <div className="flex-1 space-y-2.5">
                  {stageLeads.length === 0 ? (
                    <div className="flex h-28 items-center justify-center rounded-lg border border-dashed border-slate-300/80 px-3 text-center text-xs text-slate-400">
                      No {LEAD_STAGE_LABELS[stage].toLowerCase()} opportunities
                    </div>
                  ) : (
                    stageLeads.map(renderLeadCard)
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* View 1B: Kanban Grouped by Salesperson */}
      {activeView === "pipeline" && groupBy === "owner" && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {ownerColumns.map((col) => {
            const colTotal = col.leads.reduce(
              (sum, l) => sum + l.estimatedValueCents,
              0
            );

            return (
              <div
                key={col.id}
                onDragOver={(e) => {
                  if (canManage) {
                    e.preventDefault();
                    setDragOverColumn(col.id);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverColumn === col.id) setDragOverColumn(null);
                }}
                onDrop={() => {
                  setDragOverColumn(null);
                  if (canManage && draggedLeadId) {
                    const dropped = leads.find((l) => l.id === draggedLeadId);
                    if (dropped && dropped.assignedToId !== col.id) {
                      void handleOwnerReassign(dropped.id, col.id);
                    }
                  }
                  setDraggedLeadId(null);
                }}
                className={`flex min-h-[400px] flex-col rounded-xl border border-slate-200/90 bg-slate-100/70 p-3 transition-all ${
                  dragOverColumn === col.id
                    ? "ring-2 ring-[#714B67]/50 bg-[#F5EFF3]/40"
                    : ""
                }`}
              >
                <div className="mb-3 flex items-center justify-between px-0.5">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {col.label}
                    </h3>
                    <p className="text-xs font-semibold text-slate-500">
                      {formatCurrency(colTotal)}
                    </p>
                  </div>
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-[11px] font-semibold text-slate-600 shadow-2xs">
                    {col.leads.length}
                  </span>
                </div>

                <div className="flex-1 space-y-2.5">
                  {col.leads.length === 0 ? (
                    <div className="flex h-28 items-center justify-center rounded-lg border border-dashed border-slate-300/80 px-3 text-center text-xs text-slate-400">
                      No assigned deals
                    </div>
                  ) : (
                    col.leads.map(renderLeadCard)
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* View 1C: Kanban Grouped by Customer */}
      {activeView === "pipeline" && groupBy === "customer" && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {customerColumns.map((col) => {
            const colTotal = col.leads.reduce(
              (sum, l) => sum + l.estimatedValueCents,
              0
            );

            return (
              <div
                key={col.id}
                onDragOver={(e) => {
                  if (canManage) {
                    e.preventDefault();
                    setDragOverColumn(`cust_${col.id}`);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverColumn === `cust_${col.id}`) {
                    setDragOverColumn(null);
                  }
                }}
                onDrop={() => {
                  setDragOverColumn(null);
                  if (canManage && draggedLeadId) {
                    const dropped = leads.find((l) => l.id === draggedLeadId);
                    const currentCustKey =
                      dropped?.convertedCustomerId ?? "unlinked";
                    if (dropped && currentCustKey !== col.id) {
                      void handleCustomerReassign(dropped.id, col.id);
                    }
                  }
                  setDraggedLeadId(null);
                }}
                className={`flex min-h-[400px] flex-col rounded-xl border border-slate-200/90 bg-slate-100/70 p-3 transition-all ${
                  dragOverColumn === `cust_${col.id}`
                    ? "ring-2 ring-[#714B67]/50 bg-[#F5EFF3]/40"
                    : ""
                }`}
              >
                <div className="mb-3 flex items-center justify-between px-0.5">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-slate-900">
                      {col.label}
                    </h3>
                    <p className="text-xs font-semibold text-slate-500">
                      {formatCurrency(colTotal)}
                    </p>
                  </div>
                  <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-white px-1.5 text-[11px] font-semibold text-slate-600 shadow-2xs">
                    {col.leads.length}
                  </span>
                </div>

                <div className="flex-1 space-y-2.5">
                  {col.leads.length === 0 ? (
                    <div className="flex h-28 items-center justify-center rounded-lg border border-dashed border-slate-300/80 px-3 text-center text-xs text-slate-400">
                      No matching deals
                    </div>
                  ) : (
                    col.leads.map(renderLeadCard)
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* View 2: Opportunities List */}
      {activeView === "list" && (
        <div className="bf-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Opportunity</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3 text-right">Expected Revenue</th>
                  <th className="px-4 py-3 text-right">Expected Value</th>
                  <th className="px-4 py-3">Salesperson</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLeads.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-12 text-center text-sm text-slate-500"
                    >
                      <div className="flex flex-col items-center gap-2">
                        <span>
                          {hasActiveLeadSearchOrFilters
                            ? "No opportunities match your search or active filters."
                            : "No opportunities found."}
                        </span>
                        {hasActiveLeadSearchOrFilters && (
                          <button
                            type="button"
                            onClick={handleClearAllFilters}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Clear All Filters</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredLeads.map((lead) => {
                    const priorityKey = normalizePriority(lead.priority);
                    return (
                      <tr key={lead.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-slate-900">
                            {lead.title}
                          </p>
                          <p className="text-xs text-slate-500">
                            {lead.companyName || "No company"}
                            {lead.expectedClosingDate
                              ? ` · Close ${lead.expectedClosingDate}`
                              : ""}
                          </p>
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="text-slate-800">
                            {lead.contactName || "—"}
                          </p>
                          <p className="text-xs text-slate-500">
                            {lead.contactEmail || lead.contactPhone || "No email"}
                          </p>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex flex-col items-start gap-1">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                                STAGE_BADGE_STYLES[lead.stage]
                              }`}
                            >
                              {LEAD_STAGE_LABELS[lead.stage]}
                            </span>
                            {lead.linkedSalesOrder && (
                              <Link
                                href={`/sales?orderId=${lead.linkedSalesOrder.id}`}
                                className="inline-flex items-center gap-1 rounded bg-[#F5EFF3] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#714B67] hover:bg-[#ebd9e6]"
                              >
                                <ShoppingCart className="h-2.5 w-2.5" />
                                <span>{lead.linkedSalesOrder.orderNumber}</span>
                              </Link>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium ${PRIORITY_BADGE_STYLES[priorityKey]}`}
                          >
                            {LEAD_PRIORITY_LABELS[priorityKey]}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 text-right font-medium text-slate-900">
                          <div>{formatCurrency(lead.estimatedValueCents)}</div>
                          <div className="text-[11px] text-slate-500">
                            {lead.probability}% prob
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-right font-semibold text-[#714B67]">
                          {formatCurrency(lead.expectedValueCents)}
                        </td>

                        <td className="px-4 py-3.5 text-slate-700">
                          {lead.assignedToName}
                        </td>

                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Link
                              href={`/crm/${lead.id}`}
                              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              Open
                            </Link>
                            {canManage && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpportunityModal({ mode: "edit", lead })
                                  }
                                  title="Edit opportunity"
                                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setLeadToDelete(lead)}
                                  title="Delete opportunity"
                                  className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* View 3: Customers Directory */}
      {activeView === "customers" &&
        (customerViewMode === "list" ? (
          <div className="bf-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Email &amp; Phone</th>
                    <th className="px-4 py-3 text-right">Opportunities</th>
                    <th className="px-4 py-3">Created</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCustomers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-12 text-center text-sm text-slate-500"
                      >
                        {customers.length === 0
                          ? "No customers yet. Mark a CRM opportunity as Won or add a customer directly."
                          : "No customers match your current search or filter."}
                      </td>
                    </tr>
                  ) : (
                    filteredCustomers.map((customer) => {
                      const phoneDisplay = customer.phone || customer.mobile;
                      return (
                        <tr key={customer.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3.5">
                            <Link
                              href={`/crm/customers/${customer.id}`}
                              className="font-semibold text-slate-900 hover:text-[#714B67]"
                            >
                              {customer.name}
                            </Link>
                            <p className="text-xs text-slate-500">
                              {customer.companyName &&
                              customer.companyName !== customer.name
                                ? customer.companyName
                                : customer.contactPerson || customer.city || "—"}
                            </p>
                          </td>

                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                                customer.customerType === "individual"
                                  ? "border-sky-200 bg-sky-50 text-sky-700"
                                  : "border-purple-200 bg-[#F5EFF3] text-[#714B67]"
                              }`}
                            >
                              {customer.customerType === "individual" ? (
                                <User className="h-3 w-3" />
                              ) : (
                                <Building2 className="h-3 w-3" />
                              )}
                              <span>
                                {CUSTOMER_TYPE_LABELS[customer.customerType]}
                              </span>
                            </span>
                          </td>

                          <td className="px-4 py-3.5">
                            <div className="space-y-0.5 text-xs text-slate-600">
                              <p className="flex items-center gap-1.5">
                                <Mail className="h-3.5 w-3.5 text-slate-400" />
                                <span>{customer.email || "—"}</span>
                              </p>
                              <p className="flex items-center gap-1.5">
                                <Phone className="h-3.5 w-3.5 text-slate-400" />
                                <span>{phoneDisplay || "—"}</span>
                              </p>
                            </div>
                          </td>

                          <td className="px-4 py-3.5 text-right">
                            <span className="inline-flex items-center justify-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800">
                              {customer.opportunitiesCount}
                            </span>
                            {customer.totalOpportunityValueCents > 0 && (
                              <p className="mt-0.5 text-[11px] text-slate-500">
                                {formatCurrency(
                                  customer.totalOpportunityValueCents
                                )}
                              </p>
                            )}
                          </td>

                          <td className="px-4 py-3.5 text-xs text-slate-600">
                            {customer.createdAt.slice(0, 10)}
                          </td>

                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Link
                                href={`/crm/customers/${customer.id}`}
                                title="Open customer details"
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>Open</span>
                              </Link>

                              <Link
                                href={`/sales?customerId=${customer.id}`}
                                className="inline-flex items-center rounded-lg border border-[#714B67]/25 bg-[#F5EFF3] px-2.5 py-1.5 text-xs font-medium text-[#714B67] hover:bg-[#ebd9e6]"
                              >
                                New Quote
                              </Link>

                              {canManage && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openEditCustomerModal(customer)
                                    }
                                    title="Edit customer"
                                    className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmDeleteCustomer(customer)
                                    }
                                    title="Delete customer"
                                    className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="bf-card px-6 py-12 text-center text-sm text-slate-500">
            {customers.length === 0
              ? "No customers yet. Mark a CRM opportunity as Won or add a customer directly."
              : "No customers match your current search or filter."}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredCustomers.map((customer) => {
              const phoneDisplay = customer.phone || customer.mobile;
              return (
                <div
                  key={customer.id}
                  className="bf-card flex flex-col justify-between p-4 transition-colors hover:border-[#714B67]/35"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/crm/customers/${customer.id}`}
                          className="block truncate text-sm font-semibold text-slate-900 hover:text-[#714B67]"
                        >
                          {customer.name}
                        </Link>
                        {customer.companyName &&
                          customer.companyName !== customer.name && (
                            <p className="mt-0.5 truncate text-xs text-slate-500">
                              {customer.companyName}
                            </p>
                          )}
                      </div>

                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                          customer.customerType === "individual"
                            ? "border-sky-200 bg-sky-50 text-sky-700"
                            : "border-purple-200 bg-[#F5EFF3] text-[#714B67]"
                        }`}
                      >
                        {customer.customerType === "individual" ? (
                          <User className="h-3 w-3" />
                        ) : (
                          <Building2 className="h-3 w-3" />
                        )}
                        <span>
                          {CUSTOMER_TYPE_LABELS[customer.customerType]}
                        </span>
                      </span>
                    </div>

                    <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                      <p className="flex items-center gap-1.5 truncate">
                        <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">
                          {customer.email || "No email"}
                        </span>
                      </p>
                      <p className="flex items-center gap-1.5 truncate">
                        <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">
                          {phoneDisplay || "No phone"}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <div className="text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-800">
                        {customer.opportunitiesCount}
                      </span>{" "}
                      opp(s) · {customer.createdAt.slice(0, 10)}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/crm/customers/${customer.id}`}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        Open
                      </Link>
                      {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditCustomerModal(customer)}
                            title="Edit customer"
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCustomer(customer)}
                            title="Delete customer"
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}

      {/* Modal: Create / Edit Customer */}
      {customerModal && (
        <CustomerFormModal
          mode={customerModal.mode}
          initialCustomer={
            customerModal.mode === "edit" ? customerModal.customer : undefined
          }
          submitting={submitting}
          onClose={() => !submitting && setCustomerModal(null)}
          onSubmit={handleCustomerSubmit}
        />
      )}

      {/* Modal: Delete Customer Confirm */}
      {confirmDeleteCustomer && (
        <div className="bf-modal-backdrop z-70">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              Delete Customer?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Delete{" "}
              <strong>
                {confirmDeleteCustomer.name || confirmDeleteCustomer.companyName}
              </strong>
              ? Customers linked to CRM deals, sales orders, or invoices cannot
              be deleted.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmDeleteCustomer(null)}
                className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDeleteCustomer()}
                className="h-9 rounded-lg bg-rose-600 px-4 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {submitting ? "Deleting..." : "Delete Customer"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Create / Edit Opportunity */}
      {opportunityModal && (
        <OpportunityFormModal
          mode={opportunityModal.mode}
          initialStage={
            opportunityModal.mode === "create"
              ? opportunityModal.initialStage
              : undefined
          }
          initialLead={
            opportunityModal.mode === "edit" ? opportunityModal.lead : undefined
          }
          defaultAssigneeId={currentUser.id}
          employees={employees}
          customers={customers}
          submitting={submitting}
          onClose={() => !submitting && setOpportunityModal(null)}
          onSubmit={handleOpportunitySubmit}
        />
      )}

      {/* Modal: Delete Opportunity Confirm */}
      {leadToDelete && (
        <div className="bf-modal-backdrop z-70">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              Delete Opportunity?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Permanently delete <strong>{leadToDelete.title}</strong>?
              Opportunities linked to an existing Sales Order cannot be deleted.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setLeadToDelete(null)}
                className="h-9 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDeleteLead()}
                className="h-9 rounded-lg bg-rose-600 px-4 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {submitting ? "Deleting..." : "Delete Opportunity"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
