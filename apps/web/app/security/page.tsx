import { MarketingFooter } from "@/components/marketing/marketing-footer";
import { MarketingNav } from "@/components/marketing/marketing-nav";
import { ShieldCheck, Lock, FileCheck2, MapPin } from "lucide-react";

const pillars = [
  {
    icon: Lock,
    title: "Role-Based Access Control (RBAC)",
    desc: "Granular permissions for cashiers, captains, kitchen staff, and branch managers.",
  },
  {
    icon: FileCheck2,
    title: "Tamper-Evident Audit Logs",
    desc: "Every void, discount, reprint, and refund is logged with user and timestamp.",
  },
  {
    icon: MapPin,
    title: "GPS Radius Guard",
    desc: "100m+ geofence protection prevents fake or off-premise table QR orders.",
  },
  {
    icon: ShieldCheck,
    title: "Two-Factor Authentication",
    desc: "Optional TOTP 2FA and recovery codes protect owner and admin logins.",
  },
];

export default function SecurityPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <MarketingNav />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-14 sm:px-6 sm:py-20">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">
          Legal &amp; Access
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Security &amp; Trust
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Built to protect multi-branch restaurant operations, cashiers, and diner data.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {pillars.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.title}
                className="rounded-2xl border border-border/70 bg-card p-6 shadow-xs"
              >
                <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-5" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-foreground">{p.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {p.desc}
                </p>
              </div>
            );
          })}
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
