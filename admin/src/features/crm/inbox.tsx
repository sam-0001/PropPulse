import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  Check,
  CheckCheck,
  Clock,
  ExternalLink,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  Search,
  Send,
  StickyNote,
  Zap,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { queryClient } from "@/app/query-client";
import { PageHeading } from "@/features/management/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ErrorState, PageLoading } from "@/components/feedback/states";
import {
  DEAL_STAGES,
  formatINRCompact,
  formatRelativeTime,
  initials,
  type CrmContact,
  type CrmDeal,
  type CrmMessage,
  type CrmQuickReply,
  type CrmSource,
} from "./types";
import { ReferralSourceCard, SourceBadge } from "./referral-badge";
import { DealDialog } from "./deal-dialog";

function DeliveryIcon({ status }: { status: CrmMessage["status"] }) {
  if (status === "read") {
    return <CheckCheck className="size-3.5 text-teal-200" aria-label="Read" />;
  }
  if (status === "delivered") {
    return <CheckCheck className="size-3.5 opacity-75" aria-label="Delivered" />;
  }
  if (status === "sent") {
    return <Check className="size-3.5 opacity-75" aria-label="Sent" />;
  }
  if (status === "queued") {
    return <Clock className="size-3.5 opacity-75" aria-label="Queued locally" />;
  }
  return <AlertCircle className="size-3.5 text-red-200" aria-label="Failed" />;
}

/**
 * Shared 3-pane CRM Inbox adapted from ArnasDon/wacrm (MIT)
 * — src/components/inbox/ (conversation-list, message-thread, composer, contact-sidebar).
 */
