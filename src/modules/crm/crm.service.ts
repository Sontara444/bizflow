import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import type {
  CreateActivityInput,
  CreateCustomerInput,
  CreateLeadInput,
  UpdateActivityInput,
  UpdateCustomerInput,
  UpdateLeadInput,
} from "@/modules/crm/crm.schema";
import {
  calculateExpectedValueCents,
  DEFAULT_STAGE_PROBABILITY,
  type CrmActivityDTO,
  type CrmActivityFilter,
  type CrmActivityStatus,
  type CrmActivityType,
  type CustomerDTO,
  type CustomerType,
  type LeadActivitySummary,
  type LeadDTO,
  type LeadPriority,
  type LeadSortOption,
  type LeadStage,
  type LinkedSalesOrderSummary,
} from "@/modules/crm/crm.types";
import { CrmActivityModel } from "@/modules/crm/activity.model";
import {
  CustomerModel,
  type CustomerDocument,
} from "@/modules/crm/customer.model";
import { LeadModel } from "@/modules/crm/lead.model";
import { EmployeeModel } from "@/modules/employees/employee.model";
import { InvoiceModel } from "@/modules/invoices/invoice.model";
import { SalesOrderModel } from "@/modules/sales/sales-order.model";

interface PopulatedEmployee {
  _id: mongoose.Types.ObjectId;
  name: string;
}

interface PopulatedCustomer {
  _id: mongoose.Types.ObjectId;
  customerType?: CustomerType;
  name: string;
  companyName: string;
  email?: string;
  phone?: string;
  mobile?: string;
}

let customerIndexReadyPromise: Promise<void> | null = null;

/**
 * Ensures legacy strict unique email index on `customers` is upgraded once to a
 * partial unique index so email-less Individual / Won customers never collide on "".
 */
async function ensureCustomerIndexes(): Promise<void> {
  if (!customerIndexReadyPromise) {
    customerIndexReadyPromise = (async () => {
      try {
        const indexes = await CustomerModel.collection.indexes();
        const emailIdx = indexes.find((idx) => idx.name === "email_1");
        if (emailIdx && !emailIdx.partialFilterExpression) {
          await CustomerModel.collection.dropIndex("email_1");
          await CustomerModel.syncIndexes();
        }
      } catch {
        // Collection may not exist yet before first insert; Mongoose creates partial index on init.
      }
    })();
  }
  await customerIndexReadyPromise;
}

