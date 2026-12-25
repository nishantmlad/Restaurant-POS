"use client";

import { CheckCircle2, ImagePlus, Mail, Plus, Server, Cloud, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  RESTAURANT_NAME_MAX_LENGTH,
  TAX_REGIME_PRESETS,
  TAX_REGIMES,
  type TaxMode,
  type TaxRegime,
} from "@nodedr-restaurant/types";
import { AddBranchDialog } from "@/components/layout/add-branch-dialog";
import { KioskCard } from "@/components/settings/kiosk-card";
import { PrinterDiagnosticsCard } from "@/components/settings/printer-diagnostics-card";
import { PrintTemplateCard } from "@/components/settings/print-template-card";
import { SettingsTabs } from "@/components/settings/settings-tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select2, type Select2Option } from "@/components/ui/select2";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import Link from "next/link";
import { hasPermission, useCurrentUser } from "@/hooks/use-auth";
import { useBranch } from "@/hooks/use-branch";
import { useNotificationMute } from "@/hooks/use-notification-mute";
import {
  useSettings,
  useUpdateBranchSettings,
  useUpdateRestaurantSettings,
  useUploadRestaurantFavicon,
  useUploadRestaurantLogo,
  type BranchSettings,
  type RestaurantSettings,
} from "@/hooks/use-settings";
import { ApiError } from "@/lib/api";
import { COMMON_CURRENCIES } from "@/lib/currencies";
import { getAllTimezones } from "@/lib/timezones";

const CURRENCY_OPTIONS: Select2Option[] = COMMON_CURRENCIES.map((c) => ({
  value: c.value,
  label: c.label,
  keywords: [c.name, c.symbol, c.value],
}));

const TIMEZONE_OPTIONS: Select2Option[] = getAllTimezones().map((tz) => ({
  value: tz.value,
  label: tz.label,
  keywords: [tz.value.replace(/_/g, " "), tz.value.split("/").pop() ?? ""],
}));

const TAX_REGIME_OPTIONS: Select2Option[] = TAX_REGIMES.map((regime) => ({
  value: regime,
  label: TAX_REGIME_PRESETS[regime].displayName,
  hint: TAX_REGIME_PRESETS[regime].taxLabel,
}));

const TAX_MODE_OPTIONS: Select2Option[] = [
  {
    value: "INCLUSIVE",
    label: "Tax-inclusive",
    hint: "Menu prices already include tax",
  },
  {
    value: "EXCLUSIVE",
    label: "Tax-exclusive",
    hint: "Tax added at checkout",
  },
];

