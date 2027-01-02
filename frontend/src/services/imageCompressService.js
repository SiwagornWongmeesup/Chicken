const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const DEFAULT_MAX_INPUT_BYTES = 10 * 1024 * 1024; // 10 MB raw camera photo

function readFileRawDataUrl(file, label) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error(`ไม่สามารถอ่านไฟล์รูป${label}ได้ กรุณาลองใหม่`));
      }
    };
    reader.onerror = () => {
      reject(new Error(`ไม่สามารถอ่านไฟล์รูป${label}ได้ กรุณาลองใหม่`));
    };
    reader.readAsDataURL(file);
  });
}

function loadImageFromFile(file, label) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`ไม่สามารถอ่านไฟล์รูป${label}ได้ กรุณาลองเลือกรูปใหม่`));
    };
    img.src = objectUrl;
  });
}

/**
 * Resizes and compresses an image file in the browser via <canvas> before uploading.
 * Keeps uploads fast (~150-350 KB), saves Supabase Storage quota, and stays safely
 * under Vercel Serverless's 4.5 MB request body limit.
 */
export async function compressImageFileToDataUrl(
  file,
  {
    maxWidth = 1400,
    maxHeight = 1400,
    quality = 0.82,
    maxInputBytes = DEFAULT_MAX_INPUT_BYTES,
    label = "ภาพ",
  } = {}
) {
  if (!file) {
    throw new Error(`กรุณาเลือกไฟล์รูป${label}`);
  }

  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error("รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WEBP เท่านั้น");
  }

  if (file.size > maxInputBytes) {
    const maxMb = Math.round(maxInputBytes / (1024 * 1024));
    throw new Error(`ขนาดไฟล์รูป${label}ต้องไม่เกิน ${maxMb} MB`);
  }

  if (typeof window === "undefined" || typeof document === "undefined") {
    return readFileRawDataUrl(file, label);
  }

  const img = await loadImageFromFile(file, label);
  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;

  if (!srcWidth || !srcHeight) {
    return readFileRawDataUrl(file, label);
  }

  const scale = Math.min(1, maxWidth / srcWidth, maxHeight / srcHeight);
  const targetWidth = Math.max(1, Math.round(srcWidth * scale));
  const targetHeight = Math.max(1, Math.round(srcHeight * scale));

  // If the image is already small (< 300 KB) and fits within bounds, keep original
  if (scale === 1 && file.size <= 300 * 1024) {
    return readFileRawDataUrl(file, label);
  }

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return readFileRawDataUrl(file, label);
  }

  // Fill white backdrop so transparent PNGs don't turn black if exported as JPEG
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  let dataUrl = canvas.toDataURL("image/webp", quality);
  if (!dataUrl.startsWith("data:image/webp")) {
    dataUrl = canvas.toDataURL("image/jpeg", quality);
  }

  return dataUrl;
}
