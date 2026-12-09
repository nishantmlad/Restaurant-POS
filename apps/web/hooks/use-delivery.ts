"use client";

import type { KotStatusDto } from "@nodedr-restaurant/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export type DeliveryStatus = "UNASSIGNED" | "ASSIGNED" | "PICKED_UP" | "DELIVERED" | "FAILED";

export interface DeliveryOrder {
  id: string;
  orderNumber: string;
  dailyToken?: number | null;
  status: string;
  acceptance: string;
  createdAt: string;
  totalAmount: string;
  deliveryFee: string;
  deliveryAddress: string | null;
  deliveryPincode: string | null;
  deliveryPhone: string | null;
  deliveryStatus: DeliveryStatus | null;
  deliveryEtaAt: string | null;
  deliveredAt: string | null;
  scheduledFor: string | null;
  guestName: string | null;
  notes: string | null;
  driver: { id: string; name: string } | null;
  deliveryZone: { id: string; name: string } | null;
  payments?: { id: string; method: string; amount: string | number }[];
  kots?: {
    id: string;
    status: KotStatusDto;
    acceptedAt: string | null;
    readyAt: string | null;
    servedAt: string | null;
    station: { name: string } | null;
  }[];
}

export interface DeliveryZone {
  id: string;
  name: string;
  fee: string;
  minOrderAmount: string;
  etaMinutes: number;
  pincodes: string[];
  isActive: boolean;
}

export interface DriverCashSettlementInfo {
  id: string;
  cashAmount: number;
  upiAmount: number;
  settledAt: string;
  collectedByName: string;
  notes: string | null;
}

export interface DriverSummary {
  date: string;
  branchName: string;
  restaurantName: string;
  currency: string;
  driverName: string;
  driverPhone: string | null;
  driverEmail: string | null;
  activeOrders: DeliveryOrder[];
  completedToday: DeliveryOrder[];
  deliveredCountToday: number;
  pendingCodToCollect: number;
  cashCollectedToday: number;
  upiCollectedToday: number;
  totalCollectedToday: number;
  totalCodCashToHandOver: number;
  cashSettledToday: DriverCashSettlementInfo | null;
  googleMapsEnabled: boolean;
  googleMapsRegion: string | null;
  upiEnabled: boolean;
  upiVpa: string | null;
  upiPayeeName: string | null;
}

export interface DriverCollectionRow {
  driverId: string;
  driverName: string;
  deliveredCount: number;
  cashCollected: number;
  upiCollected: number;
  totalCollected: number;
  orders: DeliveryOrder[];
  settlement: DriverCashSettlementInfo | null;
}

export interface BranchDriverCollections {
  date: string;
  drivers: DriverCollectionRow[];
}

export interface DeliveryUpiQrSession {
  orderId: string;
  orderNumber: string;
  amount: number;
  upiUri: string;
  upiVpa: string | null;
  payeeName: string;
  razorpayOrderId?: string;
  razorpayEnabled: boolean;
  isTestMode: boolean;
}

