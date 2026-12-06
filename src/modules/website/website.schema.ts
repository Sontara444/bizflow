import { z } from "zod";

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const createWebsitePageSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Slug must be at least 2 characters.")
    .max(80)
    .regex(slugRegex, "Slug must use lowercase letters, numbers, and hyphens only."),
  title: z.string().trim().min(2, "Title is required.").max(140),
  navLabel: z.string().trim().min(1, "Nav label is required.").max(40),
  heroBadge: z.string().trim().max(80).optional().default("BizFlow Storefront"),
  heroTitle: z.string().trim().min(2, "Hero headline is required.").max(180),
  heroSubtitle: z.string().trim().max(500).optional().default(""),
  bodyContent: z.string().trim().max(8000).optional().default(""),
  ctaLabel: z.string().trim().max(60).optional().default("Browse Catalog"),
  ctaHref: z.string().trim().max(180).optional().default("#catalog"),
  accentColor: z.string().trim().max(20).optional().default("#714B67"),
  showInNav: z.boolean().optional().default(true),
  includeCatalog: z.boolean().optional().default(false),
  isPublished: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).optional().default(10),
});

export const updateWebsitePageSchema = createWebsitePageSchema
  .omit({ slug: true })
  .partial();

const storefrontLineSchema = z.object({
  productId: z.string().trim().min(1, "Product ID is required."),
  quantity: z.coerce.number().int().min(1, "Quantity must be >= 1."),
});

export const storefrontCheckoutSchema = z.object({
  customerName: z.string().trim().min(2, "Your name is required.").max(120),
  companyName: z.string().trim().min(2, "Company or organization is required.").max(140),
  email: z.string().trim().email("Enter a valid email address."),
  phone: z.string().trim().max(40).optional().default(""),
  shippingAddress: z.string().trim().min(4, "Shipping address is required.").max(300),
  notes: z.string().trim().max(500).optional().default(""),
  taxRatePercent: z.coerce.number().min(0).max(50).optional().default(10),
  items: z.array(storefrontLineSchema).min(1, "Your cart is empty."),
});

export type CreateWebsitePageInput = z.infer<typeof createWebsitePageSchema>;
export type UpdateWebsitePageInput = z.infer<typeof updateWebsitePageSchema>;
export type StorefrontCheckoutInput = z.infer<typeof storefrontCheckoutSchema>;
