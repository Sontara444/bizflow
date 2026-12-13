import mongoose from "mongoose";
import { formatDocumentNumber, getNextSequence } from "@/lib/counter";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { formatCurrency } from "@/lib/format";
import { VendorBillModel } from "@/modules/accounting/vendor-bill.model";
import {
  AiSessionModel,
  type AiMessageSubdocument,
} from "@/modules/ai/ai-session.model";
import type {
  AiExportActionInput,
  AskAiCopilotInput,
} from "@/modules/ai/ai.schema";
import type {
  AiCitationLink,
  AiFocusDomain,
  AiOperationalInsight,
  AiSessionDTO,
  ErpLiveSnapshot,
} from "@/modules/ai/ai.types";
import { getDashboardSummary } from "@/modules/dashboard/dashboard.service";
import {
  listChannels,
  postChannelMessage,
} from "@/modules/discuss/discuss.service";
import { LeaveRequestModel } from "@/modules/employees/leave-request.model";
import { SupportTicketModel } from "@/modules/helpdesk/ticket.model";
import { createArticle } from "@/modules/knowledge/knowledge.service";
import { ProjectModel } from "@/modules/projects/project.model";
import { SubscriptionModel } from "@/modules/subscriptions/subscription.model";

interface PopulatedEmployeeRef {
  _id: mongoose.Types.ObjectId;
  name: string;
}

