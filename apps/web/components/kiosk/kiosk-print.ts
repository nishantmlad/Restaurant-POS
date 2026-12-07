// Direct hardware thermal printer: sends ESC/POS print job directly to the
// branch's thermal printer (USB/LAN/COM). Falls back to browser hidden-iframe
// print when no thermal printer is connected.
export async function printKioskReceipt(
  token: string,
  orderNumber: string,
): Promise<boolean> {
  try {
    const res = await fetch(
      `/api/v1/public/kiosk/${token}/print/${encodeURIComponent(orderNumber)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      },
    );
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data?.success !== false) return true;
    }
  } catch {
    // Fall through to browser print fallback
  }

  try {
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.style.position = "fixed";
    frame.style.top = "-10000px";
    frame.style.left = "-10000px";
    frame.style.width = "1024px";
    frame.style.height = "1200px";
    frame.style.border = "none";
    document.body.appendChild(frame);
    frame.onload = () => {
      try {
        frame.contentWindow?.focus();
        frame.contentWindow?.print();
      } catch {
        // ignore print block
      }
      window.setTimeout(() => frame.remove(), 60_000);
    };
    frame.src = `/api/v1/public/kiosk/${encodeURIComponent(token)}/receipt/${encodeURIComponent(orderNumber)}?t=${Date.now()}`;
    return true;
  } catch {
    return false;
  }
}
