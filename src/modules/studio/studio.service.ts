import mongoose from "mongoose";
import { formatDocumentNumber, getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { LeadModel } from "@/modules/crm/lead.model";
import {
  listChannels,
  postChannelMessage,
} from "@/modules/discuss/discuss.service";
import { LeaveRequestModel } from "@/modules/employees/leave-request.model";
import { SupportTicketModel } from "@/modules/helpdesk/ticket.model";
import { InvoiceModel } from "@/modules/invoices/invoice.model";
import { ProductModel } from "@/modules/products/product.model";
import {
  StudioAutomationModel,
  StudioFieldModel,
} from "@/modules/studio/studio.model";
import type {
  CreateStudioAutomationInput,
  CreateStudioFieldInput,
  UpdateStudioItemInput,
} from "@/modules/studio/studio.schema";
import type {
  StudioAutomationAction,
  StudioAutomationDTO,
  StudioAutomationTrigger,
  StudioFieldDTO,
  StudioFieldType,
  StudioTargetModule,
} from "@/modules/studio/studio.types";

interface PopulatedEmployeeRef {
  _id: mongoose.Types.ObjectId;
  name: string;
}

function buildFieldKey(label: string, explicitKey?: string): string {
  const source = explicitKey?.trim() || label;
  const normalized = source
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/(^_|_$)/g, "");
  const clean = normalized || "custom_field";
  return clean.startsWith("x_") ? clean : `x_${clean}`;
}

function mapField(doc: {
  _id: mongoose.Types.ObjectId;
  fieldCode: string;
  targetModule: StudioTargetModule;
  fieldKey: string;
  label: string;
  fieldType: StudioFieldType;
  selectOptions: string[];
  required: boolean;
  showInTable: boolean;
  isActive: boolean;
  createdBy: PopulatedEmployeeRef | null;
  createdAt: Date;
}): StudioFieldDTO {
  return {
    id: doc._id.toString(),
    fieldCode: doc.fieldCode,
    targetModule: doc.targetModule,
    fieldKey: doc.fieldKey,
    label: doc.label,
    fieldType: doc.fieldType,
    selectOptions: doc.selectOptions ?? [],
    required: Boolean(doc.required),
    showInTable: Boolean(doc.showInTable),
    isActive: Boolean(doc.isActive),
    createdByName: doc.createdBy?.name ?? "Admin",
    createdAt: doc.createdAt.toISOString(),
  };
}

function mapAutomation(doc: {
  _id: mongoose.Types.ObjectId;
  ruleCode: string;
  name: string;
  targetModule: StudioTargetModule;
  triggerEvent: StudioAutomationTrigger;
  actionType: StudioAutomationAction;
  isActive: boolean;
  runCount: number;
  lastRunAt: Date | null;
  lastRunSummary: string;
  createdBy: PopulatedEmployeeRef | null;
  createdAt: Date;
}): StudioAutomationDTO {
  return {
    id: doc._id.toString(),
    ruleCode: doc.ruleCode,
    name: doc.name,
    targetModule: doc.targetModule,
    triggerEvent: doc.triggerEvent,
    actionType: doc.actionType,
    isActive: Boolean(doc.isActive),
    runCount: doc.runCount ?? 0,
    lastRunAt: doc.lastRunAt ? doc.lastRunAt.toISOString() : null,
    lastRunSummary: doc.lastRunSummary ?? "",
    createdByName: doc.createdBy?.name ?? "Admin",
    createdAt: doc.createdAt.toISOString(),
  };
}

async function evaluateAutomationTrigger(
  triggerEvent: StudioAutomationTrigger
): Promise<{ matchedCount: number; summary: string }> {
  const now = new Date();

  if (triggerEvent === "low_stock_detected") {
    const products = await ProductModel.find({ isActive: true })
      .select("sku qtyOnHand qtyReserved reorderLevel")
      .lean();
    const low = products.filter(
      (p) => p.qtyOnHand - p.qtyReserved <= p.reorderLevel
    );
    const sample = low.slice(0, 3).map((p) => p.sku).join(", ");
    return {
      matchedCount: low.length,
      summary:
        low.length > 0
          ? `${low.length} SKU(s) below reorder threshold (${sample}).`
          : "0 SKUs currently below reorder level.",
    };
  }

  if (triggerEvent === "overdue_invoice_alert") {
    const count = await InvoiceModel.countDocuments({
      status: { $in: ["sent", "partial"] },
      dueDate: { $lt: now },
      balanceDueCents: { $gt: 0 },
    });
    return {
      matchedCount: count,
      summary: `${count} overdue customer invoice(s) detected in Invoicing.`,
    };
  }

  if (triggerEvent === "sla_breach_escalation") {
    const count = await SupportTicketModel.countDocuments({
      stage: { $ne: "resolved" },
      slaDueAt: { $lt: now },
    });
    return {
      matchedCount: count,
      summary: `${count} open Helpdesk ticket(s) currently past SLA target.`,
    };
  }

  if (triggerEvent === "won_deal_notification") {
    const wonCount = await LeadModel.countDocuments({ stage: "won" });
    return {
      matchedCount: wonCount,
      summary: `${wonCount} Won deal(s) recorded across the CRM pipeline.`,
    };
  }

  const pendingLeaves = await LeaveRequestModel.countDocuments({
    status: "pending",
  });
  return {
    matchedCount: pendingLeaves,
    summary: `${pendingLeaves} pending HR Time-Off request(s) awaiting approval.`,
  };
}

/**
 * Lists all Studio custom fields and workflow automation rules.
 */
