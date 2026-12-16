import type { AggregatorSecrets } from '../aggregator-crypto';

export interface AdapterContext {
  connectionId: string;
  platformCode: string; // "SWIGGY" | "ZOMATO"
  providerCode: string; // "SWIGGY_DIRECT" | "ZOMATO_DIRECT" | "URBANPIPER"
  environment: 'SANDBOX' | 'PRODUCTION';
  apiBaseUrl?: string | null;
  externalRestaurantId?: string | null;
  secrets: AggregatorSecrets;
}

export interface AdapterTestResult {
  ok: boolean;
  connected: boolean;
  message: string;
  awaitingPartnerApproval?: boolean;
  details?: Record<string, unknown>;
}

export interface NormalizedAggregatorOrderItem {
  externalItemId?: string;
  name: string;
  variantName?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  specialNotes?: string;
}

export interface NormalizedAggregatorOrder {
  externalOrderId: string;
  externalOutletId?: string;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  packagingCharge: number;
  deliveryCharge: number;
  commissionAmount: number;
  totalAmount: number;
  paymentMethod?: string;
  paymentStatus?: string;
  specialNotes?: string;
  items: NormalizedAggregatorOrderItem[];
}

export interface AggregatorAdapter {
  readonly providerCode: string;
  connect(ctx: AdapterContext): Promise<AdapterTestResult>;
  testConnection(ctx: AdapterContext): Promise<AdapterTestResult>;
  getOutletDetails(ctx: AdapterContext, externalOutletId: string): Promise<Record<string, unknown>>;
  publishMenu(ctx: AdapterContext, payload: unknown): Promise<{ ok: boolean; message: string }>;
  updateItemAvailability(
    ctx: AdapterContext,
    externalItemId: string,
    isAvailable: boolean,
  ): Promise<{ ok: boolean; message: string }>;
  updateStoreAvailability(
    ctx: AdapterContext,
    externalOutletId: string,
    isOnline: boolean,
  ): Promise<{ ok: boolean; message: string }>;
  receiveOrder(rawPayload: Record<string, unknown>): NormalizedAggregatorOrder;
  acknowledgeOrder(ctx: AdapterContext, externalOrderId: string): Promise<{ ok: boolean; message: string }>;
  rejectOrder(
    ctx: AdapterContext,
    externalOrderId: string,
    reason?: string,
  ): Promise<{ ok: boolean; message: string }>;
  updateOrderStatus(
    ctx: AdapterContext,
    externalOrderId: string,
    status: string,
  ): Promise<{ ok: boolean; message: string }>;
  getOrderDetails(ctx: AdapterContext, externalOrderId: string): Promise<Record<string, unknown> | null>;
}
