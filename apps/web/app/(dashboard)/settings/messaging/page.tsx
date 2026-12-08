"use client";

import type { EmailProvider, SmsProvider, WhatsAppProvider } from "@nodedr-restaurant/types";
import { ExternalLink, Loader2, Mail, MessageCircle, MessageSquare, RefreshCw, Send, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { SettingsTabs } from "@/components/settings/settings-tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useBranch } from "@/hooks/use-branch";
import {
  useMessagingDevLogs,
  useMessagingSettings,
  useTestMessaging,
  useUpdateMessagingSettings,
} from "@/hooks/use-settings";
import { ApiError } from "@/lib/api";

export default function MessagingSettingsPage() {
  const { branchId, branches } = useBranch();
  const currentBranchName = branches.find((b) => b.id === branchId)?.name;
  const { data: config, isLoading } = useMessagingSettings(branchId);
  const { data: devLogs, refetch: refetchLogs, isFetching: logsFetching } = useMessagingDevLogs(branchId);
  const updateMutation = useUpdateMessagingSettings(branchId);
  const testMutation = useTestMessaging(branchId);

  // WhatsApp state
  const [waEnabled, setWaEnabled] = useState(false);
  const [waProvider, setWaProvider] = useState<WhatsAppProvider>("META_CLOUD");
  const [waPhoneNumberId, setWaPhoneNumberId] = useState("");
  const [waAccessToken, setWaAccessToken] = useState("");
  const [waAccountSid, setWaAccountSid] = useState("");
  const [waFromNumber, setWaFromNumber] = useState("");
  const [waApiUrl, setWaApiUrl] = useState("");
  const [waTestTo, setWaTestTo] = useState("");

  // SMS state
  const [smsEnabled, setSmsEnabled] = useState(false);
  const [smsProvider, setSmsProvider] = useState<SmsProvider>("TWILIO");
  const [smsAccountSid, setSmsAccountSid] = useState("");
  const [smsAuthToken, setSmsAuthToken] = useState("");
  const [smsFromNumber, setSmsFromNumber] = useState("");
  const [smsTemplateId, setSmsTemplateId] = useState("");
  const [smsApiUrl, setSmsApiUrl] = useState("");
  const [smsTestTo, setSmsTestTo] = useState("");

  // Email state
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [emailProvider, setEmailProvider] = useState<EmailProvider>("SMTP");
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpSecure, setSmtpSecure] = useState(false);
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [fromEmail, setFromEmail] = useState("");
  const [emailTestTo, setEmailTestTo] = useState("");

  useEffect(() => {
    if (!config) return;
    setWaEnabled(config.whatsapp.enabled);
    setWaProvider(config.whatsapp.provider);
    setWaPhoneNumberId(config.whatsapp.phoneNumberId);
    setWaAccessToken(config.whatsapp.hasAccessToken ? config.whatsapp.accessTokenMasked : "");
    setWaAccountSid(config.whatsapp.accountSid);
    setWaFromNumber(config.whatsapp.fromNumber);
    setWaApiUrl(config.whatsapp.apiUrl);

    setSmsEnabled(config.sms.enabled);
    setSmsProvider(config.sms.provider);
    setSmsAccountSid(config.sms.accountSid);
    setSmsAuthToken(config.sms.hasAuthToken ? config.sms.authTokenMasked : "");
    setSmsFromNumber(config.sms.fromNumber);
    setSmsTemplateId(config.sms.templateId);
    setSmsApiUrl(config.sms.apiUrl);

    setEmailEnabled(config.email.enabled);
    setEmailProvider(config.email.provider ?? "SMTP");
    setSmtpHost(config.email.smtpHost);
    setSmtpPort(String(config.email.smtpPort || 587));
    setSmtpSecure(config.email.smtpSecure);
    setSmtpUser(config.email.smtpUser);
    setSmtpPass(config.email.hasSmtpPass ? config.email.smtpPassMasked : "");
    setFromEmail(config.email.fromEmail);
  }, [config]);

  const saveWhatsApp = (nextEnabled = waEnabled) => {
    updateMutation.mutate(
      {
        whatsapp: {
          enabled: nextEnabled,
          provider: waProvider,
          phoneNumberId: waPhoneNumberId,
          accessToken: waAccessToken.includes("••••") ? undefined : waAccessToken,
          accountSid: waAccountSid,
          fromNumber: waFromNumber,
          apiUrl: waApiUrl,
        },
      },
      {
        onSuccess: () => toast.success("WhatsApp settings saved"),
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : "Failed to save WhatsApp settings"),
      },
    );
  };

  const saveSms = (nextEnabled = smsEnabled) => {
    updateMutation.mutate(
      {
        sms: {
          enabled: nextEnabled,
          provider: smsProvider,
          accountSid: smsAccountSid,
          authToken: smsAuthToken.includes("••••") ? undefined : smsAuthToken,
          fromNumber: smsFromNumber,
          templateId: smsTemplateId,
          apiUrl: smsApiUrl,
        },
      },
      {
        onSuccess: () => toast.success("SMS settings saved"),
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : "Failed to save SMS settings"),
      },
    );
  };

  const saveEmail = (nextEnabled = emailEnabled) => {
    updateMutation.mutate(
      {
        email: {
          enabled: nextEnabled,
          provider: emailProvider,
          smtpHost,
          smtpPort: Number(smtpPort) || 587,
          smtpSecure,
          smtpUser,
          smtpPass: smtpPass.includes("••••") ? undefined : smtpPass,
          fromEmail,
        },
      },
      {
        onSuccess: () => toast.success("Email settings saved"),
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : "Failed to save Email settings"),
      },
    );
  };

  const enableFreeDevMode = () => {
    updateMutation.mutate(
      {
        whatsapp: { enabled: true, provider: "DEV_SANDBOX" },
        sms: { enabled: true, provider: "DEV_SANDBOX" },
        email: { enabled: true, provider: "ETHEREAL_DEV", smtpSecure: false },
      },
      {
        onSuccess: () =>
          toast.success("Free Dev Test mode enabled for WhatsApp, SMS, and Email"),
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : "Failed to enable dev mode"),
      },
    );
  };

  const runTest = (channel: "WHATSAPP" | "SMS" | "EMAIL", to: string) => {
    if (!to.trim()) {
      toast.error(`Enter a recipient ${channel === "EMAIL" ? "email" : "phone number"} to test`);
      return;
    }
    testMutation.mutate(
      { channel, to: to.trim() },
      {
        onSuccess: (res) => {
          if (res.success) toast.success(res.message);
          else toast.error(res.message);
        },
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : "Test failed"),
      },
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Messaging &amp; Notifications
          </h1>
          <p className="text-sm text-muted-foreground">
            Toggle WhatsApp, SMS, and Email integrations and configure your API credentials.
            When enabled, staff can send order updates, delivery links, and campaigns directly from the system.
          </p>
        </div>
        {currentBranchName && (
          <span className="rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-foreground">
            Branch: {currentBranchName}
          </span>
        )}
      </div>

      <SettingsTabs />

      <Card className="max-w-3xl border-dashed border-primary/40 bg-primary/5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <Sparkles className="h-4 w-4 text-primary" />
              Development / Free Testing Mode
            </div>
            <p className="text-xs text-muted-foreground">
              No API keys yet? Enable WhatsApp (Dev Sandbox), SMS (Dev Sandbox), and Email (Ethereal Free SMTP) in one click to test everything locally.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={updateMutation.isPending}
            onClick={enableFreeDevMode}
          >
            Enable Free Dev Test Config
          </Button>
        </div>
      </Card>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      ) : (
        <div className="space-y-6 max-w-3xl">
          {/* WhatsApp Integration */}
          <Card className="p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <MessageCircle className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-foreground">WhatsApp Integration</h2>
                  <p className="text-xs text-muted-foreground">
                    Send order confirmations, live delivery tracking links, and WhatsApp campaigns via API.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {waEnabled ? "Enabled" : "Disabled"}
                </span>
                <Switch
                  checked={waEnabled}
                  onCheckedChange={(checked) => {
                    setWaEnabled(checked);
                    saveWhatsApp(checked);
                  }}
                />
              </div>
            </div>

            {waEnabled ? (
              <div className="space-y-4 border-t border-border pt-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="wa-provider">Provider</Label>
                    <select
                      id="wa-provider"
                      value={waProvider}
                      onChange={(e) => setWaProvider(e.target.value as WhatsAppProvider)}
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="META_CLOUD">Meta WhatsApp Cloud API</option>
                      <option value="TWILIO">Twilio WhatsApp</option>
                      <option value="CUSTOM_WEBHOOK">Custom Webhook / HTTP API</option>
                      <option value="DEV_SANDBOX">Dev Sandbox (Free Local Test — No API Key)</option>
                    </select>
                  </div>

                  {waProvider === "DEV_SANDBOX" ? (
                    <div className="sm:col-span-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                      Dev Sandbox is active — no API key required. Messages sent via POS, Delivery, or Test WhatsApp will be logged below in <strong>Recent Dev / Sandbox Messages</strong>.
                    </div>
                  ) : (
                    <>
                      {waProvider === "META_CLOUD" && (
                        <div className="space-y-1.5">
                          <Label htmlFor="wa-phone-id">Phone Number ID</Label>
                          <Input
                            id="wa-phone-id"
                            value={waPhoneNumberId}
                            onChange={(e) => setWaPhoneNumberId(e.target.value)}
                            placeholder="e.g. 104567890123456"
                          />
                        </div>
                      )}

                      {waProvider === "TWILIO" && (
                        <div className="space-y-1.5">
                          <Label htmlFor="wa-sid">Twilio Account SID</Label>
                          <Input
                            id="wa-sid"
                            value={waAccountSid}
                            onChange={(e) => setWaAccountSid(e.target.value)}
                            placeholder="AC..."
                          />
                        </div>
                      )}

                      {(waProvider === "TWILIO" || waProvider === "CUSTOM_WEBHOOK") && (
                        <div className="space-y-1.5">
                          <Label htmlFor="wa-from">From WhatsApp Number</Label>
                          <Input
                            id="wa-from"
                            value={waFromNumber}
                            onChange={(e) => setWaFromNumber(e.target.value)}
                            placeholder="e.g. +14155238886"
                          />
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <Label htmlFor="wa-token">
                          {waProvider === "TWILIO" ? "Auth Token" : "Access Token / Bearer Key"}
                        </Label>
                        <PasswordInput
                          id="wa-token"
                          value={waAccessToken}
                          onChange={(e) => setWaAccessToken(e.target.value)}
                          placeholder="Paste API token"
                        />
                      </div>

                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="wa-url">
                          {waProvider === "CUSTOM_WEBHOOK"
                            ? "Webhook / API Endpoint URL"
                            : "Custom API Endpoint URL (optional override)"}
                        </Label>
                        <Input
                          id="wa-url"
                          value={waApiUrl}
                          onChange={(e) => setWaApiUrl(e.target.value)}
                          placeholder={
                            waProvider === "META_CLOUD"
                              ? "Leave blank for https://graph.facebook.com/v20.0/{phoneNumberId}/messages"
                              : "https://..."
                          }
                        />
                      </div>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex items-center gap-2">
                    <Input
                      value={waTestTo}
                      onChange={(e) => setWaTestTo(e.target.value)}
                      placeholder="Test phone (e.g. 919876543210)"
                      className="h-9 w-56"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={testMutation.isPending}
                      onClick={() => runTest("WHATSAPP", waTestTo)}
                    >
                      {testMutation.isPending ? (
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="mr-1.5 h-3.5 w-3.5" />
                      )}
                      Test WhatsApp
                    </Button>
                  </div>
                  <Button
                    type="button"
                    disabled={updateMutation.isPending}
                    onClick={() => saveWhatsApp(true)}
                  >
                    Save WhatsApp Settings
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground border-t border-border pt-3">
                Turn on the toggle above to configure WhatsApp API credentials and enable server-side WhatsApp messaging.
              </p>
            )}
          </Card>

          {/* SMS Integration */}
          <Card className="p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-foreground">SMS Integration</h2>
                  <p className="text-xs text-muted-foreground">
                    Send SMS order alerts, delivery updates, and SMS campaigns via Twilio, MSG91, or custom HTTP API.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {smsEnabled ? "Enabled" : "Disabled"}
                </span>
                <Switch
                  checked={smsEnabled}
                  onCheckedChange={(checked) => {
                    setSmsEnabled(checked);
                    saveSms(checked);
                  }}
                />
              </div>
            </div>

            {smsEnabled ? (
              <div className="space-y-4 border-t border-border pt-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="sms-provider">Provider</Label>
                    <select
                      id="sms-provider"
                      value={smsProvider}
                      onChange={(e) => setSmsProvider(e.target.value as SmsProvider)}
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="TWILIO">Twilio SMS</option>
                      <option value="MSG91">MSG91</option>
                      <option value="CUSTOM_HTTP">Custom HTTP API</option>
                      <option value="DEV_SANDBOX">Dev Sandbox (Free Local Test — No API Key)</option>
                    </select>
                  </div>

                  {smsProvider === "DEV_SANDBOX" ? (
                    <div className="sm:col-span-2 rounded-lg border border-sky-500/30 bg-sky-500/5 px-3 py-2 text-xs text-sky-700 dark:text-sky-300">
                      Dev Sandbox is active — no API key required. SMS messages will be logged below in <strong>Recent Dev / Sandbox Messages</strong>.
                    </div>
                  ) : (
                    <>
                      {smsProvider === "TWILIO" && (
                        <div className="space-y-1.5">
                          <Label htmlFor="sms-sid">Twilio Account SID</Label>
                          <Input
                            id="sms-sid"
                            value={smsAccountSid}
                            onChange={(e) => setSmsAccountSid(e.target.value)}
                            placeholder="AC..."
                          />
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <Label htmlFor="sms-from">
                          {smsProvider === "MSG91" ? "Sender ID (6 chars)" : "From Number / Sender"}
                        </Label>
                        <Input
                          id="sms-from"
                          value={smsFromNumber}
                          onChange={(e) => setSmsFromNumber(e.target.value)}
                          placeholder={smsProvider === "MSG91" ? "MYREST" : "+14155550100"}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="sms-token">
                          {smsProvider === "MSG91" ? "MSG91 Auth Key" : "Auth Token / API Key"}
                        </Label>
                        <PasswordInput
                          id="sms-token"
                          value={smsAuthToken}
                          onChange={(e) => setSmsAuthToken(e.target.value)}
                          placeholder="Paste SMS API key / token"
                        />
                      </div>

                      {(smsProvider === "MSG91" || smsProvider === "CUSTOM_HTTP") && (
                        <div className="space-y-1.5">
                          <Label htmlFor="sms-tpl">DLT / Template ID (optional)</Label>
                          <Input
                            id="sms-tpl"
                            value={smsTemplateId}
                            onChange={(e) => setSmsTemplateId(e.target.value)}
                            placeholder="Optional template ID"
                          />
                        </div>
                      )}

                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="sms-url">
                          {smsProvider === "CUSTOM_HTTP"
                            ? "SMS HTTP Endpoint URL"
                            : "Custom Endpoint URL (optional override)"}
                        </Label>
                        <Input
                          id="sms-url"
                          value={smsApiUrl}
                          onChange={(e) => setSmsApiUrl(e.target.value)}
                          placeholder="https://..."
                        />
                      </div>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex items-center gap-2">
                    <Input
                      value={smsTestTo}
                      onChange={(e) => setSmsTestTo(e.target.value)}
                      placeholder="Test phone (e.g. 919876543210)"
                      className="h-9 w-56"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={testMutation.isPending}
                      onClick={() => runTest("SMS", smsTestTo)}
                    >
                      {testMutation.isPending ? (
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="mr-1.5 h-3.5 w-3.5" />
                      )}
                      Test SMS
                    </Button>
                  </div>
                  <Button
                    type="button"
                    disabled={updateMutation.isPending}
                    onClick={() => saveSms(true)}
                  >
                    Save SMS Settings
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground border-t border-border pt-3">
                Turn on the toggle above to configure SMS API credentials and allow sending SMS messages.
              </p>
            )}
          </Card>

          {/* Email (SMTP) Integration */}
          <Card className="p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  <Mail className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-foreground">Email (SMTP) Integration</h2>
                  <p className="text-xs text-muted-foreground">
                    Configure SMTP to email order receipts, tracking links, and marketing campaigns.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {emailEnabled ? "Enabled" : "Disabled"}
                </span>
                <Switch
                  checked={emailEnabled}
                  onCheckedChange={(checked) => {
                    setEmailEnabled(checked);
                    saveEmail(checked);
                  }}
                />
              </div>
            </div>

            {emailEnabled ? (
              <div className="space-y-4 border-t border-border pt-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="email-provider">Provider</Label>
                    <select
                      id="email-provider"
                      value={emailProvider}
                      onChange={(e) => setEmailProvider(e.target.value as EmailProvider)}
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="SMTP">Custom SMTP (Gmail / Brevo / SendGrid / Mailgun)</option>
                      <option value="ETHEREAL_DEV">Ethereal (Free Dev SMTP — No Signup, Live Preview URL)</option>
                    </select>
                  </div>

                  {emailProvider === "ETHEREAL_DEV" ? (
                    <div className="sm:col-span-2 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                      Ethereal Dev SMTP automatically creates a free temporary inbox via Nodemailer. After sending a test email, click <strong>Open Email Preview</strong> in the log below to view the rendered email.
                    </div>
                  ) : (
                    <>
                      <div className="space-y-1.5">
                        <Label htmlFor="smtp-host">SMTP Host</Label>
                        <Input
                          id="smtp-host"
                          value={smtpHost}
                          onChange={(e) => setSmtpHost(e.target.value)}
                          placeholder="smtp.gmail.com"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="smtp-port">SMTP Port</Label>
                        <Input
                          id="smtp-port"
                          type="number"
                          value={smtpPort}
                          onChange={(e) => setSmtpPort(e.target.value)}
                          placeholder="587"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="smtp-user">SMTP Username</Label>
                        <Input
                          id="smtp-user"
                          value={smtpUser}
                          onChange={(e) => setSmtpUser(e.target.value)}
                          placeholder="orders@myrestaurant.com"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="smtp-pass">SMTP Password / App Password</Label>
                        <PasswordInput
                          id="smtp-pass"
                          value={smtpPass}
                          onChange={(e) => setSmtpPass(e.target.value)}
                          placeholder="App password"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="from-email">From Email</Label>
                        <Input
                          id="from-email"
                          value={fromEmail}
                          onChange={(e) => setFromEmail(e.target.value)}
                          placeholder="My Restaurant <orders@myrestaurant.com>"
                        />
                      </div>
                      <div className="flex items-center gap-2 pt-6">
                        <Switch checked={smtpSecure} onCheckedChange={setSmtpSecure} id="smtp-secure" />
                        <Label htmlFor="smtp-secure">Use implicit TLS / SSL (port 465)</Label>
                      </div>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex items-center gap-2">
                    <Input
                      value={emailTestTo}
                      onChange={(e) => setEmailTestTo(e.target.value)}
                      placeholder="Test email (e.g. owner@example.com)"
                      className="h-9 w-56"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={testMutation.isPending}
                      onClick={() => runTest("EMAIL", emailTestTo)}
                    >
                      {testMutation.isPending ? (
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="mr-1.5 h-3.5 w-3.5" />
                      )}
                      Test Email
                    </Button>
                  </div>
                  <Button
                    type="button"
                    disabled={updateMutation.isPending}
                    onClick={() => saveEmail(true)}
                  >
                    Save Email Settings
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground border-t border-border pt-3">
                Turn on the toggle above to configure SMTP credentials and enable sending emails.
              </p>
            )}
          </Card>

          {/* Recent Dev / Sandbox Messages */}
          <Card className="p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Recent Dev / Sandbox Messages
                </h2>
                <p className="text-xs text-muted-foreground">
                  Messages sent in Dev Sandbox or Ethereal Dev SMTP appear here for easy local verification.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={logsFetching}
                onClick={() => void refetchLogs()}
              >
                <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${logsFetching ? "animate-spin" : ""}`} />
                Refresh
              </Button>
            </div>

            {!devLogs || devLogs.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No dev messages logged yet. Send a test message above or send from POS Checkout.
              </p>
            ) : (
              <div className="space-y-2">
                {devLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-lg border border-border bg-muted/20 p-3 text-xs space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{log.channel}</Badge>
                        <span className="font-medium text-foreground">To: {log.to}</span>
                        {log.subject && (
                          <span className="text-muted-foreground">· {log.subject}</span>
                        )}
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(log.createdAt).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap text-muted-foreground">{log.message}</p>
                    {log.previewUrl && (
                      <a
                        href={log.previewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                      >
                        Open Email Preview <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
