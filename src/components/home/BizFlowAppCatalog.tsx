import Link from "next/link";
import type { ReactNode } from "react";

export interface CatalogAppItem {
  name: string;
  description: string;
  href?: string;
  icon: ReactNode;
}

export interface CatalogCategory {
  title: string;
  apps: CatalogAppItem[];
}

export const BIZFLOW_APP_CATEGORIES: CatalogCategory[] = [
  {
    title: "Website",
    apps: [
      {
        name: "Website",
        description: "Enterprise website builder",
        href: "/website",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <circle cx="24" cy="24" r="15" fill="#0284C7" />
            <path
              d="M10 22C15 18 20 18 24 22C28 26 33 26 38 22C37 29 31 36 24 36C17 36 11 29 10 22Z"
              fill="#14B8A6"
            />
            <path
              d="M15 15C19 12.5 25 12 31 14"
              stroke="#BAE6FD"
              strokeWidth="2.8"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        ),
      },
      {
        name: "eCommerce",
        description: "Sell your products online",
        href: "/products",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path
              d="M18 18V14.5C18 11.5 20.7 9 24 9C27.3 9 30 11.5 30 14.5V18"
              stroke="#A855F7"
              strokeWidth="3.5"
              strokeLinecap="round"
              fill="none"
            />
            <path d="M12 18H36L34 38H14L12 18Z" fill="#714B67" />
          </svg>
        ),
      },
      {
        name: "Blog",
        description: "Publish blog posts, announces, news",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path d="M22 10C30 10 36 16 36 24H22V10Z" fill="#714B67" />
            <path d="M12 20L27 15L22 30L12 36V20Z" fill="#0EA5E9" />
            <circle cx="32" cy="14" r="3.5" fill="#38BDF8" />
          </svg>
        ),
      },
      {
        name: "Forum",
        description: "Manage a forum with FAQ and Q&A",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path
              d="M11 21C11 14.5 16.8 10 24 10C31.2 10 37 14.5 37 21C33 23 28 21 24 22C20 23 15 24 11 21Z"
              fill="#14B8A6"
            />
            <path
              d="M11 27C15 24 20 25 24 26C28 27 33 25 37 27C37 33.5 31.2 38 24 38C16.8 38 11 33.5 11 27Z"
              fill="#FB7185"
            />
          </svg>
        ),
      },
      {
        name: "eLearning",
        description: "Manage and publish courses",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <polygon points="24,10 40,18 24,26 8,18" fill="#714B67" />
            <path
              d="M14 23V31C14 34 18.5 36.5 24 36.5C29.5 36.5 34 34 34 31V23L24 28L14 23Z"
              fill="#14B8A6"
            />
          </svg>
        ),
      },
      {
        name: "Live Chat",
        description: "Chat with your website visitors",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path
              d="M11 13H21V21C21 22.7 19.7 24 18 24H11V13Z"
              fill="#FB7185"
            />
            <circle cx="31" cy="18" r="5.5" fill="#714B67" />
            <path
              d="M11 27H23V35H16C13.2 35 11 32.8 11 30V27Z"
              fill="#F97316"
            />
            <path d="M26 26H37V35H26V26Z" fill="#EC4899" />
          </svg>
        ),
      },
    ],
  },
  {
    title: "Sales",
    apps: [
      {
        name: "CRM",
        description: "Track leads and close opportunities",
        href: "/crm",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path d="M24 9L39 24L24 39L9 24Z" fill="#14B8A6" />
            <path d="M24 9L39 24L29 34L19 24Z" fill="#714B67" />
            <path
              d="M17 22L22 27L28 21"
              stroke="#FFFFFF"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
        ),
      },
      {
        name: "Sales",
        description: "From quotations to invoices",
        href: "/sales",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <rect x="10" y="25" width="8" height="12" rx="2" fill="#F43F5E" />
            <rect x="20" y="19" width="8" height="18" rx="2" fill="#F59E0B" />
            <rect x="30" y="11" width="8" height="26" rx="2" fill="#714B67" />
          </svg>
        ),
      },
      {
        name: "Point of Sale",
        description: "PoS interface for shops & restaurants",
        href: "/pos",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <rect x="10" y="21" width="28" height="17" rx="2.5" fill="#F59E0B" />
            <rect x="10" y="11" width="7" height="13" rx="3.5" fill="#714B67" />
            <rect x="17" y="11" width="7" height="13" rx="3.5" fill="#FBBF24" />
            <rect x="24" y="11" width="7" height="13" rx="3.5" fill="#714B67" />
            <rect x="31" y="11" width="7" height="13" rx="3.5" fill="#FBBF24" />
          </svg>
        ),
      },
      {
        name: "Subscriptions",
        description: "Recurring invoices and renewals",
        href: "/subscriptions",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path
              d="M24 10A14 14 0 0 0 11 29"
              stroke="#F59E0B"
              strokeWidth="4.2"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M24 38A14 14 0 0 0 37 19"
              stroke="#10B981"
              strokeWidth="4.2"
              strokeLinecap="round"
              fill="none"
            />
            <polygon points="24,6 29,11 22,14" fill="#F59E0B" />
            <polygon points="24,42 19,37 26,34" fill="#10B981" />
          </svg>
        ),
      },
      {
        name: "Rental",
        description: "Manage contracts, deliveries & returns",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path
              d="M14 29L25 18"
              stroke="#14B8A6"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <circle cx="31" cy="17" r="7" fill="#714B67" />
            <circle cx="32.5" cy="15.5" r="2.2" fill="#FFFFFF" />
            <rect
              x="12"
              y="28"
              width="5"
              height="6"
              rx="1.5"
              transform="rotate(-45 14 31)"
              fill="#F59E0B"
            />
          </svg>
        ),
      },
    ],
  },
  {
    title: "Finance",
    apps: [
      {
        name: "Accounting",
        description: "Manage financial and analytic accounting",
        href: "/accounting",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <circle cx="15" cy="15" r="5" fill="#F59E0B" />
            <circle cx="33" cy="33" r="5" fill="#14B8A6" />
            <path
              d="M14 34L34 14"
              stroke="#714B67"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </svg>
        ),
      },
      {
        name: "Invoicing",
        description: "Invoices & Payments",
        href: "/invoices",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path
              d="M13 9H35V38L30 34.5L24 38L18 34.5L13 38V9Z"
              fill="#0EA5E9"
            />
            <path
              d="M24 17V30M20.5 20.5C20.5 18.8 22 17.8 24 17.8C26 17.8 27.5 18.7 27.5 20.2C27.5 21.8 26 22.5 24 23C22 23.5 20.5 24.2 20.5 25.8C20.5 27.3 22 28.2 24 28.2C26 28.2 27.5 27.2 27.5 25.5"
              stroke="#FFFFFF"
              strokeWidth="2.4"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        ),
      },
      {
        name: "Expenses",
        description: "Manage employee expenses",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path
              d="M11 26C11 33 17 37 24 37C31 37 37 33 37 26H11Z"
              fill="#1E40AF"
            />
            <circle cx="20" cy="18" r="6" fill="#0EA5E9" />
            <circle cx="31" cy="21" r="4" fill="#38BDF8" />
          </svg>
        ),
      },
      {
        name: "Documents",
        description: "Document management",
        href: "/documents",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <rect
              x="19"
              y="10"
              width="17"
              height="23"
              rx="2.5"
              transform="rotate(14 27 21)"
              fill="#F59E0B"
            />
            <rect
              x="15"
              y="11"
              width="17"
              height="23"
              rx="2.5"
              transform="rotate(4 23 22)"
              fill="#FB7185"
            />
            <rect x="11" y="12" width="17" height="23" rx="2.5" fill="#0EA5E9" />
          </svg>
        ),
      },
      {
        name: "Spreadsheets",
        description: "Documents spreadsheet",
        href: "/dashboard",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <rect x="10" y="10" width="13" height="13" rx="3" fill="#714B67" />
            <rect x="26" y="10" width="12" height="18" rx="3" fill="#10B981" />
            <rect x="10" y="26" width="13" height="12" rx="3" fill="#0EA5E9" />
            <rect x="26" y="31" width="12" height="7" rx="2.5" fill="#F43F5E" />
          </svg>
        ),
      },
      {
        name: "Sign",
        description: "Sign documents online",
        href: "/sign",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path
              d="M11 33H37"
              stroke="#0EA5E9"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M12 29C15 17 20 11 22 14C23.5 16.5 17 28 19.5 30C22 32 27 21 29.5 23C31 24.2 30.5 27.5 36 25"
              stroke="#0F766E"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
        ),
      },
      {
        name: "ESG",
        description: "Track and report your sustainability metrics",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <circle cx="24" cy="24" r="14" fill="#14B8A6" />
            <circle cx="24" cy="24" r="7" fill="#FFFFFF" />
            <path d="M24 10A14 14 0 0 1 38 24H31A7 7 0 0 0 24 17V10Z" fill="#0284C7" />
          </svg>
        ),
      },
    ],
  },
  {
    title: "Inventory & Manufacturing",
    apps: [
      {
        name: "Inventory",
        description: "Manage your stock and logistics activities",
        href: "/inventory",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path d="M24 8L38 16V32L24 40L10 32V16L24 8Z" fill="#714B67" />
            <path d="M24 8L38 16L24 24L10 16L24 8Z" fill="#F59E0B" />
            <path d="M10 16L24 24V40L10 32V16Z" fill="#EA580C" />
          </svg>
        ),
      },
      {
        name: "Manufacturing",
        description: "Manufacturing Orders & BOMs",
        href: "/manufacturing",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path d="M9 36V19L20 14V36H9Z" fill="#0D9488" />
            <path d="M18 36V16L29 12V36H18Z" fill="#0EA5E9" />
            <path d="M27 36V20L39 16V36H27Z" fill="#F97316" />
          </svg>
        ),
      },
      {
        name: "PLM",
        description: "Product Lifecycle Management",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path d="M11 14C19 14 23 19 23 24C23 29 19 34 11 34V14Z" fill="#0284C7" />
            <path d="M19 14C27 14 31 19 31 24C31 29 27 34 19 34V14Z" fill="#714B67" fillOpacity="0.85" />
            <path d="M27 14C35 14 39 19 39 24C39 29 35 34 27 34V14Z" fill="#FB7185" fillOpacity="0.85" />
          </svg>
        ),
      },
      {
        name: "Purchase",
        description: "Purchase orders, tenders and agreements",
        href: "/purchase",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <rect x="9" y="13" width="30" height="23" rx="3.5" fill="#714B67" />
            <rect x="9" y="13" width="30" height="6" rx="2" fill="#0EA5E9" />
            <rect x="9" y="19" width="30" height="5" fill="#14B8A6" />
          </svg>
        ),
      },
      {
        name: "Maintenance",
        description: "Track equipment and manage requests",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path
              d="M15 33L33 15"
              stroke="#0284C7"
              strokeWidth="6.5"
              strokeLinecap="round"
            />
            <circle cx="15" cy="33" r="6" fill="#38BDF8" />
            <circle cx="33" cy="15" r="6" fill="#0369A1" />
            <circle cx="15" cy="33" r="2.2" fill="#FFFFFF" />
            <circle cx="33" cy="15" r="2.2" fill="#FFFFFF" />
          </svg>
        ),
      },
      {
        name: "Quality",
        description: "Control the quality of your products",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <rect x="11" y="11" width="16" height="16" rx="3" fill="#38BDF8" />
            <circle cx="29" cy="29" r="7.5" fill="#714B67" />
            <path
              d="M34 34L39 39"
              stroke="#714B67"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M25.5 29L28 31.5L32.5 26.5"
              stroke="#FFFFFF"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
        ),
      },
    ],
  },
  {
    title: "Human Resources",
    apps: [
      {
        name: "Employees",
        description: "Centralize employee information",
        href: "/employees",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <circle cx="14" cy="21" r="3.8" fill="#14B8A6" />
            <circle cx="34" cy="21" r="3.8" fill="#0EA5E9" />
            <circle cx="24" cy="17" r="5" fill="#714B67" />
            <path
              d="M11 35C11 29.5 16.8 26 24 26C31.2 26 37 29.5 37 35H11Z"
              fill="#F59E0B"
            />
          </svg>
        ),
      },
      {
        name: "Recruitment",
        description: "Track your recruitment pipeline",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <circle cx="23" cy="22" r="11" fill="#14B8A6" />
            <circle cx="23" cy="22" r="5" fill="#FFFFFF" />
            <path
              d="M30 29L37 36"
              stroke="#714B67"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          </svg>
        ),
      },
      {
        name: "Time Off",
        description: "Allocate PTOs and follow leaves requests",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path d="M10 24C10 15.7 16.7 10 24 10V24H10Z" fill="#F59E0B" />
            <path d="M24 10C31.3 10 38 15.7 38 24H24V10Z" fill="#0EA5E9" />
            <path
              d="M24 24L13 36"
              stroke="#714B67"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </svg>
        ),
      },
      {
        name: "Appraisals",
        description: "Assess your employees",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <polygon
              points="24,9 28.5,18.5 39,20 31.5,27 33.5,37.5 24,32.5 14.5,37.5 16.5,27 9,20 19.5,18.5"
              fill="#F59E0B"
            />
            <polygon points="24,9 28.5,18.5 24,25 19.5,18.5" fill="#714B67" />
          </svg>
        ),
      },
      {
        name: "Payroll",
        description: "Manage payslips and employer costs",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <rect x="9" y="13" width="30" height="22" rx="3" fill="#714B67" />
            <rect x="9" y="13" width="30" height="6" rx="2" fill="#F43F5E" />
            <circle cx="17" cy="27" r="3" fill="#FFFFFF" />
            <rect x="24" y="25" width="10" height="4" rx="1.5" fill="#FDE68A" />
          </svg>
        ),
      },
      {
        name: "Referral",
        description: "Share job positions and refer friends",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <circle cx="24" cy="24" r="14" fill="#714B67" />
            <circle cx="24" cy="24" r="10" fill="#FB7185" />
            <polygon
              points="24,16 26.2,21 31.5,21.5 27.5,25 28.8,30.2 24,27.5 19.2,30.2 20.5,25 16.5,21.5 21.8,21"
              fill="#FFFFFF"
            />
          </svg>
        ),
      },
      {
        name: "Fleet",
        description: "Manage your fleet and track car costs",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <circle
              cx="24"
              cy="24"
              r="13"
              stroke="#714B67"
              strokeWidth="4.5"
              fill="none"
            />
            <circle cx="24" cy="24" r="3.5" fill="#EC4899" />
            <path
              d="M12 22H36M24 24V37"
              stroke="#714B67"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </svg>
        ),
      },
    ],
  },
  {
    title: "Marketing",
    apps: [
      {
        name: "Marketing Automation",
        description: "Build automated mailing campaigns",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path
              d="M11 16H21L26 24H37"
              stroke="#FB7185"
              strokeWidth="4.2"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M11 26H21L26 16H37"
              stroke="#714B67"
              strokeWidth="4.2"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M11 33H37"
              stroke="#14B8A6"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
          </svg>
        ),
      },
      {
        name: "Email Marketing",
        description: "Design, send and track emails",
        href: "/marketing",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <polygon points="38,11 10,23 21,28" fill="#38BDF8" />
            <polygon points="38,11 21,28 27,37" fill="#714B67" />
          </svg>
        ),
      },
      {
        name: "SMS Marketing",
        description: "Design, send and track SMS",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <rect x="16" y="9" width="16" height="30" rx="4" fill="#FB7185" />
            <circle cx="19" cy="18" r="5.5" fill="#0284C7" />
            <circle cx="30" cy="27" r="5" fill="#14B8A6" />
          </svg>
        ),
      },
      {
        name: "Social Marketing",
        description: "Manage your social media and website visitors",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path
              d="M24 37C24 37 10 28.5 10 18.5C10 14 13.5 11 17.8 11C20.5 11 22.8 12.4 24 14.4C25.2 12.4 27.5 11 30.2 11C34.5 11 38 14 38 18.5C38 28.5 24 37 24 37Z"
              fill="#F97316"
            />
            <path
              d="M24 14.4C25.2 12.4 27.5 11 30.2 11C34.5 11 38 14 38 18.5C38 24 32 29.8 27 34"
              fill="#F59E0B"
            />
          </svg>
        ),
      },
      {
        name: "Events",
        description: "Publish events, sell tickets",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <polygon points="10,33 24,13 38,33" fill="#F97316" />
            <polygon points="14,13 24,25 34,13 24,33" fill="#FB7185" fillOpacity="0.7" />
            <circle cx="24" cy="13" r="3" fill="#F59E0B" />
          </svg>
        ),
      },
      {
        name: "Survey",
        description: "Send your surveys or share them live",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <circle cx="14" cy="17" r="4" fill="#0284C7" />
            <rect x="21" y="13" width="16" height="8" rx="2.5" fill="#38BDF8" />
            <rect x="11" y="27" width="8" height="8" rx="2" fill="#714B67" />
            <rect x="21" y="27" width="16" height="8" rx="2.5" fill="#FB7185" />
          </svg>
        ),
      },
    ],
  },
  {
    title: "Services",
    apps: [
      {
        name: "Project",
        description: "Organize and plan your projects",
        href: "/projects",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path
              d="M11 25L20 34L37 15"
              stroke="#14B8A6"
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <path
              d="M11 25L20 34L24.5 29"
              stroke="#714B67"
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
        ),
      },
      {
        name: "Timesheet",
        description: "Track employee time on tasks",
        href: "/timesheets",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <circle cx="24" cy="25" r="14" fill="#0284C7" />
            <path d="M24 25L15 14A14 14 0 0 1 24 11V25Z" fill="#714B67" />
            <circle cx="24" cy="25" r="3" fill="#FFFFFF" />
          </svg>
        ),
      },
      {
        name: "Helpdesk",
        description: "Track, prioritize, and solve customer tickets",
        href: "/helpdesk",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path d="M15 11H23V21H11V15C11 12.8 12.8 11 15 11Z" fill="#334155" />
            <path d="M27 11H33C35.2 11 37 12.8 37 15V23H27V11Z" fill="#14B8A6" />
            <path d="M11 25H21V37H15C12.8 37 11 35.2 11 33V25Z" fill="#14B8A6" />
            <path d="M25 27H37V33C37 35.2 35.2 37 33 37H25V27Z" fill="#334155" />
          </svg>
        ),
      },
      {
        name: "Planning",
        description: "Manage your employees schedule",
        href: "/planning",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <rect x="9" y="13" width="14" height="22" rx="2.5" fill="#FBBF24" />
            <rect x="25" y="13" width="14" height="22" rx="2.5" fill="#14B8A6" />
            <polygon points="18,20 13,24 18,28" fill="#FFFFFF" />
            <polygon points="30,20 35,24 30,28" fill="#FFFFFF" />
          </svg>
        ),
      },
      {
        name: "Appointments",
        description: "Allow people to book meetings in your agenda",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <rect x="10" y="11" width="28" height="26" rx="4" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
            <text x="15" y="30" fontSize="14" fontWeight="700" fill="#714B67">
              31
            </text>
            <circle cx="32" cy="30" r="6" fill="#0F766E" />
            <path
              d="M29.5 30L31.3 31.8L34.8 28.2"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        ),
      },
    ],
  },
  {
    title: "Productivity",
    apps: [
      {
        name: "Discuss",
        description: "Chat, mail gateway and private channels",
        href: "/discuss",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path
              d="M24 10C15.7 10 9 15.8 9 23C9 26.8 10.9 30.2 14 32.6L11.5 38.5L18.8 35.6C20.4 36.1 22.2 36.3 24 36.3C32.3 36.3 39 30.4 39 23C39 15.8 32.3 10 24 10Z"
              fill="#F97316"
            />
          </svg>
        ),
      },
      {
        name: "Approvals",
        description: "Create and validate approvals requests",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <circle cx="19" cy="18" r="6" fill="#14B8A6" />
            <path d="M10 30H38V34C38 36 36 37 34 37H14C12 37 10 36 10 34V30Z" fill="#0F766E" />
            <circle cx="33" cy="21" r="4" fill="#38BDF8" />
          </svg>
        ),
      },
      {
        name: "Internet of Things",
        description: "Basic models and helpers to support IoT",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path d="M9 21C17 13 31 13 39 21L24 36L9 21Z" fill="#38BDF8" />
            <path d="M14 26C19 21 29 21 34 26L24 36L14 26Z" fill="#0284C7" />
          </svg>
        ),
      },
      {
        name: "Phone",
        description: "Make and receive phone calls",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path
              d="M15 12C13.5 13.5 13 18.5 17 25.5C21 32.5 26 36 28.5 36.5C31 37 35 34.5 36 32L30 27L26.5 30C23.5 28 20.5 24.5 19.5 21.5L22.5 18L15 12Z"
              fill="#14B8A6"
            />
          </svg>
        ),
      },
      {
        name: "Knowledge",
        description: "Manage your knowledge library",
        href: "/knowledge",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path d="M14 14H28V39L21 34L14 39V14Z" fill="#714B67" />
            <path d="M21 9H34V34L27.5 29.5L21 34V9Z" fill="#14B8A6" />
          </svg>
        ),
      },
      {
        name: "AI",
        description: "AI tools and agents integrated in your apps",
        href: "/ai",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path
              d="M12 35L20 13L28 35"
              stroke="#714B67"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <path d="M15.5 27H24.5" stroke="#F59E0B" strokeWidth="3.6" strokeLinecap="round" />
            <path d="M34 13V35" stroke="#EA580C" strokeWidth="4.4" strokeLinecap="round" />
          </svg>
        ),
      },
    ],
  },
  {
    title: "Customization",
    apps: [
      {
        name: "Studio",
        description: "Create and customize your BizFlow apps",
        href: "/studio",
        icon: (
          <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
            <path d="M13 13L35 35" stroke="#714B67" strokeWidth="5.5" strokeLinecap="round" />
            <path d="M35 13L13 35" stroke="#0EA5E9" strokeWidth="5.5" strokeLinecap="round" />
            <circle cx="35" cy="13" r="4" fill="#F59E0B" />
          </svg>
        ),
      },
    ],
  },
];