function mapSession(doc: {
  _id: mongoose.Types.ObjectId;
  sessionCode: string;
  title: string;
  domain: AiFocusDomain;
  engineMode: "live_query" | "gemini_api";
  messages: AiMessageSubdocument[];
  ownerId: PopulatedEmployeeRef | null;
  createdAt: Date;
  updatedAt: Date;
}): AiSessionDTO {
  return {
    id: doc._id.toString(),
    sessionCode: doc.sessionCode,
    title: doc.title,
    domain: doc.domain,
    engineMode: doc.engineMode,
    messages: (doc.messages ?? []).map((m) => ({
      role: m.role,
      content: m.content,
      citedLinks: m.citedLinks ?? [],
      createdAt: new Date(m.createdAt).toISOString(),
    })),
    ownerName: doc.ownerId?.name ?? "Workspace Member",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

/**
 * Queries real-time cross-module metrics from MongoDB across Accounting,
 * Inventory, CRM, Subscriptions, Helpdesk, Projects, and HR Leaves.
 */
export async function buildErpLiveSnapshot(): Promise<ErpLiveSnapshot> {
  await connectToDatabase();
  const now = new Date();

  const [
    dashboard,
    postedBills,
    activeSubscriptions,
    openTickets,
    activeProjectsCount,
    pendingLeavesCount,
  ] = await Promise.all([
    getDashboardSummary(),
    VendorBillModel.find({ status: "posted" })
      .select("totalCents amountPaidCents dueDate")
      .lean(),
    SubscriptionModel.find({ status: "active" })
      .select("billingInterval totalCents")
      .lean(),
    SupportTicketModel.find({ stage: { $ne: "resolved" } })
      .select("slaDueAt priority")
      .lean(),
    ProjectModel.countDocuments({ status: "active" }),
    LeaveRequestModel.countDocuments({ status: "pending" }),
  ]);

  let unpaidBillsCents = 0;
  for (const bill of postedBills) {
    unpaidBillsCents += Math.max(0, bill.totalCents - bill.amountPaidCents);
  }

  let mrrCents = 0;
  for (const sub of activeSubscriptions) {
    if (sub.billingInterval === "monthly") {
      mrrCents += sub.totalCents;
    } else if (sub.billingInterval === "quarterly") {
      mrrCents += Math.round(sub.totalCents / 3);
    } else {
      mrrCents += Math.round(sub.totalCents / 12);
    }
  }

  const slaBreachedTicketsCount = openTickets.filter(
    (t) => t.slaDueAt && new Date(t.slaDueAt) < now
  ).length;

  const insights: AiOperationalInsight[] = [];

  if (dashboard.kpis.overdueInvoicesCount > 0) {
    insights.push({
      id: "overdue-invoices",
      severity: "critical",
      domain: "finance",
      title: `${dashboard.kpis.overdueInvoicesCount} overdue customer invoice(s)`,
      detail: `Outstanding customer receivables stand at ${formatCurrency(dashboard.kpis.outstandingReceivablesCents)}. Send payment reminders in Invoicing.`,
      href: "/invoices",
      ctaLabel: "Review Invoices",
    });
  }

  if (dashboard.kpis.lowStockCount > 0) {
    const sampleNames = dashboard.lowStockProducts
      .slice(0, 2)
      .map((p) => p.sku)
      .join(", ");
    insights.push({
      id: "low-stock",
      severity: "warning",
      domain: "inventory",
      title: `${dashboard.kpis.lowStockCount} SKU(s) at or below reorder threshold`,
      detail: `Products needing replenishment (${sampleNames || "see inventory"}). Create a Purchase Order or restock movement.`,
      href: "/purchase",
      ctaLabel: "Create PO",
    });
  }

  if (slaBreachedTicketsCount > 0) {
    insights.push({
      id: "sla-breach",
      severity: "critical",
      domain: "services",
      title: `${slaBreachedTicketsCount} Helpdesk ticket(s) past SLA due date`,
      detail: `Out of ${openTickets.length} open support tickets, ${slaBreachedTicketsCount} exceeded SLA and need immediate triage.`,
      href: "/helpdesk",
      ctaLabel: "Open Helpdesk",
    });
  }

  if (unpaidBillsCents > 0) {
    insights.push({
      id: "unpaid-bills",
      severity: "info",
      domain: "finance",
      title: `${postedBills.length} open vendor bill(s) totaling ${formatCurrency(unpaidBillsCents)}`,
      detail: `Verify vendor bill schedules and settle payables in Accounting to keep bank reconciliation current.`,
      href: "/accounting",
      ctaLabel: "Open Accounting",
    });
  }

  if (pendingLeavesCount > 0) {
    insights.push({
      id: "pending-leaves",
      severity: "info",
      domain: "hr",
      title: `${pendingLeavesCount} pending HR Time-Off request(s)`,
      detail: `Approve or decline employee leave requests so Planning shift conflict detection updates automatically.`,
      href: "/employees",
      ctaLabel: "Review Leaves",
    });
  }

  if (insights.length === 0) {
    insights.push({
      id: "all-healthy",
      severity: "info",
      domain: "executive",
      title: "Operations healthy with zero critical backlogs",
      detail: `All monitored invoices, inventory thresholds, and support SLAs are currently within target parameters.`,
      href: "/dashboard",
      ctaLabel: "View Dashboard",
    });
  }

  return {
    generatedAt: now.toISOString(),
    collectedRevenueCents: dashboard.kpis.collectedRevenueCents,
    outstandingReceivablesCents: dashboard.kpis.outstandingReceivablesCents,
    overdueInvoicesCount: dashboard.kpis.overdueInvoicesCount,
    unpaidBillsCents,
    unpaidBillsCount: postedBills.length,
    openPipelineValueCents: dashboard.kpis.openPipelineValueCents,
    openDealsCount: dashboard.kpis.openDealsCount,
    activeCustomersCount: dashboard.kpis.totalCustomersCount,
    activeProductsCount: dashboard.kpis.activeProductsCount,
    lowStockCount: dashboard.kpis.lowStockCount,
    lowStockSkus: dashboard.lowStockProducts.slice(0, 5).map((p) => ({
      sku: p.sku,
      name: p.name,
      qtyAvailable: p.qtyAvailable,
      reorderLevel: p.reorderLevel,
    })),
    activeSubscriptionsCount: activeSubscriptions.length,
    mrrCents,
    openTicketsCount: openTickets.length,
    slaBreachedTicketsCount,
    activeProjectsCount,
    pendingLeavesCount,
    insights,
  };
}

function classifyPromptDomain(prompt: string, explicit?: AiFocusDomain): AiFocusDomain {
  if (explicit) return explicit;
  const q = prompt.toLowerCase();
  if (/invoice|bill|cash|revenue|profit|pay|receiv|account/.test(q)) {
    return "finance";
  }
  if (/stock|inventory|sku|reorder|warehouse|product|purchas|bom/.test(q)) {
    return "inventory";
  }
  if (/lead|deal|crm|customer|pipeline|subscription|mrr|campaign|market/.test(q)) {
    return "crm_sales";
  }
  if (/ticket|helpdesk|sla|project|task|timesheet|plan|shift/.test(q)) {
    return "services";
  }
  if (/leave|hr|employee|time off|staff/.test(q)) {
    return "hr";
  }
  return "executive";
}

function synthesizeGroundedResponse(
  prompt: string,
  domain: AiFocusDomain,
  snap: ErpLiveSnapshot
): { content: string; citedLinks: AiCitationLink[] } {
  if (domain === "finance") {
    const lines = [
      `### Finance & Cashflow Live Briefing`,
      `- **Collected Revenue:** ${formatCurrency(snap.collectedRevenueCents)}`,
      `- **Outstanding Customer Receivables:** ${formatCurrency(snap.outstandingReceivablesCents)} (${snap.overdueInvoicesCount} overdue invoice(s))`,
      `- **Unpaid Vendor Payables:** ${formatCurrency(snap.unpaidBillsCents)} across ${snap.unpaidBillsCount} posted vendor bill(s)`,
      `- **Recurring MRR Baseline:** ${formatCurrency(snap.mrrCents)}/mo across ${snap.activeSubscriptionsCount} active subscriptions`,
      "",
      snap.overdueInvoicesCount > 0
        ? `**Recommended Next Step:** Prioritize following up on your ${snap.overdueInvoicesCount} overdue customer invoice(s) before settling non-urgent vendor bills.`
        : `**Recommended Next Step:** Receivables are clean with zero overdue invoices. Reconcile your latest Bank & Cash journal statements in Accounting.`,
    ];
    return {
      content: lines.join("\n"),
      citedLinks: [
        { label: "Customer Invoices", href: "/invoices" },
        { label: "Accounting & Bills", href: "/accounting" },
        { label: "Subscriptions MRR", href: "/subscriptions" },
      ],
    };
  }

  if (domain === "inventory") {
    const skuLines =
      snap.lowStockSkus.length > 0
        ? snap.lowStockSkus.map(
            (s) =>
              `  - \`${s.sku}\` (${s.name}): **${s.qtyAvailable} avail** (reorder level: ${s.reorderLevel})`
          )
        : ["  - All active SKUs are currently stocked above reorder thresholds."];

    const lines = [
      `### Inventory & Procurement Analysis`,
      `- **Active Catalog SKUs:** ${snap.activeProductsCount}`,
      `- **Low-Stock Alert Count:** ${snap.lowStockCount} item(s)`,
      ...skuLines,
      "",
      snap.lowStockCount > 0
        ? `**Recommended Next Step:** Issue a Purchase Order for the ${snap.lowStockCount} low-stock SKU(s) or run an internal Manufacturing Order if component stock is available.`
        : `**Recommended Next Step:** No urgent reorders required right now.`,
    ];
    return {
      content: lines.join("\n"),
      citedLinks: [
        { label: "Inventory Stock Levels", href: "/inventory" },
        { label: "Create Purchase Order", href: "/purchase" },
        { label: "Manufacturing BOMs", href: "/manufacturing" },
      ],
    };
  }

  if (domain === "crm_sales") {
    const lines = [
      `### CRM Pipeline, Sales & Subscriptions Brief`,
      `- **Open CRM Deals:** ${snap.openDealsCount} active opportunities totaling ${formatCurrency(snap.openPipelineValueCents)}`,
      `- **Active Customers:** ${snap.activeCustomersCount} accounts`,
      `- **Active Subscriptions MRR:** ${formatCurrency(snap.mrrCents)}/mo (${formatCurrency(snap.mrrCents * 12)}/yr ARR)`,
      "",
      `**Recommended Next Step:** Target qualified CRM leads with an Email Marketing campaign linking to your live Storefront (/shop) and convert won deals directly into Sales Quotations.`,
    ];
    return {
      content: lines.join("\n"),
      citedLinks: [
        { label: "CRM Pipeline", href: "/crm" },
        { label: "Sales Quotations", href: "/sales" },
        { label: "Email Marketing", href: "/marketing" },
      ],
    };
  }

  if (domain === "services") {
    const lines = [
      `### Services, Support SLA & Project Delivery`,
      `- **Active Projects:** ${snap.activeProjectsCount} in delivery`,
      `- **Open Helpdesk Tickets:** ${snap.openTicketsCount} (${snap.slaBreachedTicketsCount} SLA overdue)`,
      "",
      snap.slaBreachedTicketsCount > 0
        ? `**Recommended Next Step:** Assign the ${snap.slaBreachedTicketsCount} SLA-breached ticket(s) immediately and verify sprint hours logged in Timesheets.`
        : `**Recommended Next Step:** Support SLAs are on track. Review weekly team allocations in Planning and logged hours in Timesheets.`,
    ];
    return {
      content: lines.join("\n"),
      citedLinks: [
        { label: "Helpdesk Queue", href: "/helpdesk" },
        { label: "Projects Board", href: "/projects" },
        { label: "Timesheets", href: "/timesheets" },
        { label: "Planning Grid", href: "/planning" },
      ],
    };
  }

  if (domain === "hr") {
    const lines = [
      `### HR & Workforce Availability Summary`,
      `- **Pending Time-Off Requests:** ${snap.pendingLeavesCount}`,
      `- **Active Projects Requiring Coverage:** ${snap.activeProjectsCount}`,
      "",
      snap.pendingLeavesCount > 0
        ? `**Recommended Next Step:** Review the ${snap.pendingLeavesCount} pending HR leave request(s) so shift conflict flags in Planning stay accurate.`
        : `**Recommended Next Step:** Zero pending leave approvals. Check weekly team coverage in Planning.`,
    ];
    return {
      content: lines.join("\n"),
      citedLinks: [
        { label: "HR & Employees", href: "/employees" },
        { label: "Shift Planning", href: "/planning" },
      ],
    };
  }

  // Executive briefing across entire BizFlow ERP
  const lines = [
    `### Executive ERP Health Briefing`,
    `Prompt analyzed: *"${prompt}"*`,
    "",
    `- **Cash & Billing:** ${formatCurrency(snap.collectedRevenueCents)} collected · ${formatCurrency(snap.outstandingReceivablesCents)} receivables (${snap.overdueInvoicesCount} overdue) · ${formatCurrency(snap.unpaidBillsCents)} bills due`,
    `- **Sales & Growth:** ${snap.openDealsCount} open CRM deals (${formatCurrency(snap.openPipelineValueCents)}) · ${formatCurrency(snap.mrrCents)}/mo MRR across ${snap.activeSubscriptionsCount} subscriptions`,
    `- **Operations:** ${snap.activeProductsCount} SKUs (${snap.lowStockCount} low-stock) · ${snap.activeProjectsCount} active projects · ${snap.openTicketsCount} open tickets (${snap.slaBreachedTicketsCount} SLA overdue)`,
    "",
    `**Top Priority Action:** ${snap.insights[0]?.title ?? "Workspace operating smoothly"} — ${snap.insights[0]?.detail ?? ""}`,
  ];
  return {
    content: lines.join("\n"),
    citedLinks: [
      { label: "Executive Dashboard", href: "/dashboard" },
      { label: "Accounting", href: "/accounting" },
      { label: "Inventory", href: "/inventory" },
      { label: "CRM Pipeline", href: "/crm" },
    ],
  };
}

async function maybeEnhanceWithGemini(
  prompt: string,
  snap: ErpLiveSnapshot,
  fallbackText: string
): Promise<{ text: string; usedGemini: boolean }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return { text: fallbackText, usedGemini: false };
  }

  try {
    const compactContext = JSON.stringify({
      collectedRevenue: formatCurrency(snap.collectedRevenueCents),
      outstandingReceivables: formatCurrency(snap.outstandingReceivablesCents),
      overdueInvoicesCount: snap.overdueInvoicesCount,
      unpaidBills: formatCurrency(snap.unpaidBillsCents),
      openDealsCount: snap.openDealsCount,
      openPipelineValue: formatCurrency(snap.openPipelineValueCents),
      mrr: formatCurrency(snap.mrrCents),
      lowStockCount: snap.lowStockCount,
      lowStockSkus: snap.lowStockSkus,
      openTicketsCount: snap.openTicketsCount,
      slaBreachedTicketsCount: snap.slaBreachedTicketsCount,
      activeProjectsCount: snap.activeProjectsCount,
      pendingLeavesCount: snap.pendingLeavesCount,
    });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `You are BizFlow ERP Copilot. Answer concisely in markdown bullets using ONLY these live MongoDB figures (never invent numbers):\n${compactContext}\n\nQuestion: ${prompt}`,
                },
              ],
            },
          ],
        }),
      }
    );
    clearTimeout(timer);

    if (!res.ok) {
      return { text: fallbackText, usedGemini: false };
    }
    const json = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) {
      return { text: fallbackText, usedGemini: false };
    }
    return { text, usedGemini: true };
  } catch {
    return { text: fallbackText, usedGemini: false };
  }
}

