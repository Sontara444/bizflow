import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { ServiceError } from "@/lib/errors";
import { CustomerModel } from "@/modules/crm/customer.model";
import { EmployeeModel } from "@/modules/employees/employee.model";
import {
  confirmSalesOrder,
  createQuotation,
  listSalesOrders,
} from "@/modules/sales/sales.service";
import type { SalesOrderDTO } from "@/modules/sales/sales.types";
import { WebsitePageModel } from "@/modules/website/website-page.model";
import type {
  CreateWebsitePageInput,
  StorefrontCheckoutInput,
  UpdateWebsitePageInput,
} from "@/modules/website/website.schema";
import type {
  StorefrontCheckoutResultDTO,
  WebsitePageDTO,
} from "@/modules/website/website.types";

interface PopulatedAuthorRef {
  _id: mongoose.Types.ObjectId;
  name: string;
}

function mapWebsitePage(doc: {
  _id: mongoose.Types.ObjectId;
  slug: string;
  title: string;
  navLabel: string;
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  bodyContent: string;
  ctaLabel: string;
  ctaHref: string;
  accentColor: string;
  showInNav: boolean;
  includeCatalog: boolean;
  isPublished: boolean;
  sortOrder: number;
  updatedBy: PopulatedAuthorRef | null;
  createdAt: Date;
  updatedAt: Date;
}): WebsitePageDTO {
  return {
    id: doc._id.toString(),
    slug: doc.slug,
    title: doc.title,
    navLabel: doc.navLabel,
    heroBadge: doc.heroBadge,
    heroTitle: doc.heroTitle,
    heroSubtitle: doc.heroSubtitle,
    bodyContent: doc.bodyContent,
    ctaLabel: doc.ctaLabel,
    ctaHref: doc.ctaHref,
    accentColor: doc.accentColor || "#714B67",
    showInNav: doc.showInNav,
    includeCatalog: doc.includeCatalog,
    isPublished: doc.isPublished,
    sortOrder: doc.sortOrder,
    updatedByName: doc.updatedBy?.name ?? "System",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

const DEFAULT_WEBSITE_PAGES = [
  {
    slug: "home",
    title: "Enterprise Storefront",
    navLabel: "Store",
    heroBadge: "Direct-to-Business Catalog",
    heroTitle: "Equip your operations with live-stocked enterprise gear.",
    heroSubtitle:
      "Every storefront order is synced directly with BizFlow Inventory and Sales for instant stock reservation and fulfillment.",
    bodyContent:
      "Browse our real-time catalog below. Quantities reflect live available warehouse inventory across BizFlow ERP. Orders placed here automatically register your customer profile and confirm a Sales Order in real time.",
    ctaLabel: "Shop Catalog",
    ctaHref: "#catalog",
    accentColor: "#714B67",
    showInNav: true,
    includeCatalog: true,
    isPublished: true,
    sortOrder: 1,
  },
  {
    slug: "about",
    title: "About Our Operations",
    navLabel: "About",
    heroBadge: "Built on BizFlow ERP",
    heroTitle: "Transparent supply chain from procurement to doorstep.",
    heroSubtitle:
      "Integrated purchasing, manufacturing, inventory control, and invoicing ensure predictable lead times on every SKU.",
    bodyContent:
      "We run our entire fulfillment pipeline on BizFlow ERP—meaning raw materials, finished goods, pricing, and invoicing stay completely synchronized. Wholesale and B2B partners get accurate availability before placing any order.",
    ctaLabel: "Explore Products",
    ctaHref: "/shop?page=home#catalog",
    accentColor: "#0284C7",
    showInNav: true,
    includeCatalog: false,
    isPublished: true,
    sortOrder: 2,
  },
  {
    slug: "contact",
    title: "Sales & Support",
    navLabel: "Contact",
    heroBadge: "B2B Desk",
    heroTitle: "Need bulk pricing or custom procurement quotes?",
    heroSubtitle:
      "Submit your cart via online checkout or reach out to our dedicated enterprise sales desk.",
    bodyContent:
      "Enterprise Sales Hours: Monday–Friday, 09:00–18:00 UTC.\nSupport Email: sales@bizflow-erp.local\nHeadquarters: 100 Commerce Plaza, Suite 400.\n\nOrders submitted through this storefront receive immediate confirmation numbers (SO-XXXX) routed to our fulfillment team.",
    ctaLabel: "Start Ordering",
    ctaHref: "/shop?page=home#catalog",
    accentColor: "#0D9488",
    showInNav: true,
    includeCatalog: false,
    isPublished: true,
    sortOrder: 3,
  },
];

export async function ensureDefaultWebsitePages(
  employeeId?: string
): Promise<void> {
  await connectToDatabase();
  const count = await WebsitePageModel.countDocuments();
  if (count > 0) return;

  const updatedBy =
    employeeId && mongoose.Types.ObjectId.isValid(employeeId)
      ? employeeId
      : null;

  try {
    await WebsitePageModel.bulkWrite(
      DEFAULT_WEBSITE_PAGES.map((p) => ({
        updateOne: {
          filter: { slug: p.slug },
          update: { $setOnInsert: { ...p, updatedBy } },
          upsert: true,
        },
      })),
      { ordered: false }
    );
  } catch (error) {
    const code = (error as { code?: number })?.code;
    if (code !== 11000) {
      throw error;
    }
  }
}

async function getWebsitePageByIdOrThrow(id: string): Promise<WebsitePageDTO> {
  const doc = await WebsitePageModel.findById(id)
    .populate<{ updatedBy: PopulatedAuthorRef | null }>("updatedBy", "name")
    .lean();

  if (!doc) {
    throw new ServiceError("Website page not found.", 404);
  }
  return mapWebsitePage(doc);
}

export async function listWebsitePages(options?: {
  publishedOnly?: boolean;
  ensureDefaultsForEmployeeId?: string;
}): Promise<WebsitePageDTO[]> {
  await connectToDatabase();
  await ensureDefaultWebsitePages(options?.ensureDefaultsForEmployeeId);

  const query: Record<string, unknown> = {};
  if (options?.publishedOnly) {
    query.isPublished = true;
  }

  const docs = await WebsitePageModel.find(query)
    .populate<{ updatedBy: PopulatedAuthorRef | null }>("updatedBy", "name")
    .sort({ sortOrder: 1, createdAt: 1 })
    .lean();

  return docs.map(mapWebsitePage);
}

export async function createWebsitePage(
  input: CreateWebsitePageInput,
  employeeId: string
): Promise<WebsitePageDTO> {
  await connectToDatabase();

  const normalizedSlug = input.slug.trim().toLowerCase();
  const existing = await WebsitePageModel.exists({ slug: normalizedSlug });
  if (existing) {
    throw new ServiceError(
      `A page with slug "${normalizedSlug}" already exists.`,
      409
    );
  }

  const created = await WebsitePageModel.create({
    ...input,
    slug: normalizedSlug,
    updatedBy: employeeId,
  });

  return getWebsitePageByIdOrThrow(created._id.toString());
}

export async function updateWebsitePage(
  id: string,
  input: UpdateWebsitePageInput,
  employeeId: string
): Promise<WebsitePageDTO> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid website page ID.", 400);
  }

  const updated = await WebsitePageModel.findByIdAndUpdate(
    id,
    { ...input, updatedBy: employeeId },
    { returnDocument: "after", runValidators: true }
  );

  if (!updated) {
    throw new ServiceError("Website page not found.", 404);
  }

  return getWebsitePageByIdOrThrow(id);
}