export interface HomeAppTileItem {
  id: string;
  label: string;
  href: string;
  icon: ReactNode;
}

export interface PlaceholderAppDetails {
  slug: string;
  name: string;
  category: string;
  description: string;
  icon: ReactNode;
}

function toAppSlug(name: string): string {
  const normalized = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return normalized === "timesheet" ? "timesheets" : normalized;
}

const HUB_TILE_SPECS: Array<{
  sourceName: string;
  displayName: string;
  summary: string;
}> = [
  {
    sourceName: "Accounting",
    displayName: "Accounting",
    summary: "Manage financial journals, customer invoices, vendor bills, and reconciliation.",
  },
  {
    sourceName: "Knowledge",
    displayName: "Knowledge",
    summary: "Organize internal wikis, playbooks, and company documentation in one searchable space.",
  },
  {
    sourceName: "Sign",
    displayName: "Sign",
    summary: "Send, track, and collect legally binding electronic signatures on documents online.",
  },
  {
    sourceName: "CRM",
    displayName: "CRM",
    summary: "Track leads, manage Kanban pipelines, and convert won opportunities into sales.",
  },
  {
    sourceName: "Studio",
    displayName: "Studio",
    summary: "Customize views, forms, fields, and automated workflows across your BizFlow suite.",
  },
  {
    sourceName: "Subscriptions",
    displayName: "Subscriptions",
    summary: "Automate recurring billing cycles, contract renewals, and subscription revenue.",
  },
  {
    sourceName: "AI",
    displayName: "AI",
    summary: "Leverage intelligent copilots and automation assistants across your business operations.",
  },
  {
    sourceName: "Point of Sale",
    displayName: "Point of Sale",
    summary: "Fast point-of-sale checkout interface for retail stores, counters, and restaurants.",
  },
  {
    sourceName: "Discuss",
    displayName: "Discuss",
    summary: "Collaborate across teams with channels, direct messaging, and mail integration.",
  },
  {
    sourceName: "Documents",
    displayName: "Documents",
    summary: "Store, tag, route, and share company PDFs, receipts, and operational files.",
  },
  {
    sourceName: "Project",
    displayName: "Project",
    summary: "Organize tasks, milestones, and project timelines from kickoff to delivery.",
  },
  {
    sourceName: "Timesheet",
    displayName: "Timesheets",
    summary: "Track employee work hours against tasks, projects, and billable client engagements.",
  },
  {
    sourceName: "Invoicing",
    displayName: "Invoicing",
    summary: "Create customer invoices from sales orders and record partial or full payments.",
  },
  {
    sourceName: "Planning",
    displayName: "Planning",
    summary: "Schedule team shifts, allocate resource hours, and forecast workload capacity.",
  },
  {
    sourceName: "Helpdesk",
    displayName: "Helpdesk",
    summary: "Track, prioritize, and resolve customer support tickets across service queues.",
  },
  {
    sourceName: "eCommerce",
    displayName: "eCommerce",
    summary: "Manage your product catalog, pricing, and online storefront listings.",
  },
  {
    sourceName: "Website",
    displayName: "Website",
    summary: "Design responsive web pages, landing portals, and digital customer experiences.",
  },
  {
    sourceName: "Email Marketing",
    displayName: "Email Marketing",
    summary: "Create targeted email campaigns, manage subscriber lists, and measure engagement.",
  },
  {
    sourceName: "Purchase",
    displayName: "Purchase",
    summary: "Create purchase orders, compare vendor quotes, and automate stock replenishment.",
  },
  {
    sourceName: "Inventory",
    displayName: "Inventory",
    summary: "Monitor on-hand, reserved, and available warehouse stock with a full movement ledger.",
  },
  {
    sourceName: "Manufacturing",
    displayName: "Manufacturing",
    summary: "Coordinate production work orders, bills of materials, and shop floor scheduling.",
  },
  {
    sourceName: "Sales",
    displayName: "Sales",
    summary: "Generate customer quotations, confirm sales orders, and reserve inventory automatically.",
  },
  {
    sourceName: "Employees",
    displayName: "HR",
    summary: "Manage your employee directory, departments, job titles, and role permissions.",
  },
  {
    sourceName: "Spreadsheets",
    displayName: "Dashboard",
    summary: "View executive revenue, pipeline, sales, inventory, and cash collection KPIs.",
  },
];

