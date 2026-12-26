"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  updateDoc,
} from "firebase/firestore";
import {
  ArrowLeft,
  Trash2,
  Plus,
  Minus,
  Upload,
  CheckCircle2,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { db } from "@/lib/firebase";
import { useCart } from "@/context/CartContext";
import { Order, StoreConfig } from "@/types/plapops";
import {
  buildWhatsappOrderLink,
  formatRupiah,
  generateOrderCode,
  generateUniqueCode,
} from "@/lib/utils";
import { uploadImageToDrive } from "@/lib/uploadDrive";

const COURIERS = ["J&T Express", "JNE", "SiCepat", "Anteraja", "Ambil di Tempat"];

export default function CheckoutPage() {
  const { items, subtotal, updateQty, removeItem, clearCart } = useCart();

  const [storeConfig, setStoreConfig] = useState<StoreConfig>({
    whatsappNumber: "6281234567890",
    bankName: "BCA / BRI",
    bankAccountNumber: "Belum diatur",
    bankAccountHolder: "Plapops",
    qrisImageUrl: "/qris-plapops.png",
  });

  const [buyerName, setBuyerName] = useState("");
  const [buyerWhatsapp, setBuyerWhatsapp] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [courier, setCourier] = useState(COURIERS[0]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // State setelah pesanan berhasil dibuat
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofUploaded, setProofUploaded] = useState(false);

  useEffect(() => {
    async function loadStoreConfig() {
      try {
        const snap = await getDoc(doc(db, "settings", "store_config"));
        if (snap.exists()) {
          setStoreConfig(snap.data() as StoreConfig);
        }
      } catch (err) {
        console.error("Gagal memuat pengaturan toko:", err);
      }
    }
    loadStoreConfig();
  }, []);

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (items.length === 0) {
      setError("Keranjang masih kosong.");
      return;
    }

    setSubmitting(true);
    try {
      const uniqueCode = generateUniqueCode();
      const orderCode = generateOrderCode();
      const now = Date.now();

      const newOrder: Omit<Order, "id"> = {
        orderCode,
        buyerName: buyerName.trim(),
        buyerWhatsapp: buyerWhatsapp.trim(),
        shippingAddress: shippingAddress.trim(),
        courier,
        items,
        subtotal,
        uniqueCode,
        totalAmount: subtotal + uniqueCode,
        paymentProofUrl: null,
        status: "MENUNGGU_PEMBAYARAN",
        expiresAt: now + 24 * 60 * 60 * 1000, // 24 jam
        createdAt: now,
      };

      const docRef = await addDoc(collection(db, "orders"), newOrder);
      setCreatedOrder({ id: docRef.id, ...newOrder });
      clearCart();
    } catch (err) {
      console.error(err);
      setError("Gagal membuat pesanan. Pastikan koneksi lancar dan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadProof = async () => {
    if (!proofFile || !createdOrder?.id) return;
    setUploadingProof(true);
    setError("");

    try {
      const uploadRes = await uploadImageToDrive(
        proofFile,
        "payment_proofs",
        `${createdOrder.orderCode}-${Date.now()}-${proofFile.name}`
      );

      if (!uploadRes.success || !uploadRes.url) {
        setError(uploadRes.error || "Gagal mengunggah bukti transfer.");
        return;
      }

      await updateDoc(doc(db, "orders", createdOrder.id), {
        paymentProofUrl: uploadRes.url,
        status: "MENUNGGU_VERIFIKASI",
      });

      setCreatedOrder((prev) =>
        prev
          ? {
              ...prev,
              paymentProofUrl: uploadRes.url,
              status: "MENUNGGU_VERIFIKASI",
            }
          : null
      );
      setProofUploaded(true);
    } catch (err) {
      console.error(err);
      setError("Terjadi kesalahan saat mengirim bukti pembayaran.");
    } finally {
      setUploadingProof(false);
    }
  };

  // TAMPILAN 2: Instruksi Pembayaran QRIS / Rekening & Upload Bukti
  if (createdOrder) {
    const waLink = buildWhatsappOrderLink(
      storeConfig.whatsappNumber,
      createdOrder
    );

    return (
      <div className="min-h-screen pb-16 px-4 pt-6">
        <div className="max-w-lg mx-auto space-y-5">
          <div className="plapops-card bg-[#230B59] text-white p-5 text-center">
            <CheckCircle2 className="w-10 h-10 text-[#FFD600] mx-auto mb-2" />
            <h1 className="text-xl font-black text-[#FFD600]">
              Pesanan Dibuat!
            </h1>
            <p className="text-sm text-purple-100 mt-1">
              Kode Pesanan:{" "}
              <strong className="text-white">{createdOrder.orderCode}</strong>
            </p>
          </div>

          {/* Nominal Unik Anti-Penipuan */}
          <div className="plapops-card p-5 space-y-3">
            <div className="flex items-center gap-2 text-[#9B51E0] font-bold text-xs uppercase">
              <ShieldCheck className="w-4 h-4" />
              Total Transfer Wajib Sesuai Hingga 3 Digit Terakhir
            </div>
            <p className="text-3xl font-black text-[#FF2E88] text-center py-2 bg-pink-50 rounded-xl border-2 border-[#230B59]">
              {formatRupiah(createdOrder.totalAmount)}
            </p>
            <p className="text-xs text-center text-[#3B3355]">
              Subtotal {formatRupiah(createdOrder.subtotal)} + Kode Unik{" "}
              <strong>{createdOrder.uniqueCode}</strong> (untuk mempermudah cek
              mutasi). Batas bayar 24 jam.
            </p>
          </div>

          {/* QRIS & Rekening */}
          <div className="plapops-card p-5 space-y-4">
            <h2 className="font-black text-[#230B59] text-center">
              Scan QRIS atau Transfer Rekening
            </h2>

            <div className="flex justify-center">
              <img
                src={storeConfig.qrisImageUrl || "/qris-plapops.png"}
                alt="QRIS Plapops"
                className="w-56 h-56 object-contain border-2 border-[#230B59] rounded-xl bg-white p-2"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = "none";
                }}
              />
            </div>

            <div className="bg-[#F8F7FC] border-2 border-[#230B59] rounded-xl p-3 text-center">
              <p className="text-xs font-bold text-[#9B51E0] uppercase">
                {storeConfig.bankName}
              </p>
              <p className="text-lg font-black text-[#230B59] tracking-wider">
                {storeConfig.bankAccountNumber}
              </p>
              <p className="text-xs font-bold text-[#3B3355]">
                a.n. {storeConfig.bankAccountHolder}
              </p>
            </div>
          </div>

          {/* Upload Bukti Pembayaran */}
          <div className="plapops-card p-5 space-y-3">
            <h2 className="font-black text-[#230B59]">
              1. Upload Bukti Transfer
            </h2>
            {proofUploaded ? (
              <div className="bg-green-50 border-2 border-green-600 rounded-xl p-3 text-green-800 text-sm font-bold text-center">
                Bukti pembayaran berhasil dikirim! Status: Menunggu Verifikasi
                Admin.
              </div>
            ) : (
              <>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                  className="w-full text-sm file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-2 file:border-[#230B59] file:font-bold file:bg-purple-50 file:text-[#230B59]"
                />
                {error && (
                  <p className="text-xs font-bold text-[#FF2E88]">{error}</p>
                )}
                <button
                  onClick={handleUploadProof}
                  disabled={!proofFile || uploadingProof}
                  className="plapops-btn w-full bg-[#9B51E0] text-white font-bold py-2.5 text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Upload className="w-4 h-4" />
                  {uploadingProof ? "Mengunggah..." : "Kirim Bukti Pembayaran"}
                </button>
              </>
            )}
          </div>

          {/* Konfirmasi WA */}
          <div className="plapops-card p-5 space-y-3">
            <h2 className="font-black text-[#230B59]">
              2. Konfirmasi ke WhatsApp Admin
            </h2>
            <a
              href={waLink}
              target="_blank"
              rel="noopener noreferrer"
              className="plapops-btn w-full bg-[#FFD600] text-[#230B59] font-black py-3 text-sm flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-5 h-5" />
              Kirim Konfirmasi via WhatsApp
            </a>
            <Link
              href="/"
              className="block text-center text-xs font-bold text-[#230B59] underline pt-2"
            >
              Kembali ke Katalog Plapops
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // TAMPILAN 1: Keranjang & Form Checkout
  return (
    <div className="min-h-screen pb-16">
      <header className="sticky top-0 z-30 bg-white border-b-2 border-[#230B59] px-4 py-3">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-1.5 font-bold text-[#230B59] text-sm hover:underline"
          >
            <ArrowLeft className="w-4 h-4" /> Katalog
          </Link>
          <span className="font-black text-[#230B59]">| Checkout Plapops</span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-6 space-y-5">
        {items.length === 0 ? (
          <div className="plapops-card p-10 text-center space-y-4">
            <p className="font-bold text-[#230B59]">
              Keranjang belanja Anda masih kosong.
            </p>
            <Link
              href="/"
              className="plapops-btn inline-block bg-[#FFD600] text-[#230B59] px-5 py-2.5 font-black text-sm"
            >
              Lihat Katalog Produk
            </Link>
          </div>
        ) : (
          <form onSubmit={handleCreateOrder} className="space-y-5">
            {/* Daftar Keranjang */}
            <div className="plapops-card p-5 space-y-3">
              <h2 className="font-black text-[#230B59]">Barang Pesanan</h2>
              {items.map((item) => (
                <div
                  key={`${item.productId}-${item.variant}`}
                  className="flex items-center justify-between gap-3 border-b border-purple-100 pb-3 last:border-b-0 last:pb-0"
                >
                  <div className="flex-1">
                    <p className="font-bold text-sm text-[#230B59]">
                      {item.name}
                    </p>
                    <p className="text-xs text-[#9B51E0] font-bold">
                      Varian: {item.variant}
                    </p>
                    <p className="text-sm font-black text-[#FF2E88] mt-0.5">
                      {formatRupiah(item.unitPrice)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center border-2 border-[#230B59] rounded-lg px-1 py-0.5 bg-[#F8F7FC]">
                      <button
                        type="button"
                        onClick={() =>
                          updateQty(item.productId, item.variant, item.qty - 1)
                        }
                        className="p-1"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-bold text-xs w-6 text-center">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateQty(item.productId, item.variant, item.qty + 1)
                        }
                        className="p-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.productId, item.variant)}
                      className="p-1.5 text-[#FF2E88] hover:bg-pink-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}

              <div className="flex justify-between items-center pt-2 border-t-2 border-dashed border-purple-200 font-black text-[#230B59]">
                <span>Subtotal (belum termasuk kode unik & ongkir)</span>
                <span className="text-lg">{formatRupiah(subtotal)}</span>
              </div>
            </div>

            {/* Form Pembeli */}
            <div className="plapops-card p-5 space-y-4">
              <h2 className="font-black text-[#230B59]">Data Pengiriman</h2>

              <div>
                <label className="block text-xs font-bold text-[#230B59] mb-1">
                  Nama Lengkap *
                </label>
                <input
                  required
                  type="text"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full border-2 border-[#230B59] rounded-xl px-3 py-2 text-sm bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#230B59] mb-1">
                  Nomor WhatsApp Aktif *
                </label>
                <input
                  required
                  type="tel"
                  value={buyerWhatsapp}
                  onChange={(e) => setBuyerWhatsapp(e.target.value)}
                  placeholder="081234567890"
                  className="w-full border-2 border-[#230B59] rounded-xl px-3 py-2 text-sm bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#230B59] mb-1">
                  Alamat Lengkap Pengiriman *
                </label>
                <textarea
                  required
                  rows={3}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Jalan, RT/RW, Desa/Kelurahan, Kecamatan, Kota/Kabupaten, Kode Pos"
                  className="w-full border-2 border-[#230B59] rounded-xl px-3 py-2 text-sm bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#230B59] mb-1">
                  Pilih Kurir Antar-Jemput
                </label>
                <select
                  value={courier}
                  onChange={(e) => setCourier(e.target.value)}
                  className="w-full border-2 border-[#230B59] rounded-xl px-3 py-2 text-sm bg-white font-bold text-[#230B59]"
                >
                  {COURIERS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {error && (
              <p className="text-sm font-bold text-[#FF2E88] text-center">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="plapops-btn w-full bg-[#FFD600] text-[#230B59] font-black py-3.5 text-base disabled:opacity-50"
            >
              {submitting ? "Membuat Pesanan..." : "Buat Pesanan & Bayar"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}