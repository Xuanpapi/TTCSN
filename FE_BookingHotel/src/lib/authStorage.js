/**
 * Nơi DUY NHẤT đọc/ghi token phiên trên trình duyệt.
 *
 * Phiên được quản lý phía server (bảng user_sessions, idle 30 phút / tối đa 8 giờ).
 * Trình duyệt chỉ giữ token trong sessionStorage:
 *   - F5 / điều hướng trong tab vẫn còn phiên
 *   - đóng tab / trình duyệt là mất token, sang ngày mới phải đăng nhập lại
 *
 * Không lưu thông tin user/role ở đây — role luôn lấy lại từ server qua GET /auth/me.
 */
const SESSION_KEY = 'aurora_hotel.session.v1';
const LEGACY_KEYS = ['token', 'user'];

const stores = () => [globalThis.sessionStorage, globalThis.localStorage].filter(Boolean);

const safe = (fn, fallback = null) => {
  try { return fn(); } catch { return fallback; }
};

export const authStorage = {
  getSession: () => safe(() => {
    const raw = globalThis.sessionStorage?.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.token !== 'string' || !parsed.token) return null;
    return parsed;
  }),

  getToken: () => authStorage.getSession()?.token ?? null,

  save: ({ token, expiresAt }) => {
    authStorage.clear();
    safe(() => globalThis.sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token, expiresAt: expiresAt || null })));
  },

  clear: () => stores().forEach((store) => safe(() => {
    store.removeItem(SESSION_KEY);
    LEGACY_KEYS.forEach((key) => store.removeItem(key));
  })),
};
