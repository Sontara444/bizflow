import { z } from "zod";
import { BILLING_INTERVALS } from "@/modules/subscriptions/subscription.types";

const subscriptionLineSchema = z.object({
  productId: z.string().trim().min(1, "Select a product."),
  quantity: z.coerce.number().int().min(1, "Quantity must be >= 1."),
  unitPriceCents: z.coerce.number().int().min(0).optional(),
});

export const createSubscriptionSchema = z.object({
  planName: z.string().trim().min(2, "Plan name is required.").max(140),
  customerId: z.string().trim().min(1, "Select a customer."),
  billingInterval: z.enum(BILLING_INTERVALS),
  startDate: z.string().trim().optional(),
  taxRatePercent: z.coerce.number().min(0).max(50).optional().default(10),
  activateImmediately: z.boolean().optional().default(true),
  notes: z.string().trim().max(500).optional().default(""),
  items: z.array(subscriptionLineSchema).min(1, "Add at least one item."),
});

export const subscriptionTransitionSchema = z.object({
  action: z.enum(["activate", "pause", "resume", "cancel"]),
});

export const generateRenewalSchema = z.object({
  dueDays: z.coerce.number().int().min(1).max(90).optional().default(15),
  notes: z.string().trim().max(500).optional(),
});

export type CreateSubscriptionInput = z.infer<typeof createSubscriptionSchema>;
export type SubscriptionTransitionInput = z.infer<
  typeof subscriptionTransitionSchema
>;
export type GenerateRenewalInput = z.infer<typeof generateRenewalSchema>;
