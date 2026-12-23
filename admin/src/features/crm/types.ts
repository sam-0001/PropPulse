export type CrmSource = "whatsapp" | "instagram" | "website" | "manual";
export type CrmDealStage =
  | "new"
  | "contacted"
  | "site_visit"
  | "negotiation"
  | "won"
  | "lost";
export type CrmPurpose = "sale" | "rent";

export interface CrmReferralSource {
  source_type?: string;
  source_id?: string;
  source_url?: string;
  headline?: string;
  body?: string;
  media_type?: string;
  image_url?: string;
  video_url?: string;
  thumbnail_url?: string;
  ctwa_clid?: string;
}

export interface CrmContact {
  _id: string;
  name: string;
  phone: string;
  phoneNormalized?: string;
  waUsername?: string | null;
  email?: string;
  source: CrmSource;
  tags: string[];
  notes?: string;
  referralSource?: CrmReferralSource | null;
  referralReceivedAt?: string | null;
  lastMessagePreview?: string;
  lastMessageAt?: string | null;
  lastInboundAt?: string | null;
  unreadCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CrmMessage {
  _id: string;
  contactId: string;
  direction: "inbound" | "outbound";
  channel: "whatsapp" | "instagram" | "website" | "internal";
  type: string;
  body: string;
  wamid?: string | null;
  status: "queued" | "sent" | "delivered" | "read" | "failed";
  errorMessage?: string;
  sentBy?: string;
  rawTimestamp: string;
}

export interface CrmPropertyRef {
  _id: string;
  title: string;
  location: string;
  price: number;
  availability: "sale" | "rent";
}

export interface CrmDeal {
  _id: string;
  title: string;
  contactId: string;
  contact: CrmContact | null;
  propertyId: string | null;
  property: CrmPropertyRef | null;
  stage: CrmDealStage;
  status: "open" | "won" | "lost";
  value: number;
  purpose: CrmPurpose;
  source: CrmSource;
  position: number;
  expectedCloseDate?: string | null;
  notes?: string;
  lastMovedAt?: string;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface CrmQuickReply {
  _id: string;
  title: string;
  shortcut: string;
  body: string;
  category: string;
}

export interface CrmOverview {
  totalContacts: number;
  openDeals: number;
  pipelineValue: number;
  wonValue: number;
  unreadConversations: number;
  adReferrals: number;
  stageSummary: Record<CrmDealStage, { count: number; value: number }>;
}

export interface CrmConfig {
  phoneNumberId: string;
  wabaId: string;
  displayPhoneNumber: string;
  verifiedName: string;
  qualityRating: string;
  hasAccessToken: boolean;
  tokenHint: string;
  hasVerifyToken: boolean;
  hasAppSecret: boolean;
  hasEncryptionKey: boolean;
  hasLeadWebhookSecret: boolean;
  metaApiVersion: string;
  webhookEnabled: boolean;
  autoCreateDeals: boolean;
  lastWebhookAt: string | null;
  lastVerifiedAt: string | null;
}

export const DEAL_STAGES: {
  id: CrmDealStage;
  label: string;
  color: string;
  description: string;
}[] = [
  { id: "new", label: "New lead", color: "#0F2942", description: "Fresh inbound" },
  { id: "contacted", label: "Contacted", color: "#0D9488", description: "Replied / qualified" },
  { id: "site_visit", label: "Site visit", color: "#0284C7", description: "Tour scheduled" },
  { id: "negotiation", label: "Negotiation", color: "#D97706", description: "Offer discussed" },
  { id: "won", label: "Closed won", color: "#059669", description: "Deal signed" },
  { id: "lost", label: "Closed lost", color: "#94A3B8", description: "Dropped / inactive" },
];

export const SOURCE_META: Record<
  CrmSource,
  { label: string; badgeClass: string }
> = {
  whatsapp: {
    label: "WhatsApp",
    badgeClass:
      "border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200",
  },
  instagram: {
    label: "Instagram",
    badgeClass:
      "border-pink-200 bg-pink-50 text-pink-800 dark:border-pink-900 dark:bg-pink-950/50 dark:text-pink-200",
  },
  website: {
    label: "Website",
    badgeClass:
      "border-slate-200 bg-slate-100 text-[#0F2942] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200",
  },
  manual: {
    label: "Manual",
    badgeClass:
      "border-border bg-muted text-muted-foreground",
  },
};

export function formatINRCompact(amount: number, purpose?: CrmPurpose): string {
  const value = Number(amount) || 0;
  if (value <= 0) return "—";
  let formatted: string;
  if (value >= 10_000_000) {
    formatted = `₹${(value / 10_000_000).toFixed(value % 10_000_000 === 0 ? 0 : 2)} Cr`;
  } else if (value >= 100_000) {
    formatted = `₹${(value / 100_000).toFixed(value % 100_000 === 0 ? 0 : 1)} L`;
  } else if (value >= 1_000) {
    formatted = `₹${(value / 1_000).toFixed(value % 1_000 === 0 ? 0 : 1)}k`;
  } else {
    formatted = `₹${value.toLocaleString("en-IN")}`;
  }
  return purpose === "rent" ? `${formatted}/mo` : formatted;
}

export function safeReferralUrl(value?: string | null): string | null {
  if (!value || typeof value !== "string") return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function initials(name?: string | null, fallback?: string | null): string {
  const source = (name || fallback || "?").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return source.slice(0, 2).toUpperCase() || "?";
}

export function formatRelativeTime(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
