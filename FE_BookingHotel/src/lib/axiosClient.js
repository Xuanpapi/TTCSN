import axios from 'axios';
import { API_BASE_URL } from './env';
import { authStorage } from './authStorage';

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

// Gắn token phiên vào mọi request
axiosClient.interceptors.request.use((config) => {
  const token = authStorage.getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// 401 do phiên hết hạn/bị thu hồi -> báo cho AuthProvider tự xoá phiên và điều hướng về /login.
// Bỏ qua 401 của các API auth (sai mật khẩu, logout…) và không xoá phiên mới nếu request cũ trả muộn.
const AUTH_ENDPOINTS = ['/auth/login', '/auth/register', '/auth/logout'];
axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    const isAuthCall = AUTH_ENDPOINTS.some((path) => url.includes(path));
    if (error.response?.status === 401 && !isAuthCall) {
      const rawHeader = error.config?.headers?.Authorization
        ?? error.config?.headers?.authorization
        ?? error.config?.headers?.get?.('Authorization');
      const sentToken = typeof rawHeader === 'string' ? rawHeader.replace(/^Bearer\s+/i, '') : '';
      const currentToken = authStorage.getToken();
      if (sentToken && currentToken && sentToken === currentToken) {
        authStorage.clear();
        window.dispatchEvent(new CustomEvent('auth:unauthorized', {
          detail: { message: error.response?.data?.message || 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại' },
        }));
      }
    }
    return Promise.reject(error);
  },
);

export default axiosClient;

/**
 * Envelope của backend: { code, message, data }  — xem API.md mục 1.1
 * Lấy thông báo lỗi thân thiện (backend trả message bằng tiếng Việt).
 */
export const getErrorMessage = (error, fallback = 'Có lỗi xảy ra, vui lòng thử lại') => {
  if (error?.code === 'ERR_NETWORK') return 'Không kết nối được máy chủ';
  return error?.response?.data?.message || fallback;
};

/** Mã lỗi ổn định để xử lý theo từng trường hợp, VD: 'BED_NOT_AVAILABLE' */
export const getErrorCode = (error) => error?.response?.data?.code || null;

/** Lỗi theo từng trường để đổ vào Form của antd — API.md mục 1.1 */
export const getFieldErrors = (error) => error?.response?.data?.data?.errors || null;
