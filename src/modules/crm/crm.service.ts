import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import type {
  CreateCustomerInput,
  CreateLeadInput,
  UpdateLeadInput,
} from "@/modules/crm/crm.schema";
import type {
  CustomerDTO,
  LeadDTO,
  LeadStage,
} from "@/modules/crm/crm.types";
import {
  CustomerModel,
  type CustomerDocument,
} from "@/modules/crm/customer.model";
import { LeadModel } from "@/modules/crm/lead.model";
import { EmployeeModel } from "@/modules/employees/employee.model";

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

function mapPopulatedLead(doc: {
  _id: mongoose.Types.ObjectId;
  title: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  companyName: string;
  estimatedValueCents: number;
  stage: LeadStage;
  assignedTo: PopulatedEmployee | null;
  convertedCustomerId: PopulatedCustomer | null;
  notes: Array<{
    _id: mongoose.Types.ObjectId;
    text: string;
    author: PopulatedEmployee | null;
    createdAt: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}): LeadDTO {
  return {
    id: doc._id.toString(),
    title: doc.title,
    contactName: doc.contactName,
    contactEmail: doc.contactEmail,
    contactPhone: doc.contactPhone ?? "",
    companyName: doc.companyName,
    estimatedValueCents: doc.estimatedValueCents,
    stage: doc.stage,
    assignedToId: doc.assignedTo?._id.toString() ?? "",
    assignedToName: doc.assignedTo?.name ?? "Unassigned",
    convertedCustomerId: doc.convertedCustomerId?._id.toString() ?? null,
    convertedCustomerName: doc.convertedCustomerId?.companyName ?? null,
    notes: [...doc.notes]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((note) => ({
        id: note._id.toString(),
        text: note.text,
        authorId: note.author?._id.toString() ?? "",
        authorName: note.author?.name ?? "Staff Member",
        createdAt: note.createdAt.toISOString(),
      })),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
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

  const created = await LeadModel.create({
    title: input.title,
    contactName: input.contactName,
    contactEmail: input.contactEmail.toLowerCase().trim(),
    contactPhone: input.contactPhone ?? "",
    companyName: input.companyName,
    estimatedValueCents: input.estimatedValueCents,
    stage: input.stage === "won" ? "proposal" : (input.stage ?? "new"),
    assignedTo: new mongoose.Types.ObjectId(assigneeId),
    convertedCustomerId: null,
    notes: [],
  });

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
        const existingByEmail = await CustomerModel.findOne({
          email: lead.contactEmail.toLowerCase(),
        }).session(session);

        if (existingByEmail) {
          customerDoc = existingByEmail;
        } else {
          const [created] = await CustomerModel.create(
            [
              {
                name: lead.contactName,
                companyName: lead.companyName,
                email: lead.contactEmail.toLowerCase(),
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

  if (input.stage !== undefined && input.stage !== "won") {
    lead.stage = input.stage;
  }

  await lead.save();

  if (input.stage === "won") {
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
