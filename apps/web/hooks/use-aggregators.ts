"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export interface AggregatorConnectionView {
  id: string;
  restaurantId: string;
  platformCode: "SWIGGY" | "ZOMATO";
  platformName: string;
  providerCode: "SWIGGY_DIRECT" | "ZOMATO_DIRECT" | "URBANPIPER";
  providerName: string;
  integrationName: string;
  method: "DIRECT_API" | "MIDDLEWARE";
  environment: "SANDBOX" | "PRODUCTION";
  isEnabled: boolean;
  status: "DISABLED" | "CONFIGURED" | "CONNECTED" | "ERROR";
  apiBaseUrl: string | null;
  webhookUrl: string;
  externalRestaurantId: string | null;
  maskedSecrets: {
    clientId: string | null;
    clientSecret: string | null;
    apiKey: string | null;
    accessToken: string | null;
    refreshToken: string | null;
    webhookSecret: string | null;
  };
  outletMappings: Array<{ id: string; branchId: string; externalOutletId: string }>;
  lastTestAt: string | null;
  lastTestMessage: string | null;
  lastSyncAt: string | null;
}

export interface AggregatorsOverview {
  connections: AggregatorConnectionView[];
  stats: {
    swiggyOrdersToday: number;
    zomatoOrdersToday: number;
    totalOnlineOrdersToday: number;
    pendingOrders: number;
    acceptedOrders: number;
    cancelledOrders: number;
    failedOrders: number;
    totalSalesToday: number;
  };
}

export function useAggregatorsOverview() {
  return useQuery({
    queryKey: ["aggregators", "overview"],
    queryFn: () => api.get<AggregatorsOverview>("/aggregators"),
  });
}

export function useSaveAggregatorConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: Record<string, unknown>) =>
      api.post<AggregatorConnectionView>("/aggregators/connections", dto),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["aggregators"] }),
  });
}

export function useTestAggregatorConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.post<{ ok: boolean; connected: boolean; message: string }>(
        `/aggregators/connections/${id}/test`,
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["aggregators"] }),
  });
}

export function useToggleAggregatorConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      api.post<AggregatorConnectionView>(
        `/aggregators/connections/${id}/${enabled ? "enable" : "disable"}`,
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["aggregators"] }),
  });
}

export function useDisconnectAggregatorConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post(`/aggregators/connections/${id}/disconnect`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["aggregators"] }),
  });
}

export function useSyncAggregatorMenu() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (connectionId: string) =>
      api.post<{ ok: boolean; message: string }>("/aggregators/menu/sync", { connectionId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["aggregators"] }),
  });
}

export function useAggregatorLogs(enabled: boolean) {
  return useQuery({
    queryKey: ["aggregators", "logs"],
    queryFn: () =>
      api.get<{ apiLogs: any[]; auditLogs: any[] }>("/aggregators/logs"),
    enabled,
  });
}

export interface AggregatorMenuPricingRow {
  menuItemId: string;
  name: string;
  categoryName: string;
  posPrice: number;
  posHalfPrice: number | null;
  swiggy: { price: number | null; halfPrice: number | null; isAvailable: boolean };
  zomato: { price: number | null; halfPrice: number | null; isAvailable: boolean };
}

export function useAggregatorMenuPricing(branchId: string | null) {
  return useQuery({
    queryKey: ["aggregators", "menu-pricing", branchId],
    queryFn: () =>
      api.get<{ items: AggregatorMenuPricingRow[] }>(
        `/aggregators/menu-pricing?branchId=${branchId}`,
      ),
    enabled: !!branchId,
  });
}

export function useSaveAggregatorMenuPricing() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: {
      branchId: string;
      platformCode: "SWIGGY" | "ZOMATO";
      items: Array<{ menuItemId: string; price: number; isAvailable: boolean }>;
    }) => api.post<{ saved: boolean; count: number }>("/aggregators/menu-pricing", dto),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["aggregators", "menu-pricing"] }),
  });
}
