import axiosClient from './axiosClient';
import { mockAuth } from '../mocks/mockApi';
import { USE_MOCK } from './env';
export const authApi = {
  login: (data) => USE_MOCK ? mockAuth.login(data) : axiosClient.post('/auth/login', data),
  register: (data) => USE_MOCK ? mockAuth.register(data) : axiosClient.post('/auth/register', data),
  // Nhận token tường minh: phiên phía client đã bị xoá trước khi gọi, nên header
  // không còn tự gắn được từ authStorage nữa.
  logout: (token) => USE_MOCK ? Promise.resolve() : axiosClient.post('/auth/logout', null, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined),
  me: () => USE_MOCK ? mockAuth.me() : axiosClient.get('/auth/me'),
  changePassword: (data) => USE_MOCK ? mockAuth.changePassword(data) : axiosClient.patch('/auth/change-password', data),
};
