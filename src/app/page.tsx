"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { collection, getDocs, query, where, orderBy } from "firebase/firestore";
import { ShoppingBag, Box, Sparkles } from "lucide-react";
import { db } from "@/lib/firebase";
import { Product } from "@/types/plapops";
import { formatRupiah } from "@/lib/utils";
import { useCart } from "@/context/CartContext";

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("Semua");
  const { totalItems } = useCart();

  useEffect(() => {
    async function fetchProducts() {
      try {
        const q = query(
          collection(db, "products"),
          where("isActive", "==", true)
        );
        const snap = await getDocs(q);
        const list = snap.docs
          .map((doc) => ({
            id: doc.id,
            ...doc.data(),
          })) as Product[];

        // Urutkan terbaru di browser (tanpa butuh composite index)
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setProducts(list);
      } catch (err) {
        console.error("Gagal memuat produk:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchProducts();
  }, []);

  const categories = ["Semua", ...Array.from(new Set(products.map((p) => p.category)))];
  const filtered =
    selectedCategory === "Semua"
      ? products
      : products.filter((p) => p.category === selectedCategory);

  return (
    <div className="min-h-screen pb-16">
      {/* Navbar */}
      <header className="sticky top-0 z-30 bg-white border-b-2 border-[#230B59] px-4 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            {/* Nanti otomatis tampil setelah file logo-plapops.png ditaruh di folder /public */}
            <img
              src="/logo-plapops.png"
              alt="Plapops"
              className="h-9 object-contain"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
          </Link>

          <Link
            href="/checkout"
            className="plapops-btn bg-[#FFD600] text-[#230B59] px-3.5 py-2 font-bold text-sm flex items-center gap-2 relative"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Keranjang</span>
            {totalItems > 0 && (
              <span className="bg-[#FF2E88] text-white text-xs font-black px-1.5 py-0.5 rounded-full border border-[#230B59]">
                {totalItems}
              </span>
            )}
          </Link>
        </div>
      </header>

      {/* Hero Ringkas */}
      <section className="max-w-5xl mx-auto px-4 pt-8 pb-6">
        <div className="plapops-card bg-[#230B59] text-white p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 bg-[#9B51E0] text-white text-xs font-bold px-3 py-1 rounded-full mb-3">
              <Sparkles className="w-3.5 h-3.5" /> Official 3D Print Store
            </span>
            <h1 className="text-2xl md:text-4xl font-black leading-tight text-[#FFD600]">
              Kreasi Cetak 3D Unik & Fungsional
            </h1>
            <p className="text-sm md:text-base text-purple-100 mt-2 max-w-xl">
              Pesan langsung dari produsen Plapops. Pilih varian warna favoritmu, bayar mudah via QRIS/Transfer.
            </p>
          </div>
          <Box className="w-14 h-14 text-[#FFD600] shrink-0 hidden md:block" />
        </div>
      </section>

      {/* Filter Kategori */}
      {categories.length > 1 && (
        <div className="max-w-5xl mx-auto px-4 pb-5 flex gap-2 overflow-x-auto">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-1.5 rounded-full text-sm font-bold border-2 border-[#230B59] whitespace-nowrap transition ${
                selectedCategory === cat
                  ? "bg-[#FFD600] text-[#230B59]"
                  : "bg-white text-[#230B59] hover:bg-purple-50"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Grid Produk */}
      <main className="max-w-5xl mx-auto px-4">
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="plapops-card h-64 animate-pulse bg-purple-50" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="plapops-card p-10 text-center">
            <p className="font-bold text-[#230B59]">Belum ada produk yang ditampilkan.</p>
            <p className="text-sm text-[#3B3355] mt-1">
              Tambahkan produk pertama dari halaman Admin Plapops nanti.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filtered.map((product) => {
              const hasDiscount =
                product.discountPrice != null && product.discountPrice < product.price;
              const discountPct = hasDiscount
                ? Math.round(
                    ((product.price - (product.discountPrice as number)) / product.price) * 100
                  )
                : 0;

              return (
                <Link
                  key={product.id}
                  href={`/produk/${product.id}`}
                  className="plapops-card overflow-hidden flex flex-col hover:-translate-y-0.5 transition"
                >
                  <div className="relative aspect-square bg-purple-50 border-b-2 border-[#230B59]">
                    {product.images?.[0] ? (
                      <img
                        src={product.images[0]}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#9B51E0]">
                        <Box className="w-10 h-10" />
                      </div>
                    )}

                    {/* Badge Diskon / Status */}
                    <div className="absolute top-2 left-2 flex flex-col gap-1">
                      {hasDiscount && (
                        <span className="bg-[#FF2E88] text-white text-[11px] font-black px-2 py-0.5 rounded-full border border-[#230B59]">
                          -{discountPct}%
                        </span>
                      )}
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border border-[#230B59] ${
                          product.isPreOrder
                            ? "bg-[#9B51E0] text-white"
                            : "bg-[#FFD600] text-[#230B59]"
                        }`}
                      >
                        {product.isPreOrder ? `PO ${product.poDays} Hari` : "Ready"}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 flex flex-col flex-1">
                    <p className="text-[11px] font-bold text-[#9B51E0] uppercase">
                      {product.category} • {product.material}
                    </p>
                    <h2 className="font-bold text-sm text-[#230B59] line-clamp-2 mt-0.5">
                      {product.name}
                    </h2>

                    <div className="mt-auto pt-2">
                      {hasDiscount ? (
                        <div className="flex flex-col">
                          <span className="text-[11px] line-through text-gray-400">
                            {formatRupiah(product.price)}
                          </span>
                          <span className="font-black text-base text-[#FF2E88]">
                            {formatRupiah(product.discountPrice as number)}
                          </span>
                        </div>
                      ) : (
                        <span className="font-black text-base text-[#230B59]">
                          {formatRupiah(product.price)}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}