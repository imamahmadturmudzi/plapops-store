import { Order } from "@/types/plapops";

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(amount);
}

// Generate kode pesanan unik, contoh: PLP-2612-842
export function generateOrderCode(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const rand = Math.floor(100 + Math.random() * 900);
  return `PLP-${yy}${mm}-${rand}`;
}

// 3 digit acak untuk anti-penipuan & cek mutasi bank
export function generateUniqueCode(): number {
  return Math.floor(100 + Math.random() * 900);
}

export function buildWhatsappOrderLink(adminWa: string, order: Order): string {
  const cleanWa = adminWa.replace(/\D/g, "").replace(/^0/, "62");
  const itemLines = order.items
    .map(
      (item, idx) =>
        `${idx + 1}. ${item.name} (${item.variant}) x${item.qty} - ${formatRupiah(
          item.unitPrice * item.qty
        )}`
    )
    .join("\n");

  const message = `Halo Admin Plapops! Saya sudah membuat pesanan & upload bukti pembayaran:

*Kode Pesanan:* ${order.orderCode}
*Nama:* ${order.buyerName}
*No. WA:* ${order.buyerWhatsapp}
*Kurir:* ${order.courier}
*Alamat:* ${order.shippingAddress}

*Daftar Barang:*
${itemLines}

*Subtotal:* ${formatRupiah(order.subtotal)}
*Kode Unik:* ${order.uniqueCode}
*Total Transfer:* *${formatRupiah(order.totalAmount)}*

Mohon dicek mutasinya ya min. Terima kasih!`;

  return `https://wa.me/${cleanWa}?text=${encodeURIComponent(message)}`;
}