export default function SettingsPage() {
  const { branchId, branches, setBranchId } = useBranch();
  const { data, isLoading } = useSettings(branchId);
  const { data: me } = useCurrentUser();
  const user = me?.user;
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [upgradeDialogOpen, setUpgradeDialogOpen] = useState(false);

  const canManageBranches =
    user?.roleName === "OWNER" ||
    user?.roleName === "ADMINISTRATOR" ||
    hasPermission(user, "settings.manage");

  const branchOptions: Select2Option[] = branches.map((b) => ({
    value: b.id,
    label: b.name,
  }));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-semibold tracking-tight text-foreground">Settings</h1>
          <p className="text-sm text-muted-foreground">Restaurant, branch, and staff configuration</p>
        </div>
        {canManageBranches && (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <Link
              href="/settings/branches"
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-accent hover:text-accent-foreground"
            >
              Manage branches
            </Link>
            <Button onClick={() => setAddDialogOpen(true)} className="gap-2 shrink-0">
              <Plus className="h-4 w-4" />
              <span>Add branch</span>
            </Button>
            <AddBranchDialog open={addDialogOpen} onOpenChange={setAddDialogOpen} />
          </div>
        )}
      </div>

      <SettingsTabs />

      {isLoading || !data ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
      ) : (
        <>
          {/* Trial Version Details */}
          {(() => {
            const restaurantMeta = data.restaurant as RestaurantSettings & {
              createdAt?: string;
              trialEndsAt?: string | null;
              planStatus?: string;
            };
            const startDate = restaurantMeta.createdAt
              ? new Date(restaurantMeta.createdAt)
              : new Date();
            const endDate = restaurantMeta.trialEndsAt
              ? new Date(restaurantMeta.trialEndsAt)
              : new Date(startDate.getTime() + 7 * 24 * 60 * 60 * 1000);
            const daysLeft = Math.max(
              0,
              Math.ceil((endDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)),
            );
            const fmt = (d: Date) =>
              d.toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              });

            const progressPct = Math.min(100, Math.max(8, Math.round((daysLeft / 7) * 100)));

            return (
              <>
              <Card className="overflow-hidden border border-primary/25 border-l-4 border-l-primary bg-card p-5 shadow-sm">
                <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex size-2 rounded-full bg-primary" />
                      <h2 className="text-base font-bold tracking-tight text-foreground">
                        7-Day Free Trial
                      </h2>
                      <Badge
                        variant={daysLeft > 0 ? "default" : "destructive"}
                        className="font-semibold"
                      >
                        {restaurantMeta.planStatus === "ACTIVE"
                          ? "Active Plan"
                          : daysLeft > 0
                            ? `${daysLeft} day${daysLeft === 1 ? "" : "s"} remaining`
                            : "Trial Expired"}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Your outlet is running on the full-featured trial. Contact us anytime to
                      activate your permanent license or deploy on your own server.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="rounded-xl border border-border/70 bg-muted/40 px-4 py-2.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Starting Period
                      </p>
                      <p className="mt-0.5 text-sm font-bold tabular-nums text-foreground">
                        {fmt(startDate)}
                      </p>
                    </div>

                    <div className="rounded-xl border border-border/70 bg-muted/40 px-4 py-2.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Ending Period
                      </p>
                      <p className="mt-0.5 text-sm font-bold tabular-nums text-primary">
                        {fmt(endDate)}
                      </p>
                    </div>

                    <Button
                      size="default"
                      className="h-10 px-5 font-semibold"
                      onClick={() => setUpgradeDialogOpen(true)}
                    >
                      Upgrade Plan
                    </Button>
                  </div>
                </div>

                {restaurantMeta.planStatus !== "ACTIVE" && (
                  <div className="mt-4 flex items-center gap-3 border-t border-border/60 pt-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-500"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">
                      {daysLeft} / 7 days left
                    </span>
                  </div>
                )}
              </Card>

              <Dialog open={upgradeDialogOpen} onOpenChange={setUpgradeDialogOpen}>
                <DialogContent className="sm:max-w-xl">
                  <DialogHeader>
                    <DialogTitle>Upgrade Your Vetron POS Plan</DialogTitle>
                    <DialogDescription>
                      Outlet: <strong>{data.restaurant.name}</strong> · Trial ends{" "}
                      <strong>{fmt(endDate)}</strong>. Choose how you would like to continue:
                    </DialogDescription>
                  </DialogHeader>

                  <div className="grid gap-4 py-2 sm:grid-cols-2">
                    <div className="flex flex-col justify-between rounded-xl border border-border bg-muted/30 p-4">
                      <div>
                        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                          <Cloud className="size-4 text-primary" />
                          Cloud Managed
                        </div>
                        <p className="mt-1.5 text-xs text-muted-foreground">
                          Hosted &amp; managed for you with automatic updates and multi-branch sync.
                        </p>
                        <ul className="mt-3 space-y-1.5 text-xs text-muted-foreground">
                          <li className="flex items-center gap-1.5">
                            <CheckCircle2 className="size-3.5 text-success" /> 0% order commission
                          </li>
                          <li className="flex items-center gap-1.5">
                            <CheckCircle2 className="size-3.5 text-success" /> Instant activation
                          </li>
                        </ul>
                      </div>
                      <Button
                        size="sm"
                        className="mt-4 w-full"
                        render={
                          <a
                            href={`mailto:inquiry@vetron.in?subject=${encodeURIComponent(
                              `Upgrade Request (Cloud Managed) - ${data.restaurant.name}`,
                            )}`}
                          />
                        }
                      >
                        <Mail className="size-3.5" />
                        Request Cloud Plan
                      </Button>
                    </div>

                    <div className="flex flex-col justify-between rounded-xl border border-primary/30 bg-primary/5 p-4">
                      <div>
                        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                          <Server className="size-4 text-primary" />
                          Self-Hosted Server
                        </div>
                        <p className="mt-1.5 text-xs text-muted-foreground">
                          Full system deployed on your own server with 100% data ownership.
                        </p>
                        <ul className="mt-3 space-y-1.5 text-xs text-muted-foreground">
                          <li className="flex items-center gap-1.5">
                            <CheckCircle2 className="size-3.5 text-success" /> Custom client setup
                          </li>
                          <li className="flex items-center gap-1.5">
                            <CheckCircle2 className="size-3.5 text-success" /> Offline LAN + VPS
                          </li>
                        </ul>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-4 w-full bg-card"
                        render={
                          <a
                            href={`mailto:inquiry@vetron.in?subject=${encodeURIComponent(
                              `Upgrade Request (Self-Hosted) - ${data.restaurant.name}`,
                            )}`}
                          />
                        }
                      >
                        <Mail className="size-3.5" />
                        Request Server Setup
                      </Button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
                    <span>Direct support: inquiry@vetron.in</span>
                    <Link
                      href="/contact"
                      className="font-semibold text-primary hover:underline"
                    >
                      Open Contact Page →
                    </Link>
                  </div>
                </DialogContent>
              </Dialog>
              </>
            );
          })()}

          {/* Section 1: Common (Restaurant-wide) */}
          <section className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-2">
              <div>
                <h2 className="text-base font-semibold text-foreground">Common Settings</h2>
                <p className="text-xs text-muted-foreground">
                  Shared across every branch of your restaurant.
                </p>
              </div>
              <Badge variant="secondary" className="text-xs">
                Applies to all branches
              </Badge>
            </div>

            <RestaurantSettingsCard
              key={data.restaurant.id}
              restaurant={data.restaurant}
              branchId={branchId}
            />
          </section>

          {/* Section 2: Branch-wise */}
          <section className="flex flex-col gap-4 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-foreground">Branch-wise Settings</h2>
                  <Badge variant="outline" className="text-xs">
                    Branch: {data.branch.name}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Applies only to the selected branch ({data.branch.name}).
                </p>
              </div>

              {branches.length > 1 && (
                <div className="w-56">
                  <Select2
                    value={branchId ?? ""}
                    onChange={(v) => v && setBranchId(v)}
                    options={branchOptions}
                    placeholder="Switch branch"
                    searchPlaceholder="Search branch…"
                  />
                </div>
              )}
            </div>

            <BranchSettingsCard
              key={data.branch.id}
              branch={data.branch}
              branchId={branchId}
            />

            <OrderTypesCard
              key={`order-types-${data.branch.id}`}
              branchId={branchId}
              branch={data.branch}
            />

            <OnlineOrdersCard key={`online-${data.branch.id}`} branchId={branchId} branch={data.branch} />

            <GoogleMapsCard key={`gmaps-${data.branch.id}`} branchId={branchId} branch={data.branch} />
            <QrGeofenceCard key={`qr-geo-${data.branch.id}`} branchId={branchId} branch={data.branch} />
            <VoiceOrderingCard key={`voice-${data.branch.id}`} branchId={branchId} branch={data.branch} />

            <KioskCard key={`kiosk-${data.branch.id}`} branchId={branchId} branch={data.branch} />

            <PrinterDiagnosticsCard />

            <PrintTemplateCard />
          </section>

          {/* Section 3: Device Preferences */}
          <section className="flex flex-col gap-4 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-2">
              <div>
                <h2 className="text-base font-semibold text-foreground">This Device</h2>
                <p className="text-xs text-muted-foreground">
                  Saved locally in this browser.
                </p>
              </div>
              <Badge variant="outline" className="text-xs">
                Browser local
              </Badge>
            </div>
            <NotificationSettingsCard />
          </section>
        </>
      )}
    </div>
  );
}

