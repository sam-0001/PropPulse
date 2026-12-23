import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { queryClient } from "@/app/query-client";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { ErrorState } from "@/components/feedback/states";
import {
  DEAL_STAGES,
  type CrmContact,
  type CrmDeal,
  type CrmDealStage,
  type CrmPropertyRef,
  type CrmPurpose,
  type CrmSource,
} from "./types";
import { ReferralSourceCard } from "./referral-badge";

interface DealDialogProps {
  open: boolean;
  deal?: CrmDeal | null;
  defaultStage?: CrmDealStage;
  defaultContactId?: string;
  onClose: () => void;
}

export function DealDialog({
  open,
  deal,
  defaultStage = "new",
  defaultContactId = "",
  onClose,
}: DealDialogProps) {
  const isEdit = Boolean(deal);
  const [title, setTitle] = useState(deal?.title || "");
  const [contactId, setContactId] = useState(deal?.contactId || defaultContactId);
  const [propertyId, setPropertyId] = useState(deal?.propertyId || "");
  const [stage, setStage] = useState<CrmDealStage>(deal?.stage || defaultStage);
  const [purpose, setPurpose] = useState<CrmPurpose>(deal?.purpose || "sale");
  const [source, setSource] = useState<CrmSource>(deal?.source || "whatsapp");
  const [value, setValue] = useState(deal?.value ? String(deal.value) : "");
  const [expectedCloseDate, setExpectedCloseDate] = useState(
    deal?.expectedCloseDate ? deal.expectedCloseDate.slice(0, 10) : "",
  );
  const [notes, setNotes] = useState(deal?.notes || "");

  const contactsQuery = useQuery({
    queryKey: ["crm", "contacts", "picker"],
    queryFn: ({ signal }) =>
      api.request<{ contacts: CrmContact[] }>(
        "/api/admin/crm/contacts?limit=100",
        { signal },
      ),
    enabled: open,
  });

  const propertiesQuery = useQuery({
    queryKey: ["crm", "properties", "picker"],
    queryFn: ({ signal }) =>
      api.request<{ properties: CrmPropertyRef[] }>(
        "/api/admin/properties?limit=100&status=active",
        { signal },
      ),
    enabled: open,
  });

  const invalidate = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["crm"] }),
      queryClient.invalidateQueries({ queryKey: ["activity"] }),
    ]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        title: title.trim(),
        contactId,
        propertyId: propertyId || null,
        stage,
        purpose,
        source,
        value: Number(value) || 0,
        expectedCloseDate: expectedCloseDate || null,
        notes: notes.trim(),
        ...(isEdit && deal ? { expectedVersion: deal.version } : {}),
      };
      if (isEdit && deal) {
        return api.request<{ deal: CrmDeal }>(`/api/admin/crm/deals/${deal._id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      }
      return api.request<{ deal: CrmDeal }>("/api/admin/crm/deals", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    onSuccess: async () => {
      await invalidate();
      toast.success(isEdit ? "Deal updated" : "Deal added to pipeline");
      onClose();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () =>
      api.request(`/api/admin/crm/deals/${deal!._id}`, { method: "DELETE" }),
    onSuccess: async () => {
      await invalidate();
      toast.success("Deal deleted");
      onClose();
    },
  });

  const busy = saveMutation.isPending || deleteMutation.isPending;

  return (
    <Sheet open={open} onOpenChange={(next) => !next && !busy && onClose()}>
      <SheetContent className="w-[460px] overflow-y-auto sm:max-w-[460px]">
        <SheetHeader>
          <SheetTitle>{isEdit ? "Edit deal" : "New pipeline deal"}</SheetTitle>
          <SheetDescription>
            Track buyer/tenant progress from first inquiry to closing.
          </SheetDescription>
        </SheetHeader>

        <form
          className="flex flex-col gap-5 px-4 pb-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim() || (!isEdit && !contactId)) return;
            saveMutation.mutate();
          }}
        >
          {deal?.contact?.referralSource ? (
            <ReferralSourceCard
              referral={deal.contact.referralSource}
              receivedAt={deal.contact.referralReceivedAt}
            />
          ) : null}

          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="deal-title">Deal title</FieldLabel>
              <Input
                id="deal-title"
                required
                maxLength={180}
                placeholder="e.g. Solstice 4BHK Villa — Weekend visit"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={busy}
              />
            </Field>

            {!isEdit ? (
              <Field>
                <FieldLabel htmlFor="deal-contact">Contact</FieldLabel>
                <NativeSelect
                  id="deal-contact"
                  required
                  value={contactId}
                  onChange={(e) => setContactId(e.target.value)}
                  disabled={busy}
                >
                  <NativeSelectOption value="">Select a contact…</NativeSelectOption>
                  {(contactsQuery.data?.contacts || []).map((c) => (
                    <NativeSelectOption key={c._id} value={c._id}>
                      {c.name} {c.phone ? `(${c.phone})` : ""}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
            ) : deal?.contact ? (
              <div className="rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-sm">
                <p className="font-medium text-foreground">{deal.contact.name}</p>
                <p className="text-xs text-muted-foreground">
                  {deal.contact.phone || deal.contact.email || "No phone recorded"}
                </p>
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="deal-stage">Stage</FieldLabel>
                <NativeSelect
                  id="deal-stage"
                  value={stage}
                  onChange={(e) => setStage(e.target.value as CrmDealStage)}
                  disabled={busy}
                >
                  {DEAL_STAGES.map((s) => (
                    <NativeSelectOption key={s.id} value={s.id}>
                      {s.label}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>

              <Field>
                <FieldLabel htmlFor="deal-purpose">Purpose</FieldLabel>
                <NativeSelect
                  id="deal-purpose"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value as CrmPurpose)}
                  disabled={busy}
                >
                  <NativeSelectOption value="sale">Sale</NativeSelectOption>
                  <NativeSelectOption value="rent">Rent / Lease</NativeSelectOption>
                </NativeSelect>
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="deal-value">
                  Value (₹ {purpose === "rent" ? "/ month" : "INR"})
                </FieldLabel>
                <Input
                  id="deal-value"
                  type="number"
                  min={0}
                  step="1000"
                  placeholder={purpose === "rent" ? "38000" : "8500000"}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  disabled={busy}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="deal-source">Source</FieldLabel>
                <NativeSelect
                  id="deal-source"
                  value={source}
                  onChange={(e) => setSource(e.target.value as CrmSource)}
                  disabled={busy}
                >
                  <NativeSelectOption value="whatsapp">WhatsApp</NativeSelectOption>
                  <NativeSelectOption value="instagram">Instagram</NativeSelectOption>
                  <NativeSelectOption value="website">Website</NativeSelectOption>
                  <NativeSelectOption value="manual">Manual</NativeSelectOption>
                </NativeSelect>
              </Field>
            </div>

            <Field>
              <FieldLabel htmlFor="deal-property">Linked property (optional)</FieldLabel>
              <NativeSelect
                id="deal-property"
                value={propertyId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setPropertyId(nextId);
                  const found = propertiesQuery.data?.properties?.find((p) => p._id === nextId);
                  if (found && !value) {
                    setValue(String(found.price));
                    setPurpose(found.availability);
                  }
                }}
                disabled={busy}
              >
                <NativeSelectOption value="">No specific property</NativeSelectOption>
                {(propertiesQuery.data?.properties || []).map((p) => (
                  <NativeSelectOption key={p._id} value={p._id}>
                    {p.title}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>

            <Field>
              <FieldLabel htmlFor="deal-close">Expected close date</FieldLabel>
              <Input
                id="deal-close"
                type="date"
                value={expectedCloseDate}
                onChange={(e) => setExpectedCloseDate(e.target.value)}
                disabled={busy}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="deal-notes">Notes</FieldLabel>
              <Textarea
                id="deal-notes"
                rows={4}
                maxLength={2000}
                placeholder="Site visit notes, buyer budget, financing details…"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                disabled={busy}
              />
            </Field>
          </FieldGroup>

          {saveMutation.isError ? <ErrorState error={saveMutation.error} /> : null}
          {deleteMutation.isError ? <ErrorState error={deleteMutation.error} /> : null}

          <SheetFooter className="flex-row items-center justify-between gap-2 px-0 pt-2">
            {isEdit ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                disabled={busy}
                onClick={() => deleteMutation.mutate()}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Delete
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={busy || !title.trim() || (!isEdit && !contactId)}
              >
                {saveMutation.isPending
                  ? "Saving…"
                  : isEdit
                    ? "Save deal"
                    : "Create deal"}
              </Button>
            </div>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
