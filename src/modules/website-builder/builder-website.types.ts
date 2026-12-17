export const BUILDER_SITE_STATUSES = ["draft", "published"] as const;
export type BuilderWebsiteStatus = (typeof BUILDER_SITE_STATUSES)[number];

export const BUILDER_SECTION_TYPES = ["hero", "features", "text", "cta"] as const;
export type BuilderSectionType = (typeof BUILDER_SECTION_TYPES)[number];

export const BUILDER_SECTION_LABELS: Record<BuilderSectionType, string> = {
  hero: "Hero Banner",
  features: "Feature Highlights",
  text: "Text Content",
  cta: "Call to Action",
};

export interface BuilderSectionDTO {
  id: string;
  type: BuilderSectionType;
  heading: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  order: number;
}

export interface BuilderWebsiteDTO {
  id: string;
  siteCode: string;
  name: string;
  slug: string;
  status: BuilderWebsiteStatus;
  themeAccent: string;
  sections: BuilderSectionDTO[];
  publishedAt: string | null;
  ownerId: string;
  ownerName: string;
  createdAt: string;
  updatedAt: string;
}

export function slugifyWebsiteName(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
