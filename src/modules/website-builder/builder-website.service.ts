import mongoose from "mongoose";
import { formatDocumentNumber, getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import {
  BuilderWebsiteModel,
  type BuilderSectionSubdocument,
} from "@/modules/website-builder/builder-website.model";
import type {
  CreateBuilderWebsiteInput,
  UpdateBuilderWebsiteInput,
} from "@/modules/website-builder/builder-website.schema";
import type {
  BuilderWebsiteDTO,
  BuilderWebsiteStatus,
} from "@/modules/website-builder/builder-website.types";

interface PopulatedOwnerRef {
  _id: mongoose.Types.ObjectId;
  name: string;
}

function mapWebsite(doc: {
  _id: mongoose.Types.ObjectId;
  siteCode: string;
  name: string;
  slug: string;
  status: BuilderWebsiteStatus;
  themeAccent: string;
  sections: BuilderSectionSubdocument[];
  publishedAt: Date | null;
  ownerId: PopulatedOwnerRef | null;
  createdAt: Date;
  updatedAt: Date;
}): BuilderWebsiteDTO {
  const orderedSections = [...(doc.sections ?? [])]
    .sort((a, b) => a.order - b.order)
    .map((sec, idx) => ({
      id: sec.id,
      type: sec.type,
      heading: sec.heading,
      body: sec.body ?? "",
      ctaLabel: sec.ctaLabel ?? "",
      ctaHref: sec.ctaHref || "/shop",
      order: idx,
    }));

  return {
    id: doc._id.toString(),
    siteCode: doc.siteCode,
    name: doc.name,
    slug: doc.slug,
    status: doc.status,
    themeAccent: doc.themeAccent || "#714B67",
    sections: orderedSections,
    publishedAt: doc.publishedAt ? doc.publishedAt.toISOString() : null,
    ownerId: doc.ownerId?._id.toString() ?? "",
    ownerName: doc.ownerId?.name ?? "Admin",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

async function fetchPopulatedWebsite(id: string | mongoose.Types.ObjectId) {
  const doc = await BuilderWebsiteModel.findById(id)
    .populate("ownerId", "name")
    .lean();

  if (!doc) {
    throw new ServiceError("Website not found", 404);
  }

  return mapWebsite(doc as unknown as Parameters<typeof mapWebsite>[0]);
}

/**
 * Lists all Builder Websites ordered by most recently updated first.
 */
export async function listBuilderWebsites(): Promise<BuilderWebsiteDTO[]> {
  await connectToDatabase();

  const docs = await BuilderWebsiteModel.find()
    .populate("ownerId", "name")
    .sort({ updatedAt: -1 })
    .lean();

  return docs.map((doc) =>
    mapWebsite(doc as unknown as Parameters<typeof mapWebsite>[0])
  );
}

/**
 * Fetches a single Builder Website by MongoDB ID.
 */
export async function getBuilderWebsiteById(
  id: string
): Promise<BuilderWebsiteDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid website ID", 400);
  }

  return fetchPopulatedWebsite(id);
}

/**
 * Resolves a live published Builder Website by its URL slug for `/sites/[slug]`.
 */
export async function getPublishedBuilderWebsiteBySlug(
  slug: string
): Promise<BuilderWebsiteDTO | null> {
  await connectToDatabase();

  const doc = await BuilderWebsiteModel.findOne({
    slug: slug.toLowerCase().trim(),
    status: "published",
  })
    .populate("ownerId", "name")
    .lean();

  if (!doc) {
    return null;
  }

  return mapWebsite(doc as unknown as Parameters<typeof mapWebsite>[0]);
}

/**
 * Creates a new Draft Builder Website with an initial starter hero section.
 */
export async function createBuilderWebsite(
  input: CreateBuilderWebsiteInput,
  actorId: string
): Promise<BuilderWebsiteDTO> {
  await connectToDatabase();

  const existing = await BuilderWebsiteModel.exists({ slug: input.slug });
  if (existing) {
    throw new ServiceError(
      `Slug "/${input.slug}" is already assigned to another website`,
      409
    );
  }

  const seq = await getNextSequence("builder_website");
  const siteCode = formatDocumentNumber("WEB", seq);

  const starterSection: BuilderSectionSubdocument = {
    id: `sec-hero-${seq}`,
    type: "hero",
    heading: `Welcome to ${input.name}`,
    body: "Customize this hero banner, add feature blocks or call-to-action sections, and publish your site cleanly when ready.",
    ctaLabel: "Browse Storefront",
    ctaHref: "/shop",
    order: 0,
  };

  const created = await BuilderWebsiteModel.create({
    siteCode,
    name: input.name,
    slug: input.slug,
    status: "draft",
    themeAccent: input.themeAccent ?? "#714B67",
    sections: [starterSection],
    publishedAt: null,
    ownerId: actorId,
  });

  return fetchPopulatedWebsite(created._id);
}

/**
 * Updates website metadata (name, slug, themeAccent) and/or ordered page sections.
 */
export async function updateBuilderWebsite(
  id: string,
  input: UpdateBuilderWebsiteInput
): Promise<BuilderWebsiteDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid website ID", 400);
  }

  const existing = await BuilderWebsiteModel.findById(id);
  if (!existing) {
    throw new ServiceError("Website not found", 404);
  }

  if (input.slug && input.slug !== existing.slug) {
    const slugConflict = await BuilderWebsiteModel.exists({
      slug: input.slug,
      _id: { $ne: existing._id },
    });
    if (slugConflict) {
      throw new ServiceError(
        `Slug "/${input.slug}" is already assigned to another website`,
        409
      );
    }
    existing.slug = input.slug;
  }

  if (input.name !== undefined) existing.name = input.name;
  if (input.themeAccent !== undefined) existing.themeAccent = input.themeAccent;
  if (input.sections !== undefined) {
    existing.sections = input.sections.map((sec, idx) => ({
      id: sec.id,
      type: sec.type,
      heading: sec.heading,
      body: sec.body,
      ctaLabel: sec.ctaLabel,
      ctaHref: sec.ctaHref,
      order: idx,
    }));
  }

  await existing.save();
  return fetchPopulatedWebsite(existing._id);
}

/**
 * Executes a real publish/unpublish lifecycle transition persisted in MongoDB.
 */
export async function transitionBuilderWebsitePublish(
  id: string,
  action: "publish" | "unpublish"
): Promise<BuilderWebsiteDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid website ID", 400);
  }

  const existing = await BuilderWebsiteModel.findById(id);
  if (!existing) {
    throw new ServiceError("Website not found", 404);
  }

  if (action === "publish") {
    if (!existing.sections || existing.sections.length === 0) {
      throw new ServiceError(
        "Add at least one page section before publishing",
        400
      );
    }
    existing.status = "published";
    existing.publishedAt = new Date();
  } else {
    existing.status = "draft";
  }

  await existing.save();
  return fetchPopulatedWebsite(existing._id);
}

/**
 * Permanently deletes a Builder Website record from MongoDB.
 */
export async function deleteBuilderWebsite(id: string): Promise<void> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid website ID", 400);
  }

  const deleted = await BuilderWebsiteModel.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new ServiceError("Website not found", 404);
  }
}
