"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  ChevronRight,
  Edit3,
  FileText,
  FolderKanban,
  Link2,
  Pin,
  Plus,
  Search,
  Shield,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { ErpDocumentDTO } from "@/modules/documents/document.types";
import type { WorkspaceUser } from "@/modules/employees/employee.types";
import {
  ARTICLE_STATUS_LABELS,
  ARTICLE_STATUSES,
  KNOWLEDGE_SPACE_LABELS,
  KNOWLEDGE_SPACES,
  type ArticleStatus,
  type KnowledgeArticleDTO,
  type KnowledgeSpace,
} from "@/modules/knowledge/knowledge.types";
import type { ProjectDTO } from "@/modules/projects/project.types";

interface KnowledgeWorkspaceProps {
  currentUser: WorkspaceUser;
  initialArticles: KnowledgeArticleDTO[];
  projects: ProjectDTO[];
  documents: ErpDocumentDTO[];
}

const STATUS_BADGE_STYLES: Record<ArticleStatus, string> = {
  draft: "border-amber-200 bg-amber-50 text-amber-800",
  published: "border-emerald-200 bg-emerald-50 text-emerald-700",
  archived: "border-slate-200 bg-slate-100 text-slate-600",
};

const SHORT_DATE = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function formatDate(iso: string): string {
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime()) ? "-" : SHORT_DATE.format(dt);
}

function renderMarkdownBlocks(markdown: string) {
  const lines = markdown.split(/\r?\n/);
  return lines.map((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) {
      return <div key={index} className="h-2.5" />;
    }
    if (trimmed.startsWith("### ")) {
      return (
        <h3
          key={index}
          className="mt-4 text-base font-bold text-slate-900"
        >
          {trimmed.slice(4)}
        </h3>
      );
    }
    if (trimmed.startsWith("## ")) {
      return (
        <h2
          key={index}
          className="mt-5 border-b border-slate-100 pb-1 text-lg font-bold text-slate-900"
        >
          {trimmed.slice(3)}
        </h2>
      );
    }
    if (trimmed.startsWith("# ")) {
      return (
        <h1
          key={index}
          className="mt-4 text-xl font-bold text-slate-900"
        >
          {trimmed.slice(2)}
        </h1>
      );
    }
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      return (
        <div key={index} className="flex items-start gap-2 pl-2 text-slate-700">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#714B67]" />
          <p className="leading-relaxed">{trimmed.slice(2)}</p>
        </div>
      );
    }
    return (
      <p key={index} className="leading-relaxed text-slate-700">
        {line}
      </p>
    );
  });
}

