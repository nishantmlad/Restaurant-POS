import { z } from "zod";

// The restaurant's brand name renders in the app shell's top-of-sidebar
// header (fixed-width column, next to the logo) — a name much past this
// starts wrapping/truncating there, so the settings form enforces the same
// limit the layout was built around rather than letting it overflow.
export const RESTAURANT_NAME_MAX_LENGTH = 40;

export const restaurantSettingsSchema = z.object({
  name: z.string().min(1).max(RESTAURANT_NAME_MAX_LENGTH).optional(),
  legalName: z.string().optional(),
  // Shown in place of the product logo in the app shell header and on the
  // login screen once set. Square, ~256x256px+ PNG/SVG with a transparent
  // background reads best in that slot — see the settings page hint text.
  logoUrl: z.string().max(2048).optional().nullable(),
  faviconUrl: z.string().max(2048).optional().nullable(),
  currency: z.string().optional(),
  timezone: z.string().optional(),
  loyaltyPointValue: z.coerce.number().min(0).optional(),
  loyaltyEarnPerCurrency: z.coerce.number().int().positive().optional(),
});
export type RestaurantSettingsDto = z.infer<typeof restaurantSettingsSchema>;

import { TAX_MODES, TAX_REGIMES } from "./tax";

export const PRINTER_TYPES = ["thermal", "led", "mfp"] as const;
export type PrinterType = (typeof PRINTER_TYPES)[number];

export const PAGE_SIZES = [
  "80mm",
  "58mm",
  "A1",
  "A2",
  "A3",
  "A4",
  "A5",
  "A6",
  "A7",
] as const;
export type PageSize = (typeof PAGE_SIZES)[number];

export const PAGE_ORIENTATIONS = ["portrait", "landscape"] as const;
export type PageOrientation = (typeof PAGE_ORIENTATIONS)[number];

export const billTemplateSchema = z.object({
  printerType: z.enum(PRINTER_TYPES).default("thermal"),
  pageSize: z.enum(PAGE_SIZES).default("80mm"),
  pageOrientation: z.enum(PAGE_ORIENTATIONS).default("portrait"),
  comPort: z.string().trim().max(20).nullable().optional(),
  printerName: z.string().trim().max(120).nullable().optional(),
  showLogo: z.boolean().default(false),
  titleSize: z.enum(["normal", "large", "xlarge"]).default("large"),
  titleStyle: z.enum(["normal", "bold", "extrabold"]).default("bold"),
  tagline: z.string().max(80).optional().nullable(),
  fontSize: z.enum(["small", "normal", "large"]).default("normal"),
  fontThickness: z.enum(["normal", "bold", "extrabold"]).default("bold"),
  fontStyle: z.enum(["sans", "mono", "condensed"]).default("sans"),
  showAddress: z.boolean().default(true),
  showPhone: z.boolean().default(true),
  showGstNumber: z.boolean().default(true),
  showCustomerDetails: z.boolean().default(true),
  showItemTaxRate: z.boolean().default(true),
  showPaymentDetails: z.boolean().default(false),
  footerNote: z.string().max(120).optional().nullable(),
});

export const kotTemplateSchema = z.object({
  printerType: z.enum(PRINTER_TYPES).default("thermal"),
  pageSize: z.enum(PAGE_SIZES).default("80mm"),
  pageOrientation: z.enum(PAGE_ORIENTATIONS).default("portrait"),
  // Optional dedicated kitchen printer (independent from counter printer)
  connection: z.enum(["BRANCH_DEFAULT", "NETWORK", "BLUETOOTH", "USB"]).default("BRANCH_DEFAULT"),
  host: z.string().trim().max(253).nullable().optional(),
  port: z.number().int().min(1).max(65535).default(9100).optional(),
  comPort: z.string().trim().max(20).nullable().optional(),
  printerName: z.string().trim().max(120).nullable().optional(),
  titleSize: z.enum(["normal", "large", "xlarge"]).default("large"),
  titleStyle: z.enum(["bold", "extrabold"]).default("extrabold"),
  fontSize: z.enum(["normal", "large", "xlarge"]).default("large"),
  fontThickness: z.enum(["bold", "extrabold"]).default("extrabold"),
  showCustomer: z.boolean().default(true),
  showTable: z.boolean().default(true),
  showOrderNumber: z.boolean().default(true),
  showItemNotes: z.boolean().default(true),
});

