"use client";

import { useRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import { escapeHtml } from "@/lib/escape-html";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useRotateQrToken, type RestaurantTable } from "@/hooks/use-tables";
import { ApiError } from "@/lib/api";

export function TableQrDialog({
  table,
  branchId,
  open,
  onOpenChange,
}: {
  table: RestaurantTable;
  branchId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const rotate = useRotateQrToken(branchId);
  const qrRef = useRef<HTMLDivElement>(null);
  const tableLabel = table.name ?? `Table ${table.number}`;

  const baseOrigin =
    process.env.NEXT_PUBLIC_APP_URL && !process.env.NEXT_PUBLIC_APP_URL.includes("localhost")
      ? process.env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "")
      : typeof window !== "undefined"
        ? window.location.origin
        : "";

  const orderUrl =
    table.qrToken && baseOrigin ? `${baseOrigin}/order/${table.qrToken}` : null;
  const isLocalhostUrl =
    orderUrl?.startsWith("http://localhost") || orderUrl?.startsWith("http://127.0.0.1");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{table.name ?? `Table ${table.number}`} — QR code</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4 py-2">
          {orderUrl ? (
            <>
              <div ref={qrRef} className="rounded-2xl border border-border bg-white p-4">
                <QRCodeSVG value={orderUrl} size={200} />
              </div>
              <p className="max-w-xs text-center text-xs text-muted-foreground break-all">
                {orderUrl}
              </p>
              {isLocalhostUrl && (
                <p className="max-w-xs text-center text-[11px] text-amber-600 dark:text-amber-400">
                  Opened via localhost — open this page using your PC&apos;s LAN IP (e.g.{" "}
                  <span className="font-mono">http://192.168.x.x:3000</span>) so phones can scan it.
                </p>
              )}
            </>
          ) : (
            <p className="py-8 text-sm text-muted-foreground">
              No QR code yet — generate one below.
            </p>
          )}

          <div className="flex gap-2">
            {orderUrl && (
              <Button
                variant="outline"
                onClick={() => {
                  const svgHtml = qrRef.current?.innerHTML;
                  const win = window.open("", "_blank", "width=420,height=520");
                  if (!win || !svgHtml) {
                    window.print();
                    return;
                  }
                  const safeTableLabel = escapeHtml(tableLabel);
                  win.document.write(`<!doctype html><html><head><title>${safeTableLabel}</title><style>@page{margin:12mm}body{margin:0;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;font-family:system-ui,-apple-system,sans-serif;background:#fff;color:#000}h1{margin:0 0 16px;font-size:24px;font-weight:700;text-align:center}svg{width:240px;height:240px}</style></head><body><h1>${safeTableLabel}</h1>${svgHtml}</body></html>`);
                  win.document.close();
                  win.focus();
                  win.print();
                  win.close();
                }}
              >
                Print
              </Button>
            )}
            <Button
              variant={orderUrl ? "outline" : "default"}
              disabled={rotate.isPending}
              onClick={() =>
                rotate.mutate(table.id, {
                  onError: (err) =>
                    toast.error(err instanceof ApiError ? err.message : "Could not generate QR code"),
                })
              }
            >
              {orderUrl ? "Generate new code" : "Generate QR code"}
            </Button>
          </div>
          {orderUrl && (
            <p className="text-center text-xs text-muted-foreground">
              Generating a new code invalidates this one — reprint any table tents using it.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
