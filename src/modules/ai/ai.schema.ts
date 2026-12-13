import { z } from "zod";
import { AI_FOCUS_DOMAINS } from "@/modules/ai/ai.types";

const objectIdPattern = /^[a-f\d]{24}$/i;

export const askAiCopilotSchema = z.object({
  sessionId: z.string().regex(objectIdPattern, "Invalid session ID").optional(),
  prompt: z.string().trim().min(2, "Enter a question for BizFlow AI").max(2000),
  domain: z.enum(AI_FOCUS_DOMAINS).optional(),
});

export const aiExportActionSchema = z.object({
  action: z.enum(["save_to_knowledge", "post_to_discuss"]),
  title: z.string().trim().min(2).max(160).optional(),
  content: z.string().trim().min(5).max(12000),
});

export type AskAiCopilotInput = z.infer<typeof askAiCopilotSchema>;
export type AiExportActionInput = z.infer<typeof aiExportActionSchema>;