export const printTemplateSchema = z.object({
  bill: billTemplateSchema.optional(),
  kot: kotTemplateSchema.optional(),
});

export type BillTemplateDto = z.infer<typeof billTemplateSchema>;
export type KotTemplateDto = z.infer<typeof kotTemplateSchema>;
export type PrintTemplateDto = z.infer<typeof printTemplateSchema>;

export const branchSettingsSchema = z.object({
  name: z.string().min(1).optional(),
  address: z.string().optional(),
  phone: z.string().optional(),
  gstNumber: z.string().optional(),
  // Multi-region tax config — see tax.ts for the regime presets this
  // pairs with (label, default mode, CGST/SGST split).
  country: z.string().length(2).optional(),
  taxRegime: z.enum(TAX_REGIMES).optional(),
  taxMode: z.enum(TAX_MODES).optional(),
  taxLabel: z.string().max(30).optional().nullable(),
  taxId: z.string().max(50).optional().nullable(),
  // Online order / table-booking handling (false = staff accept manually).
  autoConfirmOrders: z.boolean().optional(),
  autoConfirmReservations: z.boolean().optional(),
  // Self-service kiosk: which service-mode buttons the start screen offers.
  kioskDineInEnabled: z.boolean().optional(),
  kioskTakeawayEnabled: z.boolean().optional(),
  // Thermal printer (direct ESC/POS): paper, code page and column override.
  printerPaperWidthMm: z.union([z.literal(58), z.literal(80)]).optional(),
  printerCodepage: z.enum(["CP437", "CP850", "CP858", "CP1252"]).optional(),
  printerColumns: z.number().int().min(20).max(64).nullable().optional(),
  // How the server reaches the thermal printer: USB attached to the server,
  // or a network printer (raw ESC/POS over TCP, normally port 9100).
  printerConnection: z.enum(["USB", "NETWORK"]).optional(),
  printerHost: z
    .string()
    .trim()
    .max(253)
    .regex(/^[A-Za-z0-9.-]+$/, "Use an IP address or host name")
    .nullable()
    .optional(),
  printerPort: z.number().int().min(1).max(65535).optional(),
  printerComPort: z.string().trim().max(20).nullable().optional(),
  printerName: z.string().trim().max(120).nullable().optional(),
  printTemplate: printTemplateSchema.optional().nullable(),
  // Branch-wise UPI id, payment method toggles, and order type toggles
  upiVpa: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,64}$/, "Enter a valid UPI id like name@bank")
    .optional()
    .nullable(),
  upiPayeeName: z.string().trim().max(60).optional().nullable(),
  cashPaymentEnabled: z.boolean().optional(),
  upiPaymentEnabled: z.boolean().optional(),
  cardPaymentEnabled: z.boolean().optional(),
  otherPaymentEnabled: z.boolean().optional(),
  codPaymentEnabled: z.boolean().optional(),
  dineInEnabled: z.boolean().optional(),
  takeawayEnabled: z.boolean().optional(),
  deliveryEnabled: z.boolean().optional(),
  googleMapsEnabled: z.boolean().optional(),
  googleMapsApiKey: z.string().trim().max(200).optional().nullable(),
  googleMapsRegion: z.string().trim().max(120).optional().nullable(),
  qrGeofenceEnabled: z.boolean().optional(),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
  qrRadiusMeters: z.coerce.number().int().min(10).max(5000).optional(),
  voiceOrderingEnabled: z.boolean().optional(),
});
export type BranchSettingsDto = z.infer<typeof branchSettingsSchema>;

export const createBranchSchema = z.object({
  name: z.string().trim().min(1, "Branch name is required").max(100),
  address: z.string().trim().max(300).optional(),
  phone: z.string().trim().max(30).optional(),
  gstNumber: z.string().trim().max(30).optional(),
});
export type CreateBranchDto = z.infer<typeof createBranchSchema>;

export const updateBranchSchema = z.object({
  name: z.string().trim().min(1, "Branch name is required").max(100).optional(),
  address: z.string().trim().max(300).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  gstNumber: z.string().trim().max(30).optional().nullable(),
  isActive: z.boolean().optional(),
});
export type UpdateBranchDto = z.infer<typeof updateBranchSchema>;

