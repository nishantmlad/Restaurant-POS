"use client";

import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Zap,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import { kioskApi, type KioskMenu, type KioskPaymentSession } from "@/lib/kiosk-api";
import type { KioskConfirmation, ServiceType } from "@/lib/kiosk-flow";
import { KButton } from "./kiosk-ui";

export function KioskPaymentScreen({
  token,
  menu,
  session,
  serviceType,
  serviceLabel,
  fmt,
  onPaymentVerified,
  onManualPaid,
  onCancel,
  onReset,
}: {
  token: string;
  menu: KioskMenu;
  session: KioskPaymentSession;
  serviceType: ServiceType;
  serviceLabel: string;
  fmt: (n: number | string) => string;
  onPaymentVerified: (confirmation: KioskConfirmation) => void;
  onManualPaid: () => void;
  onCancel: () => void;
  onReset?: () => void;
}) {
  const { t } = useI18n();
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(10, Math.floor((session.expiresAt - Date.now()) / 1000)),
  );
  const [isExpired, setIsExpired] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [razorpayReady, setRazorpayReady] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [rejectionCountdown, setRejectionCountdown] = useState<number | null>(null);
  const [expiredCountdown, setExpiredCountdown] = useState(10);
  const verifiedRef = useRef(false);
  const rzpRef = useRef<any>(null);

  // Helper to ensure Razorpay popup and DOM overlays are completely closed
  const closeRazorpayModal = useCallback((instance?: any) => {
    try {
      if (instance && typeof instance.close === "function") {
        instance.close();
      }
    } catch {}
    try {
      if (rzpRef.current && typeof rzpRef.current.close === "function") {
        rzpRef.current.close();
      }
    } catch {}
    // Clean up any remaining Razorpay iframe/modal overlay DOM elements
    if (typeof document !== "undefined") {
      try {
        const containers = document.querySelectorAll(".razorpay-container, .razorpay-backdrop");
        containers.forEach((el) => el.remove());
        document.body.style.overflow = "";
      } catch {}
    }
  }, []);

  // When customer leaves or payment times out, reset completely to clean welcome screen
  const handleLeaveKiosk = useCallback(() => {
    closeRazorpayModal(rzpRef.current);
    if (onReset) {
      onReset();
    } else {
      onCancel();
    }
  }, [closeRazorpayModal, onReset, onCancel]);

  // 1. Auto-reset timer after rejection: if customer abandons kiosk after failed card, reset in 30s
  useEffect(() => {
    if (rejectionCountdown === null) return;
    if (rejectionCountdown <= 0) {
      handleLeaveKiosk();
      return;
    }
    const timer = setInterval(() => {
      setRejectionCountdown((prev) => (prev === null ? null : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [rejectionCountdown, handleLeaveKiosk]);

  // 2. Auto-reset timer when session expired (returns to welcome after 10s)
  useEffect(() => {
    if (!isExpired) return;
    if (expiredCountdown <= 0) {
      handleLeaveKiosk();
      return;
    }
    const timer = setInterval(() => {
      setExpiredCountdown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isExpired, expiredCountdown, handleLeaveKiosk]);

  // 3. Inactivity idle watchdog: if customer walks away from payment screen with no interaction for 60s
  useEffect(() => {
    if (isExpired || verifiedRef.current || isVerifying) return;
    let idleTimer: NodeJS.Timeout;
    const INACTIVITY_MS = 60_000;

    const onUserTouch = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        handleLeaveKiosk();
      }, INACTIVITY_MS);
    };

    onUserTouch();
    const events = ["pointerdown", "keydown", "touchstart", "click"] as const;
    events.forEach((ev) => window.addEventListener(ev, onUserTouch, { passive: true }));

    return () => {
      clearTimeout(idleTimer);
      events.forEach((ev) => window.removeEventListener(ev, onUserTouch));
    };
  }, [isExpired, isVerifying, handleLeaveKiosk]);

  // Load Razorpay SDK
  useEffect(() => {
    if (typeof window === "undefined") return;
    if ((window as any).Razorpay) {
      setRazorpayReady(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => setRazorpayReady(true);
    script.onerror = () => {
      console.warn("Failed to load Razorpay SDK");
    };
    document.body.appendChild(script);
  }, []);

  // Launch Razorpay Checkout Modal
  const launchRazorpay = useCallback(() => {
    if (verifiedRef.current || isVerifying || isExpired) return;
    const rzpKey = session.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    if (!rzpKey) {
      setErrorMessage("Razorpay Key ID is not configured");
      return;
    }

    if (!(window as any).Razorpay) {
      setErrorMessage("Razorpay SDK is loading, please try again in a moment");
      return;
    }

    setErrorMessage(null);
    setRejectionCountdown(null);

    const options: any = {
      key: rzpKey,
      amount: Math.round(session.amount * 100),
      currency: session.currency || "INR",
      name: menu.restaurantName || session.restaurantName || "Restaurant",
      description: `Kiosk Order ${session.paymentId.slice(-6)}`,
      image: menu.logoUrl || undefined,
      order_id: session.razorpayOrderId || undefined,
      prefill: {
        name: "Kiosk Guest",
        contact: "",
        email: "",
      },
      notes: {
        kioskPaymentId: session.paymentId,
        serviceType,
      },
      theme: {
        color: "#991b1b",
      },
      modal: {
        ondismiss: () => {
          setIsVerifying(false);
          rzpRef.current = null;
        },
      },
      handler: async (response: {
        razorpay_payment_id: string;
        razorpay_order_id?: string;
        razorpay_signature?: string;
      }) => {
        // 1. Immediately close the Razorpay popup on payment success
        closeRazorpayModal(rzpRef.current);
        setIsVerifying(true);
        setErrorMessage(null);
    setRejectionCountdown(null);
        try {
          const res = await kioskApi.verifyPayment(token, session.paymentId, {
            razorpayPaymentId: response.razorpay_payment_id,
            razorpayOrderId: response.razorpay_order_id,
            razorpaySignature: response.razorpay_signature,
          });

          if (res.confirmation) {
            verifiedRef.current = true;
            onPaymentVerified({
              ...res.confirmation,
              dailyToken: res.confirmation.dailyToken,
              serviceType,
              paid: true,
            });
          } else {
            throw new Error("Order was confirmed but receipt details were missing.");
          }
        } catch (err: any) {
          setErrorMessage(err?.message || "Payment verification failed. Please show counter staff.");
          setIsVerifying(false);
        }
      },
    };

    try {
      const rzpInstance = new (window as any).Razorpay(options);
      rzpRef.current = rzpInstance;
      rzpInstance.on("payment.failed", (resp: any) => {
        // 2. Immediately close the Razorpay popup on payment rejection or failure
        closeRazorpayModal(rzpInstance);
        setIsVerifying(false);
        const description =
          resp?.error?.description ||
          resp?.error?.reason ||
          "Payment was declined or rejected. Please try another method or pay at counter.";
        setErrorMessage(description);
        setRejectionCountdown(30); // 30s auto-cancel countdown if kiosk is abandoned
      });
      rzpInstance.open();
    } catch (err: any) {
      setErrorMessage(err?.message || "Could not launch Razorpay checkout modal");
    }
  }, [session, menu, serviceType, token, isVerifying, isExpired, closeRazorpayModal, onPaymentVerified]);

  // 1. Countdown timer
  useEffect(() => {
    if (secondsLeft <= 0) {
      setIsExpired(true);
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setIsExpired(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  // 2. Poll backend for bank verification when gateway session is active
  useEffect(() => {
    if (isExpired || verifiedRef.current || !session.gatewayEnabled) return;

    let active = true;
    const checkStatus = async () => {
      try {
        const res = await kioskApi.paymentStatus(token, session.paymentId);
        if (!active || verifiedRef.current) return;

        if (res.status === "PAID" && res.confirmation) {
          verifiedRef.current = true;
          closeRazorpayModal(rzpRef.current);
          onPaymentVerified({
            ...res.confirmation,
            dailyToken: res.confirmation.dailyToken,
            serviceType,
            paid: true,
          });
        } else if (res.status === "EXPIRED") {
          setIsExpired(true);
        }
      } catch (err) {
        // Transient network hiccups are ignored while polling
      }
    };

    const interval = setInterval(checkStatus, 2500);
    void checkStatus();

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [token, session.paymentId, session.gatewayEnabled, isExpired, closeRazorpayModal, onPaymentVerified, serviceType]);

  // 3. Developer test mode simulation
  const handleSimulate = async () => {
    if (isSimulating || verifiedRef.current) return;
    setIsSimulating(true);
    setErrorMessage(null);
    setRejectionCountdown(null);
    try {
      const res = await kioskApi.simulatePayment(token, session.paymentId);
      if (res.confirmation) {
        verifiedRef.current = true;
        closeRazorpayModal(rzpRef.current);
        onPaymentVerified({
          ...res.confirmation,
          dailyToken: res.confirmation.dailyToken,
          serviceType,
          paid: true,
        });
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to simulate payment");
      setIsSimulating(false);
    }
  };

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const timeFormatted = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

  return (
    <div className="flex h-full flex-col bg-background">
      {/* Top Bar */}
      <header className="flex shrink-0 items-center justify-between border-b border-border bg-card px-5 py-2.5">
        <button
          type="button"
          onClick={onCancel}
          className="flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted/40 transition cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Cancel &amp; Change Payment</span>
        </button>

        <div className="flex items-center gap-3">
          <span className="rounded-full bg-secondary px-3.5 py-1 text-sm font-bold text-foreground">
            {serviceLabel}
          </span>
          <span className="text-sm font-bold text-muted-foreground">
            Order Total: <strong className="text-foreground text-base">{fmt(session.amount)}</strong>
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto p-3 sm:p-4 text-center">
        <div className="relative my-auto flex w-full max-w-xl shrink-0 flex-col items-center gap-3 rounded-3xl border-2 border-border bg-card p-4 sm:p-5 shadow-xl overflow-hidden">
          {/* Payment Verifying & Token Generation Overlay */}
          {isVerifying && (
            <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-card/95 backdrop-blur-sm p-6 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 mb-4 animate-pulse border border-emerald-500/30 shadow-md">
                <RefreshCw className="h-8 w-8 animate-spin" />
              </div>
              <h2 className="text-2xl font-extrabold text-foreground">Payment Received!</h2>
              <p className="mt-2 text-sm text-muted-foreground max-w-sm">
                Generating your order token &amp; kitchen ticket...
              </p>
            </div>
          )}

          {isExpired ? (
            <div className="flex flex-col items-center gap-4 py-6">
              <AlertCircle className="h-16 w-16 text-warning" />
              <h2 className="text-2xl font-bold text-foreground">Payment Session Expired</h2>
              <p className="text-sm text-muted-foreground max-w-md">
                The payment time window has elapsed. No money has been deducted from your account.
              </p>
              <div className="flex items-center gap-2 rounded-xl bg-muted/40 px-4 py-2 text-xs font-semibold text-muted-foreground">
                <Clock className="h-4 w-4 text-warning" />
                <span>Returning to welcome screen in <strong className="text-foreground font-bold">{expiredCountdown}s</strong></span>
              </div>
              <div className="flex gap-3 pt-2">
                <KButton onClick={handleLeaveKiosk} large>
                  Return to Start Screen
                </KButton>
              </div>
            </div>
          ) : (
            <>
              {/* Header Title */}
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
                  Pay for your Order
                </h1>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Scan QR with any UPI app or choose Cards, Netbanking &amp; UPI Gateway
                </p>
              </div>

              {/* Payment Error / Rejection Banner */}
              {errorMessage && (
                <div className="w-full flex flex-col gap-2 rounded-2xl border-2 border-destructive/30 bg-destructive/10 p-4 text-left text-destructive shadow-sm">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                    <div className="flex-1 text-sm font-semibold">{errorMessage}</div>
                  </div>
                  {rejectionCountdown !== null && (
                    <div className="flex items-center justify-between border-t border-destructive/20 pt-2 text-xs">
                      <span className="font-medium text-destructive/90 flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5" />
                        <span>Auto-resetting kiosk in <strong>{rejectionCountdown}s</strong> if unattended</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setRejectionCountdown(null)}
                        className="rounded-lg bg-destructive/20 px-2.5 py-1 font-bold text-destructive hover:bg-destructive/30 transition cursor-pointer"
                      >
                        Keep Order
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Razorpay Gateway Action Button */}
              {session.gatewayEnabled && (
                <div className="w-full flex flex-col gap-1.5">
                  <button
                    type="button"
                    disabled={isVerifying}
                    onClick={launchRazorpay}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800 hover:from-blue-800 hover:to-indigo-900 text-white p-3 sm:p-3.5 shadow-lg shadow-indigo-500/15 active:scale-[0.99] transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3 text-left">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20 text-white backdrop-blur-sm">
                        <CreditCard className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-sm sm:text-base tracking-tight">Pay with Razorpay</span>
                          <span className="rounded-full bg-emerald-400/20 text-emerald-300 border border-emerald-400/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                            Instant
                          </span>
                        </div>
                        <p className="text-[11px] text-blue-100 font-medium mt-0.5">
                          UPI QR · Google Pay · PhonePe · Cards · Netbanking
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 flex items-center gap-1.5 rounded-xl bg-white text-blue-800 font-bold text-xs sm:text-sm px-3.5 py-2 shadow-sm">
                      {isVerifying ? (
                        <>
                          <RefreshCw className="h-4 w-4 animate-spin text-blue-700" />
                          <span>Verifying...</span>
                        </>
                      ) : (
                        <span>Open &rarr;</span>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center gap-3 px-2 py-0.5">
                    <div className="h-px flex-1 bg-border" />
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                      or scan UPI QR code directly below
                    </span>
                    <div className="h-px flex-1 bg-border" />
                  </div>
                </div>
              )}

              {/* QR Code Container */}
              <div className="relative rounded-2xl border-2 border-primary/20 bg-white p-3.5 shadow-sm transition-all hover:border-primary/40">
                <QRCodeSVG
                  value={session.upiUri}
                  size={156}
                  level="M"
                  marginSize={1}
                />
                <div className="mt-2 flex items-center justify-center gap-1.5 font-mono text-xs font-bold text-slate-800">
                  <QrCode className="h-3.5 w-3.5 text-primary" />
                  <span>Exact Amount: {fmt(session.amount)}</span>
                </div>
              </div>

              {/* Live Bank Verification Listening Status OR Manual Paid Confirmation */}
              {session.gatewayEnabled ? (
                <div className="flex items-center gap-2.5 rounded-xl border border-primary/20 bg-primary/5 px-4 py-2 text-primary">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
                  </span>
                  <span className="text-xs font-semibold">
                    Waiting for payment confirmation from bank...
                  </span>
                </div>
              ) : (
                <div className="w-full flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={onManualPaid}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] py-3 px-5 font-bold text-white text-sm shadow-md transition cursor-pointer"
                  >
                    <CheckCircle2 className="h-5 w-5" />
                    <span>I have completed the payment</span>
                  </button>
                  <p className="text-[11px] text-muted-foreground">
                    Click after completing payment in your UPI app
                  </p>
                </div>
              )}

              {/* Countdown Timer & Extend */}
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <div className="flex items-center gap-1.5 font-medium tabular-nums">
                  <Clock className="h-4 w-4" />
                  <span>Expires in: <strong>{timeFormatted}</strong></span>
                </div>
                {secondsLeft < 60 && (
                  <button
                    type="button"
                    onClick={() => setSecondsLeft((s) => s + 45)}
                    className="font-bold text-primary underline hover:opacity-80 transition cursor-pointer"
                  >
                    +45s Need more time
                  </button>
                )}
              </div>

              {/* Test Mode Simulation Card */}
              {session.isTestMode && (
                <div className="w-full rounded-xl border-2 border-dashed border-amber-500/40 bg-amber-500/10 p-3 text-left">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-bold text-[11px] uppercase tracking-wide">
                      <Zap className="h-3.5 w-3.5" />
                      <span>Developer Test Mode Active</span>
                    </div>
                    <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                      Razorpay Sandbox
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={isSimulating}
                    onClick={handleSimulate}
                    className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-amber-600 hover:bg-amber-700 active:scale-[0.99] py-2 px-3 font-bold text-white text-xs shadow-sm transition disabled:opacity-50 cursor-pointer"
                  >
                    {isSimulating ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Zap className="h-3.5 w-3.5" />
                    )}
                    <span>⚡ Simulate Bank Payment Success (Dev Test)</span>
                  </button>
                  {errorMessage && (
                    <p className="mt-1.5 text-xs font-semibold text-destructive">{errorMessage}</p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
