"use client";

import { CheckCircle2, RefreshCw, XCircle } from "lucide-react";
import { useState } from "react";
import { StatusNote, useNoteToast } from "@/components/ui/status-note";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useBranch } from "@/hooks/use-branch";
import { useOpenCashDrawer, usePrintTestSlip, usePrinterDiagnostics } from "@/hooks/use-print";
import { useSettings, useUpdateBranchSettings } from "@/hooks/use-settings";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api";

export function PrinterDiagnosticsCard() {
  const { branchId } = useBranch();
  const { data, isLoading, isFetching, refetch } = usePrinterDiagnostics(branchId);
  const { data: settings } = useSettings(branchId);
  const updateBranch = useUpdateBranchSettings(branchId);
  const testPrint = usePrintTestSlip(branchId);
  const testKot = usePrintTestSlip(branchId, "kot");
  const { note, clear: clearNote, toast } = useNoteToast();
  const [host, setHost] = useState<string | null>(null);
  const [selectedBtPrinter, setSelectedBtPrinter] = useState<string | null>(null);
  const [hiddenPrinters, setHiddenPrinters] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(localStorage.getItem("hiddenWindowsPrinters") || "[]");
    } catch {
      return [];
    }
  });

  const hidePrinter = (name: string) => {
    const next = Array.from(new Set([...hiddenPrinters, name]));
    setHiddenPrinters(next);
    localStorage.setItem("hiddenWindowsPrinters", JSON.stringify(next));
  };
  const [port, setPort] = useState<string | null>(null);
  const branch = settings?.branch;
  const [columns, setColumns] = useState<string | null>(null);
  const save = (dto: Parameters<typeof updateBranch.mutate>[0]) =>
    updateBranch.mutate(dto, {
      onSuccess: () => toast.success("Printer settings saved"),
      onError: (err) => toast.error(err instanceof ApiError ? err.message : "Could not save printer settings"),
    });
  const openDrawer = useOpenCashDrawer();

  return (
    <Card className="flex flex-col gap-4 p-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Thermal Printer &amp; Direct Hardware Port</h2>
          <p className="text-sm text-muted-foreground">
            Direct ESC/POS hardware printing via USB/Bluetooth on this PC, or LAN port 9100. For LED, Multifunction, and standard page sizes (A1 to A7), configure layout under Printout Templates below.
          </p>
        </div>
        <Button variant="ghost" size="icon" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={isFetching ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
        </Button>
      </div>

      <StatusNote note={note} onClear={clearNote} />

      {isLoading || !data ? (
        <Skeleton className="h-16 rounded-lg" />
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-sm">
            {data.canPrint ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-success" />
                <span className="text-foreground">
                  {data.connection === "NETWORK" && data.network
                    ? `Printer reachable at ${data.network.host}:${data.network.port}`
                    : "Printer detected"}
                </span>
              </>
            ) : (
              <>
                <XCircle className="h-4 w-4 text-destructive" />
                <span className="text-foreground">
                  {data.connection === "NETWORK" ? "Printer not reachable" : "No printer detected"}
                </span>
              </>
            )}
          </div>
          {data.lpDevices.length > 0 && (
            <p className="text-xs text-muted-foreground">Printer device: {data.lpDevices.join(", ")}</p>
          )}
          {data.libusbPrinter && (
            <p className="text-xs text-muted-foreground">USB device: {data.libusbPrinter.id}</p>
          )}
          {data.windowsPrinters && data.windowsPrinters.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Windows printers:{" "}
              {data.windowsPrinters
                .map((p) => {
                  const status =
                    p.portAvailable === false
                      ? "Not connected"
                      : p.isInError
                        ? "Queue error"
                        : p.isOffline
                          ? "Offline"
                          : "Ready";
                  return `${p.name} (${p.port ? p.port.replace(/:$/, "") : "USB"} · ${status})`;
                })
                .join(" · ")}
            </p>
          )}
          {data.notes.map((note) => (
            <p key={note} className="text-xs text-muted-foreground">
              {note}
            </p>
          ))}
        </div>
      )}

      {branch && (
        <div className="flex flex-col gap-3 rounded-lg border border-border p-3">
          <div className="flex flex-col gap-1.5">
            <Label>Connection</Label>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Printer connection">
              {(["USB", "NETWORK"] as const).map((c) => (
                <Button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={branch.printerConnection === c}
                  variant={branch.printerConnection === c ? "default" : "outline"}
                  size="sm"
                  disabled={updateBranch.isPending}
                  onClick={() => save({ printerConnection: c })}
                >
                  {c === "USB" ? "USB / Bluetooth (on this PC)" : "Network (IP address)"}
                </Button>
              ))}
            </div>
            {branch.printerConnection === "USB" && (
              <div className="flex flex-col gap-2 pt-1 border-t border-border/80">
                {data?.windowsPrinters && data.windowsPrinters.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold">Windows Thermal Printer</Label>
                      <span className="text-[10px] text-muted-foreground">
                        Uses Windows Print Spooler RAW ESC/POS
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        type="button"
                        variant={!branch.printerName ? "default" : "outline"}
                        size="sm"
                        className="h-7 text-[11px] px-2.5"
                        onClick={() => save({ printerName: null })}
                      >
                        Auto (Default)
                      </Button>
                      {data.windowsPrinters
                        .filter((wp) => !hiddenPrinters.includes(wp.name))
                        .map((wp) => {
                        const isSelected = branch.printerName === wp.name;
                        const isReady =
                          wp.portAvailable !== false && !wp.isInError && !wp.isOffline;
                        return (
                          <div key={wp.name} className="inline-flex items-center">
                            <Button
                              type="button"
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className="h-7 text-[11px] px-2.5 gap-1.5 rounded-r-none border-r-0"
                              onClick={() =>
                                save({
                                  printerName: wp.name,
                                  printerComPort: wp.port ? wp.port.replace(/:$/, "") : null,
                                })
                              }
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  isReady ? "bg-emerald-500" : "bg-amber-500/70"
                                }`}
                              />
                              {wp.name}
                              {wp.port ? ` (${wp.port.replace(/:$/, "")})` : ""}
                            </Button>
                            <Button
                              type="button"
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className="h-7 px-1.5 text-[11px] rounded-l-none text-muted-foreground hover:text-destructive"
                              title={`Remove ${wp.name} from list`}
                              onClick={() => {
                                if (isSelected) {
                                  save({ printerName: null });
                                }
                                hidePrinter(wp.name);
                              }}
                            >
                              ×
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <Label htmlFor="printer-com-port" className="text-xs font-semibold">
                    Counter Bluetooth / Serial COM Port
                  </Label>
                  <span className="text-[10px] text-muted-foreground">
                    Auto-detects active COM port (e.g. COM7)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    id="printer-com-port"
                    placeholder="Auto (or e.g. COM7)"
                    value={branch.printerComPort ?? ""}
                    onChange={(e) =>
                      save({
                        printerComPort: e.target.value.toUpperCase().trim() || null,
                      })
                    }
                    className="h-8 text-xs font-mono max-w-[140px]"
                  />
                  <div className="flex items-center gap-1">
                    {["Auto", "COM7", "COM6", "COM5", "COM8"].map((p) => (
                      <Button
                        key={p}
                        type="button"
                        variant={
                          (p === "Auto" && !branch.printerComPort) ||
                          branch.printerComPort === p
                            ? "default"
                            : "outline"
                        }
                        size="sm"
                        className="h-7 text-[11px] px-2 font-mono"
                        onClick={() => save({ printerComPort: p === "Auto" ? null : p })}
                      >
                        {p}
                      </Button>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-[11px] px-2.5"
                      onClick={async () => {
                        const bt = (navigator as unknown as { bluetooth?: { requestDevice: (opts: { acceptAllDevices: boolean }) => Promise<{ id: string; name?: string }> } }).bluetooth;
                        if (!bt) {
                          toast.error("Web Bluetooth is not supported in this browser. Use Chrome or Edge.");
                          return;
                        }
                        try {
                          const device = await bt.requestDevice({ acceptAllDevices: true });
                          const label = device.name || device.id;
                          setSelectedBtPrinter(label);
                          toast.success(`Selected Bluetooth printer: ${label}`);
                        } catch (err) {
                          if ((err as { name?: string })?.name !== "NotFoundError") {
                            toast.error("Could not open Bluetooth device list.");
                          }
                        }
                      }}
                    >
                      Select Printer
                    </Button>
                  </div>
                </div>
                {selectedBtPrinter && (
                  <p className="text-[11px] text-emerald-600 font-medium">
                    Bluetooth printer selected: {selectedBtPrinter}
                  </p>
                )}
              </div>
            )}
            {branch.printerConnection === "USB" && !branch.printerHost && (
              <p className="text-xs text-muted-foreground">
                For a network printer, enter its address below and save it, then choose Network.
              </p>
            )}
          </div>
          <div className="grid grid-cols-[1fr_6rem] gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="printer-host">Printer address</Label>
              <Input
                id="printer-host"
                inputMode="url"
                autoComplete="off"
                placeholder="192.168.1.50"
                value={host ?? branch.printerHost ?? ""}
                onChange={(e) => setHost(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="printer-port">Port</Label>
              <Input
                id="printer-port"
                type="number"
                inputMode="numeric"
                min={1}
                max={65535}
                value={port ?? String(branch.printerPort)}
                onChange={(e) => setPort(e.target.value)}
              />
            </div>
          </div>
          {(host !== null || port !== null) && (
            <Button
              type="button"
              size="sm"
              disabled={updateBranch.isPending}
              onClick={() => {
                const dto: Parameters<typeof updateBranch.mutate>[0] = {};
                if (host !== null) dto.printerHost = host.trim() || null;
                if (port !== null) dto.printerPort = Number(port);
                updateBranch.mutate(dto, {
                  onSuccess: () => {
                    toast.success("Printer address saved");
                    setHost(null);
                    setPort(null);
                    refetch();
                  },
                  onError: (err) => toast.error(err instanceof ApiError ? err.message : "Could not save the address"),
                });
              }}
            >
              Save address
            </Button>
          )}
          <div className="flex flex-col gap-1.5">
            <Label>Paper width</Label>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Paper width">
              {([58, 80] as const).map((mm) => (
                <Button
                  key={mm}
                  type="button"
                  role="radio"
                  aria-checked={branch.printerPaperWidthMm === mm}
                  variant={branch.printerPaperWidthMm === mm ? "default" : "outline"}
                  size="sm"
                  disabled={updateBranch.isPending}
                  onClick={() => save({ printerPaperWidthMm: mm, printerColumns: null })}
                >
                  {mm} mm
                </Button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="printer-codepage">Character set</Label>
              <select
                id="printer-codepage"
                className="h-10 rounded-lg border border-border bg-background px-2 text-sm"
                value={branch.printerCodepage}
                disabled={updateBranch.isPending}
                onChange={(e) => save({ printerCodepage: e.target.value as typeof branch.printerCodepage })}
              >
                <option value="CP858">CP858 — Spanish/Western + € (recommended)</option>
                <option value="CP850">CP850 — Western Europe</option>
                <option value="CP437">CP437 — US / legacy</option>
                <option value="CP1252">WPC1252 — Windows Latin</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="printer-columns">Columns (blank = {branch.printerPaperWidthMm === 58 ? 32 : 48})</Label>
              <Input
                id="printer-columns"
                type="number"
                min={20}
                max={64}
                inputMode="numeric"
                value={columns ?? (branch.printerColumns ?? "")}
                onChange={(e) => setColumns(e.target.value)}
                onBlur={() => {
                  if (columns === null) return;
                  const n = columns === "" ? null : Number(columns);
                  if (n !== null && (!Number.isInteger(n) || n < 20 || n > 64)) {
                    toast.error("Columns must be between 20 and 64");
                  } else if (n !== branch.printerColumns) {
                    save({ printerColumns: n });
                  }
                  setColumns(null);
                }}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Text is sent as native printer text, not an image. Run &ldquo;Send test print&rdquo; after changing these:
            the ruler line should fill one line exactly and the accents line should read correctly.
          </p>
        </div>
      )}

      <div>
        <Button
          variant="outline"
          size="sm"
          disabled={testPrint.isPending}
          onClick={() =>
            testPrint.mutate(undefined, {
              onSuccess: () => toast.success("Test slip sent"),
              onError: (err) =>
                toast.error(err instanceof ApiError ? err.message : "Could not print a test slip"),
            })
          }
        >
          {testPrint.isPending ? "Printing…" : "Send test print"}
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="ml-2"
          disabled={testKot.isPending}
          onClick={() =>
            testKot.mutate(undefined, {
              onSuccess: () => toast.success("Sample kitchen ticket sent"),
              onError: (err) =>
                toast.error(err instanceof ApiError ? err.message : "Could not print the sample kitchen ticket"),
            })
          }
        >
          {testKot.isPending ? "Printing…" : "Test kitchen ticket"}
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="ml-2"
          disabled={openDrawer.isPending}
          onClick={() =>
            openDrawer.mutate(branchId, {
              onSuccess: () => toast.success("Cash drawer pulse sent"),
              onError: (err) =>
                toast.error(err instanceof ApiError ? err.message : "Could not open the cash drawer"),
            })
          }
        >
          Open cash drawer
        </Button>
        <p className="mt-2 text-xs text-muted-foreground">
          The drawer must be plugged into the printer&rsquo;s drawer (RJ11) port. Receipts printed via USB for cash
          payments open it automatically.
        </p>
      </div>
    </Card>
  );
}
