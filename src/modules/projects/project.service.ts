import mongoose from "mongoose";
import { formatDocumentNumber, getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { CustomerModel } from "@/modules/crm/customer.model";
import { ProjectTaskModel } from "@/modules/projects/project-task.model";
import { ProjectModel } from "@/modules/projects/project.model";
import type {
  CreateProjectInput,
  CreateTaskInput,
  UpdateProjectInput,
  UpdateTaskInput,
} from "@/modules/projects/project.schema";
import type {
  ProjectDTO,
  ProjectStatus,
  ProjectTaskDTO,
  TaskPriority,
  TaskStage,
} from "@/modules/projects/project.types";

interface PopulatedCustomerRef {
  _id: mongoose.Types.ObjectId;
  name: string;
  companyName: string;
}

interface PopulatedEmployeeRef {
  _id: mongoose.Types.ObjectId;
  name: string;
}

interface PopulatedProjectRef {
  _id: mongoose.Types.ObjectId;
  projectCode: string;
  name: string;
}

function mapProject(
  doc: {
    _id: mongoose.Types.ObjectId;
    projectCode: string;
    name: string;
    description: string;
    status: ProjectStatus;
    customerId: PopulatedCustomerRef | null;
    managerId: PopulatedEmployeeRef | null;
    startDate: Date | null;
    targetDate: Date | null;
    budgetCents: number;
    createdAt: Date;
    updatedAt: Date;
  },
  counts: { total: number; done: number }
): ProjectDTO {
  const progressPercent =
    counts.total > 0 ? Math.round((counts.done / counts.total) * 100) : 0;
  return {
    id: doc._id.toString(),
    projectCode: doc.projectCode,
    name: doc.name,
    description: doc.description,
    status: doc.status,
    customerId: doc.customerId?._id.toString() ?? null,
    customerName: doc.customerId?.name ?? "Internal Project",
    customerCompany: doc.customerId?.companyName ?? "",
    managerId: doc.managerId?._id.toString() ?? "",
    managerName: doc.managerId?.name ?? "Manager",
    startDate: doc.startDate ? doc.startDate.toISOString() : null,
    targetDate: doc.targetDate ? doc.targetDate.toISOString() : null,
    budgetCents: doc.budgetCents,
    totalTasks: counts.total,
    completedTasks: counts.done,
    progressPercent,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function mapTask(doc: {
  _id: mongoose.Types.ObjectId;
  taskCode: string;
  projectId: PopulatedProjectRef | null;
  title: string;
  description: string;
  stage: TaskStage;
  priority: TaskPriority;
  assigneeId: PopulatedEmployeeRef | null;
  dueDate: Date | null;
  estimatedHours: number;
  loggedHours: number;
  createdBy: PopulatedEmployeeRef | null;
  createdAt: Date;
  updatedAt: Date;
}): ProjectTaskDTO {
  return {
    id: doc._id.toString(),
    taskCode: doc.taskCode,
    projectId: doc.projectId?._id.toString() ?? "",
    projectCode: doc.projectId?.projectCode ?? "PRJ",
    projectName: doc.projectId?.name ?? "Project",
    title: doc.title,
    description: doc.description,
    stage: doc.stage,
    priority: doc.priority,
    assigneeId: doc.assigneeId?._id.toString() ?? null,
    assigneeName: doc.assigneeId?.name ?? "Unassigned",
    dueDate: doc.dueDate ? doc.dueDate.toISOString() : null,
    estimatedHours: doc.estimatedHours,
    loggedHours: doc.loggedHours,
    createdById: doc.createdBy?._id.toString() ?? "",
    createdByName: doc.createdBy?.name ?? "Staff",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

async function getProjectCountsMap(
  projectIds: mongoose.Types.ObjectId[]
): Promise<Map<string, { total: number; done: number }>> {
  const map = new Map<string, { total: number; done: number }>();
  if (projectIds.length === 0) return map;

  const agg = await ProjectTaskModel.aggregate<{
    _id: mongoose.Types.ObjectId;
    total: number;
    done: number;
  }>([
    { $match: { projectId: { $in: projectIds } } },
    {
      $group: {
        _id: "$projectId",
        total: { $sum: 1 },
        done: { $sum: { $cond: [{ $eq: ["$stage", "done"] }, 1, 0] } },
      },
    },
  ]);

  for (const row of agg) {
    map.set(row._id.toString(), { total: row.total, done: row.done });
  }
  return map;
}

async function getProjectByIdOrThrow(id: string): Promise<ProjectDTO> {
  const doc = await ProjectModel.findById(id)
    .populate<{ customerId: PopulatedCustomerRef | null }>(
      "customerId",
      "name companyName"
    )
    .populate<{ managerId: PopulatedEmployeeRef | null }>("managerId", "name")
    .lean();

  if (!doc) {
    throw new ServiceError("Project not found.", 404);
  }

  const countsMap = await getProjectCountsMap([doc._id]);
  return mapProject(doc, countsMap.get(doc._id.toString()) ?? { total: 0, done: 0 });
}

async function getTaskByIdOrThrow(id: string): Promise<ProjectTaskDTO> {
  const doc = await ProjectTaskModel.findById(id)
    .populate<{ projectId: PopulatedProjectRef | null }>(
      "projectId",
      "projectCode name"
    )
    .populate<{ assigneeId: PopulatedEmployeeRef | null }>("assigneeId", "name")
    .populate<{ createdBy: PopulatedEmployeeRef | null }>("createdBy", "name")
    .lean();

  if (!doc) {
    throw new ServiceError("Task not found.", 404);
  }
  return mapTask(doc);
}

export async function listProjects(): Promise<ProjectDTO[]> {
  await connectToDatabase();

  const docs = await ProjectModel.find()
    .populate<{ customerId: PopulatedCustomerRef | null }>(
      "customerId",
      "name companyName"
    )
    .populate<{ managerId: PopulatedEmployeeRef | null }>("managerId", "name")
    .sort({ createdAt: -1 })
    .lean();

  const countsMap = await getProjectCountsMap(docs.map((d) => d._id));
  return docs.map((d) =>
    mapProject(d, countsMap.get(d._id.toString()) ?? { total: 0, done: 0 })
  );
}

export async function createProject(
  input: CreateProjectInput,
  employeeId: string
): Promise<ProjectDTO> {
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

  const managerId = input.managerId || employeeId;
  if (!mongoose.Types.ObjectId.isValid(managerId)) {
    throw new ServiceError("Invalid manager ID.", 400);
  }

  const seq = await getNextSequence("project");
  const projectCode = formatDocumentNumber("PRJ", seq);

  const created = await ProjectModel.create({
    projectCode,
    name: input.name.trim(),
    description: input.description?.trim() ?? "",
    status: input.status ?? "active",
    customerId,
    managerId,
    startDate: input.startDate ? new Date(input.startDate) : null,
    targetDate: input.targetDate ? new Date(input.targetDate) : null,
    budgetCents: input.budgetCents ?? 0,
    createdBy: employeeId,
  });

  return getProjectByIdOrThrow(created._id.toString());
}

export async function updateProject(
  id: string,
  input: UpdateProjectInput
): Promise<ProjectDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid project ID.", 400);
  }

  const updateData: Record<string, unknown> = {};
  if (input.name !== undefined) updateData.name = input.name.trim();
  if (input.description !== undefined)
    updateData.description = input.description.trim();
  if (input.status !== undefined) updateData.status = input.status;
  if (input.budgetCents !== undefined) updateData.budgetCents = input.budgetCents;
  if (input.customerId !== undefined)
    updateData.customerId = input.customerId || null;
  if (input.managerId !== undefined) updateData.managerId = input.managerId;
  if (input.startDate !== undefined)
    updateData.startDate = input.startDate ? new Date(input.startDate) : null;
  if (input.targetDate !== undefined)
    updateData.targetDate = input.targetDate
      ? new Date(input.targetDate)
      : null;

  const updated = await ProjectModel.findByIdAndUpdate(id, updateData, {
    returnDocument: "after",
    runValidators: true,
  });
  if (!updated) {
    throw new ServiceError("Project not found.", 404);
  }

  return getProjectByIdOrThrow(id);
}

export async function deleteProject(id: string): Promise<void> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid project ID.", 400);
  }

  const deleted = await ProjectModel.findByIdAndDelete(id);
  if (!deleted) {
    throw new ServiceError("Project not found.", 404);
  }
  await ProjectTaskModel.deleteMany({ projectId: id });
}

export async function listTasks(projectId?: string): Promise<ProjectTaskDTO[]> {
  await connectToDatabase();

  const query: Record<string, unknown> = {};
  if (projectId && mongoose.Types.ObjectId.isValid(projectId)) {
    query.projectId = projectId;
  }

  const docs = await ProjectTaskModel.find(query)
    .populate<{ projectId: PopulatedProjectRef | null }>(
      "projectId",
      "projectCode name"
    )
    .populate<{ assigneeId: PopulatedEmployeeRef | null }>("assigneeId", "name")
    .populate<{ createdBy: PopulatedEmployeeRef | null }>("createdBy", "name")
    .sort({ createdAt: -1 })
    .lean();

  return docs.map(mapTask);
}

export async function createTask(
  input: CreateTaskInput,
  employeeId: string
): Promise<ProjectTaskDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(input.projectId)) {
    throw new ServiceError("Invalid project ID.", 400);
  }
  const projectExists = await ProjectModel.exists({ _id: input.projectId });
  if (!projectExists) {
    throw new ServiceError("Selected project was not found.", 404);
  }

  const seq = await getNextSequence("project_task");
  const taskCode = formatDocumentNumber("TSK", seq);

  const created = await ProjectTaskModel.create({
    taskCode,
    projectId: input.projectId,
    title: input.title.trim(),
    description: input.description?.trim() ?? "",
    stage: input.stage ?? "todo",
    priority: input.priority ?? "medium",
    assigneeId: input.assigneeId || null,
    dueDate: input.dueDate ? new Date(input.dueDate) : null,
    estimatedHours: input.estimatedHours ?? 4,
    loggedHours: 0,
    createdBy: employeeId,
  });

  return getTaskByIdOrThrow(created._id.toString());
}

