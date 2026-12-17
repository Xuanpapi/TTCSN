import { useEffect, useState, useCallback, useMemo } from 'react';
import { AuthContext } from './AuthContext';
import { authApi } from '../lib/authApi';
import { authStorage } from '../lib/authStorage';

const DEFAULT_EXPIRED_NOTICE = 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại';

/**
 * Chỉ đọc token đã lưu; thời hạn phiên do server quyết định qua /auth/me
 * (idle timeout được gia hạn ở server nên không tự xoá theo expiresAt cũ ở client).
 */
const readStoredToken = () => authStorage.getToken();

/** Bọc quanh toàn bộ ứng dụng ở main.jsx */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [sessionNotice, setSessionNotice] = useState('');

  // Khôi phục phiên từ server: role/lock luôn lấy theo DB, không tin dữ liệu cũ trong trình duyệt.
  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      const token = readStoredToken();
      if (!token) {
        if (!cancelled) setInitializing(false);
        return;
      }
      try {
        const res = await authApi.me();
        if (!cancelled) setUser(res.data.data);
      } catch (err) {
        if (err?.response?.status === 401) {
          authStorage.clear();
          if (!cancelled) setSessionNotice(err.response?.data?.message || DEFAULT_EXPIRED_NOTICE);
        }
      } finally {
        if (!cancelled) setInitializing(false);
      }
    };

    const onUnauthorized = (event) => {
      setUser(null);
      setSessionNotice(event.detail?.message || DEFAULT_EXPIRED_NOTICE);
    };

    boot();
    window.addEventListener('auth:unauthorized', onUnauthorized);
    return () => {
      cancelled = true;
      window.removeEventListener('auth:unauthorized', onUnauthorized);
    };
  }, []);

  /**
   * @returns user vừa đăng nhập — gồm role và mustChangePassword để trang đăng nhập điều hướng
   */
  const login = useCallback(async (email, password) => {
    const res = await authApi.login({ email, password });
    const { token, expiresAt, user: loggedInUser } = res.data.data;
    authStorage.save({ token, expiresAt });
    setUser(loggedInUser);
    setSessionNotice('');
    return loggedInUser;
  }, []);

  const register = useCallback(async (payload) => {
    const res = await authApi.register(payload);
    const { token, expiresAt, user: registeredUser } = res.data.data;
    authStorage.save({ token, expiresAt });
    setUser(registeredUser);
    setSessionNotice('');
    return registeredUser;
  }, []);

  const logout = useCallback(() => {
    // Xoá phiên phía client ngay, không chờ backend; server sẽ thu hồi phiên nếu token còn gửi tới.
    const token = authStorage.getToken();
    authStorage.clear();
    setUser(null);
    setSessionNotice('');
    authApi.logout(token).catch(() => {});
  }, []);

  /** Ghép thêm thông tin vào người dùng hiện tại, VD { mustChangePassword: false } sau khi đổi mật khẩu */
  const updateUser = useCallback((patch) => {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const value = useMemo(
    () => ({ user, isAuthenticated: !!user, initializing, sessionNotice, login, register, logout, updateUser }),
    [user, initializing, sessionNotice, login, register, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