export const WHATSAPP_PROVIDERS = ["META_CLOUD", "TWILIO", "CUSTOM_WEBHOOK", "DEV_SANDBOX"] as const;
export type WhatsAppProvider = (typeof WHATSAPP_PROVIDERS)[number];

export const SMS_PROVIDERS = ["TWILIO", "MSG91", "CUSTOM_HTTP", "DEV_SANDBOX"] as const;
export type SmsProvider = (typeof SMS_PROVIDERS)[number];

export const EMAIL_PROVIDERS = ["SMTP", "ETHEREAL_DEV"] as const;
export type EmailProvider = (typeof EMAIL_PROVIDERS)[number];

export const whatsappSettingsSchema = z.object({
  enabled: z.boolean().default(false),
  provider: z.enum(WHATSAPP_PROVIDERS).default("META_CLOUD"),
  phoneNumberId: z.string().trim().max(120).nullable().optional(),
  accessToken: z.string().trim().max(500).nullable().optional(),
  accountSid: z.string().trim().max(120).nullable().optional(),
  fromNumber: z.string().trim().max(60).nullable().optional(),
  apiUrl: z.string().trim().max(500).nullable().optional(),
});

export const smsSettingsSchema = z.object({
  enabled: z.boolean().default(false),
  provider: z.enum(SMS_PROVIDERS).default("TWILIO"),
  accountSid: z.string().trim().max(120).nullable().optional(),
  authToken: z.string().trim().max(500).nullable().optional(),
  fromNumber: z.string().trim().max(60).nullable().optional(),
  apiUrl: z.string().trim().max(500).nullable().optional(),
  templateId: z.string().trim().max(120).nullable().optional(),
});

export const emailSettingsSchema = z.object({
  enabled: z.boolean().default(false),
  provider: z.enum(EMAIL_PROVIDERS).default("SMTP"),
  smtpHost: z.string().trim().max(253).nullable().optional(),
  smtpPort: z.coerce.number().int().min(1).max(65535).default(587).optional(),
  smtpSecure: z.boolean().default(false),
  smtpUser: z.string().trim().max(254).nullable().optional(),
  smtpPass: z.string().trim().max(500).nullable().optional(),
  fromEmail: z.string().trim().max(254).nullable().optional(),
});

export const messagingSettingsSchema = z.object({
  whatsapp: whatsappSettingsSchema.optional(),
  sms: smsSettingsSchema.optional(),
  email: emailSettingsSchema.optional(),
});
export type MessagingSettingsDto = z.infer<typeof messagingSettingsSchema>;

export interface MaskedMessagingSettings {
  whatsapp: {
    enabled: boolean;
    provider: WhatsAppProvider;
    phoneNumberId: string;
    hasAccessToken: boolean;
    accessTokenMasked: string;
    accountSid: string;
    fromNumber: string;
    apiUrl: string;
  };
  sms: {
    enabled: boolean;
    provider: SmsProvider;
    accountSid: string;
    hasAuthToken: boolean;
    authTokenMasked: string;
    fromNumber: string;
    apiUrl: string;
    templateId: string;
  };
  email: {
    enabled: boolean;
    provider: EmailProvider;
    smtpHost: string;
    smtpPort: number;
    smtpSecure: boolean;
    smtpUser: string;
    hasSmtpPass: boolean;
    smtpPassMasked: string;
    fromEmail: string;
  };
}

export interface MessagingStatus {
  whatsappEnabled: boolean;
  smsEnabled: boolean;
  emailEnabled: boolean;
}

export interface DevMessageLog {
  id: string;
  channel: "WHATSAPP" | "SMS" | "EMAIL";
  to: string;
  subject?: string;
  message: string;
  previewUrl?: string | null;
  createdAt: string;
}

export const testMessagingSchema = z.object({
  channel: z.enum(["WHATSAPP", "SMS", "EMAIL"]),
  to: z.string().trim().min(3, "Recipient is required").max(254),
});
export type TestMessagingDto = z.infer<typeof testMessagingSchema>;

export const sendOrderNotificationSchema = z.object({
  channel: z.enum(["WHATSAPP", "SMS", "EMAIL"]),
  to: z.string().trim().max(254).optional(),
});
export type SendOrderNotificationDto = z.infer<typeof sendOrderNotificationSchema>;