const FLAT_APPS = new Map(
  BIZFLOW_APP_CATEGORIES.flatMap((cat) =>
    cat.apps.map((app) => [app.name, { app, category: cat.title }] as const)
  )
);

const HUB_SUMMARY_BY_NAME = new Map(
  HUB_TILE_SPECS.map((spec) => [spec.sourceName, spec])
);

/**
 * Placeholder app metadata keyed by URL slug for `/apps/[slug]`.
 */
export const PLACEHOLDER_APPS: PlaceholderAppDetails[] =
  BIZFLOW_APP_CATEGORIES.flatMap((cat) =>
    cat.apps
      .filter((app) => !app.href)
      .map((app) => {
        const hubSpec = HUB_SUMMARY_BY_NAME.get(app.name);
        return {
          slug: toAppSlug(app.name),
          name: hubSpec?.displayName ?? app.name,
          category: cat.title,
          description: hubSpec?.summary ?? app.description,
          icon: app.icon,
        };
      })
  );

export function getPlaceholderAppBySlug(
  slug: string
): PlaceholderAppDetails | undefined {
  return PLACEHOLDER_APPS.find((item) => item.slug === slug);
}

/**
 * Full 24-tile App Hub sequence (4 rows x 6 cols) matching the Odoo App Hub layout.
 * Existing ERP modules route to their live pages; upcoming apps route to `/apps/[slug]`.
 */
