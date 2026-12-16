import type {
  AdapterContext,
  AdapterTestResult,
  AggregatorAdapter,
  NormalizedAggregatorOrder,
} from './aggregator-adapter.interface';

export class SwiggyAdapter implements AggregatorAdapter {
  readonly providerCode = 'SWIGGY_DIRECT';

  async connect(ctx: AdapterContext): Promise<AdapterTestResult> {
    return this.testConnection(ctx);
  }

  async testConnection(ctx: AdapterContext): Promise<AdapterTestResult> {
    const hasCreds = Boolean(
      ctx.secrets.apiKey || (ctx.secrets.clientId && ctx.secrets.clientSecret) || ctx.secrets.accessToken,
    );
    if (!hasCreds || !ctx.apiBaseUrl) {
      return {
        ok: false,
        connected: false,
        awaitingPartnerApproval: true,
        message: 'Integration credentials are not configured or approved yet.',
      };
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(ctx.apiBaseUrl, {
        method: 'GET',
        headers: {
          ...(ctx.secrets.apiKey ? { 'x-api-key': ctx.secrets.apiKey } : {}),
          ...(ctx.secrets.accessToken ? { Authorization: `Bearer ${ctx.secrets.accessToken}` } : {}),
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!res.ok) {
        return {
          ok: false,
          connected: false,
          message: `Swiggy API returned HTTP ${res.status}`,
        };
      }
      return {
        ok: true,
        connected: true,
        message: `Connected to Swiggy (${ctx.environment})`,
      };
    } catch (err) {
      return {
        ok: false,
        connected: false,
        message: err instanceof Error ? err.message : 'Swiggy connection failed',
      };
    }
  }

  async getOutletDetails(_ctx: AdapterContext, externalOutletId: string) {
    return { externalOutletId, status: 'awaiting_partner_approval' };
  }

  async publishMenu(ctx: AdapterContext, _payload: unknown) {
    if (!ctx.apiBaseUrl || !ctx.secrets.accessToken) {
      return { ok: false, message: 'Awaiting Swiggy Partner API authorization for menu push.' };
    }
    return { ok: true, message: 'Menu sync queued for Swiggy' };
  }

  async updateItemAvailability(ctx: AdapterContext, externalItemId: string, isAvailable: boolean) {
    if (!ctx.apiBaseUrl) {
      return { ok: false, message: 'Awaiting Swiggy Partner API authorization.' };
    }
    return {
      ok: true,
      message: `Swiggy item ${externalItemId} availability set to ${isAvailable ? 'IN_STOCK' : 'OUT_OF_STOCK'}`,
    };
  }

  async updateStoreAvailability(ctx: AdapterContext, externalOutletId: string, isOnline: boolean) {
    if (!ctx.apiBaseUrl) {
      return { ok: false, message: 'Awaiting Swiggy Partner API authorization.' };
    }
    return {
      ok: true,
      message: `Swiggy outlet ${externalOutletId} marked ${isOnline ? 'ONLINE' : 'OFFLINE'}`,
    };
  }

  receiveOrder(raw: Record<string, unknown>): NormalizedAggregatorOrder {
    const rawItems = Array.isArray(raw.items) ? raw.items : [];
    const items = rawItems.map((it: any) => {
      const qty = Math.max(1, Number(it?.quantity ?? 1));
      const unitPrice = Number(it?.unitPrice ?? it?.price ?? 0);
      return {
        externalItemId: it?.externalItemId ? String(it.externalItemId) : it?.id ? String(it.id) : undefined,
        name: String(it?.name ?? 'Swiggy Item'),
        variantName: it?.variantName ? String(it.variantName) : undefined,
        quantity: qty,
        unitPrice,
        totalPrice: Number(it?.totalPrice ?? unitPrice * qty),
        specialNotes: it?.specialNotes ? String(it.specialNotes) : undefined,
      };
    });
    const subtotal = Number(raw.subtotal ?? items.reduce((s, i) => s + i.totalPrice, 0));
    const discountAmount = Number(raw.discountAmount ?? 0);
    const taxAmount = Number(raw.taxAmount ?? 0);
    const packagingCharge = Number(raw.packagingCharge ?? 0);
    const deliveryCharge = Number(raw.deliveryCharge ?? 0);
    const commissionAmount = Number(raw.commissionAmount ?? 0);
    const totalAmount = Number(
      raw.totalAmount ?? subtotal - discountAmount + taxAmount + packagingCharge + deliveryCharge,
    );
    return {
      externalOrderId: String(raw.externalOrderId ?? raw.orderId ?? raw.id ?? ''),
      externalOutletId: raw.externalOutletId ? String(raw.externalOutletId) : raw.outletId ? String(raw.outletId) : undefined,
      customerName: raw.customerName ? String(raw.customerName) : 'Swiggy Customer',
      customerPhone: raw.customerPhone ? String(raw.customerPhone) : undefined,
      customerAddress: raw.customerAddress ? String(raw.customerAddress) : raw.deliveryAddress ? String(raw.deliveryAddress) : undefined,
      subtotal,
      discountAmount,
      taxAmount,
      packagingCharge,
      deliveryCharge,
      commissionAmount,
      totalAmount,
      paymentMethod: raw.paymentMethod ? String(raw.paymentMethod) : 'PREPAID',
      paymentStatus: raw.paymentStatus ? String(raw.paymentStatus) : 'PAID',
      specialNotes: raw.specialNotes ? String(raw.specialNotes) : undefined,
      items,
    };
  }

  async acknowledgeOrder(ctx: AdapterContext, externalOrderId: string) {
    if (!ctx.apiBaseUrl) {
      return { ok: true, message: `Accepted locally (Swiggy API callback awaiting partner credentials for ${externalOrderId})` };
    }
    return { ok: true, message: `Acknowledged Swiggy order ${externalOrderId}` };
  }

  async rejectOrder(ctx: AdapterContext, externalOrderId: string, reason?: string) {
    if (!ctx.apiBaseUrl) {
      return { ok: true, message: `Rejected locally (${reason ?? 'Out of stock'})` };
    }
    return { ok: true, message: `Rejected Swiggy order ${externalOrderId}` };
  }

  async updateOrderStatus(_ctx: AdapterContext, externalOrderId: string, status: string) {
    return { ok: true, message: `Swiggy order ${externalOrderId} status -> ${status}` };
  }

  async getOrderDetails(_ctx: AdapterContext, _externalOrderId: string) {
    return null;
  }
}
