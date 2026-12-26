export interface DriveUploadResult {
  success: boolean;
  fileId?: string;
  url?: string;
  viewUrl?: string;
  error?: string;
}

export async function uploadImageToDrive(
  file: File,
  folderType: "products" | "payment_proofs",
  customFileName?: string
): Promise<DriveUploadResult> {
  const uploadUrl = process.env.NEXT_PUBLIC_DRIVE_UPLOAD_URL;
  if (!uploadUrl) {
    return { success: false, error: "URL upload Google Drive belum diatur di .env.local" };
  }

  // Validasi ukuran maks 2 MB
  if (file.size > 2 * 1024 * 1024) {
    return { success: false, error: "Ukuran gambar maksimal 2 MB" };
  }

  if (!file.type.startsWith("image/")) {
    return { success: false, error: "Hanya file gambar (JPG/PNG/WEBP) yang diizinkan" };
  }

  // Konversi File ke Base64
  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(",")[1];
      resolve(base64);
    };
    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(file);
  });

  const response = await fetch(uploadUrl, {
    method: "POST",
    body: JSON.stringify({
      fileName: customFileName || `${Date.now()}-${file.name}`,
      mimeType: file.type,
      base64Data,
      folderType,
    }),
  });

  const data: DriveUploadResult = await response.json();
  return data;
}