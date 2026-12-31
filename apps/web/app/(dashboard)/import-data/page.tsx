"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useBranch } from "@/hooks/use-branch";

async function postJson<T = unknown>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`/api/v1${path}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`${res.status} ${text}`);
  }
  return res.json() as Promise<T>;
}

interface SeedPayload {
  inventory?: {
    name: string;
    sku?: string;
    unit: string;
    currentStock: number;
    reorderLevel: number;
    costPerUnit: number;
  }[];
  categories?: {
    name: string;
    sortOrder?: number;
    items?: {
      name: string;
      price: number;
      description?: string;
    }[];
  }[];
}

export default function ImportDataPage() {
  const { branches, branchId } = useBranch();
  const [selectedBranchId, setSelectedBranchId] = useState<string>(branchId || "");
  const [jsonData, setJsonData] = useState<SeedPayload | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [logs, setLogs] = useState<string[]>([]);

  const activeBranch = selectedBranchId || branchId || branches[0]?.id || "";

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    try {
      const text = await file.text();
      setJsonData(JSON.parse(text) as SeedPayload);
      setLogs([`Loaded ${file.name} successfully.`]);
    } catch {
      setLogs(["Invalid JSON file."]);
      setJsonData(null);
    }
  };

  const handleImport = async () => {
    if (!activeBranch) {
      setLogs(["Please select a branch first."]);
      return;
    }
    if (!jsonData) {
      setLogs(["Please select a JSON file first."]);
      return;
    }

    setRunning(true);
    const total =
      (jsonData.inventory?.length ?? 0) +
      (jsonData.categories?.length ?? 0) +
      (jsonData.categories?.reduce((sum, c) => sum + (c.items?.length ?? 0), 0) ?? 0);
    let done = 0;
    setProgress({ done: 0, total });
    const nextLogs: string[] = [`Importing into branch ${activeBranch}...`];
    setLogs([...nextLogs]);

    try {
      let invCount = 0;
      for (const inv of jsonData.inventory ?? []) {
        try {
          await postJson(`/inventory/ingredients?branchId=${activeBranch}`, inv);
          invCount++;
        } catch (err) {
          if (invCount === 0 && nextLogs.length < 5) {
            nextLogs.push(`Inventory error: ${err instanceof Error ? err.message : String(err)}`);
          }
        }
        done++;
        setProgress({ done, total });
      }
      nextLogs.push(`✓ Inventory items created: ${invCount}`);
      setLogs([...nextLogs]);

      let catCount = 0;
      let itemCount = 0;
      for (const cat of jsonData.categories ?? []) {
        try {
          const createdCat = await postJson<{ id: string }>(
            `/menu/categories?branchId=${activeBranch}`,
            {
              name: cat.name,
              sortOrder: cat.sortOrder ?? 0,
              isActive: true,
              showOnWebsite: true,
            },
          );
          catCount++;
          done++;
          setProgress({ done, total });
          for (const item of cat.items ?? []) {
            try {
              await postJson(`/menu/items?branchId=${activeBranch}`, {
                categoryId: createdCat.id,
                name: item.name,
                description: item.description ?? "",
                price: item.price,
                isVeg: true,
                isAvailable: true,
                showOnWebsite: true,
              });
              itemCount++;
            } catch {
              // skip item error
            }
            done++;
            setProgress({ done, total });
          }
        } catch (err) {
          if (catCount === 0 && nextLogs.length < 8) {
            nextLogs.push(`Category error (${cat.name}): ${err instanceof Error ? err.message : String(err)}`);
          }
          done += 1 + (cat.items?.length ?? 0);
          setProgress({ done, total });
        }
      }
      nextLogs.push(`✓ Categories created: ${catCount}`);
      nextLogs.push(`✓ Veg menu items created: ${itemCount}`);
      nextLogs.push("Done!");
      setLogs([...nextLogs]);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl p-6 space-y-6">
      <Card className="p-6 space-y-5">
        <div>
          <h1 className="text-xl font-bold">Import Veg Seed Data</h1>
          <p className="text-sm text-muted-foreground">
            Select a branch and upload your JSON file (download sample:{" "}
            <a href="/veg-seed-data.json" download className="underline text-primary">
              veg-seed-data.json
            </a>
            ).
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="branch-select">Select Branch</Label>
          <select
            id="branch-select"
            value={activeBranch}
            onChange={(e) => setSelectedBranchId(e.target.value)}
            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="json-file">Select JSON File</Label>
          <Input
            id="json-file"
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
          />
          {fileName && (
            <p className="text-xs text-muted-foreground">Selected: {fileName}</p>
          )}
        </div>

        <Button onClick={handleImport} disabled={running || !jsonData || !activeBranch}>
          {running ? "Importing..." : "Import Data"}
        </Button>

        {progress && progress.total > 0 && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Progress</span>
              <span>
                {progress.done} / {progress.total} (
                {Math.round((progress.done / progress.total) * 100)}%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary transition-all duration-200"
                style={{
                  width: `${Math.round((progress.done / progress.total) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}

        {logs.length > 0 && (
          <pre className="rounded-md bg-muted p-3 text-xs whitespace-pre-wrap">
            {logs.join("\n")}
          </pre>
        )}
      </Card>
    </div>
  );
}
