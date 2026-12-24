"use client";

import { useState } from "react";
import { toast } from "sonner";
import { getDummyEmailError } from "@/lib/email-validation";
import { api, ApiError } from "@/lib/api";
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

const ARTICLES = [
  {
    id: "offline",
    tag: "Operations",
    title: "Why Offline-First POS Matters During Peak Dinner Rush",
    summary:
      "Never lose a bill or KOT when your ISP drops. Learn how local LAN architecture keeps every printer and KDS screen running.",
    body: "When your internet connection drops during a busy Friday night, cloud-only POS terminals freeze. Vetron POS runs locally on your LAN so billing, table management, KOT routing, and thermal printing continue without interruption.",
  },
  {
    id: "delivery",
    tag: "Delivery & COD",
    title: "Closing Rider Cash & UPI Without End-of-Day Spreadsheets",
    summary:
      "How 1-tap UPI QR, Google Maps directions, and driver cash settlement eliminate daily cash variance.",
    body: "Vetron POS gives delivery riders a dedicated mobile screen with 1-tap Google Maps directions, Cash or UPI QR collection, and an End-of-Duty report. At shift end, owners reconcile every rupee in seconds.",
  },
  {
    id: "inventory",
    tag: "Kitchen & Inventory",
    title: "Cutting Food Waste with Batch Expiry & Prep-Time Alerts",
    summary:
      "Combine recipe-level stock deduction with automated WhatsApp & Email expiry alerts before ingredients spoil.",
    body: "Every dish sold deducts recipe ingredients automatically. Combined with batch expiry tracking and daily WhatsApp/Email low-stock alerts, your kitchen stays stocked and waste stays low.",
  },
];

export function BlogSection() {
  const [selected, setSelected] = useState<(typeof ARTICLES)[number] | null>(null);

  return (
    <section id="blog" className="border-t border-border/70 bg-card/50 px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Blog &amp; Guides
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Insights for modern restaurant operators
          </h2>
          <p className="mt-3 text-muted-foreground">
            Practical guides on offline-first billing, kitchen speed, and delivery reconciliation.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {ARTICLES.map((article) => (
            <Card key={article.id} className="flex flex-col justify-between gap-4 p-6">
              <div className="space-y-2.5">
                <span className="inline-block rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                  {article.tag}
                </span>
                <h3 className="text-lg font-semibold text-foreground leading-snug">
                  {article.title}
                </h3>
                <p className="text-sm text-muted-foreground">{article.summary}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(article)}
                className="self-start text-sm font-semibold text-primary hover:underline cursor-pointer"
              >
                Read article &rarr;
              </button>
            </Card>
          ))}
        </div>
      </div>

      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{selected?.title}</DialogTitle>
            <DialogDescription>{selected?.tag}</DialogDescription>
          </DialogHeader>
          <p className="text-sm leading-relaxed text-muted-foreground">{selected?.body}</p>
        </DialogContent>
      </Dialog>
    </section>
  );
}

export function AboutSection() {
  return (
    <section id="about" className="border-y border-border/60 bg-muted/30 px-4 py-20 sm:px-6">
      <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2">
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            About Vetron POS
          </p>
          <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Built to give restaurants full ownership of their operations
          </h2>
          <p className="text-muted-foreground">
            Vetron POS is engineered for independent restaurants, cafés, multi-branch chains,
            and cloud kitchens that want fast billing, reliable kitchen routing, and complete
            financial control without per-order commissions.
          </p>
          <p className="text-muted-foreground">
            From counter billing and table QR ordering to delivery rider tracking and EOD
            Z-Reports, every workflow runs cleanly on your own hardware or private cloud.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Card className="p-5">
            <span className="text-xs font-semibold uppercase text-muted-foreground">Architecture</span>
            <p className="mt-1 text-lg font-bold text-foreground">Offline-First LAN</p>
          </Card>
          <Card className="p-5">
            <span className="text-xs font-semibold uppercase text-muted-foreground">Branches</span>
            <p className="mt-1 text-lg font-bold text-foreground">Unlimited Multi-Branch</p>
          </Card>
          <Card className="p-5">
            <span className="text-xs font-semibold uppercase text-muted-foreground">Thermal Print</span>
            <p className="mt-1 text-lg font-bold text-foreground">58mm &amp; 80mm Ready</p>
          </Card>
          <Card className="p-5">
            <span className="text-xs font-semibold uppercase text-muted-foreground">Accounting</span>
            <p className="mt-1 text-lg font-bold text-foreground">GST + EOD Z-Report</p>
          </Card>
        </div>
      </div>
    </section>
  );
}

export function ContactSection() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailError = getDummyEmailError(email);
    if (emailError) {
      toast.error(emailError);
      return;
    }
    if (!name.trim() || !email.trim() || !message.trim()) {
      toast.error("Please fill in your name, email, and message.");
      return;
    }
    setSending(true);
    try {
      await api.post("/public/contact", {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        message: message.trim(),
      });
      toast.success(`Thanks, ${name.trim()}! Your inquiry has been sent, Our team will contact you shortly.`);
      setName("");
      setEmail("");
      setPhone("");
      setMessage("");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not send inquiry");
    } finally {
      setSending(false);
    }
  };

  return (
    <section id="contact" className="border-t border-border/70 bg-muted/25 px-4 py-20 sm:px-6">
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-2">
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Contact Us
          </p>
          <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Book a live demo or ask a question
          </h2>
          <p className="text-muted-foreground">
            Need help setting up Vetron POS for your restaurant or multi-branch chain? Send us
            a message and our team will reach out.
          </p>
          <div className="space-y-2 pt-2 text-sm">
            <div>
              <span className="font-semibold text-foreground block">Contact </span>
              <span className="text-muted-foreground">+91 84900 35101</span>
            </div>
            <div>
              <span className="font-semibold text-foreground block">Sales &amp; Support</span>
              <span className="text-muted-foreground">inquiry@vetron.in</span>
            </div>
          </div>
        </div>

        <Card className="p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="m-name">Your Name</Label>
              <Input
                id="m-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Kiran Tailor"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="m-email">Email</Label>
                <Input
                  id="m-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@restaurant.com"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-phone">Phone / WhatsApp</Label>
                <Input
                  id="m-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-msg">Message</Label>
              <textarea
                id="m-msg"
                rows={3}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us about your restaurant, branches, or demo request…"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <Button type="submit" size="lg" className="w-full">
              Send message
            </Button>
          </form>
        </Card>
      </div>
    </section>
  );
}
