export interface PublicBranding {
  name?: string;
  logoUrl?: string | null;
}

export function usePublicBranding(): {
  data: PublicBranding | undefined;
  isLoading: boolean;
} {
  return {
    data: { name: "Vetron POS", logoUrl: null },
    isLoading: false,
  };
}
