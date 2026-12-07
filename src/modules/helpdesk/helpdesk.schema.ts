import { z } from "zod";
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STAGES,
} from "@/modules/helpdesk/helpdesk.types";

export const createTicketSchema = z.object({
  subject: z.string().trim().min(3, "Subject must be at least 3 characters.").max(180),
  description: z.string().trim().max(4000).optional().default(""),
  priority: z.enum(TICKET_PRIORITIES).optional().default("medium"),
  category: z.enum(TICKET_CATEGORIES).optional().default("General"),
  customerId: z.string().trim().optional().nullable(),
  salesOrderId: z.string().trim().optional().nullable(),
  assigneeId: z.string().trim().optional().nullable(),
  slaHours: z.coerce.number().int().min(1).max(720).optional(),
});

export const updateTicketSchema = z.object({
  subject: z.string().trim().min(3).max(180).optional(),
  description: z.string().trim().max(4000).optional(),
  stage: z.enum(TICKET_STAGES).optional(),
  priority: z.enum(TICKET_PRIORITIES).optional(),
  category: z.enum(TICKET_CATEGORIES).optional(),
  assigneeId: z.string().trim().optional().nullable(),
});

export const addTicketCommentSchema = z.object({
  text: z.string().trim().min(1, "Comment cannot be empty.").max(2000),
});

export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type UpdateTicketInput = z.infer<typeof updateTicketSchema>;
export type AddTicketCommentInput = z.infer<typeof addTicketCommentSchema>;
