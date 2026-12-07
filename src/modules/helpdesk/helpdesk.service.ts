import mongoose from "mongoose";
import { formatDocumentNumber, getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { CustomerModel } from "@/modules/crm/customer.model";
import type {
  AddTicketCommentInput,
  CreateTicketInput,
  UpdateTicketInput,
} from "@/modules/helpdesk/helpdesk.schema";
import type {
  SupportTicketDTO,
  TicketCategory,
  TicketPriority,
  TicketStage,
} from "@/modules/helpdesk/helpdesk.types";
import { SupportTicketModel } from "@/modules/helpdesk/ticket.model";
import { SalesOrderModel } from "@/modules/sales/sales-order.model";

interface PopulatedCustomerRef {
  _id: mongoose.Types.ObjectId;
  name: string;
  companyName: string;
}

interface PopulatedOrderRef {
  _id: mongoose.Types.ObjectId;
  orderNumber: string;
}

interface PopulatedEmployeeRef {
  _id: mongoose.Types.ObjectId;
  name: string;
}

const DEFAULT_SLA_HOURS: Record<TicketPriority, number> = {
  urgent: 4,
  high: 12,
  medium: 24,
  low: 72,
};

function mapTicket(doc: {
  _id: mongoose.Types.ObjectId;
  ticketNumber: string;
  subject: string;
  description: string;
  stage: TicketStage;
  priority: TicketPriority;
  category: TicketCategory;
  customerId: PopulatedCustomerRef | null;
  salesOrderId: PopulatedOrderRef | null;
  assigneeId: PopulatedEmployeeRef | null;
  slaDueAt: Date;
  resolvedAt: Date | null;
  comments: {
    _id: mongoose.Types.ObjectId;
    text: string;
    authorId: PopulatedEmployeeRef | null;
    createdAt: Date;
  }[];
  createdBy: PopulatedEmployeeRef | null;
  createdAt: Date;
  updatedAt: Date;
}): SupportTicketDTO {
  const isSlaOverdue =
    doc.stage !== "resolved" && doc.slaDueAt.getTime() < Date.now();

  return {
    id: doc._id.toString(),
    ticketNumber: doc.ticketNumber,
    subject: doc.subject,
    description: doc.description,
    stage: doc.stage,
    priority: doc.priority,
    category: doc.category,
    customerId: doc.customerId?._id.toString() ?? null,
    customerName: doc.customerId?.name ?? "Internal / General",
    customerCompany: doc.customerId?.companyName ?? "",
    salesOrderId: doc.salesOrderId?._id.toString() ?? null,
    salesOrderNumber: doc.salesOrderId?.orderNumber ?? null,
    assigneeId: doc.assigneeId?._id.toString() ?? null,
    assigneeName: doc.assigneeId?.name ?? "Unassigned",
    slaDueAt: doc.slaDueAt.toISOString(),
    isSlaOverdue,
    resolvedAt: doc.resolvedAt ? doc.resolvedAt.toISOString() : null,
    comments: doc.comments.map((c) => ({
      id: c._id.toString(),
      text: c.text,
      authorId: c.authorId?._id.toString() ?? "",
      authorName: c.authorId?.name ?? "Staff",
      createdAt: c.createdAt.toISOString(),
    })),
    createdById: doc.createdBy?._id.toString() ?? "",
    createdByName: doc.createdBy?.name ?? "Staff",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

async function getTicketByIdOrThrow(id: string): Promise<SupportTicketDTO> {
  const doc = await SupportTicketModel.findById(id)
    .populate<{ customerId: PopulatedCustomerRef | null }>(
      "customerId",
      "name companyName"
    )
    .populate<{ salesOrderId: PopulatedOrderRef | null }>(
      "salesOrderId",
      "orderNumber"
    )
    .populate<{ assigneeId: PopulatedEmployeeRef | null }>("assigneeId", "name")
    .populate<{ createdBy: PopulatedEmployeeRef | null }>("createdBy", "name")
    .populate<{ comments: { _id: mongoose.Types.ObjectId; text: string; authorId: PopulatedEmployeeRef | null; createdAt: Date }[] }>(
      "comments.authorId",
      "name"
    )
    .lean();

  if (!doc) {
    throw new ServiceError("Support ticket not found.", 404);
  }
  return mapTicket(doc);
}

export async function listTickets(): Promise<SupportTicketDTO[]> {
  await connectToDatabase();

  const docs = await SupportTicketModel.find()
    .populate<{ customerId: PopulatedCustomerRef | null }>(
      "customerId",
      "name companyName"
    )
    .populate<{ salesOrderId: PopulatedOrderRef | null }>(
      "salesOrderId",
      "orderNumber"
    )
    .populate<{ assigneeId: PopulatedEmployeeRef | null }>("assigneeId", "name")
    .populate<{ createdBy: PopulatedEmployeeRef | null }>("createdBy", "name")
    .populate<{ comments: { _id: mongoose.Types.ObjectId; text: string; authorId: PopulatedEmployeeRef | null; createdAt: Date }[] }>(
      "comments.authorId",
      "name"
    )
    .sort({ createdAt: -1 })
    .lean();

  return docs.map(mapTicket);
}

export async function createTicket(
  input: CreateTicketInput,
  employeeId: string
): Promise<SupportTicketDTO> {
  await connectToDatabase();

  let customerId: string | null = null;
  if (input.customerId) {
    if (!mongoose.Types.ObjectId.isValid(input.customerId)) {
      throw new ServiceError("Invalid customer ID.", 400);
    }
    const exists = await CustomerModel.exists({ _id: input.customerId });
    if (!exists) {
      throw new ServiceError("Customer not found.", 404);
    }
    customerId = input.customerId;
  }

  let salesOrderId: string | null = null;
  if (input.salesOrderId) {
    if (!mongoose.Types.ObjectId.isValid(input.salesOrderId)) {
      throw new ServiceError("Invalid sales order ID.", 400);
    }
    const exists = await SalesOrderModel.exists({ _id: input.salesOrderId });
    if (!exists) {
      throw new ServiceError("Sales order not found.", 404);
    }
    salesOrderId = input.salesOrderId;
  }

  let assigneeId: string | null = null;
  if (input.assigneeId) {
    if (!mongoose.Types.ObjectId.isValid(input.assigneeId)) {
      throw new ServiceError("Invalid assignee ID.", 400);
    }
    assigneeId = input.assigneeId;
  }

  const priority = input.priority ?? "medium";
  const slaHours = input.slaHours ?? DEFAULT_SLA_HOURS[priority];
  const slaDueAt = new Date(Date.now() + slaHours * 3600 * 1000);

  const seq = await getNextSequence("helpdesk_ticket");
  const ticketNumber = formatDocumentNumber("TKT", seq);

  const created = await SupportTicketModel.create({
    ticketNumber,
    subject: input.subject.trim(),
    description: input.description?.trim() ?? "",
    stage: "new",
    priority,
    category: input.category ?? "General",
    customerId,
    salesOrderId,
    assigneeId,
    slaDueAt,
    resolvedAt: null,
    comments: [],
    createdBy: employeeId,
  });

  return getTicketByIdOrThrow(created._id.toString());
}

export async function updateTicket(
  id: string,
  input: UpdateTicketInput
): Promise<SupportTicketDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid ticket ID.", 400);
  }

  const ticket = await SupportTicketModel.findById(id);
  if (!ticket) {
    throw new ServiceError("Support ticket not found.", 404);
  }

  if (input.subject !== undefined) ticket.subject = input.subject.trim();
  if (input.description !== undefined)
    ticket.description = input.description.trim();
  if (input.priority !== undefined) ticket.priority = input.priority;
  if (input.category !== undefined) ticket.category = input.category;

  if (input.assigneeId !== undefined) {
    if (
      input.assigneeId &&
      !mongoose.Types.ObjectId.isValid(input.assigneeId)
    ) {
      throw new ServiceError("Invalid assignee ID.", 400);
    }
    ticket.assigneeId = input.assigneeId
      ? new mongoose.Types.ObjectId(input.assigneeId)
      : null;
  }

  if (input.stage !== undefined) {
    ticket.stage = input.stage;
    if (input.stage === "resolved") {
      ticket.resolvedAt = ticket.resolvedAt ?? new Date();
    } else {
      ticket.resolvedAt = null;
    }
  }

  await ticket.save();
  return getTicketByIdOrThrow(id);
}

export async function addTicketComment(
  id: string,
  input: AddTicketCommentInput,
  employeeId: string
): Promise<SupportTicketDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid ticket ID.", 400);
  }

  const ticket = await SupportTicketModel.findById(id);
  if (!ticket) {
    throw new ServiceError("Support ticket not found.", 404);
  }

  ticket.comments.push({
    _id: new mongoose.Types.ObjectId(),
    text: input.text.trim(),
    authorId: new mongoose.Types.ObjectId(employeeId),
    createdAt: new Date(),
  });

  await ticket.save();
  return getTicketByIdOrThrow(id);
}

export async function deleteTicket(id: string): Promise<void> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid ticket ID.", 400);
  }

  const deleted = await SupportTicketModel.findByIdAndDelete(id);
  if (!deleted) {
    throw new ServiceError("Support ticket not found.", 404);
  }
}
