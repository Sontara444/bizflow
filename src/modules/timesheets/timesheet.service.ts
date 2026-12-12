import mongoose from "mongoose";
import { formatDocumentNumber, getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { EmployeeModel } from "@/modules/employees/employee.model";
import { ProjectTaskModel } from "@/modules/projects/project-task.model";
import { ProjectModel } from "@/modules/projects/project.model";
import { TimesheetEntryModel } from "@/modules/timesheets/timesheet.model";
import type {
  CreateTimesheetInput,
  UpdateTimesheetInput,
} from "@/modules/timesheets/timesheet.schema";
import type {
  TimesheetEntryDTO,
  TimesheetStatus,
} from "@/modules/timesheets/timesheet.types";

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

interface PopulatedTaskRef {
  _id: mongoose.Types.ObjectId;
  taskCode: string;
  title: string;
}

function roundHours(value: number): number {
  return Math.round(value * 100) / 100;
}

function parseWorkDate(raw: string): Date {
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new ServiceError("Invalid work date", 400);
  }
  return parsed;
}

async function adjustTaskLoggedHours(
  taskId: mongoose.Types.ObjectId | string | null | undefined,
  deltaHours: number
) {
  if (!taskId || Math.abs(deltaHours) < 0.001) {
    return;
  }
  const task = await ProjectTaskModel.findById(taskId);
  if (!task) {
    return;
  }
  task.loggedHours = Math.max(0, roundHours(task.loggedHours + deltaHours));
  await task.save();
}