export async function listStudioWorkspace(): Promise<{
  fields: StudioFieldDTO[];
  automations: StudioAutomationDTO[];
}> {
  await connectToDatabase();

  const [fields, automations] = await Promise.all([
    StudioFieldModel.find()
      .populate("createdBy", "name")
      .sort({ targetModule: 1, createdAt: 1 })
      .lean(),
    StudioAutomationModel.find()
      .populate("createdBy", "name")
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  return {
    fields: fields.map((f) =>
      mapField(f as unknown as Parameters<typeof mapField>[0])
    ),
    automations: automations.map((a) =>
      mapAutomation(a as unknown as Parameters<typeof mapAutomation>[0])
    ),
  };
}

/**
 * Registers a custom x_* field definition on a target BizFlow module.
 */
export async function createStudioField(
  input: CreateStudioFieldInput,
  actorId: string
): Promise<StudioFieldDTO> {
  await connectToDatabase();

  const fieldKey = buildFieldKey(input.label, input.fieldKey);
  const conflict = await StudioFieldModel.exists({
    targetModule: input.targetModule,
    fieldKey,
  });
  if (conflict) {
    throw new ServiceError(
      `Field '${fieldKey}' already exists on module '${input.targetModule}'`,
      409
    );
  }

  const seq = await getNextSequence("studio_field");
  const fieldCode = formatDocumentNumber("FLD", seq);

  const created = await StudioFieldModel.create({
    fieldCode,
    targetModule: input.targetModule,
    fieldKey,
    label: input.label,
    fieldType: input.fieldType,
    selectOptions: (input.selectOptions ?? []).filter(Boolean),
    required: input.required,
    showInTable: input.showInTable,
    createdBy: actorId,
  });

  const populated = await StudioFieldModel.findById(created._id)
    .populate("createdBy", "name")
    .lean();

  return mapField(populated as unknown as Parameters<typeof mapField>[0]);
}

/**
 * Creates a Studio workflow automation rule targeting live MongoDB records.
 */
export async function createStudioAutomation(
  input: CreateStudioAutomationInput,
  actorId: string
): Promise<StudioAutomationDTO> {
  await connectToDatabase();

  const seq = await getNextSequence("studio_automation");
  const ruleCode = formatDocumentNumber("AUT", seq);

  const created = await StudioAutomationModel.create({
    ruleCode,
    name: input.name,
    targetModule: input.targetModule,
    triggerEvent: input.triggerEvent,
    actionType: input.actionType,
    createdBy: actorId,
  });

  const populated = await StudioAutomationModel.findById(created._id)
    .populate("createdBy", "name")
    .lean();

  return mapAutomation(
    populated as unknown as Parameters<typeof mapAutomation>[0]
  );
}

/**
 * Updates a Studio field or toggles/executes a Studio automation rule against MongoDB.
 */
export async function updateStudioItem(
  id: string,
  input: UpdateStudioItemInput,
  actorId: string
): Promise<{
  field?: StudioFieldDTO;
  automation?: StudioAutomationDTO;
}> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid Studio record ID", 400);
  }

  if (input.kind === "field") {
    const field = await StudioFieldModel.findById(id);
    if (!field) {
      throw new ServiceError("Custom field not found", 404);
    }
    if (input.action === "toggle") {
      field.isActive = !field.isActive;
    }
    if (input.showInTable !== undefined) field.showInTable = input.showInTable;
    if (input.required !== undefined) field.required = input.required;
    if (input.isActive !== undefined) field.isActive = input.isActive;
    if (input.label !== undefined) field.label = input.label;
    await field.save();

    const populated = await StudioFieldModel.findById(field._id)
      .populate("createdBy", "name")
      .lean();
    return {
      field: mapField(populated as unknown as Parameters<typeof mapField>[0]),
    };
  }

  const rule = await StudioAutomationModel.findById(id);
  if (!rule) {
    throw new ServiceError("Automation rule not found", 404);
  }

  if (input.action === "run_now") {
    const result = await evaluateAutomationTrigger(rule.triggerEvent);
    rule.runCount = (rule.runCount ?? 0) + 1;
    rule.lastRunAt = new Date();
    rule.lastRunSummary = result.summary;

    if (rule.actionType === "post_to_discuss") {
      const channels = await listChannels();
      const targetChannel =
        channels.find((ch) => ch.slug === "general") ?? channels[0];
      if (targetChannel) {
        await postChannelMessage(
          targetChannel.id,
          {
            body: `[Studio ${rule.ruleCode}: ${rule.name}] ${result.summary}`,
            refModule: "none",
          },
          actorId
        );
      }
    }

    await rule.save();
  } else {
    if (input.action === "toggle") {
      rule.isActive = !rule.isActive;
    }
    if (input.isActive !== undefined) rule.isActive = input.isActive;
    await rule.save();
  }

  const populated = await StudioAutomationModel.findById(rule._id)
    .populate("createdBy", "name")
    .lean();

  return {
    automation: mapAutomation(
      populated as unknown as Parameters<typeof mapAutomation>[0]
    ),
  };
}

/**
 * Deletes a Studio custom field or automation rule.
 */
export async function deleteStudioItem(
  id: string,
  kind: "field" | "automation"
): Promise<void> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid Studio record ID", 400);
  }

  const deleted =
    kind === "field"
      ? await StudioFieldModel.findByIdAndDelete(id).lean()
      : await StudioAutomationModel.findByIdAndDelete(id).lean();

  if (!deleted) {
    throw new ServiceError("Studio item not found", 404);
  }
}