export default function CrmInbox() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"" | CrmSource>("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [draft, setDraft] = useState("");
  const [mode, setMode] = useState<"whatsapp" | "internal">("whatsapp");
  const [dealModalOpen, setDealModalOpen] = useState(false);
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  const selectedId = params.get("contact") || "";

  const conversationsQuery = useQuery({
    queryKey: ["crm", "conversations", { search, sourceFilter, unreadOnly }],
    queryFn: ({ signal }) => {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (sourceFilter) qs.set("source", sourceFilter);
      if (unreadOnly) qs.set("unreadOnly", "true");
      const suffix = qs.toString() ? `?${qs.toString()}` : "";
      return api.request<{ conversations: CrmContact[] }>(
        `/api/admin/crm/conversations${suffix}`,
        { signal },
      );
    },
    refetchInterval: 20_000,
  });

  const conversations = conversationsQuery.data?.conversations ?? [];
  const activeContactId = selectedId || conversations[0]?._id || "";

  const threadQuery = useQuery({
    queryKey: ["crm", "thread", activeContactId],
    queryFn: ({ signal }) =>
      api.request<{
        contact: CrmContact;
        messages: CrmMessage[];
        deals: CrmDeal[];
        windowOpen: boolean;
      }>(`/api/admin/crm/conversations/${activeContactId}/messages`, {
        signal,
      }),
    enabled: Boolean(activeContactId),
  });

  const quickRepliesQuery = useQuery({
    queryKey: ["crm", "quick-replies"],
    queryFn: ({ signal }) =>
      api.request<{ quickReplies: CrmQuickReply[] }>(
        "/api/admin/crm/quick-replies",
        { signal },
      ),
  });

  const sendMutation = useMutation({
    mutationFn: () =>
      api.request<{ message: CrmMessage; deliveryMode: string }>(
        `/api/admin/crm/conversations/${activeContactId}/send`,
        {
          method: "POST",
          body: JSON.stringify({
            body: draft.trim(),
            channel: mode,
          }),
        },
      ),
    onSuccess: async (res) => {
      setDraft("");
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["crm", "thread", activeContactId],
        }),
        queryClient.invalidateQueries({ queryKey: ["crm", "conversations"] }),
        queryClient.invalidateQueries({ queryKey: ["crm", "overview"] }),
      ]);
      if (res.deliveryMode === "queued_local") {
        toast.success(
          mode === "internal"
            ? "Internal note added"
            : "Message saved in queue (connect Meta Cloud API in Settings to send live)",
        );
      } else if (res.message.status === "failed") {
        toast.error(res.message.errorMessage || "WhatsApp send failed");
      } else {
        toast.success("Message sent");
      }
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Could not send message");
    },
  });

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [threadQuery.data?.messages?.length, activeContactId]);

  const activeContact = threadQuery.data?.contact;
  const messages = threadQuery.data?.messages ?? [];
  const deals = threadQuery.data?.deals ?? [];
  const windowOpen = threadQuery.data?.windowOpen ?? false;
  const quickReplies = quickRepliesQuery.data?.quickReplies ?? [];

  function selectConversation(id: string) {
    const next = new URLSearchParams(params);
    next.set("contact", id);
    setParams(next, { replace: true });
  }

  return (
    <div className="management-page gap-4">
      <PageHeading
        title="CRM Inbox"
        description="Unified WhatsApp, Instagram ad referral, and website lead conversations with quick replies."
      >
        <Button variant="outline" asChild>
          <Link to="/crm/settings">WhatsApp settings</Link>
        </Button>
      </PageHeading>

      <div className="grid h-[calc(100vh-250px)] min-h-[580px] min-w-0 grid-cols-[260px_minmax(0,1fr)_256px] overflow-hidden rounded-xl border border-border bg-card">
        {/* Left pane: Conversation list */}
        <aside className="flex min-h-0 flex-col border-r border-border">
          <div className="flex flex-col gap-2.5 border-b border-border p-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                className="h-9 pl-9"
                placeholder="Search contacts or messages…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <NativeSelect
                  className="h-8 text-xs"
                  value={sourceFilter}
                  onChange={(e) =>
                    setSourceFilter(e.target.value as "" | CrmSource)
                  }
                  aria-label="Filter conversations by source"
                >
                  <NativeSelectOption value="">All sources</NativeSelectOption>
                  <NativeSelectOption value="whatsapp">WhatsApp</NativeSelectOption>
                  <NativeSelectOption value="instagram">Instagram</NativeSelectOption>
                  <NativeSelectOption value="website">Website</NativeSelectOption>
                  <NativeSelectOption value="manual">Manual</NativeSelectOption>
                </NativeSelect>
              </div>
              <Button
                type="button"
                size="sm"
                variant={unreadOnly ? "default" : "outline"}
                className="h-8 px-2.5 text-xs"
                onClick={() => setUnreadOnly((v) => !v)}
              >
                Unread
              </Button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {conversationsQuery.isPending ? (
              <div className="p-4 text-xs text-muted-foreground">
                Loading conversations…
              </div>
            ) : conversations.length === 0 ? (
              <div className="flex flex-col items-center gap-2 p-8 text-center text-xs text-muted-foreground">
                <MessageSquare className="size-6 opacity-40" aria-hidden="true" />
                <p>No conversations match your filter.</p>
              </div>
            ) : (
              conversations.map((conv) => {
                const isActive = conv._id === activeContactId;
                return (
                  <button
                    key={conv._id}
                    type="button"
                    onClick={() => selectConversation(conv._id)}
                    className={`flex w-full items-start gap-3 border-b border-border/70 px-3.5 py-3 text-left transition-colors ${
                      isActive
                        ? "bg-[#F0FDFA] dark:bg-teal-950/40"
                        : "hover:bg-muted/60"
                    }`}
                  >
                    <span
                      className={`flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ${
                        isActive ? "bg-[#0D9488]" : "bg-[#0F2942]"
                      }`}
                    >
                      {initials(conv.name, conv.phone)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <strong className="truncate text-sm font-semibold text-foreground">
                          {conv.name}
                        </strong>
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {formatRelativeTime(conv.lastMessageAt || conv.createdAt)}
                        </span>
                      </span>
                      <span className="mt-0.5 line-clamp-1 block text-xs text-muted-foreground">
                        {conv.lastMessagePreview || conv.phone || "No messages yet"}
                      </span>
                      <span className="mt-1.5 flex items-center justify-between gap-2">
                        <SourceBadge
                          source={conv.source}
                          className="px-1.5 py-0 text-[10px]"
                        />
                        {conv.unreadCount > 0 ? (
                          <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0D9488] px-1 text-[10px] font-bold text-white">
                            {conv.unreadCount}
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Center pane: Active thread */}
        <section className="flex min-h-0 flex-col bg-[#F8FAFC] dark:bg-[#0b1623]">
          {!activeContactId ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 text-muted-foreground">
              <MessageSquare className="size-8 opacity-40" aria-hidden="true" />
              <p className="text-sm">Select a conversation to view messages</p>
            </div>
          ) : threadQuery.isPending ? (
            <div className="p-6">
              <PageLoading />
            </div>
          ) : threadQuery.isError ? (
            <div className="p-6">
              <ErrorState
                error={threadQuery.error}
                retry={() => void threadQuery.refetch()}
              />
            </div>
          ) : activeContact ? (
            <>
              <header className="flex items-center justify-between gap-3 border-b border-border bg-card px-5 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#0F2942] text-xs font-semibold text-white">
                    {initials(activeContact.name, activeContact.phone)}
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold text-[#0F2942] dark:text-white">
                      {activeContact.name}
                    </h2>
                    <p className="truncate text-xs text-muted-foreground">
                      {activeContact.phone ||
                        (activeContact.waUsername
                          ? `@${activeContact.waUsername}`
                          : activeContact.email || "No phone recorded")}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                      windowOpen
                        ? "border-teal-200 bg-teal-50 text-[#0F766E] dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
                        : "border-border bg-muted text-muted-foreground"
                    }`}
                    title="Meta allows free-form WhatsApp replies within 24 hours of the last inbound message."
                  >
                    {windowOpen ? "24h window open" : "Template window closed"}
                  </span>
                </div>
              </header>

              <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
                {activeContact.referralSource ? (
                  <div className="mx-auto max-w-md">
                    <ReferralSourceCard
                      referral={activeContact.referralSource}
                      receivedAt={activeContact.referralReceivedAt}
                    />
                  </div>
                ) : null}

                {messages.length === 0 ? (
                  <div className="py-12 text-center text-xs text-muted-foreground">
                    No messages yet. Start the conversation below or add an internal note.
                  </div>
                ) : (
                  messages.map((msg) => {
                    const outbound = msg.direction === "outbound";
                    const isInternal = msg.channel === "internal";
                    return (
                      <div
                        key={msg._id}
                        className={`flex ${outbound ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm shadow-xs ${
                            isInternal
                              ? "border border-amber-300/70 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
                              : outbound
                                ? "rounded-br-sm bg-[#0F2942] text-white"
                                : "rounded-bl-sm border border-border bg-card text-foreground"
                          }`}
                        >
                          {isInternal ? (
                            <p className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                              <StickyNote className="size-3" aria-hidden="true" />
                              Internal note
                            </p>
                          ) : null}
                          <p className="whitespace-pre-wrap leading-relaxed">
                            {msg.body}
                          </p>
                          <div
                            className={`mt-1 flex items-center justify-end gap-1.5 text-[10px] ${
                              isInternal
                                ? "text-amber-700/80 dark:text-amber-300/80"
                                : outbound
                                  ? "text-slate-300"
                                  : "text-muted-foreground"
                            }`}
                          >
                            <span>
                              {new Date(msg.rawTimestamp).toLocaleTimeString(
                                "en-IN",
                                { hour: "2-digit", minute: "2-digit" },
                              )}
                            </span>
                            {outbound && !isInternal ? (
                              <DeliveryIcon status={msg.status} />
                            ) : null}
                          </div>
                          {msg.status === "failed" && msg.errorMessage ? (
                            <p className="mt-1 text-[10px] text-red-200">
                              {msg.errorMessage}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={threadEndRef} />
              </div>

              {/* Composer */}
              <form
                className="border-t border-border bg-card p-3.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!draft.trim() || sendMutation.isPending) return;
                  sendMutation.mutate();
                }}
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex shrink-0 rounded-lg border border-border p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setMode("whatsapp")}
                      className={`whitespace-nowrap rounded-md px-2.5 py-1 font-medium transition-colors ${
                        mode === "whatsapp"
                          ? "bg-[#0D9488] text-white"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      WhatsApp Reply
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode("internal")}
                      className={`whitespace-nowrap rounded-md px-2.5 py-1 font-medium transition-colors ${
                        mode === "internal"
                          ? "bg-amber-500 text-white"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Internal Note
                    </button>
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button type="button" size="sm" variant="outline" className="h-7 shrink-0 whitespace-nowrap text-xs">
                        <Zap className="size-3.5 text-[#0D9488]" aria-hidden="true" />
                        Quick replies
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-72">
                      <DropdownMenuLabel>Insert snippet</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      {quickReplies.length === 0 ? (
                        <DropdownMenuItem disabled>
                          No quick replies yet
                        </DropdownMenuItem>
                      ) : (
                        quickReplies.map((qr) => (
                          <DropdownMenuItem
                            key={qr._id}
                            onSelect={() => setDraft((prev) => (prev ? `${prev}\n${qr.body}` : qr.body))}
                          >
                            <div className="flex flex-col gap-0.5">
                              <span className="text-xs font-semibold">
                                {qr.title}
                                {qr.shortcut ? ` (/${qr.shortcut})` : ""}
                              </span>
                              <span className="line-clamp-1 text-[11px] text-muted-foreground">
                                {qr.body}
                              </span>
                            </div>
                          </DropdownMenuItem>
                        ))
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <div className="flex items-end gap-2">
                  <Textarea
                    rows={2}
                    placeholder={
                      mode === "internal"
                        ? "Write a private follow-up note for your team…"
                        : "Type a reply to send on WhatsApp…"
                    }
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        if (draft.trim() && !sendMutation.isPending) {
                          sendMutation.mutate();
                        }
                      }
                    }}
                    disabled={sendMutation.isPending}
                    className="min-h-[56px] resize-none"
                  />
                  <Button
                    type="submit"
                    disabled={!draft.trim() || sendMutation.isPending}
                    className="h-[56px] shrink-0 px-4"
                  >
                    <Send className="size-4" aria-hidden="true" />
                    {sendMutation.isPending ? "Sending" : "Send"}
                  </Button>
                </div>
              </form>
            </>
          ) : null}
        </section>

        {/* Right pane: Contact sidebar */}
        <aside className="flex min-h-0 flex-col gap-4 overflow-y-auto border-l border-border bg-card p-4">
          {activeContact ? (
            <>
              <div className="flex flex-col items-center gap-2 border-b border-border pb-4 text-center">
                <span className="flex size-14 items-center justify-center rounded-full bg-[#0F2942] text-base font-bold text-white">
                  {initials(activeContact.name, activeContact.phone)}
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-[#0F2942] dark:text-white">
                    {activeContact.name}
                  </h3>
                  <div className="mt-1 flex justify-center">
                    <SourceBadge source={activeContact.source} />
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                {activeContact.phone ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <Phone className="size-3.5" aria-hidden="true" />
                      {activeContact.phone}
                    </span>
                    <a
                      href={`https://wa.me/${activeContact.phone.replace(/\D/g, "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#0D9488] hover:text-[#0F766E]"
                    >
                      wa.me
                      <ExternalLink className="size-3" aria-hidden="true" />
                    </a>
                  </div>
                ) : null}
                {activeContact.email ? (
                  <p className="flex items-center gap-2 break-all text-muted-foreground">
                    <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                    {activeContact.email}
                  </p>
                ) : null}
              </div>

              {activeContact.tags?.length ? (
                <div>
                  <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Tags
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {activeContact.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md border border-border bg-muted px-2 py-0.5 text-[11px] text-foreground"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              {activeContact.notes ? (
                <div>
                  <h4 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Notes
                  </h4>
                  <p className="whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                    {activeContact.notes}
                  </p>
                </div>
              ) : null}

              <div className="border-t border-border pt-3">
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Deals ({deals.length})
                  </h4>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs text-[#0D9488]"
                    onClick={() => setDealModalOpen(true)}
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                    Add deal
                  </Button>
                </div>
                {deals.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No deals linked to this contact yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {deals.map((deal) => {
                      const stageMeta = DEAL_STAGES.find((s) => s.id === deal.stage);
                      return (
                        <Link
                          key={deal._id}
                          to="/crm/pipeline"
                          className="block rounded-lg border border-border p-2.5 transition-colors hover:border-[#0D9488]"
                        >
                          <p className="text-xs font-semibold text-foreground">
                            {deal.title}
                          </p>
                          <div className="mt-1 flex items-center justify-between text-[11px]">
                            <span
                              className="font-medium"
                              style={{ color: stageMeta?.color }}
                            >
                              {stageMeta?.label ?? deal.stage}
                            </span>
                            <span className="font-bold text-[#0D9488]">
                              {formatINRCompact(deal.value, deal.purpose)}
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          ) : (
            <p className="text-xs text-muted-foreground">
              Contact details will appear here.
            </p>
          )}
        </aside>
      </div>

      {dealModalOpen && activeContact ? (
        <DealDialog
          open={dealModalOpen}
          defaultContactId={activeContact._id}
          onClose={() => setDealModalOpen(false)}
        />
      ) : null}
    </div>
  );
}
