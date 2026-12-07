import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface WindowsPrinterInfo {
  name: string;
  port: string;
  driver: string;
  isDefault: boolean;
  isVirtual: boolean;
  isThermal: boolean;
  isBluetooth?: boolean;
  portAvailable?: boolean;
  isInError?: boolean;
  isOffline?: boolean;
}

const VIRTUAL_NAME_RE =
  /microsoft print to pdf|onenote|anydesk|microsoft xps|fax|adobe pdf|foxit|cutepdf|pdf24/i;
const VIRTUAL_PORT_RE = /^(nul:?|portprompt:?|ad_port|shrfax:?|file:?)$/i;
const THERMAL_HINT_RE =
  /pos-?\d+|pos-x|gprinter|thermal|tm-?t|tsp\d*|rongta|bixolon|xprinter|sewoo|80mm|58mm|receipt|kot|kitchen/i;
const HARDWARE_PORT_RE = /^(USB\d*|COM\d*:?|LPT\d*:?|IP_|TCPIP)/i;

function normalizeComPort(port: string): string | null {
  const m = port.trim().match(/^(COM\d+):?$/i);
  return m ? m[1].toUpperCase() : null;
}

function classifyPrinter(
  name: string,
  port: string,
  driver: string,
  defaultName: string | null,
  serialDevices: Map<string, string>,
  queueState?: { isInError: boolean; isOffline: boolean },
): WindowsPrinterInfo {
  const isDefault =
    !!defaultName && name.toLowerCase() === defaultName.toLowerCase();
  const isVirtual =
    VIRTUAL_NAME_RE.test(name) ||
    VIRTUAL_NAME_RE.test(driver) ||
    VIRTUAL_PORT_RE.test(port.trim());
  const isThermal =
    !isVirtual &&
    (THERMAL_HINT_RE.test(name) ||
      THERMAL_HINT_RE.test(driver) ||
      HARDWARE_PORT_RE.test(port.trim()));

  const comPort = normalizeComPort(port);
  const serialDev = comPort ? serialDevices.get(comPort) : undefined;
  const isBluetooth = Boolean(serialDev && /bthmodem/i.test(serialDev));
  const portAvailable = isVirtual
    ? false
    : comPort
      ? serialDevices.has(comPort)
      : true;

  return {
    name,
    port,
    driver,
    isDefault,
    isVirtual,
    isThermal,
    isBluetooth,
    portAvailable,
    isInError: queueState?.isInError ?? false,
    isOffline: queueState?.isOffline ?? false,
  };
}

async function getSerialCommDevices(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (process.platform !== 'win32') return map;
  try {
    const { stdout } = await execFileAsync(
      'reg.exe',
      ['query', 'HKLM\\HARDWARE\\DEVICEMAP\\SERIALCOMM'],
      { timeout: 3000 },
    );
    for (const rawLine of stdout.split(/\r?\n/)) {
      const m = rawLine.trim().match(/^(\S+)\s+REG_SZ\s+(COM\d+)/i);
      if (m) {
        map.set(m[2].toUpperCase(), m[1]);
      }
    }
  } catch {
    // No serial/COM ports mapped
  }
  return map;
}

async function getPrintQueueStates(): Promise<
  Map<
    string,
    { isInError: boolean; isOffline: boolean; isPendingDeletion: boolean }
  >
> {
  const map = new Map<
    string,
    { isInError: boolean; isOffline: boolean; isPendingDeletion: boolean }
  >();
  if (process.platform !== 'win32') return map;
  const script = `
Add-Type -AssemblyName System.Printing
[System.Printing.LocalPrintServer]::new().GetPrintQueues() | ForEach-Object {
  [PSCustomObject]@{
    name = $_.Name
    isInError = [bool]$_.IsInError
    isOffline = [bool]$_.IsOffline
    isPendingDeletion = [bool]($_.QueueStatus -band [System.Printing.PrintQueueStatus]::PendingDeletion)
  }
} | ConvertTo-Json -Compress
`;
  try {
    const encoded = Buffer.from(script, 'utf16le').toString('base64');
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-OutputFormat', 'Text', '-EncodedCommand', encoded],
      { timeout: 5000 },
    );
    const trimmed = stdout.trim();
    if (!trimmed) return map;
    const parsed = JSON.parse(trimmed);
    const list = Array.isArray(parsed) ? parsed : [parsed];
    for (const item of list) {
      if (item?.name) {
        map.set(String(item.name).toLowerCase(), {
          isInError: Boolean(item.isInError),
          isOffline: Boolean(item.isOffline),
          isPendingDeletion: Boolean(item.isPendingDeletion),
        });
      }
    }
  } catch {
    // Fallback cleanly if System.Printing cannot query queues
  }
  return map;
}