function mapEntry(doc: {
  _id: mongoose.Types.ObjectId;
  entryCode: string;
  employeeId: PopulatedEmployeeRef | null;
  projectId: PopulatedProjectRef | null;
  taskId: PopulatedTaskRef | null;
  workDate: Date;
  hours: number;
  billable: boolean;
  hourlyRateCents: number;
  description: string;
  status: TimesheetStatus;
  createdAt: Date;
  updatedAt: Date;
}): TimesheetEntryDTO {
  const billableAmountCents = doc.billable
    ? Math.round(doc.hours * doc.hourlyRateCents)
    : 0;

  return {
    id: doc._id.toString(),
    entryCode: doc.entryCode,
    employeeId: doc.employeeId?._id.toString() ?? "",
    employeeName: doc.employeeId?.name ?? "Team Member",
    employeeDepartment: doc.employeeId?.department ?? "Operations",
    projectId: doc.projectId?._id.toString() ?? "",
    projectCode: doc.projectId?.projectCode ?? "PRJ",
    projectName: doc.projectId?.name ?? "Project",
    taskId: doc.taskId?._id.toString() ?? null,
    taskCode: doc.taskId?.taskCode ?? null,
    taskTitle: doc.taskId?.title ?? null,
    workDate: doc.workDate.toISOString(),
    hours: roundHours(doc.hours),
    billable: doc.billable,
    hourlyRateCents: doc.hourlyRateCents,
    billableAmountCents,
    description: doc.description,
    status: doc.status,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

async function fetchPopulatedEntry(id: string | mongoose.Types.ObjectId) {
  const doc = await TimesheetEntryModel.findById(id)
    .populate("employeeId", "name department")
    .populate("projectId", "projectCode name")
    .populate("taskId", "taskCode title")
    .lean();

  if (!doc) {
    throw new ServiceError("Timesheet entry not found", 404);
  }

  return mapEntry(
    doc as unknown as Parameters<typeof mapEntry>[0]
  );
}

/**
 * Lists all timesheet entries ordered by most recent work date first.
 */
export async function listTimesheets(): Promise<TimesheetEntryDTO[]> {
  await connectToDatabase();

  const docs = await TimesheetEntryModel.find()
    .populate("employeeId", "name department")
    .populate("projectId", "projectCode name")
    .populate("taskId", "taskCode title")
    .sort({ workDate: -1, createdAt: -1 })
    .lean();

  return docs.map((doc) =>
    mapEntry(doc as unknown as Parameters<typeof mapEntry>[0])
  );
}

/**
 * Creates a timesheet entry linked to an Employee, Project, and optional ProjectTask,
 * atomically incrementing the linked task's loggedHours.
 */
export async function createTimesheet(
  input: CreateTimesheetInput,
  actorId: string
): Promise<TimesheetEntryDTO> {
  await connectToDatabase();

  const targetEmployeeId = input.employeeId || actorId;
  const [employee, project] = await Promise.all([
    EmployeeModel.findById(targetEmployeeId).select("_id").lean(),
    ProjectModel.findById(input.projectId).select("_id").lean(),
  ]);

  if (!employee) {
    throw new ServiceError("Selected employee not found", 404);
  }
  if (!project) {
    throw new ServiceError("Selected project not found", 404);
  }

  let verifiedTaskId: string | null = null;
  if (input.taskId) {
    const task = await ProjectTaskModel.findById(input.taskId)
      .select("_id projectId")
      .lean();
    if (!task) {
      throw new ServiceError("Selected task not found", 404);
    }
    if (task.projectId.toString() !== input.projectId) {
      throw new ServiceError(
        "Selected task does not belong to the chosen project",
        400
      );
    }
    verifiedTaskId = input.taskId;
  }

  const workDate = parseWorkDate(input.workDate);
  const seq = await getNextSequence("timesheet");
  const entryCode = formatDocumentNumber("TS", seq);
  const hours = roundHours(input.hours);

  const created = await TimesheetEntryModel.create({
    entryCode,
    employeeId: targetEmployeeId,
    projectId: input.projectId,
    taskId: verifiedTaskId,
    workDate,
    hours,
    billable: input.billable,
    hourlyRateCents: input.hourlyRateCents,
    description: input.description,
    status: input.status ?? "submitted",
    createdBy: actorId,
  });

  if (verifiedTaskId) {
    await adjustTaskLoggedHours(verifiedTaskId, hours);
  }

  return fetchPopulatedEntry(created._id);
}

/**
 * Updates a timesheet entry and keeps ProjectTask.loggedHours synchronized if
 * taskId or hours change.
 */
export async function updateTimesheet(
  id: string,
  input: UpdateTimesheetInput
): Promise<TimesheetEntryDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid timesheet entry ID", 400);
  }

  const existing = await TimesheetEntryModel.findById(id);
  if (!existing) {
    throw new ServiceError("Timesheet entry not found", 404);
  }

  const previousTaskId = existing.taskId ? existing.taskId.toString() : null;
  const previousHours = existing.hours;

  const targetProjectId = input.projectId ?? existing.projectId.toString();
  if (input.projectId) {
    const project = await ProjectModel.findById(input.projectId)
      .select("_id")
      .lean();
    if (!project) {
      throw new ServiceError("Selected project not found", 404);
    }
    existing.projectId = new mongoose.Types.ObjectId(input.projectId);
  }

  if (input.taskId !== undefined) {
    if (input.taskId === null) {
      existing.taskId = null;
    } else {
      const task = await ProjectTaskModel.findById(input.taskId)
        .select("_id projectId")
        .lean();
      if (!task) {
        throw new ServiceError("Selected task not found", 404);
      }
      if (task.projectId.toString() !== targetProjectId) {
        throw new ServiceError(
          "Selected task does not belong to the chosen project",
          400
        );
      }
      existing.taskId = new mongoose.Types.ObjectId(input.taskId);
    }
  } else if (input.projectId && existing.taskId) {
    const currentTask = await ProjectTaskModel.findById(existing.taskId)
      .select("projectId")
      .lean();
    if (!currentTask || currentTask.projectId.toString() !== targetProjectId) {
      existing.taskId = null;
    }
  }

  if (input.workDate !== undefined) {
    existing.workDate = parseWorkDate(input.workDate);
  }
  if (input.hours !== undefined) {
    existing.hours = roundHours(input.hours);
  }
  if (input.billable !== undefined) {
    existing.billable = input.billable;
  }
  if (input.hourlyRateCents !== undefined) {
    existing.hourlyRateCents = input.hourlyRateCents;
  }
  if (input.description !== undefined) {
    existing.description = input.description;
  }
  if (input.status !== undefined) {
    existing.status = input.status;
  }

  await existing.save();

  const nextTaskId = existing.taskId ? existing.taskId.toString() : null;
  const nextHours = existing.hours;

  if (previousTaskId === nextTaskId) {
    if (nextTaskId && Math.abs(nextHours - previousHours) >= 0.001) {
      await adjustTaskLoggedHours(nextTaskId, nextHours - previousHours);
    }
  } else {
    if (previousTaskId) {
      await adjustTaskLoggedHours(previousTaskId, -previousHours);
    }
    if (nextTaskId) {
      await adjustTaskLoggedHours(nextTaskId, nextHours);
    }
  }

  return fetchPopulatedEntry(existing._id);
}

/**
 * Deletes a timesheet entry and decrements loggedHours from its linked task if any.
 */
export async function deleteTimesheet(id: string): Promise<void> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid timesheet entry ID", 400);
  }

  const deleted = await TimesheetEntryModel.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new ServiceError("Timesheet entry not found", 404);
  }

  if (deleted.taskId) {
    await adjustTaskLoggedHours(deleted.taskId, -deleted.hours);
  }
}
