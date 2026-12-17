import { z } from "zod";
import { BUILDER_SECTION_TYPES } from "@/modules/website-builder/builder-website.types";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const hexColorPattern = /^#[0-9a-fA-F]{6}$/;

export const builderSectionSchema = z.object({
  id: z.string().trim().min(1).max(64),
  type: z.enum(BUILDER_SECTION_TYPES),
  heading: z.string().trim().min(1, "Section heading is required").max(180),
  body: z.string().trim().max(4000).default(""),
  ctaLabel: z.string().trim().max(60).default(""),
  ctaHref: z.string().trim().max(300).default("/shop"),
  order: z.coerce.number().int().min(0).default(0),
});

export const createBuilderWebsiteSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Website name must be at least 2 characters")
    .max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      slugPattern,
      "Slug may contain only lowercase letters, numbers, and hyphens"
    )
    .max(80),
  themeAccent: z
    .string()
    .trim()
    .regex(hexColorPattern, "Invalid hex accent color")
    .optional(),
});

export const updateBuilderWebsiteSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      slugPattern,
      "Slug may contain only lowercase letters, numbers, and hyphens"
    )
    .max(80)
    .optional(),
  themeAccent: z.string().trim().regex(hexColorPattern).optional(),
  sections: z.array(builderSectionSchema).max(30).optional(),
});

export const publishBuilderWebsiteSchema = z.object({
  action: z.enum(["publish", "unpublish"]),
});

export type CreateBuilderWebsiteInput = z.infer<
  typeof createBuilderWebsiteSchema
>;
export type UpdateBuilderWebsiteInput = z.infer<
  typeof updateBuilderWebsiteSchema
>;
export type PublishBuilderWebsiteInput = z.infer<
  typeof publishBuilderWebsiteSchema
>;
