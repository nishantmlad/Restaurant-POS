"use client";

import { useState } from "react";
import { Copy, Eye, EyeOff, RefreshCw, ScrollText, ShieldCheck, Unplug } from "lucide-react";
import { toast } from "sonner";
import { SettingsTabs } from "@/components/settings/settings-tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  useAggregatorLogs,
  useAggregatorMenuPricing,
  useAggregatorsOverview,
  useDisconnectAggregatorConnection,
  useSaveAggregatorConnection,
  useSaveAggregatorMenuPricing,
  useSyncAggregatorMenu,
  useTestAggregatorConnection,
  useToggleAggregatorConnection,
  type AggregatorConnectionView,
} from "@/hooks/use-aggregators";
import { useBranch } from "@/hooks/use-branch";
import { ApiError } from "@/lib/api";
import { formatCurrency } from "@/lib/format";

function SecretField({
  id,
  label,
  value,
  placeholder,
  error,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  placeholder?: string | null;
  error?: boolean;
  onChange: (v: string) => void;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder ?? `Enter ${label}`}
          className={`pr-9 ${error ? "border-destructive focus-visible:ring-destructive" : ""}`}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          aria-label={show ? `Hide ${label}` : `Show ${label}`}
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

function PlatformCard({
  platformCode,
  platformName,
  accentClass,
  conn,
  branchId,
}: {
  platformCode: "SWIGGY" | "ZOMATO";
  platformName: string;
  accentClass: string;
  conn?: AggregatorConnectionView;
  branchId: string | null;
}) {
  const save = useSaveAggregatorConnection();
  const test = useTestAggregatorConnection();
  const toggle = useToggleAggregatorConnection();
  const disconnect = useDisconnectAggregatorConnection();
  const syncMenu = useSyncAggregatorMenu();

  const [expanded, setExpanded] = useState(Boolean(conn?.isEnabled));
  const [integrationName, setIntegrationName] = useState(conn?.integrationName ?? platformName);
  const [method, setMethod] = useState<"DIRECT_API" | "MIDDLEWARE">(conn?.method ?? "DIRECT_API");
  const [environment, setEnvironment] = useState<"SANDBOX" | "PRODUCTION">(conn?.environment ?? "SANDBOX");
  const [apiBaseUrl, setApiBaseUrl] = useState(conn?.apiBaseUrl ?? "");
  const [externalRestaurantId, setExternalRestaurantId] = useState(conn?.externalRestaurantId ?? "");
  const [externalOutletId, setExternalOutletId] = useState(conn?.outletMappings?.[0]?.externalOutletId ?? "");
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [refreshToken, setRefreshToken] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [errors, setErrors] = useState<{
    apiBaseUrl?: string;
    externalOutletId?: string;
    credentials?: string;
  }>({});

  const isEnabled = Boolean(conn?.isEnabled);
  const status = conn?.status ?? "DISABLED";

  const statusBadge =
    status === "CONNECTED"
      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
      : status === "CONFIGURED"
        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
        : status === "ERROR"
          ? "bg-destructive/15 text-destructive"
          : "bg-muted text-muted-foreground";

  const handleToggle = async (next: boolean) => {
    setExpanded(next);
    if (!conn) return;
    toggle.mutate(
      { id: conn.id, enabled: next },
      {
        onSuccess: () =>
          toast.success(`${platformName} ${next ? "enabled" : "disabled"}`),
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : "Could not update toggle"),
      },
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: typeof errors = {};
    const base = apiBaseUrl.trim();
    if (!base || !/^https?:\/\/.+/i.test(base)) {
      nextErrors.apiBaseUrl = "Enter a valid URL starting with http:// or https://";
    }
    if (!externalOutletId.trim()) {
      nextErrors.externalOutletId = "Outlet ID is required for the current branch";
    }
    const hasNewCreds = Boolean(
      apiKey.trim() || accessToken.trim() || (clientId.trim() && clientSecret.trim()),
    );
    const hasSavedCreds = Boolean(
      conn?.maskedSecrets.apiKey ||
        conn?.maskedSecrets.accessToken ||
        (conn?.maskedSecrets.clientId && conn?.maskedSecrets.clientSecret),
    );
    if (!hasNewCreds && !hasSavedCreds) {
      nextErrors.credentials = "Enter an API Key, Access Token, or Client ID & Client Secret";
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      toast.error(Object.values(nextErrors)[0]);
      return;
    }
    setErrors({});
    save.mutate(
      {
        platformCode,
        integrationName: integrationName.trim() || platformName,
        method,
        providerCode:
          method === "MIDDLEWARE"
            ? "URBANPIPER"
            : platformCode === "SWIGGY"
              ? "SWIGGY_DIRECT"
              : "ZOMATO_DIRECT",
        environment,
        apiBaseUrl: apiBaseUrl.trim() || null,
        externalRestaurantId: externalRestaurantId.trim() || null,
        ...(clientId ? { clientId } : {}),
        ...(clientSecret ? { clientSecret } : {}),
        ...(apiKey ? { apiKey } : {}),
        ...(accessToken ? { accessToken } : {}),
        ...(refreshToken ? { refreshToken } : {}),
        ...(webhookSecret ? { webhookSecret } : {}),
        ...(branchId && externalOutletId.trim()
          ? { outletMappings: [{ branchId, externalOutletId: externalOutletId.trim() }] }
          : {}),
      },
      {
        onSuccess: () => {
          toast.success(`${platformName} configuration saved`);
          setClientId("");
          setClientSecret("");
          setApiKey("");
          setAccessToken("");
          setRefreshToken("");
          setWebhookSecret("");
        },
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : "Could not save configuration"),
      },
    );
  };

  return (
    <Card className="flex flex-col gap-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className={`flex h-11 w-11 items-center justify-center rounded-xl font-bold text-white ${accentClass}`}>
            {platformCode === "SWIGGY" ? "S" : "Z"}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-foreground">{platformName}</h2>
              <Badge className={statusBadge}>{status}</Badge>
              <Badge variant="outline" className="text-[11px]">
                {isEnabled ? "Enabled" : "Disabled"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {conn?.providerName ?? (method === "MIDDLEWARE" ? "UrbanPiper Middleware" : `${platformName} Direct API`)}
              {conn?.lastSyncAt ? ` · Last sync ${new Date(conn.lastSyncAt).toLocaleString()}` : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            {expanded ? "ON" : "OFF"}
          </span>
          <Switch checked={expanded} onCheckedChange={handleToggle} />
        </div>
      </div>

      {conn?.lastTestMessage && (
        <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
          Last test: {conn.lastTestMessage}
        </p>
      )}

      {expanded && (
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 border-t border-border pt-4 sm:grid-cols-2">
          {errors.credentials && (
            <div className="sm:col-span-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {errors.credentials}
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${platformCode}-name`}>Integration Name</Label>
            <Input
              id={`${platformCode}-name`}
              value={integrationName}
              onChange={(e) => setIntegrationName(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${platformCode}-method`}>Integration Method</Label>
            <select
              id={`${platformCode}-method`}
              value={method}
              onChange={(e) => setMethod(e.target.value as "DIRECT_API" | "MIDDLEWARE")}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="DIRECT_API">Direct API Integration</option>
              <option value="MIDDLEWARE">Third-Party Middleware (UrbanPiper)</option>
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${platformCode}-env`}>Environment</Label>
            <select
              id={`${platformCode}-env`}
              value={environment}
              onChange={(e) => setEnvironment(e.target.value as "SANDBOX" | "PRODUCTION")}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="SANDBOX">Sandbox</option>
              <option value="PRODUCTION">Production</option>
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${platformCode}-base`}>API Base URL *</Label>
            <Input
              id={`${platformCode}-base`}
              value={apiBaseUrl}
              onChange={(e) => {
                setApiBaseUrl(e.target.value);
                if (errors.apiBaseUrl) setErrors((p) => ({ ...p, apiBaseUrl: undefined }));
              }}
              placeholder="https://api.partner.example.com"
              className={errors.apiBaseUrl ? "border-destructive focus-visible:ring-destructive" : ""}
            />
            {errors.apiBaseUrl && (
              <p className="text-xs text-destructive">{errors.apiBaseUrl}</p>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${platformCode}-rest`}>Restaurant ID</Label>
            <Input
              id={`${platformCode}-rest`}
              value={externalRestaurantId}
              onChange={(e) => setExternalRestaurantId(e.target.value)}
              placeholder="External Restaurant ID"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${platformCode}-outlet`}>Outlet ID (Current Branch) *</Label>
            <Input
              id={`${platformCode}-outlet`}
              value={externalOutletId}
              onChange={(e) => {
                setExternalOutletId(e.target.value);
                if (errors.externalOutletId) setErrors((p) => ({ ...p, externalOutletId: undefined }));
              }}
              placeholder="External Outlet ID"
              className={errors.externalOutletId ? "border-destructive focus-visible:ring-destructive" : ""}
            />
            {errors.externalOutletId && (
              <p className="text-xs text-destructive">{errors.externalOutletId}</p>
            )}
          </div>

          <SecretField
            id={`${platformCode}-cid`}
            label={method === "MIDDLEWARE" ? "API Username / Client ID" : "API Client ID"}
            value={clientId}
            placeholder={conn?.maskedSecrets.clientId}
            error={Boolean(errors.credentials)}
            onChange={(v) => {
              setClientId(v);
              if (errors.credentials) setErrors((p) => ({ ...p, credentials: undefined }));
            }}
          />
          <SecretField
            id={`${platformCode}-csec`}
            label="API Client Secret"
            value={clientSecret}
            placeholder={conn?.maskedSecrets.clientSecret}
            error={Boolean(errors.credentials)}
            onChange={(v) => {
              setClientSecret(v);
              if (errors.credentials) setErrors((p) => ({ ...p, credentials: undefined }));
            }}
          />
          <SecretField
            id={`${platformCode}-key`}
            label="API Key"
            value={apiKey}
            placeholder={conn?.maskedSecrets.apiKey}
            error={Boolean(errors.credentials)}
            onChange={(v) => {
              setApiKey(v);
              if (errors.credentials) setErrors((p) => ({ ...p, credentials: undefined }));
            }}
          />
          <SecretField
            id={`${platformCode}-tok`}
            label="Access Token"
            value={accessToken}
            placeholder={conn?.maskedSecrets.accessToken}
            error={Boolean(errors.credentials)}
            onChange={(v) => {
              setAccessToken(v);
              if (errors.credentials) setErrors((p) => ({ ...p, credentials: undefined }));
            }}
          />
          <SecretField
            id={`${platformCode}-rtok`}
            label="Refresh Token"
            value={refreshToken}
            placeholder={conn?.maskedSecrets.refreshToken}
            onChange={setRefreshToken}
          />
          <SecretField
            id={`${platformCode}-whsec`}
            label="Webhook Secret"
            value={webhookSecret}
            placeholder={conn?.maskedSecrets.webhookSecret}
            onChange={setWebhookSecret}
          />

          {conn?.webhookUrl && (
            <div className="sm:col-span-2 flex flex-col gap-1.5">
              <Label>Webhook URL (Read-only)</Label>
              <div className="flex gap-2">
                <Input readOnly value={conn.webhookUrl} className="font-mono text-xs" />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(`${window.location.origin}${conn.webhookUrl}`);
                    toast.success("Webhook URL copied");
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}

          <div className="sm:col-span-2 flex flex-wrap items-center gap-2 pt-2">
            <Button type="submit" size="sm" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save Configuration"}
            </Button>
            {conn && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={test.isPending}
                  onClick={() =>
                    test.mutate(conn.id, {
                      onSuccess: (r) => (r.ok ? toast.success(r.message) : toast.error(r.message)),
                      onError: (e) => toast.error(e instanceof Error ? e.message : "Test failed"),
                    })
                  }
                >
                  <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
                  Test Connection
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={syncMenu.isPending || !isEnabled}
                  onClick={() =>
                    syncMenu.mutate(conn.id, {
                      onSuccess: (r) => (r.ok ? toast.success(r.message) : toast.error(r.message)),
                      onError: (e) => toast.error(e instanceof Error ? e.message : "Sync failed"),
                    })
                  }
                >
                  <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                  Sync Menu
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => {
                    if (window.confirm(`Disconnect ${platformName} and clear saved credentials?`)) {
                      disconnect.mutate(conn.id, {
                        onSuccess: () => toast.success(`${platformName} disconnected`),
                      });
                    }
                  }}
                >
                  <Unplug className="mr-1.5 h-3.5 w-3.5" />
                  Disconnect
                </Button>
              </>
            )}
          </div>
        </form>
      )}
    </Card>
  );
}

function MenuPricingCard({ branchId }: { branchId: string | null }) {
  const { data, isLoading } = useAggregatorMenuPricing(branchId);
  const savePricing = useSaveAggregatorMenuPricing();
  const [edits, setEdits] = useState<
    Record<string, { swiggyPrice?: string; swiggyAvail?: boolean; zomatoPrice?: string; zomatoAvail?: boolean }>
  >({});

  const rows = data?.items ?? [];

  const savePlatform = (platformCode: "SWIGGY" | "ZOMATO") => {
    if (!branchId || rows.length === 0) return;
    const payload = rows.map((r) => {
      const e = edits[r.menuItemId];
      if (platformCode === "SWIGGY") {
        return {
          menuItemId: r.menuItemId,
          price: Number(e?.swiggyPrice ?? r.swiggy.price ?? r.posPrice),
          isAvailable: e?.swiggyAvail ?? r.swiggy.isAvailable,
        };
      }
      return {
        menuItemId: r.menuItemId,
        price: Number(e?.zomatoPrice ?? r.zomato.price ?? r.posPrice),
        isAvailable: e?.zomatoAvail ?? r.zomato.isAvailable,
      };
    });
    savePricing.mutate(
      { branchId, platformCode, items: payload },
      {
        onSuccess: (res) => toast.success(`Saved ${platformCode} prices for ${res.count} items`),
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : `Could not save ${platformCode} prices`),
      },
    );
  };

  return (
    <Card className="flex flex-col gap-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Menu &amp; Platform Pricing</h2>
          <p className="text-xs text-muted-foreground">
            Set different Swiggy and Zomato prices and availability for every menu item in this branch.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={savePricing.isPending || rows.length === 0}
            onClick={() => savePlatform("SWIGGY")}
          >
            Save Swiggy Prices
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={savePricing.isPending || rows.length === 0}
            onClick={() => savePlatform("ZOMATO")}
          >
            Save Zomato Prices
          </Button>
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading menu items…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No menu items found for this branch.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="py-2 pr-3 font-medium">Item</th>
                <th className="py-2 pr-3 font-medium">POS Price</th>
                <th className="py-2 pr-3 font-medium">Swiggy Price</th>
                <th className="py-2 pr-3 font-medium">Swiggy Stock</th>
                <th className="py-2 pr-3 font-medium">Zomato Price</th>
                <th className="py-2 font-medium">Zomato Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => {
                const e = edits[r.menuItemId];
                const swPrice = e?.swiggyPrice ?? String(r.swiggy.price ?? r.posPrice);
                const swAvail = e?.swiggyAvail ?? r.swiggy.isAvailable;
                const zoPrice = e?.zomatoPrice ?? String(r.zomato.price ?? r.posPrice);
                const zoAvail = e?.zomatoAvail ?? r.zomato.isAvailable;
                return (
                  <tr key={r.menuItemId}>
                    <td className="py-2 pr-3">
                      <p className="font-medium text-foreground">{r.name}</p>
                      <p className="text-xs text-muted-foreground">{r.categoryName}</p>
                    </td>
                    <td className="py-2 pr-3 tabular-nums text-muted-foreground">
                      {formatCurrency(r.posPrice)}
                    </td>
                    <td className="py-2 pr-3">
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        value={swPrice}
                        onChange={(ev) =>
                          setEdits((p) => ({
                            ...p,
                            [r.menuItemId]: { ...p[r.menuItemId], swiggyPrice: ev.target.value },
                          }))
                        }
                        className="h-8 w-24 tabular-nums"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <Switch
                        checked={swAvail}
                        onCheckedChange={(v) =>
                          setEdits((p) => ({
                            ...p,
                            [r.menuItemId]: { ...p[r.menuItemId], swiggyAvail: v },
                          }))
                        }
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        value={zoPrice}
                        onChange={(ev) =>
                          setEdits((p) => ({
                            ...p,
                            [r.menuItemId]: { ...p[r.menuItemId], zomatoPrice: ev.target.value },
                          }))
                        }
                        className="h-8 w-24 tabular-nums"
                      />
                    </td>
                    <td className="py-2">
                      <Switch
                        checked={zoAvail}
                        onCheckedChange={(v) =>
                          setEdits((p) => ({
                            ...p,
                            [r.menuItemId]: { ...p[r.menuItemId], zomatoAvail: v },
                          }))
                        }
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export default function AggregatorsSettingsPage() {
  const { branchId } = useBranch();
  const { data, isLoading } = useAggregatorsOverview();
  const [logsOpen, setLogsOpen] = useState(false);
  const { data: logs } = useAggregatorLogs(logsOpen);

  const swiggyConn = data?.connections.find((c) => c.platformCode === "SWIGGY");
  const zomatoConn = data?.connections.find((c) => c.platformCode === "ZOMATO");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Online Aggregator Integration
          </h1>
          <p className="text-sm text-muted-foreground">
            Connect Swiggy and Zomato (Direct API or UrbanPiper middleware) to Vetron POS.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setLogsOpen(true)}>
          <ScrollText className="mr-1.5 h-4 w-4" />
          View Integration Logs
        </Button>
      </div>

      <SettingsTabs />

      {data && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Card className="p-4">
            <p className="text-xs text-muted-foreground">Swiggy Orders Today</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{data.stats.swiggyOrdersToday}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-muted-foreground">Zomato Orders Today</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{data.stats.zomatoOrdersToday}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-muted-foreground">Pending / Active</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {data.stats.pendingOrders} / {data.stats.acceptedOrders}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-muted-foreground">Aggregator Sales Today</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {formatCurrency(data.stats.totalSalesToday)}
            </p>
          </Card>
        </div>
      )}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading integrations…</p>
      ) : (
        <div className="flex flex-col gap-6">
          <PlatformCard
            platformCode="SWIGGY"
            platformName="Swiggy"
            accentClass="bg-orange-500"
            conn={swiggyConn}
            branchId={branchId}
          />
          <PlatformCard
            platformCode="ZOMATO"
            platformName="Zomato"
            accentClass="bg-red-600"
            conn={zomatoConn}
            branchId={branchId}
          />
          <MenuPricingCard branchId={branchId} />
        </div>
      )}

      <Dialog open={logsOpen} onOpenChange={setLogsOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Aggregator Integration Logs</DialogTitle>
          </DialogHeader>
          <div className="flex max-h-96 flex-col gap-2 overflow-y-auto text-xs">
            {logs?.auditLogs?.length ? (
              logs.auditLogs.map((l) => (
                <div key={l.id} className="flex items-center justify-between rounded-md border border-border px-3 py-2">
                  <span className="font-medium">{l.action}</span>
                  <span className="text-muted-foreground">{new Date(l.createdAt).toLocaleString()}</span>
                </div>
              ))
            ) : (
              <p className="text-muted-foreground">No integration logs yet.</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
