export type OrderStatus =
  | "MENUNGGU_PEMBAYARAN"
  | "MENUNGGU_VERIFIKASI"
  | "DIPROSES_CETAK"
  | "DIKIRIM"
  | "SELESAI"
  | "DIBATALKAN";

export interface Product {
  id: string;
  name: string;
  slug: string;
  category: string;
  description: string;
  price: number;
  discountPrice?: number | null;
  images: string[];
  variants: string[];
  material: string;
  isPreOrder: boolean;
  poDays: number;
  isActive: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface OrderItem {
  productId: string;
  name: string;
  variant: string;
  qty: number;
  unitPrice: number;
}

export interface Order {
  id?: string;
  orderCode: string;
  buyerName: string;
  buyerWhatsapp: string;
  shippingAddress: string;
  courier: string;
  trackingNumber?: string;
  items: OrderItem[];
  subtotal: number;
  uniqueCode: number; // 3 digit acak (100-999)
  totalAmount: number; // subtotal + uniqueCode
  paymentProofUrl?: string | null;
  status: OrderStatus;
  expiresAt: number; // timestamp +24 jam
  createdAt: number;
}

export interface StoreConfig {
  whatsappNumber: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  qrisImageUrl: string;
}