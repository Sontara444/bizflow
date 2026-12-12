import mongoose from "mongoose";
import { formatDocumentNumber, getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import {
  DiscussChannelModel,
  DiscussMessageModel,
} from "@/modules/discuss/discuss.model";
import type {
  CreateChannelInput,
  CreateMessageInput,
  UpdateChannelInput,
  UpdateMessageInput,
} from "@/modules/discuss/discuss.schema";
import type {
  DiscussChannelDTO,
  DiscussChannelType,
  DiscussMessageDTO,
  DiscussRefModule,
} from "@/modules/discuss/discuss.types";
import { EmployeeModel } from "@/modules/employees/employee.model";
import { ProjectModel } from "@/modules/projects/project.model";

interface PopulatedEmployeeRef {
  _id: mongoose.Types.ObjectId;
  name: string;
  department?: string;
}

interface PopulatedProjectRef {
  _id: mongoose.Types.ObjectId;
  projectCode: string;
}

function slugifyChannelName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return base || "channel";
}

function mapChannel(doc: {
  _id: mongoose.Types.ObjectId;
  channelCode: string;
  name: string;
  slug: string;
  channelType: DiscussChannelType;
  topic: string;
  linkedProjectId: PopulatedProjectRef | null;
  memberIds?: mongoose.Types.ObjectId[];
  messageCount: number;
  lastMessageAt: Date | null;
  createdBy: PopulatedEmployeeRef | null;
  createdAt: Date;
}): DiscussChannelDTO {
  return {
    id: doc._id.toString(),
    channelCode: doc.channelCode,
    name: doc.name,
    slug: doc.slug,
    channelType: doc.channelType,
    topic: doc.topic ?? "",
    linkedProjectId: doc.linkedProjectId?._id.toString() ?? null,
    linkedProjectCode: doc.linkedProjectId?.projectCode ?? null,
    memberCount: doc.memberIds?.length ?? 0,
    messageCount: doc.messageCount ?? 0,
    lastMessageAt: doc.lastMessageAt ? doc.lastMessageAt.toISOString() : null,
    createdByName: doc.createdBy?.name ?? "System",
    createdAt: doc.createdAt.toISOString(),
  };
}

function mapMessage(doc: {
  _id: mongoose.Types.ObjectId;
  channelId: mongoose.Types.ObjectId;
  authorId: PopulatedEmployeeRef | null;
  body: string;
  isPinned: boolean;
  refModule: DiscussRefModule;
  refCode: string | null;
  refLabel: string | null;
  createdAt: Date;
  updatedAt: Date;
}): DiscussMessageDTO {
  return {
    id: doc._id.toString(),
    channelId: doc.channelId.toString(),
    authorId: doc.authorId?._id.toString() ?? "",
    authorName: doc.authorId?.name ?? "Team Member",
    authorDepartment: doc.authorId?.department ?? "General",
    body: doc.body,
    isPinned: Boolean(doc.isPinned),
    refModule: doc.refModule ?? "none",
    refCode: doc.refCode ?? null,
    refLabel: doc.refLabel ?? null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

async function ensureDefaultChannelExists(): Promise<void> {
  const existingCount = await DiscussChannelModel.estimatedDocumentCount();
  if (existingCount > 0) return;

  const firstEmp = await EmployeeModel.findOne({ isActive: true })
    .select("_id")
    .lean();
  if (!firstEmp) return;

  try {
    await DiscussChannelModel.bulkWrite(
      [
        {
          updateOne: {
            filter: { slug: "general" },
            update: {
              $setOnInsert: {
                channelCode: "CHN-0000",
                name: "general",
                slug: "general",
                channelType: "public",
                topic: "Company-wide announcements & cross-team coordination",
                memberIds: [firstEmp._id],
                messageCount: 0,
                lastMessageAt: null,
                createdBy: firstEmp._id,
              },
            },
            upsert: true,
          },
        },
      ],
      { ordered: false }
    );
  } catch (err) {
    if (
      err &&
      typeof err === "object" &&
      "code" in err &&
      (err as { code?: number }).code === 11000
    ) {
      return;
    }
    throw err;
  }
}

async function fetchPopulatedChannel(id: string | mongoose.Types.ObjectId) {
  const doc = await DiscussChannelModel.findById(id)
    .populate("linkedProjectId", "projectCode")
    .populate("createdBy", "name")
    .lean();

  if (!doc) {
    throw new ServiceError("Channel not found", 404);
  }

  return mapChannel(doc as unknown as Parameters<typeof mapChannel>[0]);
}

async function fetchPopulatedMessage(id: string | mongoose.Types.ObjectId) {
  const doc = await DiscussMessageModel.findById(id)
    .populate("authorId", "name department")
    .lean();

  if (!doc) {
    throw new ServiceError("Message not found", 404);
  }

  return mapMessage(doc as unknown as Parameters<typeof mapMessage>[0]);
}

/**
 * Lists all Discuss channels ordered cleanly with #general & recent activity first.
 */
export async function listChannels(): Promise<DiscussChannelDTO[]> {
  await connectToDatabase();
  await ensureDefaultChannelExists();

  const docs = await DiscussChannelModel.find()
    .populate("linkedProjectId", "projectCode")
    .populate("createdBy", "name")
    .sort({ lastMessageAt: -1, createdAt: 1 })
    .lean();

  return docs.map((doc) =>
    mapChannel(doc as unknown as Parameters<typeof mapChannel>[0])
  );
}

/**
 * Lists chronological messages inside a single Discuss channel.
 */
export async function listChannelMessages(
  channelId: string
): Promise<DiscussMessageDTO[]> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(channelId)) {
    throw new ServiceError("Invalid channel ID", 400);
  }

  const docs = await DiscussMessageModel.find({ channelId })
    .populate("authorId", "name department")
    .sort({ createdAt: 1 })
    .lean();

  return docs.map((doc) =>
    mapMessage(doc as unknown as Parameters<typeof mapMessage>[0])
  );
}