export function buildGoogleMapsUrl(
  address?: string | null,
  pincode?: string | null,
  region?: string | null,
): string | null {
  const parts = [address?.trim(), pincode?.trim(), region?.trim()].filter(
    (p): p is string => Boolean(p && p.length > 0),
  );
  if (parts.length === 0) return null;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(parts.join(", "))}&travelmode=driving`;
}

export function useDriverSummary(branchId: string | null) {
  return useQuery({
    queryKey: ["delivery-summary", branchId],
    queryFn: () => api.get<DriverSummary>(`/delivery/my-summary?branchId=${branchId}`),
    enabled: !!branchId,
    refetchInterval: 10_000,
  });
}

export function useDriverCollections(branchId: string | null, date?: string) {
  return useQuery({
    queryKey: ["delivery-collections", branchId, date ?? "today"],
    queryFn: () =>
      api.get<BranchDriverCollections>(
        `/delivery/collections?branchId=${branchId}${date ? `&date=${encodeURIComponent(date)}` : ""}`,
      ),
    enabled: !!branchId,
    refetchInterval: 15_000,
  });
}

export function useSettleDriverCash(branchId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { driverId: string; date?: string; notes?: string }) =>
      api.post(`/delivery/collections/${v.driverId}/settle?branchId=${branchId}`, {
        date: v.date,
        notes: v.notes,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["delivery-collections"] });
      qc.invalidateQueries({ queryKey: ["delivery-summary"] });
    },
  });
}

export function useCreateDeliveryUpiQr(branchId: string | null) {
  return useMutation({
    mutationFn: (orderId: string) =>
      api.post<DeliveryUpiQrSession>(
        `/delivery/${orderId}/upi-qr?branchId=${branchId}`,
        {},
      ),
  });
}

export function useEmailDriverSummary(branchId: string | null) {
  return useMutation({
    mutationFn: (toEmail: string) =>
      api.post<{ ok: boolean }>(`/delivery/my-summary/email?branchId=${branchId}`, {
        toEmail,
      }),
  });
}

export function useDeliveries(branchId: string | null, history: boolean) {
  return useQuery({
    queryKey: ["deliveries", branchId, history],
    queryFn: () => api.get<DeliveryOrder[]>(`/delivery?branchId=${branchId}&history=${history}`),
    enabled: !!branchId,
    refetchInterval: 15_000,
  });
}

export function useDrivers(branchId: string | null) {
  return useQuery({
    queryKey: ["deliveries", "drivers", branchId],
    queryFn: () => api.get<{ id: string; name: string }[]>(`/delivery/drivers?branchId=${branchId}`),
    enabled: !!branchId,
  });
}

export function useDeliveryActions(branchId: string | null) {
  const qc = useQueryClient();
  const done = () => {
    qc.invalidateQueries({ queryKey: ["deliveries"] });
    qc.invalidateQueries({ queryKey: ["delivery-summary"] });
    qc.invalidateQueries({ queryKey: ["delivery-collections"] });
    qc.invalidateQueries({ queryKey: ["orders"] });
  };
  return {
    assign: useMutation({
      mutationFn: (v: { orderId: string; driverId: string }) =>
        api.patch(`/delivery/${v.orderId}/assign?branchId=${branchId}`, { driverId: v.driverId }),
      onSuccess: done,
    }),
    setStatus: useMutation({
      mutationFn: (v: {
        orderId: string;
        status: DeliveryStatus;
        collectCash?: boolean;
        collectMethod?: "CASH" | "UPI";
      }) =>
        api.patch(`/delivery/${v.orderId}/status?branchId=${branchId}`, {
          status: v.status,
          ...(v.collectCash !== undefined ? { collectCash: v.collectCash } : {}),
          ...(v.collectMethod !== undefined ? { collectMethod: v.collectMethod } : {}),
        }),
      onSuccess: done,
    }),
  };
}

export function useZones(branchId: string | null) {
  return useQuery({
    queryKey: ["delivery-zones", branchId],
    queryFn: () => api.get<DeliveryZone[]>(`/delivery/zones?branchId=${branchId}`),
    enabled: !!branchId,
  });
}

export function useZoneActions(branchId: string | null) {
  const qc = useQueryClient();
  const done = () => qc.invalidateQueries({ queryKey: ["delivery-zones"] });
  return {
    create: useMutation({
      mutationFn: (dto: Omit<DeliveryZone, "id">) => api.post(`/delivery/zones?branchId=${branchId}`, dto),
      onSuccess: done,
    }),
    update: useMutation({
      mutationFn: (v: { id: string; dto: Partial<Omit<DeliveryZone, "id">> }) =>
        api.patch(`/delivery/zones/${v.id}?branchId=${branchId}`, v.dto),
      onSuccess: done,
    }),
    remove: useMutation({
      mutationFn: (id: string) => api.delete(`/delivery/zones/${id}?branchId=${branchId}`),
      onSuccess: done,
    }),
  };
}
