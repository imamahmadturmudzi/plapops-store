"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  User,
} from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import {
  LogOut,
  Package,
  ShoppingCart,
  Settings,
  Plus,
  Trash2,
  Edit3,
  ExternalLink,
  Upload,
  Check,
  ArrowLeft,
} from "lucide-react";
import { auth, db } from "@/lib/firebase";
import { uploadImageToDrive } from "@/lib/uploadDrive";
import { Order, OrderStatus, Product, StoreConfig } from "@/types/plapops";
import { formatRupiah } from "@/lib/utils";

const STATUS_OPTIONS: OrderStatus[] = [
  "MENUNGGU_PEMBAYARAN",
  "MENUNGGU_VERIFIKASI",
  "DIPROSES_CETAK",
  "DIKIRIM",
  "SELESAI",
  "DIBATALKAN",
];

const STATUS_BADGE: Record<OrderStatus, string> = {
  MENUNGGU_PEMBAYARAN: "bg-yellow-100 text-yellow-800 border-yellow-600",
  MENUNGGU_VERIFIKASI: "bg-pink-100 text-[#FF2E88] border-[#FF2E88]",
  DIPROSES_CETAK: "bg-purple-100 text-[#9B51E0] border-[#9B51E0]",
  DIKIRIM: "bg-blue-100 text-blue-800 border-blue-600",
  SELESAI: "bg-green-100 text-green-800 border-green-600",
  DIBATALKAN: "bg-gray-200 text-gray-600 border-gray-500",
};

