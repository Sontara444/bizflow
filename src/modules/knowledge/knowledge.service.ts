import mongoose from "mongoose";
import { formatDocumentNumber, getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { ErpDocumentModel } from "@/modules/documents/document.model";
import { KnowledgeArticleModel } from "@/modules/knowledge/knowledge.model";
import type {
  CreateArticleInput,
  UpdateArticleInput,
} from "@/modules/knowledge/knowledge.schema";
import type {
  ArticleStatus,
  KnowledgeArticleDTO,
  KnowledgeSpace,
} from "@/modules/knowledge/knowledge.types";
import { ProjectModel } from "@/modules/projects/project.model";

interface PopulatedEmployeeRef {
  _id: mongoose.Types.ObjectId;
  name: string;
}

interface PopulatedParentRef {
  _id: mongoose.Types.ObjectId;
  title: string;
}

interface PopulatedProjectRef {
  _id: mongoose.Types.ObjectId;
  projectCode: string;
}

interface PopulatedDocRef {
  _id: mongoose.Types.ObjectId;
  docCode: string;
}

function normalizeTags(raw: string[] | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  for (const tag of raw) {
    const clean = tag.trim();
    if (clean) seen.add(clean);
  }
  return Array.from(seen).slice(0, 10);
}

function mapArticle(doc: {
  _id: mongoose.Types.ObjectId;
  articleCode: string;
  title: string;
  space: KnowledgeSpace;
  status: ArticleStatus;
  parentArticleId: PopulatedParentRef | null;
  contentMarkdown: string;
  tags: string[];
  isPinned: boolean;
  authorId: PopulatedEmployeeRef | null;
  lastEditedById: PopulatedEmployeeRef | null;
  linkedProjectId: PopulatedProjectRef | null;
  linkedDocumentId: PopulatedDocRef | null;
  createdAt: Date;
  updatedAt: Date;
}): KnowledgeArticleDTO {
  return {
    id: doc._id.toString(),
    articleCode: doc.articleCode,
    title: doc.title,
    space: doc.space,
    status: doc.status,
    parentArticleId: doc.parentArticleId?._id.toString() ?? null,
    parentTitle: doc.parentArticleId?.title ?? null,
    contentMarkdown: doc.contentMarkdown ?? "",
    tags: doc.tags ?? [],
    isPinned: Boolean(doc.isPinned),
    authorId: doc.authorId?._id.toString() ?? "",
    authorName: doc.authorId?.name ?? "Team Member",
    lastEditedByName: doc.lastEditedById?.name ?? doc.authorId?.name ?? "Team Member",
    linkedProjectId: doc.linkedProjectId?._id.toString() ?? null,
    linkedProjectCode: doc.linkedProjectId?.projectCode ?? null,
    linkedDocumentId: doc.linkedDocumentId?._id.toString() ?? null,
    linkedDocumentCode: doc.linkedDocumentId?.docCode ?? null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

async function fetchPopulatedArticle(id: string | mongoose.Types.ObjectId) {
  const doc = await KnowledgeArticleModel.findById(id)
    .populate("parentArticleId", "title")
    .populate("authorId", "name")
    .populate("lastEditedById", "name")
    .populate("linkedProjectId", "projectCode")
    .populate("linkedDocumentId", "docCode")
    .lean();

  if (!doc) {
    throw new ServiceError("Knowledge article not found", 404);
  }

  return mapArticle(doc as unknown as Parameters<typeof mapArticle>[0]);
}

async function ensureNoCycle(articleId: string, candidateParentId: string) {
  if (articleId === candidateParentId) {
    throw new ServiceError("An article cannot be its own parent", 400);
  }
  let cursor: string | null = candidateParentId;
  const visited = new Set<string>([articleId]);

  while (cursor) {
    if (visited.has(cursor)) {
      throw new ServiceError(
        "Circular parent-child article hierarchy is not allowed",
        400
      );
    }
    visited.add(cursor);
    const parentDoc: { parentArticleId?: mongoose.Types.ObjectId | null } | null =
      await KnowledgeArticleModel.findById(cursor)
        .select("parentArticleId")
        .lean();
    cursor = parentDoc?.parentArticleId
      ? parentDoc.parentArticleId.toString()
      : null;
  }
}

/**
 * Lists all Knowledge base articles ordered with pinned articles and recent edits first.
 */
export async function listArticles(): Promise<KnowledgeArticleDTO[]> {
  await connectToDatabase();

  const docs = await KnowledgeArticleModel.find()
    .populate("parentArticleId", "title")
    .populate("authorId", "name")
    .populate("lastEditedById", "name")
    .populate("linkedProjectId", "projectCode")
    .populate("linkedDocumentId", "docCode")
    .sort({ isPinned: -1, updatedAt: -1 })
    .lean();

  return docs.map((doc) =>
    mapArticle(doc as unknown as Parameters<typeof mapArticle>[0])
  );
}

/**
 * Creates a Knowledge article (playbook, SOP, wiki note) with optional hierarchy & ERP links.
 */
export async function createArticle(
  input: CreateArticleInput,
  actorId: string
): Promise<KnowledgeArticleDTO> {
  await connectToDatabase();

  if (input.parentArticleId) {
    const parent = await KnowledgeArticleModel.findById(input.parentArticleId)
      .select("_id")
      .lean();
    if (!parent) {
      throw new ServiceError("Parent article not found", 404);
    }
  }
  if (input.linkedProjectId) {
    const prj = await ProjectModel.findById(input.linkedProjectId)
      .select("_id")
      .lean();
    if (!prj) {
      throw new ServiceError("Linked project not found", 404);
    }
  }
  if (input.linkedDocumentId) {
    const doc = await ErpDocumentModel.findById(input.linkedDocumentId)
      .select("_id")
      .lean();
    if (!doc) {
      throw new ServiceError("Linked document not found", 404);
    }
  }

  const seq = await getNextSequence("knowledge_article");
  const articleCode = formatDocumentNumber("KB", seq);

  const created = await KnowledgeArticleModel.create({
    articleCode,
    title: input.title,
    space: input.space,
    status: input.status,
    parentArticleId: input.parentArticleId ?? null,
    contentMarkdown: input.contentMarkdown,
    tags: normalizeTags(input.tags),
    isPinned: input.isPinned ?? false,
    authorId: actorId,
    lastEditedById: actorId,
    linkedProjectId: input.linkedProjectId ?? null,
    linkedDocumentId: input.linkedDocumentId ?? null,
  });

  return fetchPopulatedArticle(created._id);
}

/**
 * Updates a Knowledge article's content, space, hierarchy, pin status, or linked ERP records.
 */
export async function updateArticle(
  id: string,
  input: UpdateArticleInput,
  actorId: string
): Promise<KnowledgeArticleDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid article ID", 400);
  }

  const existing = await KnowledgeArticleModel.findById(id);
  if (!existing) {
    throw new ServiceError("Knowledge article not found", 404);
  }

  if (input.parentArticleId !== undefined) {
    if (input.parentArticleId === null) {
      existing.parentArticleId = null;
    } else {
      await ensureNoCycle(id, input.parentArticleId);
      existing.parentArticleId = new mongoose.Types.ObjectId(
        input.parentArticleId
      );
    }
  }

  if (input.linkedProjectId !== undefined) {
    if (input.linkedProjectId === null) {
      existing.linkedProjectId = null;
    } else {
      const prj = await ProjectModel.findById(input.linkedProjectId)
        .select("_id")
        .lean();
      if (!prj) {
        throw new ServiceError("Linked project not found", 404);
      }
      existing.linkedProjectId = new mongoose.Types.ObjectId(
        input.linkedProjectId
      );
    }
  }

  if (input.linkedDocumentId !== undefined) {
    if (input.linkedDocumentId === null) {
      existing.linkedDocumentId = null;
    } else {
      const doc = await ErpDocumentModel.findById(input.linkedDocumentId)
        .select("_id")
        .lean();
      if (!doc) {
        throw new ServiceError("Linked document not found", 404);
      }
      existing.linkedDocumentId = new mongoose.Types.ObjectId(
        input.linkedDocumentId
      );
    }
  }

  if (input.title !== undefined) existing.title = input.title;
  if (input.space !== undefined) existing.space = input.space;
  if (input.status !== undefined) existing.status = input.status;
  if (input.contentMarkdown !== undefined) {
    existing.contentMarkdown = input.contentMarkdown;
  }
  if (input.tags !== undefined) existing.tags = normalizeTags(input.tags);
  if (input.isPinned !== undefined) existing.isPinned = input.isPinned;
  existing.lastEditedById = new mongoose.Types.ObjectId(actorId);

  await existing.save();
  return fetchPopulatedArticle(existing._id);
}

/**
 * Deletes an article and promotes any direct child articles to root level so nothing is orphaned.
 */
export async function deleteArticle(id: string): Promise<void> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid article ID", 400);
  }

  const deleted = await KnowledgeArticleModel.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new ServiceError("Knowledge article not found", 404);
  }

  await KnowledgeArticleModel.updateMany(
    { parentArticleId: id },
    { $set: { parentArticleId: deleted.parentArticleId ?? null } }
  );
}