/**
 * Loads live operational snapshot and saved AI Copilot conversation sessions.
 */
export async function getAiWorkspaceData(): Promise<{
  snapshot: ErpLiveSnapshot;
  sessions: AiSessionDTO[];
  hasExternalLlm: boolean;
}> {
  await connectToDatabase();

  const [snapshot, sessionDocs] = await Promise.all([
    buildErpLiveSnapshot(),
    AiSessionModel.find()
      .populate("ownerId", "name")
      .sort({ updatedAt: -1 })
      .limit(25)
      .lean(),
  ]);

  return {
    snapshot,
    sessions: sessionDocs.map((doc) =>
      mapSession(doc as unknown as Parameters<typeof mapSession>[0])
    ),
    hasExternalLlm: Boolean(process.env.GEMINI_API_KEY?.trim()),
  };
}

/**
 * Processes an AI Copilot query against live MongoDB ERP state and persists both turns.
 */
export async function askAiCopilot(
  input: AskAiCopilotInput,
  actorId: string
): Promise<{ session: AiSessionDTO; snapshot: ErpLiveSnapshot }> {
  await connectToDatabase();

  const snapshot = await buildErpLiveSnapshot();
  const domain = classifyPromptDomain(input.prompt, input.domain);
  const grounded = synthesizeGroundedResponse(input.prompt, domain, snapshot);
  const enhanced = await maybeEnhanceWithGemini(
    input.prompt,
    snapshot,
    grounded.content
  );

  const now = new Date();
  const userTurn: AiMessageSubdocument = {
    role: "user",
    content: input.prompt,
    citedLinks: [],
    createdAt: now,
  };
  const assistantTurn: AiMessageSubdocument = {
    role: "assistant",
    content: enhanced.text,
    citedLinks: grounded.citedLinks,
    createdAt: new Date(now.getTime() + 1),
  };

  let sessionDoc;
  if (input.sessionId) {
    sessionDoc = await AiSessionModel.findById(input.sessionId);
    if (!sessionDoc) {
      throw new ServiceError("AI session not found", 404);
    }
    sessionDoc.domain = domain;
    sessionDoc.engineMode = enhanced.usedGemini ? "gemini_api" : "live_query";
    sessionDoc.messages.push(userTurn, assistantTurn);
    await sessionDoc.save();
  } else {
    const seq = await getNextSequence("ai_session");
    const sessionCode = formatDocumentNumber("AI", seq);
    const shortTitle =
      input.prompt.length > 52
        ? `${input.prompt.slice(0, 49)}...`
        : input.prompt;

    sessionDoc = await AiSessionModel.create({
      sessionCode,
      title: shortTitle,
      domain,
      engineMode: enhanced.usedGemini ? "gemini_api" : "live_query",
      messages: [userTurn, assistantTurn],
      ownerId: actorId,
    });
  }

  const populated = await AiSessionModel.findById(sessionDoc._id)
    .populate("ownerId", "name")
    .lean();

  return {
    session: mapSession(
      populated as unknown as Parameters<typeof mapSession>[0]
    ),
    snapshot,
  };
}

