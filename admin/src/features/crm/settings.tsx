import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  Copy,
  KeyRound,
  Plus,
  ShieldCheck,
  Trash2,
  Webhook,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { queryClient } from "@/app/query-client";
import { PageHeading } from "@/features/management/shared";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { ErrorState, PageLoading } from "@/components/feedback/states";
import type { CrmConfig, CrmQuickReply } from "./types";

function StatusPill({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
        ok
          ? "border-teal-200 bg-teal-50 text-[#0F766E] dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
          : "border-border bg-muted text-muted-foreground"
      }`}
    >
      {ok ? (
        <CheckCircle2 className="size-3.5" aria-hidden="true" />
      ) : (
        <XCircle className="size-3.5" aria-hidden="true" />
      )}
      {label}
    </span>
  );
}

/**
 * WhatsApp Cloud API settings (AES-256-GCM encrypted token storage) & Quick Replies.
 */
export default function CrmSettings() {
  const configQuery = useQuery({
    queryKey: ["crm", "config"],
    queryFn: ({ signal }) =>
      api.request<{ config: CrmConfig }>("/api/admin/crm/config", { signal }),
  });

  if (configQuery.isPending) return <PageLoading />;
  if (configQuery.isError || !configQuery.data) {
    return (
      <ErrorState
        error={configQuery.error}
        retry={() => void configQuery.refetch()}
      />
    );
  }

  return (
    <div className="management-page">
      <PageHeading
        title="CRM & WhatsApp Settings"
        description="Configure Meta WhatsApp Cloud API webhooks, AES-256-GCM encrypted credentials, and team quick replies."
      />
      <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-6">
        <WhatsAppConfigCard config={configQuery.data.config} />
        <div className="flex flex-col gap-6">
          <WebhookEndpointsCard config={configQuery.data.config} />
          <QuickRepliesCard />
        </div>
      </div>
    </div>
  );
}

function WhatsAppConfigCard({ config }: { config: CrmConfig }) {
  const [phoneNumberId, setPhoneNumberId] = useState(config.phoneNumberId);
  const [wabaId, setWabaId] = useState(config.wabaId);
  const [metaApiVersion, setMetaApiVersion] = useState(config.metaApiVersion || "v21.0");
  const [accessToken, setAccessToken] = useState("");
  const [verifyToken, setVerifyToken] = useState("");
  const [autoCreateDeals, setAutoCreateDeals] = useState(config.autoCreateDeals);

  const saveMutation = useMutation({
    mutationFn: (verify: boolean) =>
      api.request<{ config: CrmConfig }>("/api/admin/crm/config", {
        method: "PUT",
        body: JSON.stringify({
          phoneNumberId: phoneNumberId.trim(),
          wabaId: wabaId.trim(),
          metaApiVersion: metaApiVersion.trim() || "v21.0",
          autoCreateDeals,
          ...(accessToken.trim() ? { accessToken: accessToken.trim() } : {}),
          ...(verifyToken.trim() ? { verifyToken: verifyToken.trim() } : {}),
          verify,
        }),
      }),
    onSuccess: async (_res, verify) => {
      setAccessToken("");
      setVerifyToken("");
      await queryClient.invalidateQueries({ queryKey: ["crm", "config"] });
      toast.success(
        verify
          ? "Saved and verified with Meta Graph API"
          : "WhatsApp settings saved",
      );
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-[#0F2942] dark:text-white">
          <KeyRound className="size-4 text-[#0D9488]" aria-hidden="true" />
          WhatsApp Cloud API
        </CardTitle>
        <CardDescription>
          Access tokens are encrypted at rest with AES-256-GCM (ported from{" "}
          <code>wacrm</code>) and never returned to the browser.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="flex flex-wrap gap-2">
          <StatusPill ok={config.hasAppSecret} label="META_APP_SECRET" />
          <StatusPill ok={config.hasEncryptionKey} label="ENCRYPTION_KEY" />
          <StatusPill ok={config.hasVerifyToken} label="Verify token" />
          <StatusPill
            ok={config.hasAccessToken}
            label={config.tokenHint ? `Token ${config.tokenHint}` : "Token not set"}
          />
        </div>

        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate(false);
          }}
        >
          <FieldGroup>
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="wa-phone-id">Phone Number ID</FieldLabel>
                <Input
                  id="wa-phone-id"
                  placeholder="e.g. 123456789012345"
                  value={phoneNumberId}
                  onChange={(e) => setPhoneNumberId(e.target.value)}
                  disabled={saveMutation.isPending}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="wa-waba-id">WABA ID</FieldLabel>
                <Input
                  id="wa-waba-id"
                  placeholder="WhatsApp Business Account ID"
                  value={wabaId}
                  onChange={(e) => setWabaId(e.target.value)}
                  disabled={saveMutation.isPending}
                />
              </Field>
            </div>

            <Field>
              <FieldLabel htmlFor="wa-token">
                Permanent access token {config.hasAccessToken ? "(leave blank to keep)" : ""}
              </FieldLabel>
              <Input
                id="wa-token"
                type="password"
                autoComplete="off"
                placeholder="EAAG…"
                value={accessToken}
                onChange={(e) => setAccessToken(e.target.value)}
                disabled={saveMutation.isPending}
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="wa-verify">Webhook verify token</FieldLabel>
                <Input
                  id="wa-verify"
                  type="password"
                  autoComplete="off"
                  placeholder="Custom random string"
                  value={verifyToken}
                  onChange={(e) => setVerifyToken(e.target.value)}
                  disabled={saveMutation.isPending}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="wa-version">Graph API version</FieldLabel>
                <Input
                  id="wa-version"
                  value={metaApiVersion}
                  onChange={(e) => setMetaApiVersion(e.target.value)}
                  disabled={saveMutation.isPending}
                />
              </Field>
            </div>

            <label className="flex items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={autoCreateDeals}
                onChange={(e) => setAutoCreateDeals(e.target.checked)}
                className="size-4 rounded border-border accent-[#0D9488]"
              />
              <span>
                Automatically create a <strong>New lead</strong> deal when a new
                WhatsApp contact messages
              </span>
            </label>
          </FieldGroup>

          {saveMutation.isError ? <ErrorState error={saveMutation.error} /> : null}

          <div className="flex items-center gap-2 pt-1">
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? "Saving…" : "Save settings"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={saveMutation.isPending || !phoneNumberId.trim()}
              onClick={() => saveMutation.mutate(true)}
            >
              <ShieldCheck className="size-4" aria-hidden="true" />
              Save & verify with Meta
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function WebhookEndpointsCard({ config }: { config: CrmConfig }) {
  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://proppulse-blush.vercel.app";
  const waUrl = `${origin}/api/webhooks/whatsapp`;
  const leadUrl = `${origin}/api/webhooks/leads`;

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-[#0F2942] dark:text-white">
          <Webhook className="size-4 text-[#0D9488]" aria-hidden="true" />
          Inbound Webhooks
        </CardTitle>
        <CardDescription>
          HMAC-SHA256 verified WhatsApp endpoint + generic secret-protected endpoint
          ready for Instagram Lead Ads, Pabbly, Make, or Zapier.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-xs">
        <div>
          <p className="mb-1.5 font-medium text-foreground">
            WhatsApp Cloud API callback URL
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 truncate rounded-md border border-border bg-muted px-2.5 py-2">
              {waUrl}
            </code>
            <Button
              size="icon"
              variant="outline"
              onClick={() => void copy(waUrl, "WhatsApp webhook URL")}
              aria-label="Copy WhatsApp webhook URL"
            >
              <Copy className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium text-foreground">
              Instagram / External lead webhook
            </p>
            <StatusPill
              ok={config.hasLeadWebhookSecret}
              label={
                config.hasLeadWebhookSecret
                  ? "Secret configured"
                  : "Secret missing"
              }
            />
          </div>
          <div className="flex items-center gap-2">
            <code className="flex-1 truncate rounded-md border border-border bg-muted px-2.5 py-2">
              {leadUrl}
            </code>
            <Button
              size="icon"
              variant="outline"
              onClick={() => void copy(leadUrl, "Lead webhook URL")}
              aria-label="Copy lead webhook URL"
            >
              <Copy className="size-4" aria-hidden="true" />
            </Button>
          </div>
          <p className="mt-1.5 text-muted-foreground">
            Pass header <code>x-crm-secret</code> with JSON{" "}
            <code>{"{ name, phone, email, source, message, adHeadline }"}</code>.
          </p>
        </div>

        {config.lastWebhookAt ? (
          <p className="text-muted-foreground">
            Last webhook event:{" "}
            {new Date(config.lastWebhookAt).toLocaleString("en-IN")}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function QuickRepliesCard() {
  const [title, setTitle] = useState("");
  const [shortcut, setShortcut] = useState("");
  const [body, setBody] = useState("");

  const query = useQuery({
    queryKey: ["crm", "quick-replies"],
    queryFn: ({ signal }) =>
      api.request<{ quickReplies: CrmQuickReply[] }>(
        "/api/admin/crm/quick-replies",
        { signal },
      ),
  });

  const addMutation = useMutation({
    mutationFn: () =>
      api.request("/api/admin/crm/quick-replies", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          shortcut: shortcut.trim(),
          body: body.trim(),
        }),
      }),
    onSuccess: async () => {
      setTitle("");
      setShortcut("");
      setBody("");
      await queryClient.invalidateQueries({ queryKey: ["crm", "quick-replies"] });
      toast.success("Quick reply added");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      api.request(`/api/admin/crm/quick-replies/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["crm", "quick-replies"] });
      toast.success("Quick reply removed");
    },
  });

  const items = query.data?.quickReplies ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-[#0F2942] dark:text-white">
          Quick Replies ({items.length})
        </CardTitle>
        <CardDescription>
          Reusable snippets available directly inside the CRM Inbox composer.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="max-h-[220px] space-y-2 overflow-y-auto pr-1">
          {items.map((item) => (
            <div
              key={item._id}
              className="flex items-start justify-between gap-2 rounded-lg border border-border p-2.5 text-xs"
            >
              <div className="min-w-0">
                <p className="font-semibold text-foreground">
                  {item.title}
                  {item.shortcut ? (
                    <span className="ml-1.5 font-normal text-[#0D9488]">
                      /{item.shortcut}
                    </span>
                  ) : null}
                </p>
                <p className="mt-0.5 line-clamp-2 text-muted-foreground">
                  {item.body}
                </p>
              </div>
              <Button
                size="icon"
                variant="ghost"
                className="size-7 shrink-0 text-muted-foreground hover:text-destructive"
                aria-label={`Delete ${item.title}`}
                onClick={() => deleteMutation.mutate(item._id)}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
              </Button>
            </div>
          ))}
        </div>

        <form
          className="space-y-2.5 border-t border-border pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim() || !body.trim()) return;
            addMutation.mutate();
          }}
        >
          <div className="grid grid-cols-2 gap-2">
            <Input
              placeholder="Title (e.g. Site visit)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <Input
              placeholder="Shortcut (e.g. visit)"
              value={shortcut}
              onChange={(e) => setShortcut(e.target.value)}
            />
          </div>
          <Textarea
            rows={2}
            placeholder="Message snippet…"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          <Button
            type="submit"
            size="sm"
            disabled={!title.trim() || !body.trim() || addMutation.isPending}
          >
            <Plus className="size-4" aria-hidden="true" />
            Add snippet
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