async function getDefaultWindowsPrinterName(): Promise<string | null> {
  if (process.platform !== 'win32') return null;
  try {
    const { stdout } = await execFileAsync(
      'reg.exe',
      [
        'query',
        'HKCU\\Software\\Microsoft\\Windows NT\\CurrentVersion\\Windows',
        '/v',
        'Device',
      ],
      { timeout: 3000 },
    );
    const m = stdout.match(/Device\s+REG_SZ\s+(.+)/i);
    if (!m) return null;
    const raw = m[1].trim();
    const commaIdx = raw.indexOf(',');
    return (commaIdx >= 0 ? raw.slice(0, commaIdx) : raw).trim() || null;
  } catch {
    return null;
  }
}

export async function listWindowsPrinters(): Promise<WindowsPrinterInfo[]> {
  if (process.platform !== 'win32') return [];
  try {
    const [defaultName, serialDevices, queueStates, regResult] =
      await Promise.all([
        getDefaultWindowsPrinterName(),
        getSerialCommDevices(),
        getPrintQueueStates(),
        execFileAsync(
          'reg.exe',
          [
            'query',
            'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Print\\Printers',
            '/s',
          ],
          { timeout: 4000, maxBuffer: 2 * 1024 * 1024 },
        ),
      ]);

    const printers: WindowsPrinterInfo[] = [];
    const baseKey =
      'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\Print\\Printers\\';
    let currentKey: string | null = null;
    let name = '';
    let port = '';
    let driver = '';

    const flush = () => {
      if (currentKey && name) {
        const qState = queueStates.get(name.toLowerCase());
        if (qState?.isPendingDeletion) return;
        printers.push(
          classifyPrinter(
            name,
            port,
            driver,
            defaultName,
            serialDevices,
            qState,
          ),
        );
      }
    };

    for (const rawLine of regResult.stdout.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line.startsWith('HKEY_LOCAL_MACHINE\\')) {
        const sub = line.slice(baseKey.length);
        if (sub && !sub.includes('\\')) {
          flush();
          currentKey = sub;
          name = sub;
          port = '';
          driver = '';
        }
        continue;
      }
      if (!currentKey) continue;
      const nameMatch = line.match(/^Name\s+REG_SZ\s+(.+)$/i);
      if (nameMatch) {
        name = nameMatch[1].trim();
        continue;
      }
      const portMatch = line.match(/^Port\s+REG_SZ\s+(.+)$/i);
      if (portMatch && !port) {
        port = portMatch[1].trim();
        continue;
      }
      const drvMatch = line.match(/^Printer Driver\s+REG_SZ\s+(.+)$/i);
      if (drvMatch && !driver) {
        driver = drvMatch[1].trim();
      }
    }
    flush();

    return printers.sort((a, b) => {
      const aHealthy =
        !a.isVirtual &&
        a.portAvailable !== false &&
        !a.isInError &&
        !a.isOffline;
      const bHealthy =
        !b.isVirtual &&
        b.portAvailable !== false &&
        !b.isInError &&
        !b.isOffline;
      if (aHealthy !== bHealthy) return aHealthy ? -1 : 1;
      if (Boolean(a.isBluetooth) !== Boolean(b.isBluetooth))
        return a.isBluetooth ? -1 : 1;
      if (a.isThermal !== b.isThermal) return a.isThermal ? -1 : 1;
      if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  } catch {
    return [];
  }
}

export function isPrinterHealthy(p: WindowsPrinterInfo): boolean {
  return (
    !p.isVirtual && p.portAvailable !== false && !p.isInError && !p.isOffline
  );
}

export function pickWindowsThermalPrinter(
  printers: WindowsPrinterInfo[],
  opts?: { printerName?: string | null; comPort?: string | null },
): WindowsPrinterInfo | null {
  if (printers.length === 0) return null;

  if (opts?.printerName) {
    const target = opts.printerName.trim().toLowerCase();
    const match = printers.find((p) => p.name.toLowerCase() === target);
    if (match) return match;
  }

  if (opts?.comPort) {
    const norm = opts.comPort.trim().replace(/:$/, '').toUpperCase();
    const matches = printers.filter(
      (p) => p.port.trim().replace(/:$/, '').toUpperCase() === norm,
    );
    const healthyMatch = matches.find(isPrinterHealthy);
    if (healthyMatch) return healthyMatch;
    if (matches.length > 0) return matches[0];
  }

  // In auto mode, skip disconnected COM ports and queues already stuck in error
  const healthy = printers.filter(isPrinterHealthy);
  if (healthy.length > 0) {
    const healthyDefault = healthy.find((p) => p.isDefault);
    if (healthyDefault) return healthyDefault;
    const healthyBluetooth = healthy.find((p) => p.isBluetooth);
    if (healthyBluetooth) return healthyBluetooth;
    const healthyThermal = healthy.find((p) => p.isThermal);
    if (healthyThermal) return healthyThermal;
    return healthy[0];
  }

  // Fallback only to printers whose port actually exists
  const reachable = printers.filter(
    (p) => !p.isVirtual && p.portAvailable !== false,
  );
  return reachable[0] ?? null;
}

const WINSPOOL_PS_SCRIPT = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Printing
$code = @'
using System;
using System.Runtime.InteropServices;

public static class RawWinSpool {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public class DOCINFO {
    [MarshalAs(UnmanagedType.LPWStr)] public string pDocName;
    [MarshalAs(UnmanagedType.LPWStr)] public string pOutputFile;
    [MarshalAs(UnmanagedType.LPWStr)] public string pDataType;
  }

  [DllImport("winspool.drv", EntryPoint = "OpenPrinterW", SetLastError = true, CharSet = CharSet.Unicode)]
  public static extern bool OpenPrinter(string szPrinter, out IntPtr hPrinter, IntPtr pd);

  [DllImport("winspool.drv", SetLastError = true)]
  public static extern bool ClosePrinter(IntPtr hPrinter);

  [DllImport("winspool.drv", EntryPoint = "StartDocPrinterW", SetLastError = true, CharSet = CharSet.Unicode)]
  public static extern int StartDocPrinter(IntPtr hPrinter, int level, [In, MarshalAs(UnmanagedType.LPStruct)] DOCINFO di);

  [DllImport("winspool.drv", SetLastError = true)]
  public static extern bool EndDocPrinter(IntPtr hPrinter);

  [DllImport("winspool.drv", SetLastError = true)]
  public static extern bool StartPagePrinter(IntPtr hPrinter);

  [DllImport("winspool.drv", SetLastError = true)]
  public static extern bool EndPagePrinter(IntPtr hPrinter);

  [DllImport("winspool.drv", SetLastError = true)]
  public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, int dwCount, out int dwWritten);

  public static int SendRawBytes(string printerName, byte[] bytes) {
    IntPtr hPrinter = IntPtr.Zero;
    if (!OpenPrinter(printerName, out hPrinter, IntPtr.Zero)) {
      throw new Exception("OpenPrinter failed for '" + printerName + "' (Win32 error " + Marshal.GetLastWin32Error() + ")");
    }
    try {
      DOCINFO di = new DOCINFO();
      di.pDocName = "OrderRestro ESC/POS";
      di.pDataType = "RAW";
      int jobId = StartDocPrinter(hPrinter, 1, di);
      if (jobId == 0) {
        throw new Exception("StartDocPrinter failed (Win32 error " + Marshal.GetLastWin32Error() + ")");
      }
      try {
        if (!StartPagePrinter(hPrinter)) {
          throw new Exception("StartPagePrinter failed (Win32 error " + Marshal.GetLastWin32Error() + ")");
        }
        try {
          if (bytes.Length > 0) {
            IntPtr pUnmanagedBytes = Marshal.AllocCoTaskMem(bytes.Length);
            try {
              Marshal.Copy(bytes, 0, pUnmanagedBytes, bytes.Length);
              int written = 0;
              if (!WritePrinter(hPrinter, pUnmanagedBytes, bytes.Length, out written)) {
                throw new Exception("WritePrinter failed (Win32 error " + Marshal.GetLastWin32Error() + ")");
              }
            } finally {
              Marshal.FreeCoTaskMem(pUnmanagedBytes);
            }
          }
        } finally {
          EndPagePrinter(hPrinter);
        }
      } finally {
        EndDocPrinter(hPrinter);
      }
      return jobId;
    } finally {
      ClosePrinter(hPrinter);
    }
  }
}
'@
Add-Type -TypeDefinition $code -Language CSharp
$bytes = [System.IO.File]::ReadAllBytes($env:ESC_RAW_PATH)
$jobId = [RawWinSpool]::SendRawBytes($env:ESC_PRINTER_NAME, $bytes)

