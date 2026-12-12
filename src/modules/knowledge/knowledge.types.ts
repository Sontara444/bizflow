export const KNOWLEDGE_SPACES = [
  "handbook",
  "operations",
  "sales",
  "engineering",
  "hr",
] as const;
export type KnowledgeSpace = (typeof KNOWLEDGE_SPACES)[number];

export const KNOWLEDGE_SPACE_LABELS: Record<KnowledgeSpace, string> = {
  handbook: "Company Handbook",
  operations: "Operations & SOPs",
  sales: "Sales & CRM Playbooks",
  engineering: "Engineering & IT",
  hr: "HR & Onboarding",
};

export const ARTICLE_STATUSES = ["draft", "published", "archived"] as const;
export type ArticleStatus = (typeof ARTICLE_STATUSES)[number];

export const ARTICLE_STATUS_LABELS: Record<ArticleStatus, string> = {
  draft: "Draft",
  published: "Published",
  archived: "Archived",
};

export interface KnowledgeArticleDTO {
  id: string;
  articleCode: string;
  title: string;
  space: KnowledgeSpace;
  status: ArticleStatus;
  parentArticleId: string | null;
  parentTitle: string | null;
  contentMarkdown: string;
  tags: string[];
  isPinned: boolean;
  authorId: string;
  authorName: string;
  lastEditedByName: string;
  linkedProjectId: string | null;
  linkedProjectCode: string | null;
  linkedDocumentId: string | null;
  linkedDocumentCode: string | null;
  createdAt: string;
  updatedAt: string;
}
