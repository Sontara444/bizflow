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
  type CrmActivityStatus,
  type CrmActivityType,
  type CustomerDTO,
  type LeadDTO,
  type LeadStage,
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
  name: string;
  companyName: string;
}

function toCustomerDTO(
  doc: CustomerDocument,
  createdByName = "Staff Member"
): CustomerDTO {
  return {
    id: doc._id.toString(),
    name: doc.name,
    companyName: doc.companyName,
    email: doc.email,
    phone: doc.phone ?? "",
    address: doc.address ?? "",
    createdById: doc.createdBy.toString(),
    createdByName,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

async function formatLeadById(
  leadId: mongoose.Types.ObjectId | string
): Promise<LeadDTO> {
  const populated = await LeadModel.findById(leadId)
    .populate<{ assignedTo: PopulatedEmployee | null }>("assignedTo", "name")
    .populate<{ convertedCustomerId: PopulatedCustomer | null }>(
      "convertedCustomerId",
      "name companyName"
    )
    .populate<{ notes: Array<{ _id: mongoose.Types.ObjectId; text: string; author: PopulatedEmployee | null; createdAt: Date }> }>(
      "notes.author",
      "name"
    );

  if (!populated) {
    throw new ServiceError("Lead not found.", 404);
  }

  return mapPopulatedLead(populated);
}

function parseOptionalDate(value: string | null | undefined): Date | null {
  if (!value || !value.trim()) {
    return null;
  }
  const parsed = new Date(value.trim());
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function mapPopulatedLead(doc: {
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
}): LeadDTO {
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
    convertedCustomerName: doc.convertedCustomerId?.companyName ?? null,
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

/**
 * Lists CRM leads with optional search and stage filter.
 */
export async function listLeads(filters?: {
  search?: string;
  stage?: LeadStage | "all";
}): Promise<LeadDTO[]> {
  await connectToDatabase();

  const query: Record<string, unknown> = {};

  if (filters?.stage && filters.stage !== "all") {
    query.stage = filters.stage;
  }

  if (filters?.search?.trim()) {
    const escaped = filters.search
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    query.$or = [
      { title: regex },
      { companyName: regex },
      { contactName: regex },
      { contactEmail: regex },
    ];
  }

  const leads = await LeadModel.find(query)
    .sort({ updatedAt: -1 })
    .populate<{ assignedTo: PopulatedEmployee | null }>("assignedTo", "name")
    .populate<{ convertedCustomerId: PopulatedCustomer | null }>(
      "convertedCustomerId",
      "name companyName"
    )
    .populate<{
      notes: Array<{
        _id: mongoose.Types.ObjectId;
        text: string;
        author: PopulatedEmployee | null;
        createdAt: Date;
      }>;
    }>("notes.author", "name");

  return leads.map(mapPopulatedLead);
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
    convertedCustomerId: null,
    notes: [],
  });

  if (targetStage === "won" && created.contactEmail.trim().length > 0) {
    const converted = await convertLeadToCustomer(
      created._id.toString(),
      createdByEmployeeId
    );
    return converted.lead;
  }

  return formatLeadById(created._id);
}

/**
 * Converts a lead to a Customer (or links an existing Customer with the same email)
 * inside a MongoDB transaction and marks the lead stage as "won".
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

      if (!customerDoc) {
        const cleanEmail = lead.contactEmail.toLowerCase().trim();
        if (!cleanEmail) {
          throw new ServiceError(
            "Add an email address before converting this opportunity to a Customer.",
            400
          );
        }

        const existingByEmail = await CustomerModel.findOne({
          email: cleanEmail,
        }).session(session);

        if (existingByEmail) {
          customerDoc = existingByEmail;
        } else {
          const fallbackName =
            lead.contactName.trim() ||
            lead.companyName.trim() ||
            lead.title.trim();
          const fallbackCompany =
            lead.companyName.trim() ||
            lead.contactName.trim() ||
            lead.title.trim();
          const [created] = await CustomerModel.create(
            [
              {
                name: fallbackName.length >= 2 ? fallbackName : `${fallbackName} Contact`,
                companyName:
                  fallbackCompany.length >= 2
                    ? fallbackCompany
                    : `${fallbackCompany} Company`,
                email: cleanEmail,
                phone: lead.contactPhone ?? "",
                address: "",
                createdBy: new mongoose.Types.ObjectId(performedByEmployeeId),
              },
            ],
            { session }
          );
          customerDoc = created;
          customerCreated = true;
        }
      }

      lead.stage = "won";
      lead.convertedCustomerId = customerDoc._id;
      await lead.save({ session });
    });

    if (!customerDoc) {
      throw new ServiceError("Failed to convert lead to customer.", 500);
    }

    const confirmedCustomer: CustomerDocument = customerDoc;
    const [leadDTO, creator] = await Promise.all([
      formatLeadById(leadId),
      EmployeeModel.findById(confirmedCustomer.createdBy).select("name"),
    ]);

    return {
      lead: leadDTO,
      customer: toCustomerDTO(
        confirmedCustomer,
        creator?.name ?? "Staff Member"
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

  const shouldConvertWon =
    input.stage === "won" && lead.contactEmail.trim().length > 0;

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

/**
 * Lists all customers sorted by most recently created.
 */
export async function listCustomers(filters?: {
  search?: string;
}): Promise<CustomerDTO[]> {
  await connectToDatabase();

  const query: Record<string, unknown> = {};
  if (filters?.search?.trim()) {
    const escaped = filters.search
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    query.$or = [
      { name: regex },
      { companyName: regex },
      { email: regex },
    ];
  }

  const docs = await CustomerModel.find(query)
    .sort({ createdAt: -1 })
    .populate<{ createdBy: PopulatedEmployee | null }>("createdBy", "name");

  return docs.map((doc) => ({
    id: doc._id.toString(),
    name: doc.name,
    companyName: doc.companyName,
    email: doc.email,
    phone: doc.phone ?? "",
    address: doc.address ?? "",
    createdById: doc.createdBy?._id.toString() ?? "",
    createdByName: doc.createdBy?.name ?? "Staff Member",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  }));
}

/**
 * Creates a customer directly (outside of lead conversion).
 */
export async function createCustomer(
  input: CreateCustomerInput,
  createdByEmployeeId: string
): Promise<CustomerDTO> {
  await connectToDatabase();

  const normalizedEmail = input.email.toLowerCase().trim();
  const existing = await CustomerModel.exists({ email: normalizedEmail });
  if (existing) {
    throw new ServiceError(
      `A customer with email "${normalizedEmail}" already exists.`,
      409
    );
  }

  const created = await CustomerModel.create({
    name: input.name,
    companyName: input.companyName,
    email: normalizedEmail,
    phone: input.phone ?? "",
    address: input.address ?? "",
    createdBy: new mongoose.Types.ObjectId(createdByEmployeeId),
  });

  const creator = await EmployeeModel.findById(createdByEmployeeId).select(
    "name"
  );
  return toCustomerDTO(created, creator?.name ?? "Staff Member");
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
  const customer = await CustomerModel.findById(id);
  if (!customer) {
    throw new ServiceError("Customer not found.", 404);
  }

  if (input.email !== undefined) {
    const normalizedEmail = input.email.toLowerCase().trim();
    const duplicate = await CustomerModel.exists({
      _id: { $ne: customer._id },
      email: normalizedEmail,
    });
    if (duplicate) {
      throw new ServiceError(
        `Another customer with email "${normalizedEmail}" already exists.`,
        409
      );
    }
    customer.email = normalizedEmail;
  }

  if (input.name !== undefined) customer.name = input.name;
  if (input.companyName !== undefined) customer.companyName = input.companyName;
  if (input.phone !== undefined) customer.phone = input.phone;
  if (input.address !== undefined) customer.address = input.address;

  await customer.save();
  const creator = await EmployeeModel.findById(customer.createdBy).select(
    "name"
  );
  return toCustomerDTO(customer, creator?.name ?? "Staff Member");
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
