"use client";

import {
  useMemo,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileText,
  FolderKanban,
  Hash,
  LifeBuoy,
  Lock,
  MessageSquare,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Send,
  Shield,
  Trash2,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  CHANNEL_TYPE_LABELS,
  CHANNEL_TYPES,
  type DiscussChannelDTO,
  type DiscussChannelType,
  type DiscussMessageDTO,
  type DiscussRefModule,
} from "@/modules/discuss/discuss.types";
import type { ErpDocumentDTO } from "@/modules/documents/document.types";
import type { EmployeeDTO, WorkspaceUser } from "@/modules/employees/employee.types";
import type { SupportTicketDTO } from "@/modules/helpdesk/helpdesk.types";
import type { ProjectDTO } from "@/modules/projects/project.types";

interface DiscussWorkspaceProps {
  currentUser: WorkspaceUser;
  initialChannels: DiscussChannelDTO[];
  initialActiveChannelId: string | null;
  initialMessages: DiscussMessageDTO[];
  employees: EmployeeDTO[];
  projects: ProjectDTO[];
  documents: ErpDocumentDTO[];
  tickets: SupportTicketDTO[];
}

const TIME_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

function formatTimestamp(iso: string): string {
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime()) ? "-" : TIME_FORMAT.format(dt);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

function getRefHref(mod: DiscussRefModule): string {
  if (mod === "project") return "/projects";
  if (mod === "document") return "/documents";
  if (mod === "ticket") return "/helpdesk";
  return "/discuss";
}

