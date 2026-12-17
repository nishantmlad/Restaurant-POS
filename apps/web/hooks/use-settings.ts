"use client";

import type {
  BranchSettingsDto,
  DevMessageLog,
  MaskedMessagingSettings,
  MessagingSettingsDto,
  MessagingStatus,
  PaymentMethodDto,
  PrintTemplateDto,
  RestaurantSettingsDto,
  TaxMode,
  TaxRegime,
  TestMessagingDto,
  UpdateBranchDto,
} from "@nodedr-restaurant/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useOptionalBranch } from "@/hooks/use-branch";
import { api } from "@/lib/api";

export interface RestaurantSettings {
  id: string;
  name: string;
  legalName: string | null;
  logoUrl: string | null;
  faviconUrl: string | null;
  currency: string;
  timezone: string;
  loyaltyPointValue: string;
  loyaltyEarnPerCurrency: number;
}

export interface BranchSettings {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  gstNumber: string | null;
  country: string;
  taxRegime: TaxRegime;
  taxMode: TaxMode;
  taxLabel: string | null;
  taxId: string | null;
  autoConfirmOrders: boolean;
  autoConfirmReservations: boolean;
  kioskToken: string | null;
  kioskDineInEnabled: boolean;
  kioskTakeawayEnabled: boolean;
  printerPaperWidthMm: 58 | 80;
  printerCodepage: "CP437" | "CP850" | "CP858" | "CP1252";
  printerColumns: number | null;
  printerConnection: "USB" | "NETWORK";
  printerHost: string | null;
  printerPort: number;
  printerComPort?: string | null;
  printerName?: string | null;
  printTemplate?: PrintTemplateDto | null;
  upiVpa: string | null;
  upiPayeeName: string | null;
  cashPaymentEnabled: boolean;
  upiPaymentEnabled: boolean;
  cardPaymentEnabled: boolean;
  otherPaymentEnabled: boolean;
  codPaymentEnabled: boolean;
  dineInEnabled: boolean;
  takeawayEnabled: boolean;
  deliveryEnabled: boolean;
  googleMapsEnabled: boolean;
  googleMapsApiKey: string | null;
  googleMapsRegion: string | null;
  qrGeofenceEnabled: boolean;
  latitude: number | null;
  longitude: number | null;
  qrRadiusMeters: number;
  voiceOrderingEnabled: boolean;
}

export function useSettings(branchId: string | null) {
  return useQuery({
    queryKey: ["settings", branchId],
    queryFn: () =>
      api.get<{ restaurant: RestaurantSettings; branch: BranchSettings }>(
        `/settings?branchId=${branchId}`,
      ),
    enabled: !!branchId,
  });
}

export interface PosPaymentInfo {
  name: string;
  upiVpa: string | null;
  upiPayeeName: string | null;
  cashPaymentEnabled: boolean;
  upiPaymentEnabled: boolean;
  cardPaymentEnabled: boolean;
  otherPaymentEnabled: boolean;
  codPaymentEnabled: boolean;
  dineInEnabled: boolean;
  takeawayEnabled: boolean;
  deliveryEnabled: boolean;
  googleMapsEnabled: boolean;
  googleMapsApiKey: string | null;
  googleMapsRegion: string | null;
  qrGeofenceEnabled: boolean;
  latitude: number | null;
  longitude: number | null;
  qrRadiusMeters: number;
  voiceOrderingEnabled: boolean;
}

export function usePosPaymentInfo(explicitBranchId?: string | null) {
  const branchCtx = useOptionalBranch();
  const branchId =
    explicitBranchId !== undefined ? explicitBranchId : branchCtx?.branchId ?? null;
  return useQuery({
    queryKey: ["settings", "pos-payment-info", branchId],
    queryFn: () =>
      api.get<PosPaymentInfo>(
        branchId
          ? `/settings/pos-payment-info?branchId=${branchId}`
          : "/settings/pos-payment-info",
      ),
  });
}

export function getEnabledPaymentMethods(
  info?: Partial<PosPaymentInfo> | null,
): PaymentMethodDto[] {
  const methods: PaymentMethodDto[] = [];
  if (info?.cashPaymentEnabled ?? true) methods.push("CASH");
  if (info?.cardPaymentEnabled ?? true) methods.push("CARD");
  if (info?.upiPaymentEnabled ?? true) methods.push("UPI");
  if (info?.otherPaymentEnabled ?? true) methods.push("OTHER");
  return methods;
}

