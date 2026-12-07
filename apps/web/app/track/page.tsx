"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bike, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function TrackOrderLookupPage() {
  const router = useRouter();
  const [orderNumber, setOrderNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanNum = orderNumber.trim();
    const cleanPhone = phone.trim();
    if (!cleanNum || cleanPhone.replace(/\D/g, "").length < 6) {
      setError("Please enter your order number and phone number (at least 6 digits).");
      return;
    }

    setLoading(true);
    try {
      const q = new URLSearchParams({
        orderNumber: cleanNum,
        phone: cleanPhone,
      });
      const res = await fetch(`/api/v1/public/track/lookup?${q.toString()}`);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.message || "Could not find a matching delivery order.");
        return;
      }
      router.push(`/track/${body.orderId}`);
    } catch {
      setError("Unable to check order status right now. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-dvh bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-6 flex flex-col gap-5 shadow-md">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Bike className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">Track Delivery Order</h1>
            <p className="text-xs text-muted-foreground">
              Enter your order number and phone number for live updates
            </p>
          </div>
        </div>

        <form onSubmit={handleLookup} className="flex flex-col gap-3.5">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="track-order-number">Order Number</Label>
            <Input
              id="track-order-number"
              placeholder="e.g. ORD-20261202-0001 or 0001"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="track-phone">Phone Number</Label>
            <Input
              id="track-phone"
              inputMode="tel"
              placeholder="Phone number used for delivery"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}

          <Button type="submit" disabled={loading} className="h-11 font-semibold">
            <Search className="mr-2 h-4 w-4" />
            {loading ? "Searching…" : "Track Order"}
          </Button>
        </form>
      </Card>
    </main>
  );
}
