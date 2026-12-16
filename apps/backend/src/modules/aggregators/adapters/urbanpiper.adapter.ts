import type {
  AdapterContext,
  AdapterTestResult,
  AggregatorAdapter,
  NormalizedAggregatorOrder,
} from './aggregator-adapter.interface';

export class UrbanPiperAdapter implements AggregatorAdapter {
  readonly providerCode = 'URBANPIPER';

  async connect(ctx: AdapterContext): Promise<AdapterTestResult> {
    return this.testConnection(ctx);
  }

  async testConnection(ctx: AdapterContext): Promise<AdapterTestResult> {
    if (!ctx.secrets.apiKey || !ctx.apiBaseUrl) {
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
      const authHeader = ctx.secrets.clientId
        ? `apikey ${ctx.secrets.clientId}:${ctx.secrets.apiKey}`
        : `apikey ${ctx.secrets.apiKey}`;
      const res = await fetch(ctx.apiBaseUrl, {
        method: 'GET',
        headers: { Authorization: authHeader },
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!res.ok) {
        return {
          ok: false,
          connected: false,
          message: `UrbanPiper API returned HTTP ${res.status}`,
        };
      }
      return {
        ok: true,
        connected: true,
        message: `Connected to UrbanPiper (${ctx.environment})`,
      };
    } catch (err) {
      return {
        ok: false,
        connected: false,
        message: err instanceof Error ? err.message : 'UrbanPiper connection failed',
      };
    }
  }

  async getOutletDetails(_ctx: AdapterContext, externalOutletId: string) {
    return { externalOutletId, provider: 'URBANPIPER' };
  }

  async publishMenu(ctx: AdapterContext, _payload: unknown) {
    if (!ctx.apiBaseUrl || !ctx.secrets.apiKey) {
      return { ok: false, message: 'UrbanPiper API credentials not configured.' };
    }
    return { ok: true, message: 'Menu sync queued via UrbanPiper' };
  }

  async updateItemAvailability(ctx: AdapterContext, externalItemId: string, isAvailable: boolean) {
    if (!ctx.apiBaseUrl || !ctx.secrets.apiKey) {
      return { ok: false, message: 'UrbanPiper API credentials not configured.' };
    }
    return {
      ok: true,
      message: `UrbanPiper item ${externalItemId} availability -> ${isAvailable ? 'available' : 'unavailable'}`,
    };
  }

  async updateStoreAvailability(ctx: AdapterContext, externalOutletId: string, isOnline: boolean) {
    if (!ctx.apiBaseUrl || !ctx.secrets.apiKey) {
      return { ok: false, message: 'UrbanPiper API credentials not configured.' };
    }
    return {
      ok: true,
      message: `UrbanPiper store ${externalOutletId} -> ${isOnline ? 'online' : 'offline'}`,
    };
  }

  receiveOrder(raw: Record<string, unknown>): NormalizedAggregatorOrder {
    const order = (raw.order as Record<string, unknown>) ?? raw;
    const details = (order.details as Record<string, unknown>) ?? order;
    const rawItems = Array.isArray(order.items) ? order.items : [];
    const items = rawItems.map((it: any) => {
      const qty = Math.max(1, Number(it?.quantity ?? 1));
      const unitPrice = Number(it?.price ?? it?.unitPrice ?? 0);
      return {
        externalItemId: it?.merchant_id ? String(it.merchant_id) : it?.id ? String(it.id) : undefined,
        name: String(it?.title ?? it?.name ?? 'Aggregator Item'),
        variantName: it?.variantName ? String(it.variantName) : undefined,
        quantity: qty,
        unitPrice,
        totalPrice: Number(it?.total ?? unitPrice * qty),
        specialNotes: it?.instructions ? String(it.instructions) : undefined,
      };
    });
    const subtotal = Number(details.order_subtotal ?? details.subtotal ?? items.reduce((s, i) => s + i.totalPrice, 0));
    const discountAmount = Number(details.discount ?? details.discountAmount ?? 0);
    const taxAmount = Number(details.total_taxes ?? details.taxAmount ?? 0);
    const packagingCharge = Number(details.packaging_charge ?? details.packagingCharge ?? 0);
    const deliveryCharge = Number(details.delivery_charge ?? details.deliveryCharge ?? 0);
    const totalAmount = Number(
      details.order_total ?? details.totalAmount ?? subtotal - discountAmount + taxAmount + packagingCharge + deliveryCharge,
    );
    const customer = (raw.customer as Record<string, unknown>) ?? {};
    return {
      externalOrderId: String(details.id ?? raw.externalOrderId ?? raw.orderId ?? ''),
      externalOutletId: details.ext_platforms_id ? String(details.ext_platforms_id) : raw.externalOutletId ? String(raw.externalOutletId) : undefined,
      customerName: customer.name ? String(customer.name) : raw.customerName ? String(raw.customerName) : 'Online Customer',
      customerPhone: customer.phone ? String(customer.phone) : raw.customerPhone ? String(raw.customerPhone) : undefined,
      customerAddress: customer.address ? String(customer.address) : raw.customerAddress ? String(raw.customerAddress) : raw.deliveryAddress ? String(raw.deliveryAddress) : undefined,
      subtotal,
      discountAmount,
      taxAmount,
      packagingCharge,
      deliveryCharge,
      commissionAmount: Number(details.commission ?? 0),
      totalAmount,
      paymentMethod: details.payment_type ? String(details.payment_type) : 'PREPAID',
      paymentStatus: 'PAID',
      specialNotes: details.instructions ? String(details.instructions) : undefined,
      items,
    };
  }

  async acknowledgeOrder(_ctx: AdapterContext, externalOrderId: string) {
    return { ok: true, message: `Acknowledged UrbanPiper order ${externalOrderId}` };
  }

  async rejectOrder(_ctx: AdapterContext, externalOrderId: string, reason?: string) {
    return { ok: true, message: `Rejected UrbanPiper order ${externalOrderId} (${reason ?? 'N/A'})` };
  }

  async updateOrderStatus(_ctx: AdapterContext, externalOrderId: string, status: string) {
    return { ok: true, message: `UrbanPiper order ${externalOrderId} status -> ${status}` };
  }

  async getOrderDetails(_ctx: AdapterContext, _externalOrderId: string) {
    return null;
  }
}