export async function updateTask(
  id: string,
  input: UpdateTaskInput
): Promise<ProjectTaskDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid task ID.", 400);
  }

  const updateData: Record<string, unknown> = {};
  if (input.title !== undefined) updateData.title = input.title.trim();
  if (input.description !== undefined)
    updateData.description = input.description.trim();
  if (input.stage !== undefined) updateData.stage = input.stage;
  if (input.priority !== undefined) updateData.priority = input.priority;
  if (input.assigneeId !== undefined)
    updateData.assigneeId = input.assigneeId || null;
  if (input.dueDate !== undefined)
    updateData.dueDate = input.dueDate ? new Date(input.dueDate) : null;
  if (input.estimatedHours !== undefined)
    updateData.estimatedHours = input.estimatedHours;

  const updated = await ProjectTaskModel.findByIdAndUpdate(id, updateData, {
    returnDocument: "after",
    runValidators: true,
  });
  if (!updated) {
    throw new ServiceError("Task not found.", 404);
  }

  return getTaskByIdOrThrow(id);
}

export async function deleteTask(id: string): Promise<void> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid task ID.", 400);
  }

  const deleted = await ProjectTaskModel.findByIdAndDelete(id);
  if (!deleted) {
    throw new ServiceError("Task not found.", 404);
  }
}
