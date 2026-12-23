import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  Building2,
  Calendar,
  Check,
  Megaphone,
  MessageSquare,
  Plus,
  Search,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { queryClient } from "@/app/query-client";
import { PageHeading } from "@/features/management/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { ErrorState, PageLoading } from "@/components/feedback/states";
import {
  DEAL_STAGES,
  formatINRCompact,
  initials,
  type CrmDeal,
  type CrmDealStage,
  type CrmOverview,
  type CrmSource,
} from "./types";
import { ReferralSourceCard, SourceBadge } from "./referral-badge";
import { DealDialog } from "./deal-dialog";

/**
 * Kanban Sales Pipeline adapted from ArnasDon/wacrm (MIT)
 * — src/components/pipelines/pipeline-board.tsx & deal-card.tsx.
 */
export default function CrmPipeline() {
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"" | CrmSource>("");
  const [activeDealId, setActiveDealId] = useState<string | null>(null);
  const [editing, setEditing] = useState<{
    open: boolean;
    deal: CrmDeal | null;
    stage: CrmDealStage;
  }>({ open: false, deal: null, stage: "new" });

  const overviewQuery = useQuery({
    queryKey: ["crm", "overview"],
    queryFn: ({ signal }) =>
      api.request<{ overview: CrmOverview }>("/api/admin/crm/overview", { signal }),
  });

  const dealsQuery = useQuery({
    queryKey: ["crm", "deals", { search, sourceFilter }],
    queryFn: ({ signal }) => {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (sourceFilter) qs.set("source", sourceFilter);
      const suffix = qs.toString() ? `?${qs.toString()}` : "";
      return api.request<{ deals: CrmDeal[] }>(`/api/admin/crm/deals${suffix}`, {
        signal,
      });
    },
  });

  const moveMutation = useMutation({
    mutationFn: ({
      deal,
      newStage,
    }: {
      deal: CrmDeal;
      newStage: CrmDealStage;
    }) =>
      api.request<{ deal: CrmDeal }>(`/api/admin/crm/deals/${deal._id}`, {
        method: "PUT",
        body: JSON.stringify({
          stage: newStage,
          expectedVersion: deal.version,
        }),
      }),
    onMutate: async ({ deal, newStage }) => {
      const queryKey = ["crm", "deals", { search, sourceFilter }];
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<{ deals: CrmDeal[] }>(queryKey);
      if (previous) {
        queryClient.setQueryData<{ deals: CrmDeal[] }>(queryKey, {
          deals: previous.deals.map((d) =>
            d._id === deal._id
              ? {
                  ...d,
                  stage: newStage,
                  status:
                    newStage === "won"
                      ? "won"
                      : newStage === "lost"
                        ? "lost"
                        : "open",
                }
              : d,
          ),
        });
      }
      return { previous, queryKey };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(ctx.queryKey, ctx.previous);
      }
      toast.error(err instanceof Error ? err.message : "Could not move deal");
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: ["crm"] });
    },
    onSuccess: (_data, { newStage }) => {
      const label = DEAL_STAGES.find((s) => s.id === newStage)?.label ?? newStage;
      toast.success(`Moved to ${label}`);
    },
  });

  const deals = useMemo(() => dealsQuery.data?.deals ?? [], [dealsQuery.data]);
  const dealsByStage = useMemo(() => {
    const map = new Map<CrmDealStage, CrmDeal[]>();
    for (const s of DEAL_STAGES) map.set(s.id, []);
    for (const d of deals) {
      map.get(d.stage)?.push(d);
    }
    return map;
  }, [deals]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor),
  );

  const activeDeal = activeDealId
    ? deals.find((d) => d._id === activeDealId) ?? null
    : null;

  function handleDragStart(event: DragStartEvent) {
    setActiveDealId(String(event.active.id));
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveDealId(null);
    const { active, over } = event;
    if (!over) return;
    const dealId = String(active.id);
    const targetStage = String(over.id) as CrmDealStage;
    const deal = deals.find((d) => d._id === dealId);
    if (!deal || deal.stage === targetStage) return;
    if (!DEAL_STAGES.some((s) => s.id === targetStage)) return;
    moveMutation.mutate({ deal, newStage: targetStage });
  }

  const overview = overviewQuery.data?.overview;

  return (
    <div className="management-page">
      <PageHeading
        title="CRM Pipeline"
        description="Drag leads across stages as you follow up across WhatsApp, Instagram ads, and website inquiries."
      >
        <div className="flex items-center gap-2">
          <Button variant="outline" asChild>
            <Link to="/crm/inbox">
              <MessageSquare className="size-4" aria-hidden="true" />
              Open inbox
            </Link>
          </Button>
          <Button
            onClick={() => setEditing({ open: true, deal: null, stage: "new" })}
          >
            <Plus className="size-4" aria-hidden="true" />
            New deal
          </Button>
        </div>
      </PageHeading>

      <div className="metric-grid">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="metric-label text-sm font-medium text-muted-foreground">
              <span>Open deals</span>
              <TrendingUp aria-hidden="true" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="metric-value text-[#0F2942] dark:text-white">
              {overview?.openDeals ?? "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Active pipeline value{" "}
              <strong className="text-[#0D9488]">
                {overview ? formatINRCompact(overview.pipelineValue) : "—"}
              </strong>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="metric-label text-sm font-medium text-muted-foreground">
              <span>Unread chats</span>
              <MessageSquare aria-hidden="true" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="metric-value text-[#0D9488]">
              {overview?.unreadConversations ?? "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Messages waiting for reply
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="metric-label text-sm font-medium text-muted-foreground">
              <span>Ad referrals</span>
              <Megaphone aria-hidden="true" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="metric-value text-[#0F2942] dark:text-white">
              {overview?.adReferrals ?? "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Click-to-WhatsApp attribution
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="metric-label text-sm font-medium text-muted-foreground">
              <span>CRM contacts</span>
              <Users aria-hidden="true" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="metric-value text-[#0F2942] dark:text-white">
              {overview?.totalContacts ?? "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Closed won{" "}
              <strong className="text-foreground">
                {overview ? formatINRCompact(overview.wonValue) : "—"}
              </strong>
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="filter-panel flex flex-wrap items-center justify-between gap-4 py-3.5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="relative w-72 min-w-0">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              className="pl-9"
              placeholder="Search deal titles…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="w-48">
            <NativeSelect
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as "" | CrmSource)}
              aria-label="Filter deals by source"
            >
              <NativeSelectOption value="">All lead sources</NativeSelectOption>
              <NativeSelectOption value="whatsapp">WhatsApp</NativeSelectOption>
              <NativeSelectOption value="instagram">Instagram</NativeSelectOption>
              <NativeSelectOption value="website">Website</NativeSelectOption>
              <NativeSelectOption value="manual">Manual</NativeSelectOption>
            </NativeSelect>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          {deals.length} {deals.length === 1 ? "deal" : "deals"} shown · Drag cards or use Space + arrows
        </p>
      </div>

      {dealsQuery.isPending ? (
        <PageLoading />
      ) : dealsQuery.isError ? (
        <ErrorState
          error={dealsQuery.error}
          retry={() => void dealsQuery.refetch()}
        />
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={() => setActiveDealId(null)}
        >
          <div className="w-full min-w-0 overflow-x-auto pb-4">
            <div className="flex w-max min-w-full gap-3.5">
              {DEAL_STAGES.map((stage) => {
                const stageDeals = dealsByStage.get(stage.id) ?? [];
                const stageValue = stageDeals.reduce(
                  (sum, d) => sum + (Number(d.value) || 0),
                  0,
                );
                return (
                  <StageColumn
                    key={stage.id}
                    stage={stage}
                    deals={stageDeals}
                    totalValue={stageValue}
                    onAddDeal={() =>
                      setEditing({ open: true, deal: null, stage: stage.id })
                    }
                    onEditDeal={(deal) =>
                      setEditing({ open: true, deal, stage: deal.stage })
                    }
                  />
                );
              })}
            </div>
          </div>

          <DragOverlay>
            {activeDeal ? (
              <DealCard
                deal={activeDeal}
                color={
                  DEAL_STAGES.find((s) => s.id === activeDeal.stage)?.color ??
                  "#0D9488"
                }
                isOverlay
                onEdit={() => {}}
              />
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      {editing.open ? (
        <DealDialog
          key={editing.deal?._id || `new-${editing.stage}`}
          open={editing.open}
          deal={editing.deal}
          defaultStage={editing.stage}
          onClose={() =>
            setEditing({ open: false, deal: null, stage: "new" })
          }
        />
      ) : null}
    </div>
  );
}

function StageColumn({
  stage,
  deals,
  totalValue,
  onAddDeal,
  onEditDeal,
}: {
  stage: (typeof DEAL_STAGES)[number];
  deals: CrmDeal[];
  totalValue: number;
  onAddDeal: () => void;
  onEditDeal: (deal: CrmDeal) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });

  return (
    <section
      ref={setNodeRef}
      aria-label={stage.label}
      className={`flex min-h-[460px] w-[268px] shrink-0 flex-col rounded-xl border transition-colors ${
        isOver
          ? "border-[#0D9488] bg-[#F0FDFA]/80 dark:bg-teal-950/30"
          : "border-border bg-card"
      }`}
    >
      <div
        className="flex items-center justify-between gap-2 rounded-t-xl border-b border-border px-3.5 py-3"
        style={{ borderTop: `3px solid ${stage.color}` }}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-sm font-semibold text-[#0F2942] dark:text-foreground">
              {stage.label}
            </h2>
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-muted px-1.5 text-[11px] font-semibold text-foreground">
              {deals.length}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {totalValue > 0 ? formatINRCompact(totalValue) : stage.description}
          </p>
        </div>
        <Button
          size="icon"
          variant="ghost"
          className="size-7 shrink-0"
          onClick={onAddDeal}
          aria-label={`Add deal to ${stage.label}`}
        >
          <Plus className="size-4" aria-hidden="true" />
        </Button>
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-2.5">
        {deals.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-border/80 px-3 py-8 text-center text-xs text-muted-foreground">
            Drop a lead here
          </div>
        ) : (
          deals.map((deal) => (
            <DraggableDealCard
              key={deal._id}
              deal={deal}
              color={stage.color}
              onEdit={onEditDeal}
            />
          ))
        )}
      </div>
    </section>
  );
}

function DraggableDealCard({
  deal,
  color,
  onEdit,
}: {
  deal: CrmDeal;
  color: string;
  onEdit: (deal: CrmDeal) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: deal._id });

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={isDragging ? "opacity-40" : ""}
    >
      <DealCard deal={deal} color={color} onEdit={onEdit} />
    </div>
  );
}

function DealCard({
  deal,
  color,
  onEdit,
  isOverlay = false,
}: {
  deal: CrmDeal;
  color: string;
  onEdit: (deal: CrmDeal) => void;
  isOverlay?: boolean;
}) {
  const contactName =
    deal.contact?.name || deal.contact?.phone || "No contact";
  const closeText = deal.expectedCloseDate
    ? new Date(deal.expectedCloseDate).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
      })
    : null;

  return (
    <button
      type="button"
      onClick={(e) => {
        if (isOverlay) return;
        e.stopPropagation();
        onEdit(deal);
      }}
      className={`group relative w-full cursor-pointer rounded-lg border bg-background py-3 pl-3.5 pr-3 text-left transition-all ${
        isOverlay
          ? "border-[#0D9488] shadow-xl"
          : "border-border shadow-xs hover:border-[#0D9488]/60 hover:shadow-md"
      }`}
    >
      <span
        aria-hidden="true"
        className="absolute left-0 top-0 h-full w-1 rounded-l-lg"
        style={{ backgroundColor: color }}
      />

      <div className="flex items-start justify-between gap-2">
        <span className="line-clamp-2 text-[13px] font-semibold leading-snug text-[#0F172A] dark:text-foreground">
          {deal.title}
        </span>
        {deal.status === "won" ? (
          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-teal-100 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-300">
            <Check className="size-2.5" aria-hidden="true" />
            Won
          </span>
        ) : deal.status === "lost" ? (
          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
            <X className="size-2.5" aria-hidden="true" />
            Lost
          </span>
        ) : null}
      </div>

      <div className="mt-2 flex items-center gap-2">
        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#0F2942] text-[10px] font-semibold text-white">
          {initials(deal.contact?.name, deal.contact?.phone)}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {contactName}
        </span>
      </div>

      {deal.property ? (
        <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Building2 className="size-3 shrink-0" aria-hidden="true" />
          <span className="truncate">{deal.property.title}</span>
        </div>
      ) : null}

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <SourceBadge source={deal.source} />
        {deal.contact?.referralSource ? (
          <ReferralSourceCard referral={deal.contact.referralSource} compact />
        ) : null}
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border/70 pt-2">
        <span className="text-sm font-bold text-[#0D9488]">
          {formatINRCompact(deal.value, deal.purpose)}
        </span>
        {closeText ? (
          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
            <Calendar className="size-3" aria-hidden="true" />
            {closeText}
          </span>
        ) : null}
      </div>
    </button>
  );
}
