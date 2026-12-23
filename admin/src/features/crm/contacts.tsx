import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  MessageSquare,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import type { PageDTO } from "@buildestate/contracts";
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { ErrorState, PageLoading } from "@/components/feedback/states";
import {
  formatRelativeTime,
  type CrmContact,
  type CrmSource,
} from "./types";
import { ReferralSourceCard, SourceBadge } from "./referral-badge";

/**
 * CRM Contacts Directory with CSV Import (phone deduplication + referral source).
 * Adapted from ArnasDon/wacrm (MIT) — src/components/contacts/.
 */
export default function CrmContacts() {
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"" | CrmSource>("");
  const [referralOnly, setReferralOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<{ open: boolean; contact: CrmContact | null }>({
    open: false,
    contact: null,
  });
  const [importOpen, setImportOpen] = useState(false);

  const query = useQuery({
    queryKey: ["crm", "contacts", { search, sourceFilter, referralOnly, page }],
    queryFn: ({ signal }) => {
      const qs = new URLSearchParams({ page: String(page), limit: "20" });
      if (search.trim()) qs.set("search", search.trim());
      if (sourceFilter) qs.set("source", sourceFilter);
      if (referralOnly) qs.set("hasReferral", "true");
      return api.request<{ contacts: CrmContact[]; pagination: PageDTO }>(
        `/api/admin/crm/contacts?${qs.toString()}`,
        { signal },
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      api.request(`/api/admin/crm/contacts/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["crm"] });
      toast.success("Contact deleted");
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    },
  });

  const contacts = query.data?.contacts ?? [];
  const pagination = query.data?.pagination;

  return (
    <div className="management-page">
      <PageHeading
        title="CRM Contacts"
        description="Unified buyer & tenant directory with phone deduplication, tags, and Instagram/Meta ad referral attribution."
      >
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setImportOpen(true)}>
            <Upload className="size-4" aria-hidden="true" />
            Import CSV
          </Button>
          <Button onClick={() => setEditing({ open: true, contact: null })}>
            <Plus className="size-4" aria-hidden="true" />
            Add contact
          </Button>
        </div>
      </PageHeading>

      <div className="filter-panel flex items-center justify-between gap-4 py-3.5">
        <div className="flex items-center gap-3">
          <div className="relative w-80">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              className="pl-9"
              placeholder="Search name, phone, or email…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="w-44">
            <NativeSelect
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value as "" | CrmSource);
                setPage(1);
              }}
              aria-label="Filter contacts by source"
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
            variant={referralOnly ? "default" : "outline"}
            size="sm"
            onClick={() => {
              setReferralOnly((v) => !v);
              setPage(1);
            }}
          >
            Ad referrals only
          </Button>
        </div>
        <span className="text-xs text-muted-foreground">
          {pagination?.total ?? 0} total contacts
        </span>
      </div>

      {query.isPending ? (
        <PageLoading />
      ) : query.isError ? (
        <ErrorState error={query.error} retry={() => void query.refetch()} />
      ) : (
        <div className="rounded-xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Contact</TableHead>
                <TableHead>Phone / Handle</TableHead>
                <TableHead>Source & Attribution</TableHead>
                <TableHead>Tags</TableHead>
                <TableHead>Last activity</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {contacts.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-10 text-center text-sm text-muted-foreground"
                  >
                    No contacts found. Add one manually or import a CSV.
                  </TableCell>
                </TableRow>
              ) : (
                contacts.map((c) => (
                  <TableRow key={c._id}>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => setEditing({ open: true, contact: c })}
                        className="table-stack text-left hover:text-[#0D9488]"
                      >
                        <strong>{c.name}</strong>
                        {c.email ? <span>{c.email}</span> : null}
                      </button>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {c.phone || (c.waUsername ? `@${c.waUsername}` : "—")}
                    </TableCell>
                    <TableCell>
                      <div className="flex max-w-[240px] flex-col items-start gap-1">
                        <SourceBadge source={c.source} />
                        {c.referralSource ? (
                          <ReferralSourceCard
                            referral={c.referralSource}
                            compact
                          />
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {(c.tags || []).slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="rounded border border-border bg-muted px-1.5 py-0.5 text-[11px]"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatRelativeTime(c.lastMessageAt || c.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button size="sm" variant="ghost" asChild>
                          <Link to={`/crm/inbox?contact=${c._id}`}>
                            <MessageSquare className="size-4" aria-hidden="true" />
                            Chat
                          </Link>
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-8 text-muted-foreground hover:text-destructive"
                          aria-label={`Delete ${c.name}`}
                          disabled={deleteMutation.isPending}
                          onClick={() => deleteMutation.mutate(c._id)}
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          {pagination && pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
              <span>
                Page {pagination.currentPage} of {pagination.totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!pagination.hasPreviousPage}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!pagination.hasNextPage}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {editing.open ? (
        <ContactSheet
          key={editing.contact?._id || "new-contact"}
          contact={editing.contact}
          onClose={() => setEditing({ open: false, contact: null })}
        />
      ) : null}

      {importOpen ? (
        <ImportCsvSheet onClose={() => setImportOpen(false)} />
      ) : null}
    </div>
  );
}

function ContactSheet({
  contact,
  onClose,
}: {
  contact: CrmContact | null;
  onClose: () => void;
}) {
  const isEdit = Boolean(contact);
  const [name, setName] = useState(contact?.name || "");
  const [phone, setPhone] = useState(contact?.phone || "");
  const [email, setEmail] = useState(contact?.email || "");
  const [source, setSource] = useState<CrmSource>(contact?.source || "manual");
  const [tags, setTags] = useState((contact?.tags || []).join(", "));
  const [notes, setNotes] = useState(contact?.notes || "");

  const mutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        source,
        tags: tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        notes: notes.trim(),
      };
      return isEdit && contact
        ? api.request(`/api/admin/crm/contacts/${contact._id}`, {
            method: "PUT",
            body: JSON.stringify(payload),
          })
        : api.request("/api/admin/crm/contacts", {
            method: "POST",
            body: JSON.stringify(payload),
          });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["crm"] });
      toast.success(isEdit ? "Contact updated" : "Contact added");
      onClose();
    },
  });

  return (
    <Sheet open onOpenChange={(next) => !next && !mutation.isPending && onClose()}>
      <SheetContent className="w-[440px] overflow-y-auto sm:max-w-[440px]">
        <SheetHeader>
          <SheetTitle>{isEdit ? "Edit contact" : "Add CRM contact"}</SheetTitle>
          <SheetDescription>
            10-digit Indian mobile numbers are automatically normalized to +91.
          </SheetDescription>
        </SheetHeader>
        <form
          className="flex flex-col gap-5 px-4 pb-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            mutation.mutate();
          }}
        >
          {contact?.referralSource ? (
            <ReferralSourceCard
              referral={contact.referralSource}
              receivedAt={contact.referralReceivedAt}
            />
          ) : null}
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="c-name">Full name</FieldLabel>
              <Input
                id="c-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={mutation.isPending}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="c-phone">Phone / WhatsApp</FieldLabel>
              <Input
                id="c-phone"
                placeholder="+91 98200 00000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={mutation.isPending}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="c-email">Email</FieldLabel>
              <Input
                id="c-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={mutation.isPending}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="c-source">Source</FieldLabel>
              <NativeSelect
                id="c-source"
                value={source}
                onChange={(e) => setSource(e.target.value as CrmSource)}
                disabled={mutation.isPending}
              >
                <NativeSelectOption value="whatsapp">WhatsApp</NativeSelectOption>
                <NativeSelectOption value="instagram">Instagram</NativeSelectOption>
                <NativeSelectOption value="website">Website</NativeSelectOption>
                <NativeSelectOption value="manual">Manual</NativeSelectOption>
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel htmlFor="c-tags">Tags (comma separated)</FieldLabel>
              <Input
                id="c-tags"
                placeholder="pune, 3bhk, hot-lead"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                disabled={mutation.isPending}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="c-notes">Notes</FieldLabel>
              <Textarea
                id="c-notes"
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                disabled={mutation.isPending}
              />
            </Field>
          </FieldGroup>
          {mutation.isError ? <ErrorState error={mutation.error} /> : null}
          <SheetFooter className="flex-row justify-end gap-2 px-0">
            <Button
              type="button"
              variant="ghost"
              disabled={mutation.isPending}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending || !name.trim()}>
              {mutation.isPending ? "Saving…" : isEdit ? "Save contact" : "Create contact"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function parseCsvText(csv: string) {
  const lines = csv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];
  const header = lines[0].toLowerCase().split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
  const hasHeader = header.some((h) => ["name", "phone", "email"].includes(h));
  const dataLines = hasHeader ? lines.slice(1) : lines;

  return dataLines.map((line) => {
    const cols = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    if (hasHeader) {
      const idx = (key: string) => header.indexOf(key);
      return {
        name: idx("name") >= 0 ? cols[idx("name")] : "",
        phone: idx("phone") >= 0 ? cols[idx("phone")] : "",
        email: idx("email") >= 0 ? cols[idx("email")] : "",
        source: idx("source") >= 0 ? cols[idx("source")] : "manual",
        tags: idx("tags") >= 0 ? cols[idx("tags")] : "",
      };
    }
    return { name: cols[0] || "", phone: cols[1] || "", email: cols[2] || "", source: "manual", tags: "" };
  });
}

function ImportCsvSheet({ onClose }: { onClose: () => void }) {
  const [csv, setCsv] = useState(
    "name,phone,email,source,tags\nAarav Joshi,9820112233,aarav@example.com,instagram,pune;2bhk",
  );

  const parsed = parseCsvText(csv).map((r) => ({
    ...r,
    tags: typeof r.tags === "string" ? r.tags.replaceAll(";", ",") : r.tags,
  }));

  const mutation = useMutation({
    mutationFn: () =>
      api.request<{ imported: number; skipped: number; errors: string[] }>(
        "/api/admin/crm/contacts/import",
        {
          method: "POST",
          body: JSON.stringify({ contacts: parsed }),
        },
      ),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: ["crm"] });
      toast.success(`Imported ${res.imported} contacts (${res.skipped} skipped)`);
      onClose();
    },
  });

  return (
    <Sheet open onOpenChange={(next) => !next && !mutation.isPending && onClose()}>
      <SheetContent className="w-[500px] overflow-y-auto sm:max-w-[500px]">
        <SheetHeader>
          <SheetTitle>Import contacts from CSV</SheetTitle>
          <SheetDescription>
            Paste CSV rows with columns: <code>name,phone,email,source,tags</code>.
            Duplicate phone numbers are skipped automatically.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-4 px-4 pb-6">
          <Textarea
            rows={10}
            className="font-mono text-xs"
            value={csv}
            onChange={(e) => setCsv(e.target.value)}
            disabled={mutation.isPending}
          />
          <p className="text-xs text-muted-foreground">
            Detected <strong>{parsed.length}</strong> contact row(s) ready to import.
          </p>
          {mutation.isError ? <ErrorState error={mutation.error} /> : null}
          <SheetFooter className="flex-row justify-end gap-2 px-0">
            <Button variant="ghost" onClick={onClose} disabled={mutation.isPending}>
              Cancel
            </Button>
            <Button
              disabled={mutation.isPending || parsed.length === 0}
              onClick={() => mutation.mutate()}
            >
              {mutation.isPending ? "Importing…" : `Import ${parsed.length} contacts`}
            </Button>
          </SheetFooter>
        </div>
      </SheetContent>
    </Sheet>
  );
}
