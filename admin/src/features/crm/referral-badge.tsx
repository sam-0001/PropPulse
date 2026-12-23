import { ExternalLink, Megaphone } from "lucide-react";
import { SOURCE_META, safeReferralUrl, type CrmReferralSource, type CrmSource } from "./types";
import { cn } from "@/lib/utils";

export function SourceBadge({ source, className }: { source: CrmSource; className?: string }) {
  const meta = SOURCE_META[source] ?? SOURCE_META.manual;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium",
        meta.badgeClass,
        className,
      )}
    >
      {meta.label}
    </span>
  );
}

/**
 * Click-to-WhatsApp / Instagram ad referral attribution card.
 * Adapted from ArnasDon/wacrm (MIT) — contact-referral-source.tsx.
 */
export function ReferralSourceCard({
  referral,
  receivedAt,
  compact = false,
}: {
  referral?: CrmReferralSource | null;
  receivedAt?: string | null;
  compact?: boolean;
}) {
  if (!referral) return null;
  const sourceLabel =
    referral.source_type === "ad"
      ? "Meta Ad"
      : referral.source_type === "post"
        ? "Social Post"
        : "Referral";
  const url = safeReferralUrl(referral.source_url);
  const dateText =
    receivedAt && !Number.isNaN(new Date(receivedAt).getTime())
      ? new Date(receivedAt).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : null;

  if (compact) {
    return (
      <span
        title={referral.headline || `${sourceLabel} referral`}
        className="inline-flex max-w-full items-center gap-1 rounded-md border border-teal-200/80 bg-teal-50 px-1.5 py-0.5 text-[11px] font-medium text-[#0F766E] dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
      >
        <Megaphone className="size-3 shrink-0" aria-hidden="true" />
        <span className="truncate">{referral.headline || sourceLabel}</span>
      </span>
    );
  }

  return (
    <div className="rounded-lg border border-teal-200 bg-teal-50/70 p-3 text-xs dark:border-teal-900 dark:bg-teal-950/40">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F2942] dark:text-teal-200">
          <Megaphone className="size-3.5 text-[#0D9488]" aria-hidden="true" />
          First-touch {sourceLabel}
        </span>
        {url ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex items-center gap-1 font-medium text-[#0D9488] hover:text-[#0F766E]"
          >
            View
            <ExternalLink className="size-3" aria-hidden="true" />
          </a>
        ) : null}
      </div>
      {referral.headline ? (
        <p className="mt-1.5 font-medium text-foreground">{referral.headline}</p>
      ) : null}
      {referral.body ? (
        <p className="mt-1 line-clamp-2 text-muted-foreground">{referral.body}</p>
      ) : null}
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        {dateText ? <span>Captured {dateText}</span> : null}
        {referral.ctwa_clid ? (
          <span className="truncate" title={referral.ctwa_clid}>
            CTWA: {referral.ctwa_clid.slice(0, 18)}…
          </span>
        ) : null}
      </div>
    </div>
  );
}