/**
 * Creates a public, private, or direct message channel.
 */
export async function createChannel(
  input: CreateChannelInput,
  actorId: string
): Promise<DiscussChannelDTO> {
  await connectToDatabase();

  if (input.linkedProjectId) {
    const prj = await ProjectModel.findById(input.linkedProjectId)
      .select("_id")
      .lean();
    if (!prj) {
      throw new ServiceError("Linked project not found", 404);
    }
  }

  const baseSlug = slugifyChannelName(input.name);
  let candidateSlug = baseSlug;
  const slugConflict = await DiscussChannelModel.exists({
    slug: candidateSlug,
  });
  if (slugConflict) {
    candidateSlug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
  }

  const memberSet = new Set<string>([actorId, ...(input.memberIds ?? [])]);
  const seq = await getNextSequence("discuss_channel");
  const channelCode = formatDocumentNumber("CHN", seq);

  const created = await DiscussChannelModel.create({
    channelCode,
    name: input.name,
    slug: candidateSlug,
    channelType: input.channelType,
    topic: input.topic ?? "",
    linkedProjectId: input.linkedProjectId ?? null,
    memberIds: Array.from(memberSet),
    createdBy: actorId,
  });

  return fetchPopulatedChannel(created._id);
}

/**
 * Updates channel name or topic.
 */
export async function updateChannel(
  channelId: string,
  input: UpdateChannelInput
): Promise<DiscussChannelDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(channelId)) {
    throw new ServiceError("Invalid channel ID", 400);
  }

  const existing = await DiscussChannelModel.findById(channelId);
  if (!existing) {
    throw new ServiceError("Channel not found", 404);
  }

  if (input.name !== undefined) existing.name = input.name;
  if (input.topic !== undefined) existing.topic = input.topic;

  await existing.save();
  return fetchPopulatedChannel(existing._id);
}

/**
 * Deletes a channel and cascades deletion of its messages.
 */
export async function deleteChannel(channelId: string): Promise<void> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(channelId)) {
    throw new ServiceError("Invalid channel ID", 400);
  }

  const deleted = await DiscussChannelModel.findByIdAndDelete(channelId).lean();
  if (!deleted) {
    throw new ServiceError("Channel not found", 404);
  }

  await DiscussMessageModel.deleteMany({ channelId });
}

/**
 * Posts a new message to a channel and updates channel messageCount + lastMessageAt.
 */
export async function postChannelMessage(
  channelId: string,
  input: CreateMessageInput,
  actorId: string
): Promise<DiscussMessageDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(channelId)) {
    throw new ServiceError("Invalid channel ID", 400);
  }

  const channel = await DiscussChannelModel.findById(channelId);
  if (!channel) {
    throw new ServiceError("Channel not found", 404);
  }

  const created = await DiscussMessageModel.create({
    channelId,
    authorId: actorId,
    body: input.body,
    refModule: input.refModule,
    refCode: input.refCode ?? null,
    refLabel: input.refLabel ?? null,
  });

  channel.messageCount = (channel.messageCount ?? 0) + 1;
  channel.lastMessageAt = created.createdAt;
  await channel.save();

  return fetchPopulatedMessage(created._id);
}

/**
 * Pins/unpins or edits a message inside a channel.
 */
export async function updateChannelMessage(
  channelId: string,
  input: UpdateMessageInput
): Promise<DiscussMessageDTO> {
  await connectToDatabase();

  if (
    !mongoose.Types.ObjectId.isValid(channelId) ||
    !mongoose.Types.ObjectId.isValid(input.messageId)
  ) {
    throw new ServiceError("Invalid channel or message ID", 400);
  }

  const existing = await DiscussMessageModel.findOne({
    _id: input.messageId,
    channelId,
  });
  if (!existing) {
    throw new ServiceError("Message not found in this channel", 404);
  }

  if (input.isPinned !== undefined) existing.isPinned = input.isPinned;
  if (input.body !== undefined) existing.body = input.body;

  await existing.save();
  return fetchPopulatedMessage(existing._id);
}

/**
 * Deletes a message from a channel and decrements channel messageCount.
 */
export async function deleteChannelMessage(
  channelId: string,
  messageId: string
): Promise<void> {
  await connectToDatabase();

  if (
    !mongoose.Types.ObjectId.isValid(channelId) ||
    !mongoose.Types.ObjectId.isValid(messageId)
  ) {
    throw new ServiceError("Invalid channel or message ID", 400);
  }

  const deleted = await DiscussMessageModel.findOneAndDelete({
    _id: messageId,
    channelId,
  }).lean();
  if (!deleted) {
    throw new ServiceError("Message not found in this channel", 404);
  }

  await DiscussChannelModel.updateOne(
    { _id: channelId, messageCount: { $gt: 0 } },
    { $inc: { messageCount: -1 } }
  );
}
