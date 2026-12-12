import { z } from "zod";
import { CHANNEL_TYPES, REF_MODULES } from "@/modules/discuss/discuss.types";

const objectIdPattern = /^[a-f\d]{24}$/i;

export const createChannelSchema = z.object({
  name: z.string().trim().min(2, "Channel name is required").max(80),
  channelType: z.enum(CHANNEL_TYPES).default("public"),
  topic: z.string().trim().max(240).optional(),
  linkedProjectId: z
    .string()
    .regex(objectIdPattern, "Invalid project ID")
    .nullable()
    .optional(),
  memberIds: z.array(z.string().regex(objectIdPattern)).max(50).optional(),
});

export const updateChannelSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  topic: z.string().trim().max(240).optional(),
});

export const createMessageSchema = z.object({
  body: z.string().trim().min(1, "Message cannot be empty").max(2000),
  refModule: z.enum(REF_MODULES).default("none"),
  refCode: z.string().trim().max(40).nullable().optional(),
  refLabel: z.string().trim().max(160).nullable().optional(),
});

export const updateMessageSchema = z.object({
  messageId: z.string().regex(objectIdPattern, "Invalid message ID"),
  isPinned: z.boolean().optional(),
  body: z.string().trim().min(1).max(2000).optional(),
});

export type CreateChannelInput = z.infer<typeof createChannelSchema>;
export type UpdateChannelInput = z.infer<typeof updateChannelSchema>;
export type CreateMessageInput = z.infer<typeof createMessageSchema>;
export type UpdateMessageInput = z.infer<typeof updateMessageSchema>;
