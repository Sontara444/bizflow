export interface WebsitePageDTO {
  id: string;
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
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface StorefrontCheckoutResultDTO {
  orderNumber: string;
  orderId: string;
  customerId: string;
  customerName: string;
  totalCents: number;
  status: string;
}
