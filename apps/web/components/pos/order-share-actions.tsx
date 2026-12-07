"use client";

import { useMutation } from "@tanstack/react-query";
import {
  Check,
  Copy,
  Loader2,
  Mail,
  MessageCircle,
  MessageSquare,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useMessagingStatus } from "@/hooks/use-settings";
import { api, ApiError } from "@/lib/api";
import { formatCurrency } from "@/lib/format";

export interface OrderShareActionsProps {
  orderId: string;
  branchId: string | null;
  orderNumber: string;
  customerName?: string | null;
  phone?: string | null;
  email?: string | null;
  items?: Array<{ quantity: number; nameSnapshot: string }>;
  totalAmount: number | string;
  trackUrl?: string;
  compact?: boolean;
}

export function OrderShareActions({
  orderId,
  branchId,
  orderNumber,
  customerName,
  phone,
  email,
  items,
  totalAmount,
  trackUrl = "",
  compact = false,
}: OrderShareActionsProps) {
  const [copied, setCopied] = useState(false);
  const { data: msgStatus } = useMessagingStatus(branchId);

  const notify = useMutation({
    mutationFn: (payload: { channel: "WHATSAPP" | "SMS" | "EMAIL"; to?: string }) =>
      api.post<{ ok: boolean; channel: string; to: string }>(
        `/orders/${orderId}/notify?branchId=${branchId}`,
        payload,
      ),
    onSuccess: (res) => {
      toast.success(`${res.channel} sent to ${res.to}`);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "Failed to send message");
    },
  });

  const phoneDigits = (phone ?? "").replace(/[^\d]/g, "");
  const itemList = items ?? [];
  const visibleItems = itemList.slice(0, 8).map((i) => `${i.quantity}x ${i.nameSnapshot}`);
  const extraCount = itemList.length - visibleItems.length;
  const itemsSummary =
    visibleItems.length > 0
      ? `${visibleItems.join(", ")}${extraCount > 0 ? ` (+${extraCount} more)` : ""}`
      : "";

  const message = [
    customerName ? `Hi ${customerName},` : "Hello,",
    `Your order #${orderNumber} (${formatCurrency(totalAmount)}) has been placed.`,
    itemsSummary ? `Items: ${itemsSummary}` : null,
    trackUrl ? `Track your live delivery status here:\n${trackUrl}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const encoded = encodeURIComponent(message);
  const waHref =
    phoneDigits.length >= 6
      ? `https://wa.me/${phoneDigits}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;
  const smsHref =
    phoneDigits.length >= 6
      ? `sms:${phoneDigits}?body=${encoded}`
      : `sms:?body=${encoded}`;

  const copyLink = async () => {
    if (!trackUrl) return;
    try {
      await navigator.clipboard.writeText(trackUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be blocked in non-HTTPS contexts.
    }
  };

  const canUseWaApi = !!branchId && !!msgStatus?.whatsappEnabled && phoneDigits.length >= 6;
  const canUseSmsApi = !!branchId && !!msgStatus?.smsEnabled && phoneDigits.length >= 6;
  const canUseEmailApi = !!branchId && !!msgStatus?.emailEnabled && !!email;

  return (
    <div
      className={
        compact
          ? "flex flex-wrap items-center gap-1.5 rounded-lg border border-border/70 bg-muted/30 p-2"
          : "mt-2 flex w-full max-w-md flex-wrap items-center justify-center gap-2 rounded-xl border border-border/80 bg-muted/30 p-3"
      }
    >
      {canUseWaApi ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={notify.isPending}
          onClick={() => notify.mutate({ channel: "WHATSAPP", to: phoneDigits })}
          className="h-9 gap-1.5 border-emerald-500/30 bg-emerald-500/10 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400"
        >
          {notify.isPending && notify.variables?.channel === "WHATSAPP" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <MessageCircle className="h-3.5 w-3.5" />
          )}
          Send WhatsApp
        </Button>
      ) : (
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          Send WhatsApp
        </a>
      )}

      {canUseSmsApi ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={notify.isPending}
          onClick={() => notify.mutate({ channel: "SMS", to: phoneDigits })}
          className="h-9 gap-1.5 text-xs font-semibold"
        >
          {notify.isPending && notify.variables?.channel === "SMS" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <MessageSquare className="h-3.5 w-3.5" />
          )}
          Send SMS
        </Button>
      ) : (
        <a
          href={smsHref}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-muted"
        >
          <MessageSquare className="h-3.5 w-3.5" />
          Send SMS
        </a>
      )}

      {canUseEmailApi && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={notify.isPending}
          onClick={() => notify.mutate({ channel: "EMAIL", to: email ?? undefined })}
          className="h-9 gap-1.5 text-xs font-semibold"
        >
          {notify.isPending && notify.variables?.channel === "EMAIL" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Mail className="h-3.5 w-3.5" />
          )}
          Send Email
        </Button>
      )}

      {trackUrl && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9 gap-1.5 text-xs"
          onClick={copyLink}
        >
          {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied link" : "Copy tracking link"}
        </Button>
      )}
    </div>
  );
}