function OrderTypesCard({
  branchId,
  branch,
}: {
  branchId: string | null;
  branch: BranchSettings;
}) {
  const update = useUpdateBranchSettings(branchId);
  const toggle = (
    field: "dineInEnabled" | "takeawayEnabled" | "deliveryEnabled",
    value: boolean,
  ) =>
    update.mutate(
      { [field]: value },
      {
        onSuccess: () => toast.success("Order type settings saved"),
        onError: (err) => toast.error(err instanceof ApiError ? err.message : "Could not save"),
      },
    );

  const rows: Array<{
    id: string;
    field: "dineInEnabled" | "takeawayEnabled" | "deliveryEnabled";
    label: string;
    description: string;
    checked: boolean;
  }> = [
    {
      id: "order-type-dinein",
      field: "dineInEnabled",
      label: "Dine-in",
      description: "Show Dine-in option on POS and order screens",
      checked: branch.dineInEnabled,
    },
    {
      id: "order-type-takeaway",
      field: "takeawayEnabled",
      label: "Takeaway",
      description: "Show Takeaway option on POS and order screens",
      checked: branch.takeawayEnabled,
    },
    {
      id: "order-type-delivery",
      field: "deliveryEnabled",
      label: "Delivery",
      description: "Show Delivery option on POS and order screens",
      checked: branch.deliveryEnabled,
    },
  ];

  return (
    <Card className="flex flex-col gap-4 p-6">
      <div>
        <h2 className="text-[18px] font-medium text-foreground">Order types</h2>
        <p className="text-xs text-muted-foreground">
          Control which service types are available across POS and order management.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {rows.map((row) => (
          <div
            key={row.id}
            className="flex items-center justify-between gap-4 rounded-lg border border-border px-3.5 py-2.5"
          >
            <div className="flex flex-col gap-0.5">
              <Label htmlFor={row.id} className="text-sm font-medium cursor-pointer">
                {row.label}
              </Label>
              <span className="text-xs text-muted-foreground">{row.description}</span>
            </div>
            <Switch
              id={row.id}
              checked={row.checked}
              disabled={update.isPending}
              onCheckedChange={(v) => toggle(row.field, v)}
            />
          </div>
        ))}
      </div>
    </Card>
  );
}

