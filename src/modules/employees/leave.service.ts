import mongoose from "mongoose";
import { formatDocumentNumber, getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { EmployeeModel } from "@/modules/employees/employee.model";
import type { CreateLeaveInput } from "@/modules/employees/employee.schema";
import type {
  LeaveRequestDTO,
  LeaveStatus,
  LeaveType,
} from "@/modules/employees/employee.types";
import { LeaveRequestModel } from "@/modules/employees/leave-request.model";

interface PopulatedEmployeeInfo {
  _id: mongoose.Types.ObjectId;
  name: string;
  department?: string;
}

function mapLeave(doc: {
  _id: mongoose.Types.ObjectId;
  leaveNumber: string;
  employeeId: PopulatedEmployeeInfo | null;
  leaveType: LeaveType;
  startDate: Date;
  endDate: Date;
  daysCount: number;
  reason: string;
  status: LeaveStatus;
  reviewedBy: PopulatedEmployeeInfo | null;
  reviewedAt: Date | null;
  createdAt: Date;
}): LeaveRequestDTO {
  return {
    id: doc._id.toString(),
    leaveNumber: doc.leaveNumber,
    employeeId: doc.employeeId?._id.toString() ?? "",
    employeeName: doc.employeeId?.name ?? "Employee",
    department: doc.employeeId?.department ?? "General",
    leaveType: doc.leaveType,
    startDate: doc.startDate.toISOString(),
    endDate: doc.endDate.toISOString(),
    daysCount: doc.daysCount,
    reason: doc.reason,
    status: doc.status,
    reviewedByName: doc.reviewedBy?.name ?? null,
    reviewedAt: doc.reviewedAt ? doc.reviewedAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString(),
  };
}

async function getLeaveByIdOrThrow(id: string): Promise<LeaveRequestDTO> {
  const doc = await LeaveRequestModel.findById(id)
    .populate<{ employeeId: PopulatedEmployeeInfo | null }>(
      "employeeId",
      "name department"
    )
    .populate<{ reviewedBy: PopulatedEmployeeInfo | null }>(
      "reviewedBy",
      "name"
    )
    .lean();

  if (!doc) {
    throw new ServiceError("Leave request not found.", 404);
  }
  return mapLeave(doc);
}

export async function listLeaveRequests(): Promise<LeaveRequestDTO[]> {
  await connectToDatabase();

  const docs = await LeaveRequestModel.find()
    .populate<{ employeeId: PopulatedEmployeeInfo | null }>(
      "employeeId",
      "name department"
    )
    .populate<{ reviewedBy: PopulatedEmployeeInfo | null }>(
      "reviewedBy",
      "name"
    )
    .sort({ createdAt: -1 })
    .lean();

  return docs.map(mapLeave);
}

export async function createLeaveRequest(
  input: CreateLeaveInput,
  actorEmployeeId: string,
  actorRole: string
): Promise<LeaveRequestDTO> {
  await connectToDatabase();

  const targetEmployeeId =
    actorRole === "admin" && input.employeeId
      ? input.employeeId
      : actorEmployeeId;

  if (!mongoose.Types.ObjectId.isValid(targetEmployeeId)) {
    throw new ServiceError("Invalid employee ID.", 400);
  }

  const empExists = await EmployeeModel.exists({ _id: targetEmployeeId });
  if (!empExists) {
    throw new ServiceError("Selected employee was not found.", 404);
  }

  const start = new Date(input.startDate);
  const end = new Date(input.endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new ServiceError("Invalid start or end date.", 400);
  }
  if (end.getTime() < start.getTime()) {
    throw new ServiceError("End date cannot be earlier than start date.", 400);
  }

  const diffMs = end.getTime() - start.getTime();
  const daysCount = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)) + 1);

  const seq = await getNextSequence("hr_leave");
  const leaveNumber = formatDocumentNumber("HR-LV", seq);

  const created = await LeaveRequestModel.create({
    leaveNumber,
    employeeId: targetEmployeeId,
    leaveType: input.leaveType,
    startDate: start,
    endDate: end,
    daysCount,
    reason: input.reason?.trim() ?? "",
    status: "pending",
    reviewedBy: null,
    reviewedAt: null,
  });

  return getLeaveByIdOrThrow(created._id.toString());
}

export async function reviewLeaveRequest(
  id: string,
  action: "approve" | "reject",
  reviewerEmployeeId: string
): Promise<LeaveRequestDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid leave request ID.", 400);
  }

  const doc = await LeaveRequestModel.findById(id);
  if (!doc) {
    throw new ServiceError("Leave request not found.", 404);
  }
  if (doc.status !== "pending") {
    throw new ServiceError("Only pending leave requests can be reviewed.", 400);
  }

  doc.status = action === "approve" ? "approved" : "rejected";
  doc.reviewedBy = new mongoose.Types.ObjectId(reviewerEmployeeId);
  doc.reviewedAt = new Date();
  await doc.save();

  return getLeaveByIdOrThrow(id);
}

export async function deleteLeaveRequest(
  id: string,
  actorEmployeeId: string,
  actorRole: string
): Promise<void> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid leave request ID.", 400);
  }

  const doc = await LeaveRequestModel.findById(id);
  if (!doc) {
    throw new ServiceError("Leave request not found.", 404);
  }

  if (
    actorRole !== "admin" &&
    doc.employeeId.toString() !== actorEmployeeId
  ) {
    throw new ServiceError(
      "You can only withdraw your own pending leave requests.",
      403
    );
  }

  if (doc.status !== "pending" && actorRole !== "admin") {
    throw new ServiceError(
      "Only pending leave requests can be cancelled.",
      400
    );
  }

  await doc.deleteOne();
}