export default function AdminPage() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  const [activeTab, setActiveTab] = useState<"orders" | "products" | "settings">(
    "orders"
  );

  // Data States
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [config, setConfig] = useState<StoreConfig>({
    whatsappNumber: "",
    bankName: "",
    bankAccountNumber: "",
    bankAccountHolder: "",
    qrisImageUrl: "/qris-plapops.png",
  });
  const [loadingData, setLoadingData] = useState(false);

  // Product Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pName, setPName] = useState("");
  const [pCategory, setPCategory] = useState("Aksesoris");
  const [pMaterial, setPMaterial] = useState("PLA+");
  const [pDescription, setPDescription] = useState("");
  const [pPrice, setPPrice] = useState("");
  const [pDiscountPrice, setPDiscountPrice] = useState("");
  const [pVariants, setPVariants] = useState("Hitam Ungu, Kuning");
  const [pIsPreOrder, setPIsPreOrder] = useState(true);
  const [pPoDays, setPPoDays] = useState("2");
  const [pIsActive, setPIsActive] = useState(true);
  const [pImages, setPImages] = useState<string[]>([]);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);

  // Resi & Settings feedback
  const [trackingDraft, setTrackingDraft] = useState<Record<string, string>>({});
  const [savingConfig, setSavingConfig] = useState(false);
  const [configSaved, setConfigSaved] = useState(false);

  const [uploadingQris, setUploadingQris] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
      if (currentUser) {
        loadAllData();
      }
    });
    return () => unsub();
  }, []);

  async function loadAllData() {
    setLoadingData(true);
    try {
      const [ordersSnap, productsSnap, configSnap] = await Promise.all([
        getDocs(query(collection(db, "orders"), orderBy("createdAt", "desc"))),
        getDocs(query(collection(db, "products"), orderBy("createdAt", "desc"))),
        getDoc(doc(db, "settings", "store_config")),
      ]);

      const orderList = ordersSnap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as Order[];
      setOrders(orderList);

      const drafts: Record<string, string> = {};
      orderList.forEach((o) => {
        if (o.id) drafts[o.id] = o.trackingNumber || "";
      });
      setTrackingDraft(drafts);

      setProducts(
        productsSnap.docs.map((d) => ({ id: d.id, ...d.data() })) as Product[]
      );

      if (configSnap.exists()) {
        setConfig(configSnap.data() as StoreConfig);
      }
    } catch (err) {
      console.error("Gagal memuat data admin:", err);
    } finally {
      setLoadingData(false);
    }
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch {
      setLoginError("Email atau password salah.");
    }
  };

  // --- FUNGSI PRODUK ---
  const resetProductForm = () => {
    setEditingId(null);
    setPName("");
    setPCategory("Aksesoris");
    setPMaterial("PLA+");
    setPDescription("");
    setPPrice("");
    setPDiscountPrice("");
    setPVariants("Hitam Ungu, Kuning");
    setPIsPreOrder(true);
    setPPoDays("2");
    setPIsActive(true);
    setPImages([]);
  };

  const handleEditProduct = (p: Product) => {
    setEditingId(p.id);
    setPName(p.name);
    setPCategory(p.category);
    setPMaterial(p.material);
    setPDescription(p.description);
    setPPrice(String(p.price));
    setPDiscountPrice(p.discountPrice ? String(p.discountPrice) : "");
    setPVariants((p.variants || []).join(", "));
    setPIsPreOrder(p.isPreOrder);
    setPPoDays(String(p.poDays || 2));
    setPIsActive(p.isActive);
    setPImages(p.images || []);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleUploadProductImage = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const res = await uploadImageToDrive(file, "products");
      if (res.success && res.url) {
        setPImages((prev) => [...prev, res.url as string]);
      } else {
        alert(res.error || "Gagal upload gambar ke Google Drive");
      }
    } finally {
      setUploadingImg(false);
      e.target.value = "";
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    try {
      const now = Date.now();
      const payload = {
        name: pName.trim(),
        slug: pName
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-"),
        category: pCategory.trim(),
        material: pMaterial.trim(),
        description: pDescription.trim(),
        price: Number(pPrice),
        discountPrice: pDiscountPrice ? Number(pDiscountPrice) : null,
        variants: pVariants
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean),
        isPreOrder: pIsPreOrder,
        poDays: pIsPreOrder ? Number(pPoDays) || 2 : 0,
        isActive: pIsActive,
        images: pImages,
        updatedAt: now,
      };

      if (editingId) {
        await updateDoc(doc(db, "products", editingId), payload);
      } else {
        await addDoc(collection(db, "products"), {
          ...payload,
          createdAt: now,
        });
      }

      resetProductForm();
      await loadAllData();
    } catch (err) {
      console.error(err);
      alert("Gagal menyimpan produk.");
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!confirm("Hapus produk ini?")) return;
    await deleteDoc(doc(db, "products", id));
    await loadAllData();
  };

  // --- FUNGSI PESANAN ---
  const handleUpdateOrderStatus = async (
    orderId: string,
    newStatus: OrderStatus
  ) => {
    await updateDoc(doc(db, "orders", orderId), { status: newStatus });
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
    );
  };

  const handleSaveTracking = async (orderId: string) => {
    const resi = (trackingDraft[orderId] || "").trim();
    await updateDoc(doc(db, "orders", orderId), {
      trackingNumber: resi,
      status: resi ? "DIKIRIM" : "DIPROSES_CETAK",
    });
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              trackingNumber: resi,
              status: resi ? "DIKIRIM" : "DIPROSES_CETAK",
            }
          : o
      )
    );
    alert("Nomor resi tersimpan!");
  };

  // --- FUNGSI PENGATURAN TOKO ---
  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      // Otomatis bersihkan spasi/strip & ubah awalan 0 jadi 62
      const cleanWa = config.whatsappNumber
        .replace(/\D/g, "")
        .replace(/^0/, "62");

      const updatedConfig = { ...config, whatsappNumber: cleanWa };
      await setDoc(doc(db, "settings", "store_config"), updatedConfig);
      setConfig(updatedConfig);
      setConfigSaved(true);
      setTimeout(() => setConfigSaved(false), 2000);
    } finally {
      setSavingConfig(false);
    }
  };
  const handleUploadQris = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingQris(true);
    try {
        // Upload ke folder 'products' supaya otomatis publik & bisa tampil di halaman checkout
        const res = await uploadImageToDrive(file, "products", `qris-plapops-${Date.now()}-${file.name}`);
        if (res.success && res.url) {
        setConfig((prev) => ({ ...prev, qrisImageUrl: res.url as string }));
        } else {
        alert(res.error || "Gagal upload QRIS ke Google Drive");
        }
    } finally {
        setUploadingQris(false);
        e.target.value = "";
    }
  };

  // --- LOADING / LOGIN VIEW ---
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="plapops-card p-6 font-bold text-[#230B59]">
          Memeriksa sesi admin...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <form
          onSubmit={handleLogin}
          className="plapops-card w-full max-w-sm p-6 space-y-4 bg-white"
        >
          <div className="text-center">
            <h1 className="text-2xl font-black text-[#230B59]">
              Admin Plapops
            </h1>
            <p className="text-xs text-[#9B51E0] font-bold">
              Masuk untuk kelola produk & pesanan
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#230B59] mb-1">
              Email Admin
            </label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border-2 border-[#230B59] rounded-xl px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#230B59] mb-1">
              Password
            </label>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border-2 border-[#230B59] rounded-xl px-3 py-2 text-sm"
            />
          </div>

          {loginError && (
            <p className="text-xs font-bold text-[#FF2E88] text-center">
              {loginError}
            </p>
          )}

          <button
            type="submit"
            className="plapops-btn w-full bg-[#FFD600] text-[#230B59] font-black py-2.5 text-sm"
          >
            Masuk Dashboard
          </button>

          <Link
            href="/"
            className="block text-center text-xs font-bold text-[#230B59] underline"
          >
            ← Kembali ke Etalase Pembeli
          </Link>
        </form>
      </div>
    );
  }

  // --- DASHBOARD VIEW ---
  return (
    <div className="min-h-screen pb-16">
      <header className="sticky top-0 z-30 bg-[#230B59] text-white px-4 py-3 border-b-2 border-[#FFD600]">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-purple-200 hover:text-[#FFD600] text-xs font-bold flex items-center gap-1"
            >
              <ArrowLeft className="w-4 h-4" /> Toko
            </Link>
            <h1 className="font-black text-lg text-[#FFD600]">
              Dashboard Plapops
            </h1>
          </div>
          <button
            onClick={() => signOut(auth)}
            className="text-xs font-bold bg-[#FF2E88] text-white px-3 py-1.5 rounded-lg flex items-center gap-1.5 border border-white/30"
          >
            <LogOut className="w-3.5 h-3.5" /> Keluar
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-5 space-y-5">
        {/* Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setActiveTab("orders")}
            className={`plapops-btn px-4 py-2 text-sm font-black flex items-center gap-2 whitespace-nowrap ${
              activeTab === "orders"
                ? "bg-[#FFD600] text-[#230B59]"
                : "bg-white text-[#230B59]"
            }`}
          >
            <ShoppingCart className="w-4 h-4" /> Pesanan ({orders.length})
          </button>
          <button
            onClick={() => setActiveTab("products")}
            className={`plapops-btn px-4 py-2 text-sm font-black flex items-center gap-2 whitespace-nowrap ${
              activeTab === "products"
                ? "bg-[#FFD600] text-[#230B59]"
                : "bg-white text-[#230B59]"
            }`}
          >
            <Package className="w-4 h-4" /> Produk ({products.length})
          </button>
          <button
            onClick={() => setActiveTab("settings")}
            className={`plapops-btn px-4 py-2 text-sm font-black flex items-center gap-2 whitespace-nowrap ${
              activeTab === "settings"
                ? "bg-[#FFD600] text-[#230B59]"
                : "bg-white text-[#230B59]"
            }`}
          >
            <Settings className="w-4 h-4" /> Pengaturan Toko
          </button>
        </div>

        {loadingData && (
          <p className="text-sm font-bold text-[#9B51E0]">Memuat data...</p>
        )}

        {/* TAB 1: PESANAN */}
        {activeTab === "orders" && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="plapops-card p-8 text-center font-bold text-[#230B59]">
                Belum ada pesanan masuk.
              </div>
            ) : (
              orders.map((order) => (
                <div key={order.id} className="plapops-card p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-100 pb-2">
                    <div>
                      <span className="font-black text-[#230B59] text-base">
                        {order.orderCode}
                      </span>
                      <span className="text-xs text-gray-500 ml-2">
                        {new Date(order.createdAt).toLocaleString("id-ID")}
                      </span>
                    </div>
                    <span
                      className={`text-[11px] font-black px-2.5 py-0.5 rounded-full border ${
                        STATUS_BADGE[order.status]
                      }`}
                    >
                      {order.status.replace(/_/g, " ")}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="font-bold text-[#230B59]">
                        {order.buyerName} ({order.buyerWhatsapp})
                      </p>
                      <p className="text-xs text-[#3B3355] mt-0.5">
                        {order.shippingAddress}
                      </p>
                      <p className="text-xs font-bold text-[#9B51E0] mt-1">
                        Kurir: {order.courier}
                      </p>
                    </div>

                    <div className="bg-[#F8F7FC] rounded-xl p-2.5 border border-purple-200 text-xs space-y-1">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between">
                          <span>
                            {item.name} ({item.variant}) x{item.qty}
                          </span>
                          <span className="font-bold">
                            {formatRupiah(item.unitPrice * item.qty)}
                          </span>
                        </div>
                      ))}
                      <div className="border-t border-purple-200 pt-1 flex justify-between font-black text-[#FF2E88] text-sm">
                        <span>Total (+ kode {order.uniqueCode})</span>
                        <span>{formatRupiah(order.totalAmount)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-purple-100">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={order.status}
                        onChange={(e) =>
                          order.id &&
                          handleUpdateOrderStatus(
                            order.id,
                            e.target.value as OrderStatus
                          )
                        }
                        className="border-2 border-[#230B59] rounded-lg px-2 py-1 text-xs font-bold bg-white"
                      >
                        {STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st.replace(/_/g, " ")}
                          </option>
                        ))}
                      </select>

                      {order.paymentProofUrl && (
                        <a
                          href={order.paymentProofUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-bold bg-[#9B51E0] text-white px-2.5 py-1 rounded-lg flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" /> Cek Bukti
                        </a>
                      )}
                    </div>

                    {/* Input Resi */}
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Input No. Resi"
                        value={(order.id && trackingDraft[order.id]) || ""}
                        onChange={(e) =>
                          order.id &&
                          setTrackingDraft((prev) => ({
                            ...prev,
                            [order.id as string]: e.target.value,
                          }))
                        }
                        className="border-2 border-[#230B59] rounded-lg px-2.5 py-1 text-xs w-40"
                      />
                      <button
                        onClick={() => order.id && handleSaveTracking(order.id)}
                        className="bg-[#230B59] text-[#FFD600] text-xs font-bold px-3 py-1.5 rounded-lg"
                      >
                        Simpan Resi
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 2: PRODUK */}
        {activeTab === "products" && (
          <div className="space-y-6">
            <form
              onSubmit={handleSaveProduct}
              className="plapops-card p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-black text-[#230B59]">
                  {editingId ? "Edit Produk" : "Tambah Produk Baru"}
                </h2>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetProductForm}
                    className="text-xs font-bold text-[#FF2E88] underline"
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Nama Produk *
                  </label>
                  <input
                    required
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="Gantungan Kunci Kliker"
                    className="w-full border-2 border-[#230B59] rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Kategori
                    </label>
                    <input
                      value={pCategory}
                      onChange={(e) => setPCategory(e.target.value)}
                      className="w-full border-2 border-[#230B59] rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Material
                    </label>
                    <input
                      value={pMaterial}
                      onChange={(e) => setPMaterial(e.target.value)}
                      className="w-full border-2 border-[#230B59] rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Harga Normal *
                  </label>
                  <input
                    required
                    type="number"
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    className="w-full border-2 border-[#230B59] rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Harga Diskon (opsional)
                  </label>
                  <input
                    type="number"
                    value={pDiscountPrice}
                    onChange={(e) => setPDiscountPrice(e.target.value)}
                    className="w-full border-2 border-[#230B59] rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Varian (pisah koma)
                  </label>
                  <input
                    value={pVariants}
                    onChange={(e) => setPVariants(e.target.value)}
                    className="w-full border-2 border-[#230B59] rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Hari PO (jika PO)
                  </label>
                  <input
                    type="number"
                    value={pPoDays}
                    onChange={(e) => setPPoDays(e.target.value)}
                    disabled={!pIsPreOrder}
                    className="w-full border-2 border-[#230B59] rounded-xl px-3 py-2 text-sm disabled:opacity-40"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  Deskripsi (ukuran cm/mm, berat gram, dll.)
                </label>
                <textarea
                  rows={3}
                  value={pDescription}
                  onChange={(e) => setPDescription(e.target.value)}
                  className="w-full border-2 border-[#230B59] rounded-xl px-3 py-2 text-sm"
                />
              </div>

              {/* Upload Foto Produk ke Google Drive */}
              <div>
                <label className="block text-xs font-bold mb-1">
                  Foto Produk (Upload ke Google Drive)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="plapops-btn cursor-pointer bg-purple-50 text-[#230B59] text-xs font-bold px-3 py-2 flex items-center gap-1.5">
                    <Upload className="w-4 h-4" />
                    {uploadingImg ? "Mengunggah..." : "Tambah Foto"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadProductImage}
                      className="hidden"
                      disabled={uploadingImg}
                    />
                  </label>

                  {pImages.map((img, i) => (
                    <div key={i} className="relative w-14 h-14">
                      <img
                        src={img}
                        alt=""
                        className="w-full h-full object-cover rounded-lg border-2 border-[#230B59]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setPImages((prev) => prev.filter((_, idx) => idx !== i))
                        }
                        className="absolute -top-1.5 -right-1.5 bg-[#FF2E88] text-white rounded-full w-5 h-5 text-[10px] font-black"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs font-bold">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pIsPreOrder}
                    onChange={(e) => setPIsPreOrder(e.target.checked)}
                  />
                  Pre-Order (PO)
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pIsActive}
                    onChange={(e) => setPIsActive(e.target.checked)}
                  />
                  Tampilkan di Etalase
                </label>
              </div>

              <button
                type="submit"
                disabled={savingProduct}
                className="plapops-btn bg-[#FFD600] text-[#230B59] font-black px-5 py-2.5 text-sm flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                {savingProduct
                  ? "Menyimpan..."
                  : editingId
                  ? "Update Produk"
                  : "Simpan Produk"}
              </button>
            </form>

            {/* Daftar Produk */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="plapops-card p-3 flex items-center gap-3"
                >
                  {p.images?.[0] && (
                    <img
                      src={p.images[0]}
                      alt=""
                      className="w-16 h-16 object-cover rounded-lg border-2 border-[#230B59] shrink-0"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-[#230B59] truncate">
                      {p.name}
                    </p>
                    <p className="text-xs text-[#FF2E88] font-black">
                      {p.discountPrice
                        ? formatRupiah(p.discountPrice)
                        : formatRupiah(p.price)}
                    </p>
                    <p className="text-[11px] text-gray-500">
                      {p.isPreOrder ? `PO ${p.poDays} hr` : "Ready"} •{" "}
                      {p.isActive ? "Aktif" : "Disembunyikan"}
                    </p>
                  </div>
                  <div className="flex flex-col gap-1">
                    <button
                      onClick={() => handleEditProduct(p)}
                      className="p-1.5 bg-purple-100 text-[#230B59] rounded-lg"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteProduct(p.id)}
                      className="p-1.5 bg-pink-100 text-[#FF2E88] rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: PENGATURAN TOKO */}
        {activeTab === "settings" && (
          <form
            onSubmit={handleSaveConfig}
            className="plapops-card p-5 max-w-lg space-y-4"
          >
            <h2 className="font-black text-[#230B59]">
              Pengaturan Pembayaran & WhatsApp
            </h2>

            <div>
              <label className="block text-xs font-bold mb-1">
                Nomor WhatsApp Admin (format 628...)
              </label>
              <input
                required
                value={config.whatsappNumber}
                onChange={(e) =>
                  setConfig({ ...config, whatsappNumber: e.target.value })
                }
                placeholder="6281234567890"
                className="w-full border-2 border-[#230B59] rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Nama Bank</label>
              <input
                required
                value={config.bankName}
                onChange={(e) =>
                  setConfig({ ...config, bankName: e.target.value })
                }
                placeholder="BCA / BRI / SeaBank"
                className="w-full border-2 border-[#230B59] rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">
                Nomor Rekening
              </label>
              <input
                required
                value={config.bankAccountNumber}
                onChange={(e) =>
                  setConfig({ ...config, bankAccountNumber: e.target.value })
                }
                className="w-full border-2 border-[#230B59] rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">
                Atas Nama Rekening
              </label>
              <input
                required
                value={config.bankAccountHolder}
                onChange={(e) =>
                  setConfig({ ...config, bankAccountHolder: e.target.value })
                }
                className="w-full border-2 border-[#230B59] rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-2">
                Gambar QRIS (Upload langsung ke Google Drive)
              </label>

              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                <label className="plapops-btn cursor-pointer bg-purple-50 text-[#230B59] text-xs font-bold px-3.5 py-2 flex items-center gap-2">
                  <Upload className="w-4 h-4" />
                  {uploadingQris ? "Mengunggah QRIS..." : "Pilih & Upload QRIS"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadQris}
                    className="hidden"
                    disabled={uploadingQris}
                  />
                </label>

                {config.qrisImageUrl && (
                  <span className="text-[11px] font-bold text-green-700">
                    ✓ Gambar QRIS siap disimpan
                  </span>
                )}
              </div>

              {/* Preview QRIS */}
              {config.qrisImageUrl && (
                <div className="mt-3 flex items-start gap-3">
                  <img
                    src={config.qrisImageUrl}
                    alt="Preview QRIS"
                    className="w-36 h-36 object-contain border-2 border-[#230B59] rounded-xl bg-white p-1"
                  />
                  <button
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, qrisImageUrl: "" }))}
                    className="text-xs font-bold text-[#FF2E88] underline"
                  >
                    Hapus
                  </button>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={savingConfig}
              className="plapops-btn bg-[#FFD600] text-[#230B59] font-black px-5 py-2.5 text-sm flex items-center gap-2"
            >
              {configSaved ? (
                <>
                  <Check className="w-4 h-4" /> Tersimpan!
                </>
              ) : savingConfig ? (
                "Menyimpan..."
              ) : (
                "Simpan Pengaturan"
              )}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}