export function KnowledgeWorkspace({
  currentUser,
  initialArticles,
  projects,
  documents,
}: KnowledgeWorkspaceProps) {
  const router = useRouter();
  const canEdit = !currentUser.isGuest;

  const [articles, setArticles] =
    useState<KnowledgeArticleDTO[]>(initialArticles);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialArticles[0]?.id ?? null
  );
  const [spaceFilter, setSpaceFilter] = useState<"all" | KnowledgeSpace>("all");
  const [search, setSearch] = useState("");

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingArticle, setEditingArticle] =
    useState<KnowledgeArticleDTO | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formSpace, setFormSpace] = useState<KnowledgeSpace>("operations");
  const [formStatus, setFormStatus] = useState<ArticleStatus>("published");
  const [formParentId, setFormParentId] = useState("");
  const [formTagsInput, setFormTagsInput] = useState("");
  const [formPinned, setFormPinned] = useState(false);
  const [formProjectId, setFormProjectId] = useState("");
  const [formDocumentId, setFormDocumentId] = useState("");
  const [formContent, setFormContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);

  const selectedArticle = useMemo(
    () => articles.find((a) => a.id === selectedId) ?? articles[0] ?? null,
    [articles, selectedId]
  );

  const kpis = useMemo(() => {
    let published = 0;
    let pinned = 0;
    let linked = 0;
    for (const a of articles) {
      if (a.status === "published") published += 1;
      if (a.isPinned) pinned += 1;
      if (a.linkedProjectId || a.linkedDocumentId) linked += 1;
    }
    return {
      total: articles.length,
      published,
      pinned,
      linked,
    };
  }, [articles]);

  const filteredArticles = useMemo(() => {
    const query = search.trim().toLowerCase();
    return articles.filter((a) => {
      if (spaceFilter !== "all" && a.space !== spaceFilter) return false;
      if (!query) return true;
      return (
        a.articleCode.toLowerCase().includes(query) ||
        a.title.toLowerCase().includes(query) ||
        a.contentMarkdown.toLowerCase().includes(query) ||
        a.tags.some((t) => t.toLowerCase().includes(query))
      );
    });
  }, [articles, spaceFilter, search]);

  const treeEntries = useMemo(() => {
    const visibleIds = new Set(filteredArticles.map((a) => a.id));
    const childrenByParent = new Map<string, KnowledgeArticleDTO[]>();
    const roots: KnowledgeArticleDTO[] = [];

    for (const a of filteredArticles) {
      if (a.parentArticleId && visibleIds.has(a.parentArticleId)) {
        const list = childrenByParent.get(a.parentArticleId) ?? [];
        list.push(a);
        childrenByParent.set(a.parentArticleId, list);
      } else {
        roots.push(a);
      }
    }

    const flattened: Array<{ article: KnowledgeArticleDTO; depth: number }> =
      [];
    const visited = new Set<string>();

    function walk(node: KnowledgeArticleDTO, depth: number) {
      if (visited.has(node.id)) return;
      visited.add(node.id);
      flattened.push({ article: node, depth });
      const kids = childrenByParent.get(node.id) ?? [];
      for (const kid of kids) {
        walk(kid, Math.min(depth + 1, 3));
      }
    }

    for (const r of roots) {
      walk(r, 0);
    }

    return flattened;
  }, [filteredArticles]);

  const childArticles = useMemo(() => {
    if (!selectedArticle) return [];
    return articles.filter((a) => a.parentArticleId === selectedArticle.id);
  }, [articles, selectedArticle]);

  function openCreateModal(presetParentId = "", presetSpace?: KnowledgeSpace) {
    if (!canEdit) {
      toast.error("Please sign in to create wiki articles.");
      return;
    }
    setEditingArticle(null);
    setFormTitle("");
    setFormSpace(
      presetSpace ?? (spaceFilter !== "all" ? spaceFilter : "operations")
    );
    setFormStatus("published");
    setFormParentId(presetParentId);
    setFormTagsInput("");
    setFormPinned(false);
    setFormProjectId("");
    setFormDocumentId("");
    setFormContent(
      "## Overview\nSummarize the purpose and scope of this playbook.\n\n## Key Steps\n- Step 1: \n- Step 2: \n"
    );
    setModalOpen(true);
  }

  function openEditModal(article: KnowledgeArticleDTO) {
    if (!canEdit) {
      toast.error("Please sign in to edit wiki articles.");
      return;
    }
    setEditingArticle(article);
    setFormTitle(article.title);
    setFormSpace(article.space);
    setFormStatus(article.status);
    setFormParentId(article.parentArticleId ?? "");
    setFormTagsInput(article.tags.join(", "));
    setFormPinned(article.isPinned);
    setFormProjectId(article.linkedProjectId ?? "");
    setFormDocumentId(article.linkedDocumentId ?? "");
    setFormContent(article.contentMarkdown);
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canEdit) return;

    const tags = formTagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 10);

    setSubmitting(true);
    try {
      if (editingArticle) {
        const res = await fetch(`/api/knowledge/${editingArticle.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: formTitle.trim(),
            space: formSpace,
            status: formStatus,
            parentArticleId: formParentId || null,
            contentMarkdown: formContent,
            tags,
            isPinned: formPinned,
            linkedProjectId: formProjectId || null,
            linkedDocumentId: formDocumentId || null,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to update article");
        }
        setArticles((prev) =>
          prev.map((a) => (a.id === editingArticle.id ? data.article : a))
        );
        setSelectedId(data.article.id);
        toast.success(`Updated ${data.article.articleCode}`);
      } else {
        const res = await fetch("/api/knowledge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: formTitle.trim(),
            space: formSpace,
            status: formStatus,
            parentArticleId: formParentId || null,
            contentMarkdown: formContent,
            tags,
            isPinned: formPinned,
            linkedProjectId: formProjectId || null,
            linkedDocumentId: formDocumentId || null,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to create article");
        }
        setArticles((prev) => [data.article, ...prev]);
        setSelectedId(data.article.id);
        toast.success(`Created ${data.article.articleCode}`);
      }

      setModalOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save knowledge article"
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTogglePin(article: KnowledgeArticleDTO) {
    if (!canEdit) return;
    setActionId(article.id);
    try {
      const res = await fetch(`/api/knowledge/${article.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPinned: !article.isPinned }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to toggle pin");
      }
      setArticles((prev) =>
        prev.map((a) => (a.id === article.id ? data.article : a))
      );
      toast.success(
        data.article.isPinned ? "Pinned to favorites" : "Unpinned article"
      );
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not update pin state"
      );
    } finally {
      setActionId(null);
    }
  }

  async function handleDelete(article: KnowledgeArticleDTO) {
    if (!canEdit) return;
    setActionId(article.id);
    try {
      const res = await fetch(`/api/knowledge/${article.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete article");
      }
      setArticles((prev) => {
        const next = prev
          .filter((a) => a.id !== article.id)
          .map((a) =>
            a.parentArticleId === article.id
              ? {
                  ...a,
                  parentArticleId: article.parentArticleId,
                  parentTitle: article.parentTitle,
                }
              : a
          );
        if (selectedId === article.id) {
          setSelectedId(next[0]?.id ?? null);
        }
        return next;
      });
      toast.success(`Deleted ${article.articleCode}`);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not delete article"
      );
    } finally {
      setActionId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="bf-icon-badge flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#714B67]">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Knowledge
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Central company wiki, nested SOPs, and playbooks connected to Projects &amp; Documents.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openCreateModal()}
          disabled={!canEdit}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#714B67] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#5E3D55] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          <span>New Article</span>
        </button>
      </div>

      {/* Guest Preview Notice */}
      {currentUser.isGuest && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#714B67]/25 bg-[#F5EFF3]/70 px-4 py-3 text-sm text-slate-700 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Shield className="h-4 w-4 shrink-0 text-[#714B67]" />
            <span>
              Browsing Knowledge in <strong>Guest Preview</strong> mode. Sign in to author, edit, or organize wiki articles.
            </span>
          </div>
          <Link
            href="/login"
            className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[#714B67] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#5E3D55]"
          >
            Sign In
          </Link>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Articles</span>
            <BookOpen className="h-4 w-4 text-[#714B67]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.total}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Across 5 team spaces</p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Published SOPs</span>
            <FileText className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.published}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Live for team reference</p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pinned Favorites</span>
            <Pin className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.pinned}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Quick-access playbooks</p>
        </div>

        <div className="bf-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>ERP-Linked Guides</span>
            <Link2 className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.linked}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Connected to Projects or Vault
          </p>
        </div>
      </div>

      {/* Split-Pane Knowledge Tree + Reader */}
      <div className="grid gap-5 lg:grid-cols-[290px_1fr]">
        {/* Left Navigation Tree */}
        <aside className="bf-card h-fit rounded-2xl p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search wiki articles..."
              className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-9 text-sm text-slate-800 outline-none focus:border-[#714B67]"
            />
          </div>

          <div className="mt-3">
            <label className="mb-1 block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Space Filter
            </label>
            <select
              value={spaceFilter}
              onChange={(e) =>
                setSpaceFilter(e.target.value as "all" | KnowledgeSpace)
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#714B67]"
            >
              <option value="all">All Knowledge Spaces</option>
              {KNOWLEDGE_SPACES.map((sp) => (
                <option key={sp} value={sp}>
                  {KNOWLEDGE_SPACE_LABELS[sp]}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Article Hierarchy ({treeEntries.length})
              </span>
            </div>

            {treeEntries.length === 0 ? (
              <p className="rounded-lg bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">
                No articles yet. Click <strong>New Article</strong> to write your first SOP.
              </p>
            ) : (
              <div className="max-h-[480px] space-y-1 overflow-y-auto pr-0.5">
                {treeEntries.map(({ article, depth }) => {
                  const isActive = selectedArticle?.id === article.id;
                  return (
                    <button
                      key={article.id}
                      type="button"
                      onClick={() => setSelectedId(article.id)}
                      style={{ paddingLeft: `${10 + depth * 14}px` }}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg py-2 pr-2.5 text-left text-xs transition-colors ${
                        isActive
                          ? "bg-[#F5EFF3] font-semibold text-[#714B67]"
                          : "text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-1.5">
                        {depth > 0 && (
                          <ChevronRight className="h-3 w-3 shrink-0 text-slate-400" />
                        )}
                        <span className="truncate">{article.title}</span>
                      </div>
                      {article.isPinned && (
                        <Pin className="h-3 w-3 shrink-0 text-amber-500" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        {/* Article Reader Pane */}
        <article className="bf-card rounded-2xl p-5 sm:p-7">
          {!selectedArticle ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="bf-icon-badge flex h-12 w-12 items-center justify-center rounded-xl text-[#714B67]">
                <BookOpen className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-slate-900">
                Your Knowledge Base is Ready
              </h2>
              <p className="mt-1 max-w-md text-sm text-slate-500">
                Create structured company handbooks, operational SOPs, and nested sub-articles linked directly to BizFlow Projects and Documents.
              </p>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => openCreateModal()}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#714B67] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5E3D55]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Write First Article</span>
                </button>
              )}
            </div>
          ) : (
            <div>
              {/* Breadcrumb & Toolbar */}
              <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-[#714B67]">
                      {selectedArticle.articleCode}
                    </span>
                    <span>&middot;</span>
                    <span>{KNOWLEDGE_SPACE_LABELS[selectedArticle.space]}</span>
                    {selectedArticle.parentArticleId &&
                      selectedArticle.parentTitle && (
                        <>
                          <span>&rsaquo;</span>
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedId(selectedArticle.parentArticleId)
                            }
                            className="font-medium text-[#714B67] hover:underline"
                          >
                            {selectedArticle.parentTitle}
                          </button>
                        </>
                      )}
                  </div>

                  <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
                    {selectedArticle.title}
                  </h2>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-medium ${
                        STATUS_BADGE_STYLES[selectedArticle.status]
                      }`}
                    >
                      {ARTICLE_STATUS_LABELS[selectedArticle.status]}
                    </span>
                    <span>Author: {selectedArticle.authorName}</span>
                    <span>&middot;</span>
                    <span>Updated {formatDate(selectedArticle.updatedAt)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {canEdit && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          openCreateModal(
                            selectedArticle.id,
                            selectedArticle.space
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#714B67]/30 hover:text-[#714B67]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Sub-Article</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleTogglePin(selectedArticle)}
                        disabled={actionId === selectedArticle.id}
                        title={
                          selectedArticle.isPinned ? "Unpin article" : "Pin article"
                        }
                        className={`rounded-lg border p-1.5 transition-colors ${
                          selectedArticle.isPinned
                            ? "border-amber-200 bg-amber-50 text-amber-600"
                            : "border-slate-200 bg-white text-slate-500 hover:text-[#714B67]"
                        }`}
                      >
                        <Pin className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditModal(selectedArticle)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#714B67] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#5E3D55]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(selectedArticle)}
                        disabled={actionId === selectedArticle.id}
                        title="Delete article"
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Linked ERP Chips & Tags */}
              {(selectedArticle.linkedProjectCode ||
                selectedArticle.linkedDocumentCode ||
                selectedArticle.tags.length > 0) && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {selectedArticle.linkedProjectCode && (
                    <Link
                      href="/projects"
                      className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                    >
                      <FolderKanban className="h-3.5 w-3.5" />
                      <span>Project: {selectedArticle.linkedProjectCode}</span>
                    </Link>
                  )}

                  {selectedArticle.linkedDocumentCode && (
                    <Link
                      href="/documents"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#714B67]/25 bg-[#F5EFF3] px-2.5 py-1 text-xs font-semibold text-[#714B67]"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>Document: {selectedArticle.linkedDocumentCode}</span>
                    </Link>
                  )}

                  {selectedArticle.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600"
                    >
                      <Tag className="h-3 w-3" />
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Markdown Body */}
              <div className="mt-6 text-sm">
                {selectedArticle.contentMarkdown.trim() ? (
                  renderMarkdownBlocks(selectedArticle.contentMarkdown)
                ) : (
                  <p className="italic text-slate-400">
                    This article has no body content yet.
                  </p>
                )}
              </div>

              {/* Child Sub-Articles */}
              {childArticles.length > 0 && (
                <div className="mt-8 border-t border-slate-100 pt-5">
                  <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                    Sub-Articles ({childArticles.length})
                  </h3>
                  <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                    {childArticles.map((child) => (
                      <button
                        key={child.id}
                        type="button"
                        onClick={() => setSelectedId(child.id)}
                        className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-left transition-colors hover:border-[#714B67]/35 hover:bg-white"
                      >
                        <div className="min-w-0">
                          <p className="font-mono text-[11px] font-semibold text-[#714B67]">
                            {child.articleCode}
                          </p>
                          <p className="truncate text-sm font-medium text-slate-800">
                            {child.title}
                          </p>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </article>
      </div>

      {/* Create / Edit Article Modal */}
      {modalOpen && (
        <div
          className="bf-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kb-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2
                id="kb-modal-title"
                className="text-lg font-bold text-slate-900"
              >
                {editingArticle
                  ? `Edit ${editingArticle.articleCode}`
                  : "Create Knowledge Article"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Article Title *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={180}
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g., Month-End Accounting Close Checklist"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Space
                  </label>
                  <select
                    value={formSpace}
                    onChange={(e) =>
                      setFormSpace(e.target.value as KnowledgeSpace)
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    {KNOWLEDGE_SPACES.map((sp) => (
                      <option key={sp} value={sp}>
                        {KNOWLEDGE_SPACE_LABELS[sp]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Status
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) =>
                      setFormStatus(e.target.value as ArticleStatus)
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    {ARTICLE_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {ARTICLE_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Parent Article
                  </label>
                  <select
                    value={formParentId}
                    onChange={(e) => setFormParentId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    <option value="">Top-Level Article</option>
                    {articles
                      .filter((a) => a.id !== editingArticle?.id)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.articleCode} - {a.title}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Link to Project (Optional)
                  </label>
                  <select
                    value={formProjectId}
                    onChange={(e) => setFormProjectId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    <option value="">None</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.projectCode} - {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Link to Vault Document (Optional)
                  </label>
                  <select
                    value={formDocumentId}
                    onChange={(e) => setFormDocumentId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    <option value="">None</option>
                    {documents.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.docCode} - {d.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tags (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={formTagsInput}
                    onChange={(e) => setFormTagsInput(e.target.value)}
                    placeholder="sop, onboarding, finance"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  />
                </div>

                <label className="inline-flex items-center gap-2 pb-2 text-sm font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={formPinned}
                    onChange={(e) => setFormPinned(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#714B67] focus:ring-[#714B67]"
                  />
                  <span>Pin to Favorites</span>
                </label>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Content (Supports `#`, `##`, `###`, `-` lists)
                </label>
                <textarea
                  rows={8}
                  maxLength={25000}
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs leading-relaxed text-slate-800 outline-none focus:border-[#714B67]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#714B67] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5E3D55] disabled:opacity-50"
                >
                  {submitting
                    ? "Saving..."
                    : editingArticle
                      ? "Save Article"
                      : "Publish Article"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
