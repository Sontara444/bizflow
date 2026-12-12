import mongoose from "mongoose";
import { formatDocumentNumber, getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { EmployeeModel } from "@/modules/employees/employee.model";
import { LeaveRequestModel } from "@/modules/employees/leave-request.model";
import { PlanningShiftModel } from "@/modules/planning/planning.model";
import type {
  CreateShiftInput,
  UpdateShiftInput,
} from "@/modules/planning/planning.schema";
import type {
  PlanningShiftDTO,
  ShiftStatus,
} from "@/modules/planning/planning.types";
import { ProjectModel } from "@/modules/projects/project.model";

interface PopulatedEmployeeRef {
  _id: mongoose.Types.ObjectId;
  name: string;
  department?: string;
}

interface PopulatedProjectRef {
  _id: mongoose.Types.ObjectId;
  projectCode: string;
  name: string;
}

interface ApprovedLeaveRange {
  employeeId: string;
  leaveNumber: string;
  startDate: Date;
  endDate: Date;
}

function parseDateRange(startRaw: string, endRaw: string) {
  const start = new Date(startRaw);
  const end = new Date(endRaw);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new ServiceError("Invalid shift start or end date", 400);
  }
  if (end < start) {
    throw new ServiceError("End date must be on or after start date", 400);
  }
  return { start, end };
}

function toDayRange(date: Date): { startMs: number; endMs: number } {
  const iso = date.toISOString().slice(0, 10);
  const startMs = new Date(`${iso}T00:00:00.000Z`).getTime();
  const endMs = new Date(`${iso}T23:59:59.999Z`).getTime();
  return { startMs, endMs };
}

function findLeaveConflict(
  employeeId: string | null,
  shiftStart: Date,
  shiftEnd: Date,
  status: ShiftStatus,
  approvedLeaves: ApprovedLeaveRange[]
): ApprovedLeaveRange | null {
  if (!employeeId || status === "cancelled") {
    return null;
  }
  const sStart = toDayRange(shiftStart).startMs;
  const sEnd = toDayRange(shiftEnd).endMs;

  for (const leave of approvedLeaves) {
    if (leave.employeeId !== employeeId) continue;
    const lStart = toDayRange(leave.startDate).startMs;
    const lEnd = toDayRange(leave.endDate).endMs;
    if (lStart <= sEnd && lEnd >= sStart) {
      return leave;
    }
  }
  return null;
}