export function getEnabledOrderTypes(
  info?: Partial<PosPaymentInfo> | null,
): Array<"DINE_IN" | "TAKEAWAY" | "DELIVERY"> {
  const types: Array<"DINE_IN" | "TAKEAWAY" | "DELIVERY"> = [];
  if (info?.dineInEnabled ?? true) types.push("DINE_IN");
  if (info?.takeawayEnabled ?? true) types.push("TAKEAWAY");
  if (info?.deliveryEnabled ?? true) types.push("DELIVERY");
  return types;
}

export function useUpdateRestaurantSettings(branchId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: RestaurantSettingsDto) => api.patch("/settings/restaurant", dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", branchId] });
      queryClient.invalidateQueries({ queryKey: ["settings", "pos-payment-info"] });
      queryClient.invalidateQueries({ queryKey: ["settings", "branding"] });
    },
  });
}

export function usePublicBranding() {
  return useQuery({
    queryKey: ["settings", "branding"],
    queryFn: () =>
      api.get<{ name: string | null; logoUrl: string | null; faviconUrl: string | null }>(
        "/settings/restaurant/branding",
      ),
    staleTime: 60_000,
  });
}

export function useUploadRestaurantLogo() {
  return useMutation({
    mutationFn: (file: File) => api.upload<{ url: string }>("/settings/restaurant/logo", file),
  });
}

export function useUploadRestaurantFavicon() {
  return useMutation({
    mutationFn: (file: File) => api.upload<{ url: string }>("/settings/restaurant/favicon", file),
  });
}

export function useUpdateBranchSettings(branchId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: BranchSettingsDto) =>
      api.patch(`/settings/branch?branchId=${branchId}`, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", branchId] });
      queryClient.invalidateQueries({ queryKey: ["settings", "pos-payment-info"] });
      queryClient.invalidateQueries({ queryKey: ["branches"] });
      queryClient.invalidateQueries({ queryKey: ["branches", "manage"] });
    },
  });
}

export function useSetKiosk(branchId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: "enable" | "rotate" | "disable") =>
      api.post<{ kioskToken: string | null }>(`/settings/kiosk/${action}?branchId=${branchId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", branchId] });
      queryClient.invalidateQueries({ queryKey: ["settings", "pos-payment-info"] });
      queryClient.invalidateQueries({ queryKey: ["branches"] });
      queryClient.invalidateQueries({ queryKey: ["branches", "manage"] });
    },
  });
}

export function useMessagingSettings(branchId: string | null) {
  return useQuery({
    queryKey: ["settings", "messaging", branchId],
    queryFn: () =>
      api.get<MaskedMessagingSettings>(`/settings/messaging?branchId=${branchId}`),
    enabled: !!branchId,
  });
}

export function useMessagingStatus(branchId: string | null) {
  return useQuery({
    queryKey: ["settings", "messaging-status", branchId],
    queryFn: () =>
      api.get<MessagingStatus>(`/settings/messaging/status?branchId=${branchId}`),
    enabled: !!branchId,
    staleTime: 30_000,
  });
}

export function useUpdateMessagingSettings(branchId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: MessagingSettingsDto) =>
      api.patch<MaskedMessagingSettings>(
        `/settings/messaging?branchId=${branchId}`,
        dto,
      ),
    onSuccess: (updated) => {
      queryClient.setQueryData(["settings", "messaging", branchId], updated);
      queryClient.invalidateQueries({ queryKey: ["settings", "messaging-status", branchId] });
    },
  });
}

export function useMessagingDevLogs(branchId: string | null) {
  return useQuery({
    queryKey: ["settings", "messaging-dev-logs", branchId],
    queryFn: () =>
      api.get<DevMessageLog[]>(`/settings/messaging/dev-logs?branchId=${branchId}`),
    enabled: !!branchId,
  });
}

export function useTestMessaging(branchId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: TestMessagingDto) =>
      api.post<{ success: boolean; message: string; previewUrl?: string | null }>(
        `/settings/messaging/test?branchId=${branchId}`,
        dto,
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings", "messaging-dev-logs", branchId] });
    },
  });
}

export interface ManagedBranch {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  gstNumber: string | null;
  isActive: boolean;
  country: string;
  createdAt: string;
}

export function useManagedBranches() {
  return useQuery({
    queryKey: ["branches", "manage"],
    queryFn: () => api.get<ManagedBranch[]>("/branches/manage"),
  });
}

export function useUpdateManagedBranch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: UpdateBranchDto }) =>
      api.patch<ManagedBranch>(`/branches/${id}`, dto),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["branches"] });
      queryClient.invalidateQueries({ queryKey: ["branches", "manage"] });
      queryClient.invalidateQueries({ queryKey: ["settings", variables.id] });
    },
  });
}