export function DiscussWorkspace({
  currentUser,
  initialChannels,
  initialActiveChannelId,
  initialMessages,
  employees,
  projects,
  documents,
  tickets,
}: DiscussWorkspaceProps) {
  const router = useRouter();
  const canEdit = !currentUser.isGuest;

  const [channels, setChannels] =
    useState<DiscussChannelDTO[]>(initialChannels);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(
    initialActiveChannelId
  );
  const [messages, setMessages] =
    useState<DiscussMessageDTO[]>(initialMessages);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [channelSearch, setChannelSearch] = useState("");
  const [pinnedOnly, setPinnedOnly] = useState(false);

  // Composer state
  const [draftBody, setDraftBody] = useState("");
  const [refModule, setRefModule] = useState<DiscussRefModule>("none");
  const [selectedRefKey, setSelectedRefKey] = useState("");
  const [sending, setSending] = useState(false);

  // New Channel / DM modal
  const [modalOpen, setModalOpen] = useState(false);
  const [formName, setFormName] = useState("");
  const [formType, setFormType] = useState<DiscussChannelType>("public");
  const [formTopic, setFormTopic] = useState("");
  const [formProjectId, setFormProjectId] = useState("");
  const [formDmEmployeeId, setFormDmEmployeeId] = useState("");
  const [creatingChannel, setCreatingChannel] = useState(false);

  const activeChannel = useMemo(
    () => channels.find((c) => c.id === activeChannelId) ?? channels[0] ?? null,
    [channels, activeChannelId]
  );

  const filteredChannels = useMemo(() => {
    const query = channelSearch.trim().toLowerCase();
    if (!query) return channels;
    return channels.filter(
      (c) =>
        c.name.toLowerCase().includes(query) ||
        c.topic.toLowerCase().includes(query)
    );
  }, [channels, channelSearch]);

  const publicChannels = useMemo(
    () => filteredChannels.filter((c) => c.channelType === "public"),
    [filteredChannels]
  );
  const privateChannels = useMemo(
    () => filteredChannels.filter((c) => c.channelType === "private"),
    [filteredChannels]
  );
  const directChannels = useMemo(
    () => filteredChannels.filter((c) => c.channelType === "direct"),
    [filteredChannels]
  );

  const visibleMessages = useMemo(() => {
    if (!pinnedOnly) return messages;
    return messages.filter((m) => m.isPinned);
  }, [messages, pinnedOnly]);

  const refOptions = useMemo(() => {
    if (refModule === "project") {
      return projects.map((p) => ({
        key: p.id,
        code: p.projectCode,
        label: p.name,
      }));
    }
    if (refModule === "document") {
      return documents.map((d) => ({
        key: d.id,
        code: d.docCode,
        label: d.title,
      }));
    }
    if (refModule === "ticket") {
      return tickets.map((t) => ({
        key: t.id,
        code: t.ticketNumber,
        label: t.subject,
      }));
    }
    return [];
  }, [refModule, projects, documents, tickets]);

  async function selectChannel(channelId: string) {
    setActiveChannelId(channelId);
    setPinnedOnly(false);
    setLoadingMessages(true);
    try {
      const res = await fetch(`/api/discuss/${channelId}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load messages");
      }
      setMessages(data.messages);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not load channel messages"
      );
    } finally {
      setLoadingMessages(false);
    }
  }

  function openCreateChannelModal(presetType: DiscussChannelType = "public") {
    if (!canEdit) {
      toast.error("Please sign in to create channels or direct messages.");
      return;
    }
    setFormType(presetType);
    setFormName("");
    setFormTopic("");
    setFormProjectId("");
    setFormDmEmployeeId(
      employees.find((e) => e.id !== currentUser.id)?.id ?? employees[0]?.id ?? ""
    );
    setModalOpen(true);
  }

  async function handleCreateChannel(e: FormEvent) {
    e.preventDefault();
    if (!canEdit) return;

    const dmEmp = employees.find((emp) => emp.id === formDmEmployeeId);
    const channelName =
      formType === "direct" && !formName.trim() && dmEmp
        ? dmEmp.name
        : formName.trim();

    if (!channelName || channelName.length < 2) {
      toast.error("Enter a valid channel or recipient name.");
      return;
    }

    setCreatingChannel(true);
    try {
      const res = await fetch("/api/discuss", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: channelName,
          channelType: formType,
          topic:
            formTopic.trim() ||
            (formType === "direct" && dmEmp
              ? `Direct chat with ${dmEmp.name} (${dmEmp.department})`
              : ""),
          linkedProjectId: formProjectId || null,
          memberIds:
            formType === "direct" && formDmEmployeeId ? [formDmEmployeeId] : [],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create channel");
      }
      setChannels((prev) => [data.channel, ...prev]);
      setActiveChannelId(data.channel.id);
      setMessages([]);
      setModalOpen(false);
      toast.success(`Created #${data.channel.name}`);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not create channel"
      );
    } finally {
      setCreatingChannel(false);
    }
  }

  async function handleSendMessage(e?: FormEvent) {
    e?.preventDefault();
    if (!canEdit || !activeChannel) return;

    const cleanBody = draftBody.trim();
    if (!cleanBody) return;

    const refItem = refOptions.find((item) => item.key === selectedRefKey);

    setSending(true);
    try {
      const res = await fetch(`/api/discuss/${activeChannel.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: cleanBody,
          refModule: refItem ? refModule : "none",
          refCode: refItem?.code ?? null,
          refLabel: refItem?.label ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to send message");
      }
      setMessages((prev) => [...prev, data.message]);
      setChannels((prev) =>
        prev.map((ch) =>
          ch.id === activeChannel.id
            ? {
                ...ch,
                messageCount: ch.messageCount + 1,
                lastMessageAt: data.message.createdAt,
              }
            : ch
        )
      );
      setDraftBody("");
      setRefModule("none");
      setSelectedRefKey("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send message");
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSendMessage();
    }
  }

  async function handleTogglePin(msg: DiscussMessageDTO) {
    if (!canEdit || !activeChannel) return;
    try {
      const res = await fetch(`/api/discuss/${activeChannel.id}/messages`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messageId: msg.id,
          isPinned: !msg.isPinned,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update pin");
      }
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? data.message : m))
      );
      toast.success(
        data.message.isPinned ? "Pinned message" : "Unpinned message"
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not pin message");
    }
  }

  async function handleDeleteMessage(msg: DiscussMessageDTO) {
    if (!canEdit || !activeChannel) return;
    try {
      const res = await fetch(
        `/api/discuss/${activeChannel.id}/messages?messageId=${msg.id}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete message");
      }
      setMessages((prev) => prev.filter((m) => m.id !== msg.id));
      setChannels((prev) =>
        prev.map((ch) =>
          ch.id === activeChannel.id
            ? { ...ch, messageCount: Math.max(0, ch.messageCount - 1) }
            : ch
        )
      );
      toast.success("Message removed");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not delete message"
      );
    }
  }

  async function handleDeleteChannel(channel: DiscussChannelDTO) {
    if (!canEdit) return;
    try {
      const res = await fetch(`/api/discuss/${channel.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete channel");
      }
      const remaining = channels.filter((c) => c.id !== channel.id);
      setChannels(remaining);
      const nextChannel = remaining[0] ?? null;
      if (nextChannel) {
        await selectChannel(nextChannel.id);
      } else {
        setActiveChannelId(null);
        setMessages([]);
      }
      toast.success(`Removed #${channel.name}`);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not delete channel"
      );
    }
  }

  function renderChannelGroup(
    title: string,
    items: DiscussChannelDTO[],
    type: DiscussChannelType
  ) {
    return (
      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between px-1">
          <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            {title}
          </span>
          {canEdit && (
            <button
              type="button"
              onClick={() => openCreateChannelModal(type)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-[#714B67]"
              title={`New ${CHANNEL_TYPE_LABELS[type]}`}
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        {items.length === 0 ? (
          <p className="px-2 py-1 text-xs text-slate-400">None yet</p>
        ) : (
          <div className="space-y-0.5">
            {items.map((ch) => {
              const active = activeChannel?.id === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => selectChannel(ch.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                    active
                      ? "bg-[#F5EFF3] font-semibold text-[#714B67]"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    {type === "public" && <Hash className="h-3.5 w-3.5 shrink-0" />}
                    {type === "private" && <Lock className="h-3.5 w-3.5 shrink-0" />}
                    {type === "direct" && <User className="h-3.5 w-3.5 shrink-0" />}
                    <span className="truncate">{ch.name}</span>
                  </div>
                  <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-500 shadow-2xs">
                    {ch.messageCount}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="bf-icon-badge flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#714B67]">
            <MessageSquare className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Discuss
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Team channels, direct messages, and cross-module ERP record threads.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openCreateChannelModal("direct")}
            disabled={!canEdit}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:border-[#714B67]/30 hover:text-[#714B67] disabled:opacity-50"
          >
            <User className="h-4 w-4" />
            <span>Direct Message</span>
          </button>

          <button
            type="button"
            onClick={() => openCreateChannelModal("public")}
            disabled={!canEdit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#714B67] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#5E3D55] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>New Channel</span>
          </button>
        </div>
      </div>

      {/* Guest Preview Notice */}
      {currentUser.isGuest && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#714B67]/25 bg-[#F5EFF3]/70 px-4 py-3 text-sm text-slate-700 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Shield className="h-4 w-4 shrink-0 text-[#714B67]" />
            <span>
              Viewing Discuss in <strong>Guest Preview</strong> mode. Sign in to create channels, message teammates, or link ERP records.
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

      {/* Discuss Two-Column Hub */}
      <div className="grid gap-5 lg:grid-cols-[270px_1fr]">
        {/* Channels Sidebar */}
        <aside className="bf-card h-fit rounded-2xl p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={channelSearch}
              onChange={(e) => setChannelSearch(e.target.value)}
              placeholder="Filter channels..."
              className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-9 text-sm text-slate-800 outline-none focus:border-[#714B67]"
            />
          </div>

          {renderChannelGroup("Channels", publicChannels, "public")}
          {renderChannelGroup("Private Groups", privateChannels, "private")}
          {renderChannelGroup("Direct Messages", directChannels, "direct")}
        </aside>

        {/* Active Conversation Feed */}
        <section className="bf-card flex min-h-[540px] flex-col justify-between rounded-2xl">
          {!activeChannel ? (
            <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
              <MessageSquare className="h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-700">
                Select or create a channel to start collaborating
              </p>
            </div>
          ) : (
            <>
              {/* Channel Header */}
              <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-base font-bold text-slate-900">
                      {activeChannel.channelType === "public" && (
                        <Hash className="h-4 w-4 text-[#714B67]" />
                      )}
                      {activeChannel.channelType === "private" && (
                        <Lock className="h-4 w-4 text-[#714B67]" />
                      )}
                      {activeChannel.channelType === "direct" && (
                        <User className="h-4 w-4 text-[#714B67]" />
                      )}
                      <span>{activeChannel.name}</span>
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {activeChannel.channelCode}
                    </span>
                    {activeChannel.linkedProjectCode && (
                      <Link
                        href="/projects"
                        className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 hover:bg-sky-100"
                      >
                        <FolderKanban className="h-3 w-3" />
                        <span>{activeChannel.linkedProjectCode}</span>
                      </Link>
                    )}
                  </div>
                  {activeChannel.topic && (
                    <p className="mt-0.5 text-xs text-slate-500">
                      {activeChannel.topic}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPinnedOnly((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      pinnedOnly
                        ? "border-amber-200 bg-amber-50 text-amber-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5" />
                    <span>Pinned</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => selectChannel(activeChannel.id)}
                    disabled={loadingMessages}
                    title="Refresh feed"
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 hover:text-[#714B67]"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${loadingMessages ? "animate-spin" : ""}`}
                    />
                  </button>

                  {canEdit && activeChannel.slug !== "general" && (
                    <button
                      type="button"
                      onClick={() => handleDeleteChannel(activeChannel)}
                      title="Delete channel"
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Message Feed */}
              <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-6">
                {loadingMessages ? (
                  <p className="py-10 text-center text-sm text-slate-400">
                    Loading messages...
                  </p>
                ) : visibleMessages.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center text-sm text-slate-500">
                    {pinnedOnly
                      ? "No pinned messages in this channel."
                      : `No messages in #${activeChannel.name} yet. Start the conversation below.`}
                  </div>
                ) : (
                  visibleMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`group rounded-xl border p-3.5 transition-colors ${
                        msg.isPinned
                          ? "border-amber-200 bg-amber-50/40"
                          : "border-slate-100 bg-slate-50/50 hover:bg-white"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#714B67] text-xs font-bold text-white">
                            {getInitials(msg.authorName)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900">
                                {msg.authorName}
                              </span>
                              <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                {msg.authorDepartment}
                              </span>
                              <span className="text-[11px] text-slate-400">
                                {formatTimestamp(msg.createdAt)}
                              </span>
                              {msg.isPinned && (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                  <Pin className="h-2.5 w-2.5" />
                                  Pinned
                                </span>
                              )}
                            </div>

                            <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                              {msg.body}
                            </p>

                            {msg.refModule !== "none" && msg.refCode && (
                              <Link
                                href={getRefHref(msg.refModule)}
                                className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-[#714B67]/25 bg-[#F5EFF3] px-2.5 py-1 text-xs font-semibold text-[#714B67] hover:bg-[#EDE0EA]"
                              >
                                {msg.refModule === "project" && (
                                  <FolderKanban className="h-3.5 w-3.5" />
                                )}
                                {msg.refModule === "document" && (
                                  <FileText className="h-3.5 w-3.5" />
                                )}
                                {msg.refModule === "ticket" && (
                                  <LifeBuoy className="h-3.5 w-3.5" />
                                )}
                                <span>
                                  {msg.refCode}
                                  {msg.refLabel ? ` · ${msg.refLabel}` : ""}
                                </span>
                              </Link>
                            )}
                          </div>
                        </div>

                        {canEdit && (
                          <div className="flex shrink-0 items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => handleTogglePin(msg)}
                              title={msg.isPinned ? "Unpin" : "Pin message"}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-amber-600"
                            >
                              <Pin className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMessage(msg)}
                              title="Delete message"
                              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Message Composer */}
              <form
                onSubmit={handleSendMessage}
                className="border-t border-slate-100 bg-slate-50/50 p-4 sm:px-6"
              >
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold text-slate-500">
                    Link ERP Record:
                  </span>
                  <select
                    value={refModule}
                    onChange={(e) => {
                      setRefModule(e.target.value as DiscussRefModule);
                      setSelectedRefKey("");
                    }}
                    disabled={!canEdit}
                    aria-label="Reference module"
                    className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 outline-none focus:border-[#714B67]"
                  >
                    <option value="none">None</option>
                    <option value="project">Project</option>
                    <option value="document">Vault Document</option>
                    <option value="ticket">Helpdesk Ticket</option>
                  </select>

                  {refModule !== "none" && (
                    <select
                      value={selectedRefKey}
                      onChange={(e) => setSelectedRefKey(e.target.value)}
                      disabled={!canEdit}
                      aria-label="Select ERP record"
                      className="max-w-xs rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 outline-none focus:border-[#714B67]"
                    >
                      <option value="">Choose record...</option>
                      {refOptions.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.code} - {opt.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="flex items-end gap-2">
                  <textarea
                    rows={2}
                    disabled={!canEdit || sending}
                    value={draftBody}
                    onChange={(e) => setDraftBody(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={
                      canEdit
                        ? `Message #${activeChannel.name}... (Press Enter to send)`
                        : "Sign in to post messages in this channel..."
                    }
                    className="flex-1 resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-[#714B67] disabled:bg-slate-100"
                  />
                  <button
                    type="submit"
                    disabled={!canEdit || sending || !draftBody.trim()}
                    className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#714B67] px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#5E3D55] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    <span className="hidden sm:inline">Send</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>

      {/* New Channel / DM Modal */}
      {modalOpen && (
        <div
          className="bf-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                Create Channel or Direct Message
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateChannel} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Channel Type
                </label>
                <select
                  value={formType}
                  onChange={(e) =>
                    setFormType(e.target.value as DiscussChannelType)
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                >
                  {CHANNEL_TYPES.map((ct) => (
                    <option key={ct} value={ct}>
                      {CHANNEL_TYPE_LABELS[ct]}
                    </option>
                  ))}
                </select>
              </div>

              {formType === "direct" ? (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Teammate
                  </label>
                  <select
                    value={formDmEmployeeId}
                    onChange={(e) => setFormDmEmployeeId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  >
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.department})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Channel Name *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g., finance-close, warehouse-alerts"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
                  />
                </div>
              )}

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
                  Topic / Purpose
                </label>
                <input
                  type="text"
                  maxLength={240}
                  value={formTopic}
                  onChange={(e) => setFormTopic(e.target.value)}
                  placeholder="Optional channel description"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#714B67]"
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
                  disabled={creatingChannel}
                  className="rounded-lg bg-[#714B67] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5E3D55] disabled:opacity-50"
                >
                  {creatingChannel ? "Creating..." : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
