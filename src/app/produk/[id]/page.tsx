"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { doc, getDoc } from "firebase/firestore";
import { ArrowLeft, ShoppingBag, Box, Check, Plus, Minus } from "lucide-react";
import { db } from "@/lib/firebase";
import { Product } from "@/types/plapops";
import { formatRupiah } from "@/lib/utils";
import { useCart } from "@/context/CartContext";

function ProductDetailContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { addItem, totalItems } = useCart();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState("");
  const [qty, setQty] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    async function fetchProduct() {
      if (!id) return;
      try {
        const snap = await getDoc(doc(db, "products", id));
        if (snap.exists()) {
          const data = { id: snap.id, ...snap.data() } as Product;
          setProduct(data);
          setSelectedVariant(data.variants?.[0] || "Standar");
        }
      } catch (err) {
        console.error("Gagal memuat detail produk:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchProduct();
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="plapops-card p-8 text-center font-bold text-[#230B59]">
          Memuat produk Plapops...
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="plapops-card p-8 text-center space-y-4">
          <p className="font-bold text-[#230B59]">Produk tidak ditemukan.</p>
          <Link
            href="/"
            className="plapops-btn inline-block bg-[#FFD600] text-[#230B59] px-4 py-2 font-bold text-sm"
          >
            Kembali ke Katalog
          </Link>
        </div>
      </div>
    );
  }

  const hasDiscount =
    product.discountPrice != null && product.discountPrice < product.price;
  const finalPrice = hasDiscount
    ? (product.discountPrice as number)
    : product.price;

  const handleAddToCart = (goCheckout = false) => {
    addItem({
      productId: product.id,
      name: product.name,
      variant: selectedVariant || "Standar",
      qty,
      unitPrice: finalPrice,
    });

    if (goCheckout) {
      router.push("/checkout");
      return;
    }

    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  return (
    <div className="min-h-screen pb-16">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white border-b-2 border-[#230B59] px-4 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 font-bold text-[#230B59] text-sm hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Katalog</span>
          </Link>

          <Link
            href="/checkout"
            className="plapops-btn bg-[#FFD600] text-[#230B59] px-3.5 py-2 font-bold text-sm flex items-center gap-2"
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

      <main className="max-w-4xl mx-auto px-4 pt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Galeri Foto */}
        <div className="space-y-3">
          <div className="plapops-card overflow-hidden aspect-square bg-purple-50 flex items-center justify-center">
            {product.images?.[activeImage] ? (
              <img
                src={product.images[activeImage]}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <Box className="w-16 h-16 text-[#9B51E0]" />
            )}
          </div>

          {product.images && product.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveImage(idx)}
                  className={`w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 ${
                    activeImage === idx
                      ? "border-[#FF2E88]"
                      : "border-[#230B59] opacity-70"
                  }`}
                >
                  <img src={img} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info Produk */}
        <div className="plapops-card p-5 flex flex-col gap-4 h-fit">
          <div>
            <div className="flex flex-wrap gap-2 mb-2">
              <span className="bg-purple-100 text-[#230B59] text-xs font-bold px-2.5 py-1 rounded-full border border-[#230B59]">
                {product.category}
              </span>
              <span className="bg-white text-[#9B51E0] text-xs font-bold px-2.5 py-1 rounded-full border border-[#230B59]">
                {product.material}
              </span>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-full border border-[#230B59] ${
                  product.isPreOrder
                    ? "bg-[#9B51E0] text-white"
                    : "bg-[#FFD600] text-[#230B59]"
                }`}
              >
                {product.isPreOrder ? `PO ${product.poDays} Hari` : "Ready Stock"}
              </span>
            </div>

            <h1 className="text-2xl font-black text-[#230B59]">{product.name}</h1>

            <div className="mt-2">
              {hasDiscount ? (
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-black text-[#FF2E88]">
                    {formatRupiah(finalPrice)}
                  </span>
                  <span className="text-sm line-through text-gray-400">
                    {formatRupiah(product.price)}
                  </span>
                </div>
              ) : (
                <span className="text-2xl font-black text-[#230B59]">
                  {formatRupiah(finalPrice)}
                </span>
              )}
            </div>
          </div>

          {/* Pilihan Varian */}
          {product.variants && product.variants.length > 0 && (
            <div>
              <p className="text-xs font-bold uppercase text-[#230B59] mb-2">
                Pilih Varian Warna / Model
              </p>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((variant) => (
                  <button
                    key={variant}
                    onClick={() => setSelectedVariant(variant)}
                    className={`px-3 py-1.5 rounded-xl text-sm font-bold border-2 border-[#230B59] transition ${
                      selectedVariant === variant
                        ? "bg-[#230B59] text-[#FFD600]"
                        : "bg-white text-[#230B59] hover:bg-purple-50"
                    }`}
                  >
                    {variant}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Jumlah */}
          <div>
            <p className="text-xs font-bold uppercase text-[#230B59] mb-2">
              Jumlah Pesanan
            </p>
            <div className="inline-flex items-center gap-3 border-2 border-[#230B59] rounded-xl px-2 py-1 bg-[#F8F7FC]">
              <button
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="p-1 text-[#230B59] hover:bg-purple-100 rounded-lg"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="font-black text-[#230B59] w-6 text-center">{qty}</span>
              <button
                onClick={() => setQty((q) => q + 1)}
                className="p-1 text-[#230B59] hover:bg-purple-100 rounded-lg"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Deskripsi */}
          <div className="border-t-2 border-dashed border-purple-200 pt-3">
            <p className="text-xs font-bold uppercase text-[#230B59] mb-1">
              Deskripsi Produk
            </p>
            <p className="text-sm text-[#3B3355] whitespace-pre-line leading-relaxed">
              {product.description}
            </p>
          </div>

          {/* Tombol Aksi */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              onClick={() => handleAddToCart(false)}
              className="plapops-btn flex-1 bg-white text-[#230B59] font-bold py-3 text-sm flex items-center justify-center gap-2"
            >
              {addedFeedback ? (
                <>
                  <Check className="w-4 h-4 text-green-600" /> Ditambahkan!
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" /> + Keranjang
                </>
              )}
            </button>
            <button
              onClick={() => handleAddToCart(true)}
              className="plapops-btn flex-1 bg-[#FFD600] text-[#230B59] font-black py-3 text-sm"
            >
              Beli Sekarang
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function ProductDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center p-6">
          <div className="plapops-card p-8 text-center font-bold text-[#230B59]">
            Memuat produk Plapops...
          </div>
        </div>
      }
    >
      <ProductDetailContent />
    </Suspense>
  );
}