function GoogleMapsCard({
  branchId,
  branch,
}: {
  branchId: string | null;
  branch: BranchSettings;
}) {
  const update = useUpdateBranchSettings(branchId);
  const [apiKey, setApiKey] = useState(branch.googleMapsApiKey ?? "");
  const [region, setRegion] = useState(branch.googleMapsRegion ?? "");

  const toggleEnabled = (value: boolean) =>
    update.mutate(
      { googleMapsEnabled: value },
      {
        onSuccess: () => toast.success("Google Maps setting saved"),
        onError: (err) => toast.error(err instanceof ApiError ? err.message : "Could not save"),
      },
    );

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    update.mutate(
      {
        googleMapsApiKey: apiKey.trim() || null,
        googleMapsRegion: region.trim() || null,
      },
      {
        onSuccess: () => toast.success("Google Maps configuration saved"),
        onError: (err) => toast.error(err instanceof ApiError ? err.message : "Could not save"),
      },
    );
  };

  return (
    <Card className="flex flex-col gap-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-[18px] font-medium text-foreground">Google Maps (Delivery Navigation)</h2>
          <p className="text-xs text-muted-foreground">
            Show 1-tap &ldquo;Open Google Maps&rdquo; buttons for delivery addresses in the driver mobile view.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="gmaps-enabled" className="text-sm font-medium cursor-pointer">
            {branch.googleMapsEnabled ? "Enabled" : "Disabled"}
          </Label>
          <Switch
            id="gmaps-enabled"
            checked={branch.googleMapsEnabled}
            disabled={update.isPending}
            onCheckedChange={toggleEnabled}
          />
        </div>
      </div>

      {branch.googleMapsEnabled && (
        <form onSubmit={handleSaveConfig} className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-border/70 pt-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="gmaps-region">Default City / Region Suffix (Optional)</Label>
            <Input
              id="gmaps-region"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              placeholder="e.g. Surat, Gujarat, India"
            />
            <p className="text-xs text-muted-foreground">
              Appended to short delivery addresses when launching Google Maps.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="gmaps-api-key">Google Maps API Key (Optional)</Label>
            <Input
              id="gmaps-api-key"
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="AIza..."
              autoComplete="off"
            />
            <p className="text-xs text-muted-foreground">
              Optional key for Maps API integration; 1-tap Google Maps links also work without a key.
            </p>
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" size="sm" disabled={update.isPending}>
              {update.isPending ? "Saving…" : "Save Google Maps config"}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

function VoiceOrderingCard({
  branchId,
  branch,
}: {
  branchId: string | null;
  branch: { voiceOrderingEnabled: boolean };
}) {
  const update = useUpdateBranchSettings(branchId);
  const toggle = (value: boolean) =>
    update.mutate(
      { voiceOrderingEnabled: value },
      {
        onSuccess: () =>
          toast.success(value ? "Speak to Add enabled on POS" : "Speak to Add disabled"),
        onError: (err) => toast.error(err instanceof Error ? err.message : "Could not save"),
      },
    );

  return (
    <Card className="flex flex-col gap-2 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-[18px] font-medium text-foreground">Speak to Add (Voice Ordering)</h2>
          <p className="text-sm text-muted-foreground">
            Show a microphone button on the POS search bar so staff can speak item names to add them to the cart (requires HTTPS or localhost).
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-medium text-muted-foreground">
            {branch.voiceOrderingEnabled ? "Enabled" : "Disabled"}
          </span>
          <Switch
            checked={branch.voiceOrderingEnabled}
            disabled={update.isPending}
            onCheckedChange={toggle}
          />
        </div>
      </div>
    </Card>
  );
}

function QrGeofenceCard({
  branchId,
  branch,
}: {
  branchId: string | null;
  branch: {
    qrGeofenceEnabled: boolean;
    latitude: number | null;
    longitude: number | null;
    qrRadiusMeters: number;
  };
}) {
  const update = useUpdateBranchSettings(branchId);
  const [lat, setLat] = useState(branch.latitude != null ? String(branch.latitude) : "");
  const [lng, setLng] = useState(branch.longitude != null ? String(branch.longitude) : "");
  const [radius, setRadius] = useState(String(branch.qrRadiusMeters || 100));

  const toggle = (value: boolean) =>
    update.mutate(
      { qrGeofenceEnabled: value },
      {
        onSuccess: () => toast.success(value ? "QR GPS radius check enabled" : "QR GPS radius check disabled"),
        onError: (err) => toast.error(err instanceof Error ? err.message : "Could not save"),
      },
    );

  const useCurrentLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error("Geolocation is not supported by this browser");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
        toast.success("Coordinates filled from current location");
      },
      () => toast.error("Could not get current location — allow location access or enter manually"),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const saveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const latNum = Number(lat);
    const lngNum = Number(lng);
    const radNum = Number(radius);
    if (!lat || isNaN(latNum) || latNum < -90 || latNum > 90) {
      toast.error("Enter a valid latitude (-90 to 90)");
      return;
    }
    if (!lng || isNaN(lngNum) || lngNum < -180 || lngNum > 180) {
      toast.error("Enter a valid longitude (-180 to 180)");
      return;
    }
    if (!radNum || isNaN(radNum) || radNum < 10 || radNum > 5000) {
      toast.error("Radius must be between 10 and 5000 meters");
      return;
    }
    update.mutate(
      { latitude: latNum, longitude: lngNum, qrRadiusMeters: Math.round(radNum) },
      {
        onSuccess: () => toast.success("QR GPS radius settings saved"),
        onError: (err) => toast.error(err instanceof Error ? err.message : "Could not save"),
      },
    );
  };

  return (
    <Card className="flex flex-col gap-4 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-[18px] font-medium text-foreground">QR Order GPS Radius (Geofence)</h2>
          <p className="text-sm text-muted-foreground">
            Require customers scanning table QR codes to be within this distance of the restaurant (requires HTTPS).
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-medium text-muted-foreground">
            {branch.qrGeofenceEnabled ? "Enabled" : "Disabled"}
          </span>
          <Switch
            checked={branch.qrGeofenceEnabled}
            disabled={update.isPending}
            onCheckedChange={toggle}
          />
        </div>
      </div>
      {branch.qrGeofenceEnabled && (
        <form onSubmit={saveConfig} className="grid grid-cols-1 gap-4 sm:grid-cols-3 pt-2 border-t border-border">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="qr-lat">Latitude</Label>
            <Input
              id="qr-lat"
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              placeholder="e.g. 21.145800"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="qr-lng">Longitude</Label>
            <Input
              id="qr-lng"
              value={lng}
              onChange={(e) => setLng(e.target.value)}
              placeholder="e.g. 72.771200"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="qr-radius">Allowed Radius (meters)</Label>
            <Input
              id="qr-radius"
              type="number"
              min={10}
              max={5000}
              value={radius}
              onChange={(e) => setRadius(e.target.value)}
            />
          </div>
          <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2">
            <Button type="button" variant="outline" size="sm" onClick={useCurrentLocation}>
              Use Current Location
            </Button>
            <Button type="submit" size="sm" disabled={update.isPending}>
              {update.isPending ? "Saving…" : "Save GPS radius"}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

function OnlineOrdersCard({
  branchId,
  branch,
}: {
  branchId: string | null;
  branch: { autoConfirmOrders: boolean; autoConfirmReservations: boolean };
}) {
  const update = useUpdateBranchSettings(branchId);
  const save = (dto: { autoConfirmOrders?: boolean; autoConfirmReservations?: boolean }) =>
    update.mutate(dto, {
      onSuccess: () => toast.success("Saved"),
      onError: (err) => toast.error(err instanceof Error ? err.message : "Could not save"),
    });

  return (
    <Card className="flex flex-col gap-4 p-6">
      <div>
        <h2 className="text-[18px] font-medium text-foreground">Online orders &amp; table bookings</h2>
        <p className="text-sm text-muted-foreground">
          Choose whether orders and bookings from your website are accepted automatically or wait for
          you to accept them. You can always cancel an order or booking from its window.
        </p>
      </div>
      <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-4">
        <div className="flex flex-col gap-0.5">
          <Label htmlFor="auto-confirm-orders">Auto-confirm online orders</Label>
          <p className="text-xs text-muted-foreground">
            Off = each new order rings, then waits for you to Accept or Reject before it reaches the
            kitchen. On = sent to the kitchen straight away.
          </p>
        </div>
        <Switch
          id="auto-confirm-orders"
          checked={branch.autoConfirmOrders}
          disabled={update.isPending}
          onCheckedChange={(v) => save({ autoConfirmOrders: v })}
        />
      </div>
      <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-4">
        <div className="flex flex-col gap-0.5">
          <Label htmlFor="auto-confirm-bookings">Auto-confirm table bookings</Label>
          <p className="text-xs text-muted-foreground">
            Off = new bookings wait for you to Accept. On = confirmed automatically.
          </p>
        </div>
        <Switch
          id="auto-confirm-bookings"
          checked={branch.autoConfirmReservations}
          disabled={update.isPending}
          onCheckedChange={(v) => save({ autoConfirmReservations: v })}
        />
      </div>
    </Card>
  );
}

function NotificationSettingsCard() {
  const [muted, toggleMuted] = useNotificationMute();

  return (
    <Card className="flex flex-col gap-4 p-6">
      <div>
        <h2 className="text-[18px] font-medium text-foreground">Notifications</h2>
        <p className="text-sm text-muted-foreground">
          New orders, table reservations, and kitchen tickets on this device.
        </p>
      </div>
      <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-4">
        <div className="flex flex-col gap-0.5">
          <Label htmlFor="notification-sound">Notification sound</Label>
          <p className="text-xs text-muted-foreground">
            Plays a chime for new orders, reservations, and kitchen display
            tickets. This only affects this device/browser — mute the
            kitchen display separately from the office if needed.
          </p>
        </div>
        <Switch
          id="notification-sound"
          checked={!muted}
          onCheckedChange={() => toggleMuted()}
        />
      </div>
    </Card>
  );
}

function RestaurantSettingsCard({
  restaurant,
  branchId,
}: {
  restaurant: RestaurantSettings;
  branchId: string | null;
}) {
  const [name, setName] = useState(restaurant.name);
  const [legalName, setLegalName] = useState(restaurant.legalName ?? "");
  const [logoUrl, setLogoUrl] = useState<string | null>(restaurant.logoUrl);
  const [faviconUrl, setFaviconUrl] = useState<string | null>(restaurant.faviconUrl);
  const [currency, setCurrency] = useState(restaurant.currency);
  const [timezone, setTimezone] = useState(restaurant.timezone);
  const [loyaltyPointValue, setLoyaltyPointValue] = useState(restaurant.loyaltyPointValue);
  const [loyaltyEarnPerCurrency, setLoyaltyEarnPerCurrency] = useState(
    String(restaurant.loyaltyEarnPerCurrency),
  );
  const logoInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);
  const uploadLogo = useUploadRestaurantLogo();
  const uploadFavicon = useUploadRestaurantFavicon();

  const currencyOptions = useMemo(() => {
    if (currency && !CURRENCY_OPTIONS.some((c) => c.value === currency)) {
      return [{ value: currency, label: `${currency} (Current)` }, ...CURRENCY_OPTIONS];
    }
    return CURRENCY_OPTIONS;
  }, [currency]);

  const timezoneOptions = useMemo(() => {
    if (timezone && !TIMEZONE_OPTIONS.some((t) => t.value === timezone)) {
      return [{ value: timezone, label: timezone }, ...TIMEZONE_OPTIONS];
    }
    return TIMEZONE_OPTIONS;
  }, [timezone]);

  const [restaurantErrors, setRestaurantErrors] = useState<{
    name?: string;
    currency?: string;
    timezone?: string;
    loyaltyEarnPerCurrency?: string;
    loyaltyPointValue?: string;
  }>({});

  const updateRestaurant = useUpdateRestaurantSettings(branchId);

  const onSubmitRestaurant = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: typeof restaurantErrors = {};
    if (!name.trim()) {
      nextErrors.name = "Restaurant name is required";
    }
    if (!currency) {
      nextErrors.currency = "Currency is required";
    }
    if (!timezone) {
      nextErrors.timezone = "Timezone is required";
    }
    if (!loyaltyEarnPerCurrency || isNaN(Number(loyaltyEarnPerCurrency)) || Number(loyaltyEarnPerCurrency) <= 0) {
      nextErrors.loyaltyEarnPerCurrency = "Must be a positive number";
    }
    if (loyaltyPointValue === "" || isNaN(Number(loyaltyPointValue)) || Number(loyaltyPointValue) < 0) {
      nextErrors.loyaltyPointValue = "Must be 0 or higher";
    }

    if (Object.keys(nextErrors).length > 0) {
      setRestaurantErrors(nextErrors);
      toast.error(Object.values(nextErrors)[0]);
      return;
    }
    setRestaurantErrors({});

    updateRestaurant.mutate(
      {
        name: name.trim(),
        legalName: legalName.trim() || undefined,
        logoUrl,
        faviconUrl,
        currency,
        timezone,
        loyaltyPointValue: Number(loyaltyPointValue) || 0,
        loyaltyEarnPerCurrency: Number(loyaltyEarnPerCurrency) || 1,
      },
      {
        onSuccess: () => toast.success("Restaurant details saved successfully"),
        onError: (err) =>
          toast.error(
            err instanceof ApiError || err instanceof Error
              ? err.message
              : "Could not save restaurant details"
          ),
      },
    );
  };

  return (
    <Card className="flex flex-col gap-4 p-6">
      <h2 className="text-[18px] font-medium text-foreground">Restaurant</h2>
        <form onSubmit={onSubmitRestaurant} className="flex flex-col gap-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label>Logo</Label>
              <div className="flex items-center gap-4">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    uploadLogo.mutate(file, {
                      onSuccess: (res) => setLogoUrl(res.url),
                      onError: (err) =>
                        toast.error(err instanceof ApiError ? err.message : "Could not upload logo"),
                    });
                  }}
                />
                {logoUrl ? (
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-border bg-secondary">
                    {/* eslint-disable-next-line @next/next/no-img-element -- uploaded asset served from the backend, not a Next-optimizable remote source */}
                    <img src={logoUrl} alt="" className="h-full w-full object-contain" />
                    <button
                      type="button"
                      onClick={() => {
                        setLogoUrl(null);
                        if (logoInputRef.current) logoInputRef.current.value = "";
                      }}
                      className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-background/80 text-foreground"
                      aria-label="Remove logo"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    disabled={uploadLogo.isPending}
                    className="flex h-16 w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border text-muted-foreground hover:border-primary hover:text-primary"
                  >
                    <ImagePlus className="h-4 w-4" />
                    <span className="text-[10px]">
                      {uploadLogo.isPending ? "Uploading…" : "Upload"}
                    </span>
                  </button>
                )}
                <p className="text-xs text-muted-foreground">
                  Shows in the app sidebar and login screen instead of the Vetron POS mark.
                  Square, at least 256×256px, PNG with a transparent background works best.
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Label>Favicon</Label>
              <div className="flex items-center gap-4">
                <input
                  ref={faviconInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/x-icon,.ico"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    uploadFavicon.mutate(file, {
                      onSuccess: (res) => setFaviconUrl(res.url),
                      onError: (err) =>
                        toast.error(err instanceof ApiError ? err.message : "Could not upload favicon"),
                    });
                  }}
                />
                {faviconUrl ? (
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-border bg-secondary p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element -- uploaded asset served from the backend, not a Next-optimizable remote source */}
                    <img src={faviconUrl} alt="" className="h-full w-full object-contain" />
                    <button
                      type="button"
                      onClick={() => {
                        setFaviconUrl(null);
                        if (faviconInputRef.current) faviconInputRef.current.value = "";
                      }}
                      className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-background/80 text-foreground"
                      aria-label="Remove favicon"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => faviconInputRef.current?.click()}
                    disabled={uploadFavicon.isPending}
                    className="flex h-16 w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border text-muted-foreground hover:border-primary hover:text-primary"
                  >
                    <ImagePlus className="h-4 w-4" />
                    <span className="text-[10px]">
                      {uploadFavicon.isPending ? "Uploading…" : "Upload"}
                    </span>
                  </button>
                )}
                <p className="text-xs text-muted-foreground">
                  Shows in the browser tab and bookmarks. Square PNG, ICO, or WebP (32×32px or 64×64px) works best.
                </p>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="r-name">Name</Label>
            <Input
              id="r-name"
              value={name}
              onChange={(e) => {
                setName(e.target.value.slice(0, RESTAURANT_NAME_MAX_LENGTH));
                if (restaurantErrors.name) setRestaurantErrors((prev) => ({ ...prev, name: undefined }));
              }}
              maxLength={RESTAURANT_NAME_MAX_LENGTH}
              aria-invalid={Boolean(restaurantErrors.name)}
            />
            {restaurantErrors.name && (
              <p className="text-xs font-medium text-destructive">{restaurantErrors.name}</p>
            )}
            <p className="text-right text-xs text-muted-foreground">
              {name.length}/{RESTAURANT_NAME_MAX_LENGTH}
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="r-legal">Legal name</Label>
            <Input id="r-legal" value={legalName} onChange={(e) => setLegalName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="r-currency">Currency</Label>
              <Select2
                id="r-currency"
                value={currency}
                onChange={(val) => {
                  setCurrency(val);
                  if (restaurantErrors.currency) setRestaurantErrors((prev) => ({ ...prev, currency: undefined }));
                }}
                options={currencyOptions}
                placeholder="Select currency"
                searchPlaceholder="Search currency (INR, USD, Rupee...)"
                allowCustom
                error={Boolean(restaurantErrors.currency)}
              />
              {restaurantErrors.currency && (
                <p className="text-xs font-medium text-destructive">{restaurantErrors.currency}</p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="r-timezone">Timezone</Label>
              <Select2
                id="r-timezone"
                value={timezone}
                onChange={(val) => {
                  setTimezone(val);
                  if (restaurantErrors.timezone) setRestaurantErrors((prev) => ({ ...prev, timezone: undefined }));
                }}
                options={timezoneOptions}
                placeholder="Select timezone"
                searchPlaceholder="Search timezone (Kolkata, Dubai, London...)"
                error={Boolean(restaurantErrors.timezone)}
              />
              {restaurantErrors.timezone && (
                <p className="text-xs font-medium text-destructive">{restaurantErrors.timezone}</p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-border pt-4">
            <h3 className="text-sm font-medium text-foreground">Loyalty program</h3>
            <p className="text-xs text-muted-foreground">
              How customers earn and redeem points at checkout.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="r-loyalty-earn">Earn 1 point per</Label>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">{currency}</span>
                <Input
                  id="r-loyalty-earn"
                  type="number"
                  min="1"
                  step="1"
                  value={loyaltyEarnPerCurrency}
                  onChange={(e) => {
                    setLoyaltyEarnPerCurrency(e.target.value);
                    if (restaurantErrors.loyaltyEarnPerCurrency) setRestaurantErrors((prev) => ({ ...prev, loyaltyEarnPerCurrency: undefined }));
                  }}
                  aria-invalid={Boolean(restaurantErrors.loyaltyEarnPerCurrency)}
                />
              </div>
              {restaurantErrors.loyaltyEarnPerCurrency && (
                <p className="text-xs font-medium text-destructive">{restaurantErrors.loyaltyEarnPerCurrency}</p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="r-loyalty-value">1 point redeems for</Label>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">{currency}</span>
                <Input
                  id="r-loyalty-value"
                  type="number"
                  min="0"
                  step="0.01"
                  value={loyaltyPointValue}
                  onChange={(e) => {
                    setLoyaltyPointValue(e.target.value);
                    if (restaurantErrors.loyaltyPointValue) setRestaurantErrors((prev) => ({ ...prev, loyaltyPointValue: undefined }));
                  }}
                  aria-invalid={Boolean(restaurantErrors.loyaltyPointValue)}
                />
              </div>
              {restaurantErrors.loyaltyPointValue && (
                <p className="text-xs font-medium text-destructive">{restaurantErrors.loyaltyPointValue}</p>
              )}
            </div>
          </div>

          <Button type="submit" disabled={updateRestaurant.isPending} className="self-start">
            {updateRestaurant.isPending ? "Saving…" : "Save restaurant"}
          </Button>
        </form>
      </Card>
  );
}

function BranchSettingsCard({
  branch,
  branchId,
}: {
  branch: BranchSettings;
  branchId: string | null;
}) {
  const [branchName, setBranchName] = useState(branch.name);
  const [address, setAddress] = useState(branch.address ?? "");
  const [phone, setPhone] = useState(branch.phone ?? "");
  const [gstNumber, setGstNumber] = useState(branch.gstNumber ?? "");
  const [country, setCountry] = useState(branch.country);
  const [taxRegime, setTaxRegime] = useState<TaxRegime>(branch.taxRegime);
  const [taxMode, setTaxMode] = useState<TaxMode>(branch.taxMode);
  const [taxLabel, setTaxLabel] = useState(branch.taxLabel ?? "");
  const [taxId, setTaxId] = useState(branch.taxId ?? "");
  const [branchErrors, setBranchErrors] = useState<{
    branchName?: string;
    country?: string;
  }>({});
  const preset = TAX_REGIME_PRESETS[taxRegime];
  const updateBranch = useUpdateBranchSettings(branchId);

  const onSubmitBranch = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: typeof branchErrors = {};
    if (!branchName.trim()) {
      nextErrors.branchName = "Branch name is required";
    }
    if (!country.trim()) {
      nextErrors.country = "Country is required";
    }
    if (Object.keys(nextErrors).length > 0) {
      setBranchErrors(nextErrors);
      toast.error(Object.values(nextErrors)[0]);
      return;
    }
    setBranchErrors({});

    updateBranch.mutate(
      {
        name: branchName.trim(),
        address: address.trim() || undefined,
        phone: phone.trim() || undefined,
        gstNumber: gstNumber.trim() || undefined,
        country: country.trim().toUpperCase(),
        taxRegime,
        taxMode,
        taxLabel: taxLabel.trim() || null,
        taxId: taxId.trim() || null,
      },
      {
        onSuccess: () => toast.success("Branch details saved successfully"),
        onError: (err) =>
          toast.error(
            err instanceof ApiError || err instanceof Error
              ? err.message
              : "Could not save branch details"
          ),
      },
    );
  };

  const onRegimeChange = (value: TaxRegime | null) => {
    if (!value) return;
    setTaxRegime(value);
    setTaxMode(TAX_REGIME_PRESETS[value].defaultMode);
    setCountry(TAX_REGIME_PRESETS[value].defaultCountry);
  };

  return (
      <Card className="flex flex-col gap-4 p-6">
        <h2 className="text-[18px] font-medium text-foreground">This branch</h2>
        <form onSubmit={onSubmitBranch} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-2">
            <Label htmlFor="b-name">Branch name</Label>
            <Input
              id="b-name"
              value={branchName}
              onChange={(e) => {
                setBranchName(e.target.value);
                if (branchErrors.branchName) setBranchErrors((prev) => ({ ...prev, branchName: undefined }));
              }}
              aria-invalid={Boolean(branchErrors.branchName)}
            />
            {branchErrors.branchName && (
              <p className="text-xs font-medium text-destructive">{branchErrors.branchName}</p>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="b-address">Address</Label>
            <Input id="b-address" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="b-phone">Phone</Label>
              <Input id="b-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="b-gst">GST number (legacy)</Label>
              <Input id="b-gst" value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} />
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-border pt-4">
            <h3 className="text-sm font-medium text-foreground">Tax</h3>
            <p className="text-xs text-muted-foreground">
              Picks how menu prices and receipts handle tax for this branch.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="b-tax-regime">Region / regime</Label>
              <Select2
                id="b-tax-regime"
                value={taxRegime}
                onChange={(val) => onRegimeChange(val as TaxRegime)}
                options={TAX_REGIME_OPTIONS}
                placeholder="Select region / regime"
                searchPlaceholder="Search region (India, US, EU, Spain...)"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="b-tax-mode">Menu prices are</Label>
              <Select2
                id="b-tax-mode"
                value={taxMode}
                onChange={(val) => setTaxMode(val as TaxMode)}
                options={TAX_MODE_OPTIONS}
                placeholder="Select tax mode"
                searchPlaceholder="Search tax mode..."
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {preset.exampleRates} — set the exact rate per menu item under Menu.
          </p>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="b-country">Country code</Label>
              <Input
                id="b-country"
                value={country}
                onChange={(e) => {
                  setCountry(e.target.value.toUpperCase());
                  if (branchErrors.country) setBranchErrors((prev) => ({ ...prev, country: undefined }));
                }}
                maxLength={2}
                aria-invalid={Boolean(branchErrors.country)}
              />
              {branchErrors.country && (
                <p className="text-xs font-medium text-destructive">{branchErrors.country}</p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="b-tax-id">{TAX_REGIME_PRESETS[taxRegime].taxIdLabel}</Label>
              <Input id="b-tax-id" value={taxId} onChange={(e) => setTaxId(e.target.value)} />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="b-tax-label">Receipt label override (optional)</Label>
            <Input
              id="b-tax-label"
              value={taxLabel}
              onChange={(e) => setTaxLabel(e.target.value)}
              placeholder={preset.taxLabel}
            />
          </div>

          <Button type="submit" disabled={updateBranch.isPending} className="self-start">
            {updateBranch.isPending ? "Saving…" : "Save branch"}
          </Button>
        </form>
      </Card>
  );
}