# Give Windows Spooler a moment to transmit to USB/Bluetooth COM port and check for immediate failure
Start-Sleep -Milliseconds 650
try {
  $srv = [System.Printing.LocalPrintServer]::new()
  $q = $srv.GetPrintQueue($env:ESC_PRINTER_NAME)
  $q.Refresh()
  $failedJob = $null
  foreach ($j in $q.GetPrintJobInfoCollection()) {
    if ($j.JobIdentifier -eq $jobId) {
      if ($j.IsInError -or $j.IsOffline -or $j.IsPaperOut -or $j.IsBlocked) {
        $failedJob = $j
      }
      break
    }
  }
  if ($failedJob -ne $null -or $q.IsInError -or $q.IsOffline -or $q.IsOutOfPaper) {
    $reason = if ($q.IsOutOfPaper -or ($failedJob -and $failedJob.IsPaperOut)) { "out of paper" } elseif ($q.IsOffline -or ($failedJob -and $failedJob.IsOffline)) { "offline" } else { "not responding / port error" }
    if ($failedJob -ne $null) {
      try { $failedJob.Cancel() } catch {}
    }
    throw "Printer '$($env:ESC_PRINTER_NAME)' could not print ($reason). Check power, paper, and Bluetooth/USB connection."
  }
} catch {
  if ($_.Exception.Message -like "Printer '*could not print*") {
    throw $_
  }
}
`;

export async function sendViaWindowsSpooler(
  printerName: string,
  buffer: Buffer,
): Promise<void> {
  if (process.platform !== 'win32') {
    throw new Error('Windows Print Spooler is only available on Windows');
  }
  const tmpFile = path.join(os.tmpdir(), `escpos-${randomUUID()}.bin`);
  await fs.writeFile(tmpFile, buffer);
  try {
    const encoded = Buffer.from(WINSPOOL_PS_SCRIPT, 'utf16le').toString(
      'base64',
    );
    await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-OutputFormat', 'Text', '-EncodedCommand', encoded],
      {
        timeout: 12000,
        env: {
          ...process.env,
          ESC_RAW_PATH: tmpFile,
          ESC_PRINTER_NAME: printerName,
        },
      },
    );
  } catch (err: any) {
    const rawStderr = String(err?.stderr ?? '')
      .replace(/<[^>]+>/g, '')
      .replace(/_x000D__x000A_/g, '\n')
      .replace(/\r?\n+/g, ' ')
      .trim();
    const match = rawStderr.match(
      /(Printer '[^']+' could not print[^.]*\.(?:\s*Check [^.]+\.)?|OpenPrinter failed[^.]*|StartDocPrinter failed[^.]*|WritePrinter failed[^.]*)/i,
    );
    const cleanMsg =
      match?.[1]?.trim() ||
      (rawStderr && !rawStderr.includes('Objs Version') ? rawStderr : '') ||
      'Thermal printer is not responding. Check power, paper, and USB/Bluetooth connection.';
    throw new Error(cleanMsg);
  } finally {
    await fs.unlink(tmpFile).catch(() => {});
  }
}