function mapShift(
  doc: {
    _id: mongoose.Types.ObjectId;
    shiftCode: string;
    employeeId: PopulatedEmployeeRef | null;
    projectId: PopulatedProjectRef | null;
    roleTitle: string;
    startDate: Date;
    endDate: Date;
    allocatedHours: number;
    status: ShiftStatus;
    notes: string;
    createdAt: Date;
    updatedAt: Date;
  },
  approvedLeaves: ApprovedLeaveRange[]
): PlanningShiftDTO {
  const empId = doc.employeeId?._id.toString() ?? null;
  const conflict = findLeaveConflict(
    empId,
    doc.startDate,
    doc.endDate,
    doc.status,
    approvedLeaves
  );

  return {
    id: doc._id.toString(),
    shiftCode: doc.shiftCode,
    employeeId: empId,
    employeeName: doc.employeeId?.name ?? "Open Shift",
    employeeDepartment: doc.employeeId?.department ?? "Unassigned",
    projectId: doc.projectId?._id.toString() ?? null,
    projectCode: doc.projectId?.projectCode ?? null,
    projectName: doc.projectId?.name ?? null,
    roleTitle: doc.roleTitle,
    startDate: doc.startDate.toISOString(),
    endDate: doc.endDate.toISOString(),
    allocatedHours: Math.round(doc.allocatedHours * 100) / 100,
    status: doc.status,
    notes: doc.notes,
    hasLeaveConflict: Boolean(conflict),
    leaveConflictCode: conflict?.leaveNumber ?? null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

async function loadApprovedLeaves(): Promise<ApprovedLeaveRange[]> {
  const docs = await LeaveRequestModel.find({ status: "approved" })
    .select("employeeId leaveNumber startDate endDate")
    .lean();

  return docs.map((d) => ({
    employeeId: d.employeeId.toString(),
    leaveNumber: d.leaveNumber,
    startDate: d.startDate,
    endDate: d.endDate,
  }));
}

async function fetchPopulatedShift(id: string | mongoose.Types.ObjectId) {
  const [doc, leaves] = await Promise.all([
    PlanningShiftModel.findById(id)
      .populate("employeeId", "name department")
      .populate("projectId", "projectCode name")
      .lean(),
    loadApprovedLeaves(),
  ]);

  if (!doc) {
    throw new ServiceError("Planning shift not found", 404);
  }

  return mapShift(doc as unknown as Parameters<typeof mapShift>[0], leaves);
}

/**
 * Lists all scheduled employee & open shifts enriched with approved HR leave conflict flags.
 */
export async function listShifts(): Promise<PlanningShiftDTO[]> {
  await connectToDatabase();

  const [docs, leaves] = await Promise.all([
    PlanningShiftModel.find()
      .populate("employeeId", "name department")
      .populate("projectId", "projectCode name")
      .sort({ startDate: 1, createdAt: -1 })
      .lean(),
    loadApprovedLeaves(),
  ]);

  return docs.map((doc) =>
    mapShift(doc as unknown as Parameters<typeof mapShift>[0], leaves)
  );
}

/**
 * Creates a shift allocation linked optionally to an Employee and Project.
 */
export async function createShift(
  input: CreateShiftInput,
  actorId: string
): Promise<PlanningShiftDTO> {
  await connectToDatabase();

  const { start, end } = parseDateRange(input.startDate, input.endDate);

  if (input.employeeId) {
    const employee = await EmployeeModel.findById(input.employeeId)
      .select("_id")
      .lean();
    if (!employee) {
      throw new ServiceError("Selected employee not found", 404);
    }
  }

  if (input.projectId) {
    const project = await ProjectModel.findById(input.projectId)
      .select("_id")
      .lean();
    if (!project) {
      throw new ServiceError("Selected project not found", 404);
    }
  }

  const seq = await getNextSequence("planning_shift");
  const shiftCode = formatDocumentNumber("PLN", seq);

  const created = await PlanningShiftModel.create({
    shiftCode,
    employeeId: input.employeeId ?? null,
    projectId: input.projectId ?? null,
    roleTitle: input.roleTitle,
    startDate: start,
    endDate: end,
    allocatedHours: Math.round(input.allocatedHours * 100) / 100,
    status: input.status ?? "draft",
    notes: input.notes ?? "",
    createdBy: actorId,
  });

  return fetchPopulatedShift(created._id);
}

/**
 * Updates an existing planning shift (reassignment, dates, hours, or status transition).
 */
export async function updateShift(
  id: string,
  input: UpdateShiftInput
): Promise<PlanningShiftDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid planning shift ID", 400);
  }

  const existing = await PlanningShiftModel.findById(id);
  if (!existing) {
    throw new ServiceError("Planning shift not found", 404);
  }

  if (input.employeeId !== undefined) {
    if (input.employeeId === null) {
      existing.employeeId = null;
    } else {
      const emp = await EmployeeModel.findById(input.employeeId)
        .select("_id")
        .lean();
      if (!emp) {
        throw new ServiceError("Selected employee not found", 404);
      }
      existing.employeeId = new mongoose.Types.ObjectId(input.employeeId);
    }
  }

  if (input.projectId !== undefined) {
    if (input.projectId === null) {
      existing.projectId = null;
    } else {
      const prj = await ProjectModel.findById(input.projectId)
        .select("_id")
        .lean();
      if (!prj) {
        throw new ServiceError("Selected project not found", 404);
      }
      existing.projectId = new mongoose.Types.ObjectId(input.projectId);
    }
  }

  const nextStartRaw = input.startDate ?? existing.startDate.toISOString();
  const nextEndRaw = input.endDate ?? existing.endDate.toISOString();
  const { start, end } = parseDateRange(nextStartRaw, nextEndRaw);
  existing.startDate = start;
  existing.endDate = end;

  if (input.roleTitle !== undefined) existing.roleTitle = input.roleTitle;
  if (input.allocatedHours !== undefined) {
    existing.allocatedHours = Math.round(input.allocatedHours * 100) / 100;
  }
  if (input.status !== undefined) existing.status = input.status;
  if (input.notes !== undefined) existing.notes = input.notes;

  await existing.save();
  return fetchPopulatedShift(existing._id);
}

/**
 * Publishes all currently drafted shifts so employees see finalized schedules.
 */
export async function publishAllDraftShifts(): Promise<number> {
  await connectToDatabase();
  const result = await PlanningShiftModel.updateMany(
    { status: "draft" },
    { $set: { status: "published" } }
  );
  return result.modifiedCount;
}

/**
 * Deletes a planning shift record.
 */
export async function deleteShift(id: string): Promise<void> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid planning shift ID", 400);
  }

  const deleted = await PlanningShiftModel.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new ServiceError("Planning shift not found", 404);
  }
}