export async function deleteWebsitePage(id: string): Promise<void> {
  await connectToDatabase();

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ServiceError("Invalid website page ID.", 400);
  }

  const doc = await WebsitePageModel.findById(id);
  if (!doc) {
    throw new ServiceError("Website page not found.", 404);
  }
  if (doc.slug === "home") {
    throw new ServiceError(
      'The root "home" storefront page cannot be deleted.',
      400
    );
  }

  await doc.deleteOne();
}

export async function listStorefrontOrders(): Promise<SalesOrderDTO[]> {
  const allOrders = await listSalesOrders();
  return allOrders.filter((order) => order.notes.startsWith("[Storefront]"));
}

export async function submitStorefrontCheckout(
  input: StorefrontCheckoutInput
): Promise<StorefrontCheckoutResultDTO> {
  await connectToDatabase();

  const actor =
    (await EmployeeModel.findOne({
      isActive: true,
      role: { $in: ["sales", "admin"] },
    }).lean()) ??
    (await EmployeeModel.findOne({ isActive: true }).lean());

  if (!actor) {
    throw new ServiceError(
      "Storefront is not ready to accept orders (no active staff owner found).",
      503
    );
  }

  const actorId = actor._id.toString();
  const normalizedEmail = input.email.trim().toLowerCase();

  let customer = await CustomerModel.findOne({ email: normalizedEmail });
  if (!customer) {
    customer = await CustomerModel.create({
      name: input.customerName.trim(),
      companyName: input.companyName.trim(),
      email: normalizedEmail,
      phone: input.phone?.trim() ?? "",
      address: input.shippingAddress.trim(),
      createdBy: actor._id,
    });
  } else {
    customer.name = input.customerName.trim();
    customer.companyName = input.companyName.trim();
    if (input.phone?.trim()) {
      customer.phone = input.phone.trim();
    }
    customer.address = input.shippingAddress.trim();
    await customer.save();
  }

  const orderNotes = [
    `[Storefront] Ship to: ${input.shippingAddress.trim()}`,
    input.notes?.trim() ? `Note: ${input.notes.trim()}` : "",
  ]
    .filter(Boolean)
    .join(" | ");

  const quotation = await createQuotation(
    {
      customerId: customer._id.toString(),
      taxRatePercent: input.taxRatePercent ?? 10,
      notes: orderNotes,
      items: input.items.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
      })),
    },
    actorId
  );

  // Reserve inventory immediately via confirmed SalesOrder
  const confirmed = await confirmSalesOrder(quotation.id, actorId);

  return {
    orderNumber: confirmed.orderNumber,
    orderId: confirmed.id,
    customerId: customer._id.toString(),
    customerName: customer.name,
    totalCents: confirmed.totalCents,
    status: confirmed.status,
  };
}