function escapeRegex(value: string): string {
  return value.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildFullAddress(parts: {
  street?: string;
  city?: string;
  state?: string;
  country?: string;
  zipCode?: string;
  address?: string;
}): string {
  const composed = [
    parts.street?.trim(),
    parts.city?.trim(),
    parts.state?.trim(),
    parts.zipCode?.trim(),
    parts.country?.trim(),
  ]
    .filter(Boolean)
    .join(", ");

  return composed || parts.address?.trim() || "";
}

type CustomerDtoSource = Omit<CustomerDocument, "createdBy"> & {
  createdBy: mongoose.Types.ObjectId | PopulatedEmployee | null;
};

function resolveCustomerCreator(
  createdBy: mongoose.Types.ObjectId | PopulatedEmployee | null | undefined,
  fallbackName = "Staff Member"
): { id: string; name: string } {
  if (!createdBy) {
    return { id: "", name: fallbackName };
  }
  if (typeof createdBy === "object" && "name" in createdBy) {
    return {
      id: createdBy._id.toString(),
      name: createdBy.name || fallbackName,
    };
  }
  return {
    id: createdBy.toString(),
    name: fallbackName,
  };
}

function toCustomerDTO(
  doc: CustomerDtoSource,
  createdByName = "Staff Member",
  stats?: { count: number; totalValueCents: number }
): CustomerDTO {
  const street = doc.street ?? "";
  const city = doc.city ?? "";
  const state = doc.state ?? "";
  const country = doc.country ?? "";
  const zipCode = doc.zipCode ?? "";
  const resolvedAddress =
    doc.address?.trim() ||
    buildFullAddress({ street, city, state, country, zipCode });
  const creator = resolveCustomerCreator(doc.createdBy, createdByName);

  return {
    id: doc._id.toString(),
    customerType: doc.customerType ?? "company",
    name: doc.name,
    companyName: doc.companyName ?? "",
    contactPerson: doc.contactPerson ?? "",
    email: doc.email ?? "",
    phone: doc.phone ?? "",
    mobile: doc.mobile ?? "",
    website: doc.website ?? "",
    street: street || resolvedAddress,
    city,
    state,
    country,
    zipCode,
    address: resolvedAddress,
    notes: doc.notes ?? "",
    opportunitiesCount: stats?.count ?? 0,
    totalOpportunityValueCents: stats?.totalValueCents ?? 0,
    createdById: creator.id,
    createdByName: creator.name,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

const EMPTY_ACTIVITY_SUMMARY: LeadActivitySummary = {
  totalCount: 0,
  upcomingCount: 0,
  overdueCount: 0,
  completedCount: 0,
  nextDueDate: null,
};

function getServerDateTimeParts(now = new Date()): {
  todayYmd: string;
  nowHm: string;
} {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  return { todayYmd: `${year}-${month}-${day}`, nowHm: `${hours}:${minutes}` };
}

async function getActivitySummaryMap(
  leadObjectIds?: mongoose.Types.ObjectId[]
): Promise<Map<string, LeadActivitySummary>> {
  const map = new Map<string, LeadActivitySummary>();
  if (leadObjectIds && leadObjectIds.length === 0) {
    return map;
  }

  const { todayYmd, nowHm } = getServerDateTimeParts();
  const overdueExpr = {
    $and: [
      { $eq: ["$status", "pending"] },
      {
        $or: [
          { $lt: ["$dueDate", todayYmd] },
          {
            $and: [
              { $eq: ["$dueDate", todayYmd] },
              { $ne: ["$dueTime", ""] },
              { $lt: ["$dueTime", nowHm] },
            ],
          },
        ],
      },
    ],
  };

  const pipeline: mongoose.PipelineStage[] = [];
  if (leadObjectIds) {
    pipeline.push({ $match: { leadId: { $in: leadObjectIds } } });
  }

  pipeline.push({
    $group: {
      _id: "$leadId",
      totalCount: { $sum: 1 },
      completedCount: {
        $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
      },
      overdueCount: {
        $sum: { $cond: [overdueExpr, 1, 0] },
      },
      upcomingCount: {
        $sum: {
          $cond: [
            {
              $and: [{ $eq: ["$status", "pending"] }, { $not: [overdueExpr] }],
            },
            1,
            0,
          ],
        },
      },
      nextDueDate: {
        $min: {
          $cond: [{ $eq: ["$status", "pending"] }, "$dueDate", null],
        },
      },
    },
  });

  const rows = await CrmActivityModel.aggregate<{
    _id: mongoose.Types.ObjectId;
    totalCount: number;
    completedCount: number;
    overdueCount: number;
    upcomingCount: number;
    nextDueDate: string | null;
  }>(pipeline);

  for (const row of rows) {
    if (!row._id) continue;
    map.set(row._id.toString(), {
      totalCount: row.totalCount,
      upcomingCount: row.upcomingCount,
      overdueCount: row.overdueCount,
      completedCount: row.completedCount,
      nextDueDate: row.nextDueDate ?? null,
    });
  }

  return map;
}

async function getLinkedSalesOrderMap(
  leadObjectIds?: mongoose.Types.ObjectId[]
): Promise<Map<string, LinkedSalesOrderSummary>> {
  const map = new Map<string, LinkedSalesOrderSummary>();
  if (leadObjectIds && leadObjectIds.length === 0) {
    return map;
  }

  const filter = leadObjectIds
    ? { leadId: { $in: leadObjectIds } }
    : { leadId: { $ne: null } };

  const orders = await SalesOrderModel.find(filter)
    .select("leadId orderNumber status totalCents expectedAmountCents createdAt")
    .lean();

  for (const order of orders) {
    if (!order.leadId) continue;
    map.set(order.leadId.toString(), {
      id: order._id.toString(),
      orderNumber: order.orderNumber,
      status: order.status,
      totalCents: order.totalCents,
      expectedAmountCents:
        order.expectedAmountCents && order.expectedAmountCents > 0
          ? order.expectedAmountCents
          : order.totalCents,
      createdAt: order.createdAt.toISOString(),
    });
  }

  return map;
}

async function formatLeadById(
  leadId: mongoose.Types.ObjectId | string
): Promise<LeadDTO> {
  const populated = await LeadModel.findById(leadId)
    .populate<{ assignedTo: PopulatedEmployee | null }>("assignedTo", "name")
    .populate<{ convertedCustomerId: PopulatedCustomer | null }>(
      "convertedCustomerId",
      "customerType name companyName email phone mobile"
    )
    .populate<{
      notes: Array<{
        _id: mongoose.Types.ObjectId;
        text: string;
        author: PopulatedEmployee | null;
        createdAt: Date;
        updatedAt?: Date;
      }>;
    }>("notes.author", "name");

  if (!populated) {
    throw new ServiceError("Lead not found.", 404);
  }

  const [summaryMap, salesOrderMap] = await Promise.all([
    getActivitySummaryMap([populated._id]),
    getLinkedSalesOrderMap([populated._id]),
  ]);
  return mapPopulatedLead(
    populated,
    summaryMap.get(populated._id.toString()) ?? EMPTY_ACTIVITY_SUMMARY,
    salesOrderMap.get(populated._id.toString()) ?? null
  );
}

function parseOptionalDate(value: string | null | undefined): Date | null {
  if (!value || !value.trim()) {
    return null;
  }
  const parsed = new Date(value.trim());
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function mapPopulatedLead(
  doc: {
    _id: mongoose.Types.ObjectId;
    title: string;
    contactName: string;
    contactEmail: string;
    contactPhone: string;
    companyName: string;
    estimatedValueCents: number;
    probability?: number;
    expectedClosingDate?: Date | null;
    priority?: number;
    stage: LeadStage;
    description?: string;
    assignedTo: PopulatedEmployee | null;
    convertedCustomerId: PopulatedCustomer | null;
    notes: Array<{
      _id: mongoose.Types.ObjectId;
      text: string;
      author: PopulatedEmployee | null;
      createdAt: Date;
      updatedAt?: Date;
    }>;
    createdAt: Date;
    updatedAt: Date;
  },
  activitySummary: LeadActivitySummary = EMPTY_ACTIVITY_SUMMARY,
  linkedSalesOrder: LinkedSalesOrderSummary | null = null
): LeadDTO {
  const probability =
    typeof doc.probability === "number"
      ? Math.min(100, Math.max(0, doc.probability))
      : DEFAULT_STAGE_PROBABILITY[doc.stage];

  return {
    id: doc._id.toString(),
    title: doc.title,
    contactName: doc.contactName ?? "",
    contactEmail: doc.contactEmail ?? "",
    contactPhone: doc.contactPhone ?? "",
    companyName: doc.companyName ?? "",
    estimatedValueCents: doc.estimatedValueCents,
    probability,
    expectedValueCents: calculateExpectedValueCents(
      doc.estimatedValueCents,
      probability
    ),
    expectedClosingDate: doc.expectedClosingDate
      ? doc.expectedClosingDate.toISOString().slice(0, 10)
      : null,
    priority: doc.priority ?? 1,
    stage: doc.stage,
    description: doc.description ?? "",
    assignedToId: doc.assignedTo?._id.toString() ?? "",
    assignedToName: doc.assignedTo?.name ?? "Unassigned",
    convertedCustomerId: doc.convertedCustomerId?._id.toString() ?? null,
    convertedCustomerName: doc.convertedCustomerId
      ? doc.convertedCustomerId.companyName || doc.convertedCustomerId.name
      : null,
    linkedCustomer: doc.convertedCustomerId
      ? {
          id: doc.convertedCustomerId._id.toString(),
          customerType: doc.convertedCustomerId.customerType ?? "company",
          name: doc.convertedCustomerId.name,
          companyName: doc.convertedCustomerId.companyName ?? "",
          email: doc.convertedCustomerId.email ?? "",
          phone:
            doc.convertedCustomerId.phone ||
            doc.convertedCustomerId.mobile ||
            "",
        }
      : null,
    activitySummary,
    linkedSalesOrder,
    notes: [...doc.notes]
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((note) => ({
        id: note._id.toString(),
        text: note.text,
        authorId: note.author?._id.toString() ?? "",
        authorName: note.author?.name ?? "Staff Member",
        createdAt: note.createdAt.toISOString(),
        updatedAt: note.updatedAt ? note.updatedAt.toISOString() : undefined,
      })),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

/**
 * Fetches a single CRM lead/opportunity by MongoDB ID.
 */
export async function getLeadById(id: string): Promise<LeadDTO> {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid lead ID.", 400);
  }
  await connectToDatabase();
  return formatLeadById(id);
}

export interface LeadFilterOptions {
  search?: string;
  stage?: LeadStage | "all";
  stages?: LeadStage[];
  priority?: LeadPriority | "all";
  priorities?: LeadPriority[];
  assignedToId?: string;
  customerId?: string;
  closingFrom?: string;
  closingTo?: string;
  minRevenueCents?: number;
  maxRevenueCents?: number;
  minProbability?: number;
  maxProbability?: number;
  activityStatus?: CrmActivityFilter | "all";
  sortBy?: LeadSortOption;
}

/**
 * Lists CRM leads with combined search, multi-facet filtering, and sorting.
 */
export async function listLeads(
  filters?: LeadFilterOptions
): Promise<LeadDTO[]> {
  await connectToDatabase();

  const andClauses: Record<string, unknown>[] = [];

  if (filters?.stages && filters.stages.length > 0) {
    andClauses.push(
      filters.stages.length === 1
        ? { stage: filters.stages[0] }
        : { stage: { $in: filters.stages } }
    );
  } else if (filters?.stage && filters.stage !== "all") {
    andClauses.push({ stage: filters.stage });
  }

  if (filters?.priorities && filters.priorities.length > 0) {
    andClauses.push(
      filters.priorities.length === 1
        ? { priority: filters.priorities[0] }
        : { priority: { $in: filters.priorities } }
    );
  } else if (filters?.priority !== undefined && filters.priority !== "all") {
    andClauses.push({ priority: filters.priority });
  }

  if (filters?.assignedToId && filters.assignedToId !== "all") {
    if (!mongoose.Types.ObjectId.isValid(filters.assignedToId)) {
      throw new ServiceError("Invalid salesperson ID.", 400);
    }
    andClauses.push({
      assignedTo: new mongoose.Types.ObjectId(filters.assignedToId),
    });
  }

  if (filters?.customerId && filters.customerId !== "all") {
    if (filters.customerId === "unlinked") {
      andClauses.push({ convertedCustomerId: null });
    } else if (mongoose.Types.ObjectId.isValid(filters.customerId)) {
      andClauses.push({
        convertedCustomerId: new mongoose.Types.ObjectId(filters.customerId),
      });
    } else {
      throw new ServiceError("Invalid customer ID.", 400);
    }
  }

  if (filters?.closingFrom || filters?.closingTo) {
    const dateRange: Record<string, Date> = {};
    if (filters.closingFrom) {
      dateRange.$gte = new Date(`${filters.closingFrom}T00:00:00.000Z`);
    }
    if (filters.closingTo) {
      dateRange.$lte = new Date(`${filters.closingTo}T23:59:59.999Z`);
    }
    andClauses.push({ expectedClosingDate: dateRange });
  }

  if (
    filters?.minRevenueCents !== undefined ||
    filters?.maxRevenueCents !== undefined
  ) {
    const revRange: Record<string, number> = {};
    if (filters.minRevenueCents !== undefined) {
      revRange.$gte = filters.minRevenueCents;
    }
    if (filters.maxRevenueCents !== undefined) {
      revRange.$lte = filters.maxRevenueCents;
    }
    andClauses.push({ estimatedValueCents: revRange });
  }

  if (
    filters?.minProbability !== undefined ||
    filters?.maxProbability !== undefined
  ) {
    const probRange: Record<string, number> = {};
    if (filters.minProbability !== undefined) {
      probRange.$gte = filters.minProbability;
    }
    if (filters.maxProbability !== undefined) {
      probRange.$lte = filters.maxProbability;
    }
    andClauses.push({ probability: probRange });
  }

  if (filters?.search?.trim()) {
    const regex = new RegExp(escapeRegex(filters.search), "i");
    const [matchingEmployees, matchingCustomers] = await Promise.all([
      EmployeeModel.find({ name: regex }).select("_id").lean(),
      CustomerModel.find({
        $or: [
          { name: regex },
          { companyName: regex },
          { contactPerson: regex },
          { email: regex },
          { phone: regex },
          { mobile: regex },
        ],
      })
        .select("_id")
        .lean(),
    ]);

    const searchOr: Record<string, unknown>[] = [
      { title: regex },
      { companyName: regex },
      { contactName: regex },
      { contactEmail: regex },
      { contactPhone: regex },
    ];
    if (matchingEmployees.length > 0) {
      searchOr.push({
        assignedTo: { $in: matchingEmployees.map((e) => e._id) },
      });
    }
    if (matchingCustomers.length > 0) {
      searchOr.push({
        convertedCustomerId: { $in: matchingCustomers.map((c) => c._id) },
      });
    }
    andClauses.push({ $or: searchOr });
  }

  let precomputedActivityMap: Map<string, LeadActivitySummary> | null = null;
  if (filters?.activityStatus && filters.activityStatus !== "all") {
    if (filters.activityStatus === "no_activity") {
      const leadIdsWithActs = await CrmActivityModel.distinct("leadId");
      if (leadIdsWithActs.length > 0) {
        andClauses.push({ _id: { $nin: leadIdsWithActs } });
      }
    } else {
      precomputedActivityMap = await getActivitySummaryMap();
      const matchingLeadIds: mongoose.Types.ObjectId[] = [];
      for (const [leadIdStr, summary] of precomputedActivityMap.entries()) {
        const matches =
          (filters.activityStatus === "upcoming" &&
            summary.upcomingCount > 0) ||
          (filters.activityStatus === "overdue" && summary.overdueCount > 0) ||
          (filters.activityStatus === "completed" &&
            summary.completedCount > 0);
        if (matches && mongoose.Types.ObjectId.isValid(leadIdStr)) {
          matchingLeadIds.push(new mongoose.Types.ObjectId(leadIdStr));
        }
      }
      if (matchingLeadIds.length === 0) {
        return [];
      }
      andClauses.push({ _id: { $in: matchingLeadIds } });
    }
  }

  const query = andClauses.length > 0 ? { $and: andClauses } : {};
  const sortBy = filters?.sortBy ?? "newest";
  const sortSpec: Record<string, 1 | -1> =
    sortBy === "oldest"
      ? { createdAt: 1 }
      : sortBy === "revenue_desc"
        ? { estimatedValueCents: -1, createdAt: -1 }
        : sortBy === "revenue_asc"
          ? { estimatedValueCents: 1, createdAt: -1 }
          : sortBy === "probability_desc"
            ? { probability: -1, estimatedValueCents: -1, createdAt: -1 }
            : { createdAt: -1 };

  const leads = await LeadModel.find(query)
    .sort(sortSpec)
    .populate<{ assignedTo: PopulatedEmployee | null }>("assignedTo", "name")
    .populate<{ convertedCustomerId: PopulatedCustomer | null }>(
      "convertedCustomerId",
      "customerType name companyName email phone mobile"
    )
    .populate<{
      notes: Array<{
        _id: mongoose.Types.ObjectId;
        text: string;
        author: PopulatedEmployee | null;
        createdAt: Date;
        updatedAt?: Date;
      }>;
    }>("notes.author", "name");

  const leadObjectIds = leads.map((l) => l._id);
  const [summaryMap, salesOrderMap] = await Promise.all([
    precomputedActivityMap
      ? Promise.resolve(precomputedActivityMap)
      : getActivitySummaryMap(leadObjectIds),
    getLinkedSalesOrderMap(leadObjectIds),
  ]);

  const dtos = leads.map((doc) =>
    mapPopulatedLead(
      doc,
      summaryMap.get(doc._id.toString()) ?? EMPTY_ACTIVITY_SUMMARY,
      salesOrderMap.get(doc._id.toString()) ?? null
    )
  );

  if (sortBy === "closing_asc") {
    dtos.sort((a, b) => {
      if (a.expectedClosingDate && b.expectedClosingDate) {
        const cmp = a.expectedClosingDate.localeCompare(b.expectedClosingDate);
        return cmp !== 0 ? cmp : b.createdAt.localeCompare(a.createdAt);
      }
      if (a.expectedClosingDate) return -1;
      if (b.expectedClosingDate) return 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  } else if (sortBy === "closing_desc") {
    dtos.sort((a, b) => {
      if (a.expectedClosingDate && b.expectedClosingDate) {
        const cmp = b.expectedClosingDate.localeCompare(a.expectedClosingDate);
        return cmp !== 0 ? cmp : b.createdAt.localeCompare(a.createdAt);
      }
      if (a.expectedClosingDate) return -1;
      if (b.expectedClosingDate) return 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }

  return dtos;
}

/**
 * Creates a new CRM lead. Defaults assignment to the creating employee if none specified.
 */
export async function createLead(
  input: CreateLeadInput,
  createdByEmployeeId: string
): Promise<LeadDTO> {
  await connectToDatabase();

  const assigneeId = input.assignedToId?.trim() || createdByEmployeeId;
  if (!mongoose.Types.ObjectId.isValid(assigneeId)) {
    throw new ServiceError("Invalid assignee employee ID.", 400);
  }

  const assigneeExists = await EmployeeModel.exists({ _id: assigneeId });
  if (!assigneeExists) {
    throw new ServiceError("Assigned employee not found.", 404);
  }

  let linkedCustomerObjectId: mongoose.Types.ObjectId | null = null;
  if (input.customerId && input.customerId.trim()) {
    if (!mongoose.Types.ObjectId.isValid(input.customerId.trim())) {
      throw new ServiceError("Invalid customer ID.", 400);
    }
    const custExists = await CustomerModel.exists({
      _id: input.customerId.trim(),
    });
    if (!custExists) {
      throw new ServiceError("Selected customer was not found.", 404);
    }
    linkedCustomerObjectId = new mongoose.Types.ObjectId(input.customerId.trim());
  }

  const targetStage = input.stage ?? "new";
  const resolvedProbability =
    input.probability ?? DEFAULT_STAGE_PROBABILITY[targetStage];

  const created = await LeadModel.create({
    title: input.title,
    contactName: input.contactName ?? "",
    contactEmail: (input.contactEmail ?? "").toLowerCase().trim(),
    contactPhone: input.contactPhone ?? "",
    companyName: input.companyName ?? "",
    estimatedValueCents: input.estimatedValueCents,
    probability: resolvedProbability,
    expectedClosingDate: parseOptionalDate(input.expectedClosingDate),
    priority: input.priority ?? 1,
    stage: targetStage,
    description: input.description ?? "",
    assignedTo: new mongoose.Types.ObjectId(assigneeId),
    convertedCustomerId: linkedCustomerObjectId,
    notes: [],
  });

  if (targetStage === "won") {
    const converted = await convertLeadToCustomer(
      created._id.toString(),
      createdByEmployeeId
    );
    return converted.lead;
  }

  return formatLeadById(created._id);
}

/**
 * Converts a lead to a Customer (or reuses an existing Customer matched by
 * linked ID, email, company name, or contact name) inside a MongoDB transaction
 * and marks the lead stage as "won". Safe when contact info is incomplete.
 */
export async function convertLeadToCustomer(
  leadId: string,
  performedByEmployeeId: string
): Promise<{
  lead: LeadDTO;
  customer: CustomerDTO;
  customerCreated: boolean;
}> {
  if (!mongoose.Types.ObjectId.isValid(leadId)) {
    throw new ServiceError("Invalid lead ID.", 400);
  }

  await connectToDatabase();
  await ensureCustomerIndexes();
  const session = await mongoose.startSession();

  try {
    let customerDoc: CustomerDocument | null = null;
    let customerCreated = false;

    await session.withTransaction(async () => {
      const lead = await LeadModel.findById(leadId).session(session);
      if (!lead) {
        throw new ServiceError("Lead not found.", 404);
      }

      if (lead.convertedCustomerId) {
        customerDoc = await CustomerModel.findById(
          lead.convertedCustomerId
        ).session(session);
      }

      const cleanEmail = (lead.contactEmail ?? "").toLowerCase().trim();
      const cleanCompany = (lead.companyName ?? "").trim();
      const cleanContact = (lead.contactName ?? "").trim();

      if (!customerDoc && cleanEmail) {
        customerDoc = await CustomerModel.findOne({
          email: cleanEmail,
        }).session(session);
      }

      if (!customerDoc && cleanCompany) {
        const companyRegex = new RegExp(`^${escapeRegex(cleanCompany)}$`, "i");
        customerDoc = await CustomerModel.findOne({
          $or: [{ companyName: companyRegex }, { name: companyRegex }],
        }).session(session);
      }

      if (!customerDoc && cleanContact) {
        const contactRegex = new RegExp(`^${escapeRegex(cleanContact)}$`, "i");
        customerDoc = await CustomerModel.findOne({
          name: contactRegex,
        }).session(session);
      }

      if (!customerDoc) {
        const resolvedName =
          cleanContact || cleanCompany || lead.title.trim() || "CRM Customer";
        const [created] = await CustomerModel.create(
          [
            {
              customerType: cleanCompany ? "company" : "individual",
              name:
                resolvedName.length >= 2
                  ? resolvedName
                  : `${resolvedName} Customer`,
              companyName: cleanCompany,
              contactPerson: cleanContact,
              email: cleanEmail,
              phone: lead.contactPhone ?? "",
              mobile: "",
              website: "",
              street: "",
              city: "",
              state: "",
              country: "",
              zipCode: "",
              address: "",
              notes: "",
              createdBy: new mongoose.Types.ObjectId(performedByEmployeeId),
            },
          ],
          { session }
        );
        customerDoc = created;
        customerCreated = true;
      }

      lead.stage = "won";
      lead.convertedCustomerId = customerDoc._id;
      await lead.save({ session });
    });

    if (!customerDoc) {
      throw new ServiceError("Failed to convert lead to customer.", 500);
    }

    const confirmedCustomer: CustomerDocument = customerDoc;
    const [leadDTO, creator, oppStats] = await Promise.all([
      formatLeadById(leadId),
      EmployeeModel.findById(confirmedCustomer.createdBy).select("name"),
      LeadModel.aggregate<{ _id: mongoose.Types.ObjectId; count: number; totalValueCents: number }>([
        { $match: { convertedCustomerId: confirmedCustomer._id } },
        {
          $group: {
            _id: "$convertedCustomerId",
            count: { $sum: 1 },
            totalValueCents: { $sum: "$estimatedValueCents" },
          },
        },
      ]),
    ]);

    const stat = oppStats[0]
      ? {
          count: oppStats[0].count,
          totalValueCents: oppStats[0].totalValueCents,
        }
      : { count: 1, totalValueCents: leadDTO.estimatedValueCents };

    return {
      lead: leadDTO,
      customer: toCustomerDTO(
        confirmedCustomer,
        creator?.name ?? "Staff Member",
        stat
      ),
      customerCreated,
    };
  } finally {
    await session.endSession();
  }
}

/**
 * Updates lead details or stage. Moving a lead to "won" automatically converts/links a Customer.
 */
export async function updateLead(
  id: string,
  input: UpdateLeadInput,
  performedByEmployeeId: string
): Promise<{
  lead: LeadDTO;
  customer?: CustomerDTO;
  customerCreated?: boolean;
}> {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid lead ID.", 400);
  }

  await connectToDatabase();

  const lead = await LeadModel.findById(id);
  if (!lead) {
    throw new ServiceError("Lead not found.", 404);
  }

  if (input.title !== undefined) lead.title = input.title;
  if (input.contactName !== undefined) lead.contactName = input.contactName;
  if (input.contactEmail !== undefined) {
    lead.contactEmail = input.contactEmail.toLowerCase().trim();
  }
  if (input.contactPhone !== undefined) lead.contactPhone = input.contactPhone;
  if (input.companyName !== undefined) lead.companyName = input.companyName;
  if (input.estimatedValueCents !== undefined) {
    lead.estimatedValueCents = input.estimatedValueCents;
  }
  if (input.probability !== undefined) {
    lead.probability = input.probability;
  }
  if (input.expectedClosingDate !== undefined) {
    lead.expectedClosingDate = parseOptionalDate(input.expectedClosingDate);
  }
  if (input.priority !== undefined) {
    lead.priority = input.priority;
  }
  if (input.description !== undefined) {
    lead.description = input.description;
  }

  if (input.assignedToId !== undefined) {
    if (!mongoose.Types.ObjectId.isValid(input.assignedToId)) {
      throw new ServiceError("Invalid assignee employee ID.", 400);
    }
    const exists = await EmployeeModel.exists({ _id: input.assignedToId });
    if (!exists) {
      throw new ServiceError("Assigned employee not found.", 404);
    }
    lead.assignedTo = new mongoose.Types.ObjectId(input.assignedToId);
  }

  if (input.customerId !== undefined) {
    if (input.customerId === null || input.customerId.trim() === "") {
      lead.convertedCustomerId = null;
    } else {
      const cid = input.customerId.trim();
      if (!mongoose.Types.ObjectId.isValid(cid)) {
        throw new ServiceError("Invalid customer ID.", 400);
      }
      const custExists = await CustomerModel.exists({ _id: cid });
      if (!custExists) {
        throw new ServiceError("Selected customer was not found.", 404);
      }
      lead.convertedCustomerId = new mongoose.Types.ObjectId(cid);
    }
  }

  const shouldConvertWon = input.stage === "won";

  if (input.stage !== undefined && !shouldConvertWon) {
    lead.stage = input.stage;
  }

  await lead.save();

  if (shouldConvertWon) {
    return convertLeadToCustomer(id, performedByEmployeeId);
  }

  const updatedLead = await formatLeadById(id);
  return { lead: updatedLead };
}

/**
 * Appends a timestamped activity note to a CRM lead.
 */
export async function addLeadNote(
  leadId: string,
  text: string,
  authorEmployeeId: string
): Promise<LeadDTO> {
  if (!mongoose.Types.ObjectId.isValid(leadId)) {
    throw new ServiceError("Invalid lead ID.", 400);
  }

  await connectToDatabase();

  const lead = await LeadModel.findById(leadId);
  if (!lead) {
    throw new ServiceError("Lead not found.", 404);
  }

  lead.notes.push({
    _id: new mongoose.Types.ObjectId(),
    text: text.trim(),
    author: new mongoose.Types.ObjectId(authorEmployeeId),
    createdAt: new Date(),
  });

  await lead.save();
  return formatLeadById(leadId);
}

export type CustomerSortOption =
  | "created_desc"
  | "created_asc"
  | "name_asc"
  | "name_desc";

/**
 * Lists customers with optional search, type filtering, sorting, and linked opportunity metrics.
 */
export async function listCustomers(filters?: {
  search?: string;
  customerType?: CustomerType | "all";
  sortBy?: CustomerSortOption;
}): Promise<CustomerDTO[]> {
  await connectToDatabase();

  const query: Record<string, unknown> = {};
  if (filters?.customerType && filters.customerType !== "all") {
    query.customerType = filters.customerType;
  }

  if (filters?.search?.trim()) {
    const regex = new RegExp(escapeRegex(filters.search), "i");
    query.$or = [
      { name: regex },
      { companyName: regex },
      { contactPerson: regex },
      { email: regex },
      { phone: regex },
      { mobile: regex },
    ];
  }

  const sortSpec: Record<string, 1 | -1> =
    filters?.sortBy === "created_asc"
      ? { createdAt: 1 }
      : filters?.sortBy === "name_asc"
        ? { name: 1, createdAt: -1 }
        : filters?.sortBy === "name_desc"
          ? { name: -1, createdAt: -1 }
          : { createdAt: -1 };

  const [docs, aggStats] = await Promise.all([
    CustomerModel.find(query)
      .sort(sortSpec)
      .populate<{ createdBy: PopulatedEmployee | null }>("createdBy", "name"),
    LeadModel.aggregate<{
      _id: mongoose.Types.ObjectId;
      count: number;
      totalValueCents: number;
    }>([
      { $match: { convertedCustomerId: { $ne: null } } },
      {
        $group: {
          _id: "$convertedCustomerId",
          count: { $sum: 1 },
          totalValueCents: { $sum: "$estimatedValueCents" },
        },
      },
    ]),
  ]);

  const statsMap = new Map<string, { count: number; totalValueCents: number }>();
  for (const row of aggStats) {
    if (row._id) {
      statsMap.set(row._id.toString(), {
        count: row.count,
        totalValueCents: row.totalValueCents,
      });
    }
  }

  return docs.map((doc) =>
    toCustomerDTO(
      doc,
      doc.createdBy?.name ?? "Staff Member",
      statsMap.get(doc._id.toString())
    )
  );
}

/**
 * Fetches a single customer profile along with all linked CRM opportunities.
 */
export async function getCustomerDetailById(
  id: string
): Promise<{ customer: CustomerDTO; opportunities: LeadDTO[] }> {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid customer ID.", 400);
  }

  await connectToDatabase();
  const doc = await CustomerModel.findById(id).populate<{
    createdBy: PopulatedEmployee | null;
  }>("createdBy", "name");

  if (!doc) {
    throw new ServiceError("Customer not found.", 404);
  }

  const linkedLeads = await LeadModel.find({
    convertedCustomerId: doc._id,
  })
    .sort({ updatedAt: -1 })
    .populate<{ assignedTo: PopulatedEmployee | null }>("assignedTo", "name")
    .populate<{ convertedCustomerId: PopulatedCustomer | null }>(
      "convertedCustomerId",
      "customerType name companyName email phone mobile"
    )
    .populate<{
      notes: Array<{
        _id: mongoose.Types.ObjectId;
        text: string;
        author: PopulatedEmployee | null;
        createdAt: Date;
        updatedAt?: Date;
      }>;
    }>("notes.author", "name");

  const linkedLeadIds = linkedLeads.map((l) => l._id);
  const [summaryMap, salesOrderMap] = await Promise.all([
    getActivitySummaryMap(linkedLeadIds),
    getLinkedSalesOrderMap(linkedLeadIds),
  ]);
  const opportunities = linkedLeads.map((doc) =>
    mapPopulatedLead(
      doc,
      summaryMap.get(doc._id.toString()) ?? EMPTY_ACTIVITY_SUMMARY,
      salesOrderMap.get(doc._id.toString()) ?? null
    )
  );
  const totalOpportunityValueCents = opportunities.reduce(
    (sum, opp) => sum + opp.estimatedValueCents,
    0
  );

  return {
    customer: toCustomerDTO(doc, doc.createdBy?.name ?? "Staff Member", {
      count: opportunities.length,
      totalValueCents: totalOpportunityValueCents,
    }),
    opportunities,
  };
}

/**
 * Creates a customer directly with duplicate prevention by email (or name + company when email omitted).
 */
export async function createCustomer(
  input: CreateCustomerInput,
  createdByEmployeeId: string
): Promise<CustomerDTO> {
  await connectToDatabase();
  await ensureCustomerIndexes();

  const normalizedEmail = (input.email ?? "").toLowerCase().trim();
  const cleanName = input.name.trim();
  const cleanCompany = (input.companyName ?? "").trim();

  if (normalizedEmail) {
    const existingByEmail = await CustomerModel.exists({
      email: normalizedEmail,
    });
    if (existingByEmail) {
      throw new ServiceError(
        `A customer with email "${normalizedEmail}" already exists.`,
        409
      );
    }
  } else {
    const dupQuery: Record<string, unknown> = {
      name: new RegExp(`^${escapeRegex(cleanName)}$`, "i"),
      companyName: cleanCompany
        ? new RegExp(`^${escapeRegex(cleanCompany)}$`, "i")
        : "",
    };
    const existingDup = await CustomerModel.exists(dupQuery);
    if (existingDup) {
      throw new ServiceError(
        `A customer record for "${cleanCompany || cleanName}" already exists.`,
        409
      );
    }
  }

  const fullAddress = buildFullAddress({
    street: input.street,
    city: input.city,
    state: input.state,
    country: input.country,
    zipCode: input.zipCode,
    address: input.address,
  });

  const created = await CustomerModel.create({
    customerType: input.customerType ?? "company",
    name: cleanName,
    companyName: cleanCompany,
    contactPerson: (input.contactPerson ?? "").trim(),
    email: normalizedEmail,
    phone: (input.phone ?? "").trim(),
    mobile: (input.mobile ?? "").trim(),
    website: (input.website ?? "").trim(),
    street: (input.street ?? "").trim(),
    city: (input.city ?? "").trim(),
    state: (input.state ?? "").trim(),
    country: (input.country ?? "").trim(),
    zipCode: (input.zipCode ?? "").trim(),
    address: fullAddress,
    notes: (input.notes ?? "").trim(),
    createdBy: new mongoose.Types.ObjectId(createdByEmployeeId),
  });

  const creator = await EmployeeModel.findById(createdByEmployeeId).select(
    "name"
  );
  return toCustomerDTO(created, creator?.name ?? "Staff Member", {
    count: 0,
    totalValueCents: 0,
  });
}

/**
 * Deletes a CRM lead if no Sales Order references it.
 */
export async function deleteLead(leadId: string): Promise<void> {
  if (!mongoose.Types.ObjectId.isValid(leadId)) {
    throw new ServiceError("Invalid lead ID.", 400);
  }

  await connectToDatabase();
  const lead = await LeadModel.findById(leadId);
  if (!lead) {
    throw new ServiceError("Lead not found.", 404);
  }

  const linkedOrder = await SalesOrderModel.exists({ leadId: lead._id });
  if (linkedOrder) {
    throw new ServiceError(
      "Cannot delete this opportunity because it is linked to a Sales Order.",
      409
    );
  }

  await CrmActivityModel.deleteMany({ leadId: lead._id });
  await lead.deleteOne();
}

/**
 * Updates an internal note's text on a CRM lead.
 */
export async function updateLeadNote(
  leadId: string,
  noteId: string,
  text: string
): Promise<LeadDTO> {
  if (
    !mongoose.Types.ObjectId.isValid(leadId) ||
    !mongoose.Types.ObjectId.isValid(noteId)
  ) {
    throw new ServiceError("Invalid lead or note ID.", 400);
  }

  await connectToDatabase();
  const lead = await LeadModel.findById(leadId);
  if (!lead) {
    throw new ServiceError("Lead not found.", 404);
  }

  const note = lead.notes.find((n) => n._id.toString() === noteId);
  if (!note) {
    throw new ServiceError("Note not found.", 404);
  }

  note.text = text.trim();
  note.updatedAt = new Date();
  await lead.save();
  return formatLeadById(leadId);
}

/**
 * Deletes a specific note from a CRM lead.
 */
export async function deleteLeadNote(
  leadId: string,
  noteId: string
): Promise<LeadDTO> {
  if (
    !mongoose.Types.ObjectId.isValid(leadId) ||
    !mongoose.Types.ObjectId.isValid(noteId)
  ) {
    throw new ServiceError("Invalid lead or note ID.", 400);
  }

  await connectToDatabase();
  const lead = await LeadModel.findById(leadId);
  if (!lead) {
    throw new ServiceError("Lead not found.", 404);
  }

  const initialLength = lead.notes.length;
  lead.notes = lead.notes.filter((n) => n._id.toString() !== noteId);
  if (lead.notes.length === initialLength) {
    throw new ServiceError("Note not found.", 404);
  }

  await lead.save();
  return formatLeadById(leadId);
}

/**
 * Updates an existing customer's contact or billing details.
 */
export async function updateCustomer(
  id: string,
  input: UpdateCustomerInput
): Promise<CustomerDTO> {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid customer ID.", 400);
  }

  await connectToDatabase();
  await ensureCustomerIndexes();
  const customer = await CustomerModel.findById(id);
  if (!customer) {
    throw new ServiceError("Customer not found.", 404);
  }

  const nextEmail =
    input.email !== undefined ? input.email.toLowerCase().trim() : customer.email;
  const nextName = input.name !== undefined ? input.name.trim() : customer.name;
  const nextCompany =
    input.companyName !== undefined
      ? input.companyName.trim()
      : customer.companyName;

  if (input.email !== undefined && nextEmail) {
    const duplicate = await CustomerModel.exists({
      _id: { $ne: customer._id },
      email: nextEmail,
    });
    if (duplicate) {
      throw new ServiceError(
        `Another customer with email "${nextEmail}" already exists.`,
        409
      );
    }
  } else if (!nextEmail && (input.name !== undefined || input.companyName !== undefined || input.email !== undefined)) {
    const duplicate = await CustomerModel.exists({
      _id: { $ne: customer._id },
      name: new RegExp(`^${escapeRegex(nextName)}$`, "i"),
      companyName: nextCompany
        ? new RegExp(`^${escapeRegex(nextCompany)}$`, "i")
        : "",
    });
    if (duplicate) {
      throw new ServiceError(
        `Another customer record for "${nextCompany || nextName}" already exists.`,
        409
      );
    }
  }

  if (input.customerType !== undefined) customer.customerType = input.customerType;
  customer.name = nextName;
  customer.companyName = nextCompany;
  if (input.contactPerson !== undefined) {
    customer.contactPerson = input.contactPerson.trim();
  }
  customer.email = nextEmail;
  if (input.phone !== undefined) customer.phone = input.phone.trim();
  if (input.mobile !== undefined) customer.mobile = input.mobile.trim();
  if (input.website !== undefined) customer.website = input.website.trim();
  if (input.street !== undefined) customer.street = input.street.trim();
  if (input.city !== undefined) customer.city = input.city.trim();
  if (input.state !== undefined) customer.state = input.state.trim();
  if (input.country !== undefined) customer.country = input.country.trim();
  if (input.zipCode !== undefined) customer.zipCode = input.zipCode.trim();
  if (input.notes !== undefined) customer.notes = input.notes.trim();

  if (
    input.street !== undefined ||
    input.city !== undefined ||
    input.state !== undefined ||
    input.country !== undefined ||
    input.zipCode !== undefined ||
    input.address !== undefined
  ) {
    customer.address = buildFullAddress({
      street: customer.street,
      city: customer.city,
      state: customer.state,
      country: customer.country,
      zipCode: customer.zipCode,
      address: input.address ?? customer.address,
    });
  }

  await customer.save();

  const [creator, oppStats] = await Promise.all([
    EmployeeModel.findById(customer.createdBy).select("name"),
    LeadModel.aggregate<{
      _id: mongoose.Types.ObjectId;
      count: number;
      totalValueCents: number;
    }>([
      { $match: { convertedCustomerId: customer._id } },
      {
        $group: {
          _id: "$convertedCustomerId",
          count: { $sum: 1 },
          totalValueCents: { $sum: "$estimatedValueCents" },
        },
      },
    ]),
  ]);

  const stat = oppStats[0]
    ? {
        count: oppStats[0].count,
        totalValueCents: oppStats[0].totalValueCents,
      }
    : { count: 0, totalValueCents: 0 };

  return toCustomerDTO(customer, creator?.name ?? "Staff Member", stat);
}

/**
 * Deletes a customer only if they are not referenced by any Sales Orders, Invoices, or Leads.
 */
export async function deleteCustomer(id: string): Promise<void> {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid customer ID.", 400);
  }

  await connectToDatabase();
  const customer = await CustomerModel.findById(id);
  if (!customer) {
    throw new ServiceError("Customer not found.", 404);
  }

  const custId = customer._id;
  const [hasOrder, hasInvoice, hasLead] = await Promise.all([
    SalesOrderModel.exists({ customerId: custId }),
    InvoiceModel.exists({ customerId: custId }),
    LeadModel.exists({ convertedCustomerId: custId }),
  ]);

  if (hasOrder || hasInvoice || hasLead) {
    throw new ServiceError(
      "Cannot delete this customer because they are linked to existing CRM leads, sales orders, or invoices.",
      409
    );
  }

  await customer.deleteOne();
}

function mapPopulatedActivity(doc: {
  _id: mongoose.Types.ObjectId;
  leadId: mongoose.Types.ObjectId;
  activityType: CrmActivityType;
  summary: string;
  dueDate: string;
  dueTime?: string;
  assignedTo: PopulatedEmployee | null;
  notes?: string;
  status: CrmActivityStatus;
  completedAt?: Date | null;
  createdBy: PopulatedEmployee | null;
  createdAt: Date;
  updatedAt: Date;
}): CrmActivityDTO {
  return {
    id: doc._id.toString(),
    leadId: doc.leadId.toString(),
    activityType: doc.activityType,
    summary: doc.summary,
    dueDate: doc.dueDate,
    dueTime: doc.dueTime ?? "",
    assignedToId: doc.assignedTo?._id.toString() ?? "",
    assignedToName: doc.assignedTo?.name ?? "Unassigned",
    notes: doc.notes ?? "",
    status: doc.status,
    completedAt: doc.completedAt ? doc.completedAt.toISOString() : null,
    createdById: doc.createdBy?._id.toString() ?? "",
    createdByName: doc.createdBy?.name ?? "Staff Member",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

async function formatActivityById(
  activityId: mongoose.Types.ObjectId | string
): Promise<CrmActivityDTO> {
  const populated = await CrmActivityModel.findById(activityId)
    .populate<{ assignedTo: PopulatedEmployee | null }>("assignedTo", "name")
    .populate<{ createdBy: PopulatedEmployee | null }>("createdBy", "name");

  if (!populated) {
    throw new ServiceError("Activity not found.", 404);
  }

  return mapPopulatedActivity(populated);
}

/**
 * Lists all activities linked to a CRM opportunity in chronological order.
 */
export async function listLeadActivities(
  leadId: string
): Promise<CrmActivityDTO[]> {
  if (!mongoose.Types.ObjectId.isValid(leadId)) {
    throw new ServiceError("Invalid lead ID.", 400);
  }

  await connectToDatabase();
  const docs = await CrmActivityModel.find({
    leadId: new mongoose.Types.ObjectId(leadId),
  })
    .sort({ dueDate: 1, dueTime: 1, createdAt: 1 })
    .populate<{ assignedTo: PopulatedEmployee | null }>("assignedTo", "name")
    .populate<{ createdBy: PopulatedEmployee | null }>("createdBy", "name");

  return docs.map(mapPopulatedActivity);
}

/**
 * Schedules a new activity linked to an existing CRM opportunity.
 */
export async function createActivity(
  leadId: string,
  input: CreateActivityInput,
  createdByEmployeeId: string
): Promise<CrmActivityDTO> {
  if (!mongoose.Types.ObjectId.isValid(leadId)) {
    throw new ServiceError("Invalid lead ID.", 400);
  }

  await connectToDatabase();
  const leadExists = await LeadModel.exists({ _id: leadId });
  if (!leadExists) {
    throw new ServiceError("Opportunity not found.", 404);
  }

  const assigneeId = input.assignedToId?.trim() || createdByEmployeeId;
  if (!mongoose.Types.ObjectId.isValid(assigneeId)) {
    throw new ServiceError("Invalid assigned user ID.", 400);
  }

  const assigneeExists = await EmployeeModel.exists({ _id: assigneeId });
  if (!assigneeExists) {
    throw new ServiceError("Assigned user not found.", 404);
  }

  const created = await CrmActivityModel.create({
    leadId: new mongoose.Types.ObjectId(leadId),
    activityType: input.activityType,
    summary: input.summary.trim(),
    dueDate: input.dueDate.trim(),
    dueTime: input.dueTime ?? "",
    assignedTo: new mongoose.Types.ObjectId(assigneeId),
    notes: input.notes ?? "",
    status: "pending",
    completedAt: null,
    createdBy: new mongoose.Types.ObjectId(createdByEmployeeId),
  });

  return formatActivityById(created._id);
}

/**
 * Updates an activity's details or marks it pending/completed.
 */
export async function updateActivity(
  activityId: string,
  input: UpdateActivityInput
): Promise<CrmActivityDTO> {
  if (!mongoose.Types.ObjectId.isValid(activityId)) {
    throw new ServiceError("Invalid activity ID.", 400);
  }

  await connectToDatabase();
  const activity = await CrmActivityModel.findById(activityId);
  if (!activity) {
    throw new ServiceError("Activity not found.", 404);
  }

  if (input.activityType !== undefined) {
    activity.activityType = input.activityType;
  }
  if (input.summary !== undefined) {
    activity.summary = input.summary.trim();
  }
  if (input.dueDate !== undefined) {
    activity.dueDate = input.dueDate.trim();
  }
  if (input.dueTime !== undefined) {
    activity.dueTime = input.dueTime.trim();
  }
  if (input.notes !== undefined) {
    activity.notes = input.notes.trim();
  }
  if (input.assignedToId !== undefined) {
    if (!mongoose.Types.ObjectId.isValid(input.assignedToId)) {
      throw new ServiceError("Invalid assigned user ID.", 400);
    }
    const exists = await EmployeeModel.exists({ _id: input.assignedToId });
    if (!exists) {
      throw new ServiceError("Assigned user not found.", 404);
    }
    activity.assignedTo = new mongoose.Types.ObjectId(input.assignedToId);
  }
  if (input.status !== undefined) {
    activity.status = input.status;
    activity.completedAt = input.status === "completed" ? new Date() : null;
  }

  await activity.save();
  return formatActivityById(activity._id);
}

/**
 * Deletes an activity by ID and returns its linked opportunity ID.
 */
export async function deleteActivity(
  activityId: string
): Promise<{ leadId: string }> {
  if (!mongoose.Types.ObjectId.isValid(activityId)) {
    throw new ServiceError("Invalid activity ID.", 400);
  }

  await connectToDatabase();
  const activity = await CrmActivityModel.findById(activityId);
  if (!activity) {
    throw new ServiceError("Activity not found.", 404);
  }

  const leadId = activity.leadId.toString();
  await activity.deleteOne();
  return { leadId };
}