/**
 * Saves an AI Copilot briefing directly into Knowledge or posts it to Discuss #general.
 */
export async function executeAiExportAction(
  input: AiExportActionInput,
  actorId: string
): Promise<{
  targetModule: "knowledge" | "discuss";
  recordCode: string;
  href: string;
}> {
  await connectToDatabase();

  if (input.action === "save_to_knowledge") {
    const article = await createArticle(
      {
        title: input.title || "AI Executive Briefing",
        space: "operations",
        status: "published",
        contentMarkdown: input.content,
        tags: ["ai-briefing", "analytics"],
        isPinned: false,
      },
      actorId
    );
    return {
      targetModule: "knowledge",
      recordCode: article.articleCode,
      href: "/knowledge",
    };
  }

  const channels = await listChannels();
  const targetChannel =
    channels.find((ch) => ch.slug === "general") ?? channels[0];
  if (!targetChannel) {
    throw new ServiceError("No Discuss channel available to post briefing", 404);
  }

  const message = await postChannelMessage(
    targetChannel.id,
    {
      body: input.content.slice(0, 1900),
      refModule: "none",
    },
    actorId
  );

  return {
    targetModule: "discuss",
    recordCode: message.id.slice(-6).toUpperCase(),
    href: "/discuss",
  };
}

/**
 * Deletes an AI Copilot session.
 */
export async function deleteAiSession(id: string): Promise<void> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid AI session ID", 400);
  }

  const deleted = await AiSessionModel.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new ServiceError("AI session not found", 404);
  }
}