export const HOME_APP_TILES: HomeAppTileItem[] = HUB_TILE_SPECS.map((spec) => {
  const entry = FLAT_APPS.get(spec.sourceName)!;
  const slug = toAppSlug(spec.displayName);
  return {
    id: slug,
    label: spec.displayName,
    href: entry.app.href ?? `/apps/${slug}`,
    icon: entry.app.icon,
  };
});

/**
 * Resolves a live ERP module route if a visitor visits `/apps/<slug>` for an
 * application that has already shipped (preventing 404s on old/bookmarked URLs).
 */
export function getLiveAppHrefBySlug(slug: string): string | undefined {
  const normalized = toAppSlug(slug);
  const tile = HOME_APP_TILES.find((item) => item.id === normalized);
  if (tile && !tile.href.startsWith("/apps/")) {
    return tile.href;
  }
  for (const [, entry] of FLAT_APPS) {
    if (entry.app.href && toAppSlug(entry.app.name) === normalized) {
      return entry.app.href;
    }
  }
  return undefined;
}

/**
 * Horizontal Odoo-style directory card with a white icon badge on the left
 * and title + short description on the right.
 */
export function BizFlowCatalogCard({ app }: { app: CatalogAppItem }) {
  const targetHref = app.href ?? `/apps/${toAppSlug(app.name)}`;

  return (
    <Link
      href={targetHref}
      className="group flex items-center gap-3.5 rounded-md border border-slate-200/50 bg-[#F7F8FA] p-3.5 transition-colors hover:border-[#714B67]/30 hover:bg-white hover:shadow-xs"
    >
      <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-lg border border-slate-200/70 bg-white shadow-2xs">
        {app.icon}
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-slate-900 transition-colors group-hover:text-[#714B67]">
          {app.name}
        </p>
        <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
          {app.description}
        </p>
      </div>
    </Link>
  );
}
