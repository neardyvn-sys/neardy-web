/**
 * Hiệu ứng Giáng sinh toàn site (logo + tuyết).
 *
 * Tắt nhanh (chọn 1):
 * 1. Đổi `XMAS_DEFAULT` thành `false` rồi rebuild/restart web
 * 2. Hoặc set `NEXT_PUBLIC_XMAS=0` trong .env rồi rebuild
 *
 * Bật: `XMAS_DEFAULT = true` hoặc `NEXT_PUBLIC_XMAS=1`
 */
const XMAS_DEFAULT = true;

export const XMAS_ENABLED =
  process.env.NEXT_PUBLIC_XMAS != null
    ? process.env.NEXT_PUBLIC_XMAS === "1" || process.env.NEXT_PUBLIC_XMAS === "true"
    : XMAS_DEFAULT;
