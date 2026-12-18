import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';

dayjs.extend(utc);
dayjs.extend(timezone);

export const VN_TIMEZONE = 'Asia/Ho_Chi_Minh';

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const toVietnamTime = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const date = dayjs(value);
  if (!date.isValid()) return null;
  // Chuỗi chỉ có ngày (check-in/check-out) không có múi giờ, giữ nguyên ngày.
  if (typeof value === 'string' && DATE_ONLY_PATTERN.test(value.trim())) return date;
  return date.tz(VN_TIMEZONE);
};

export const formatCurrency = (value) => (value === null || value === undefined ? '0 đ' : Number(value).toLocaleString('vi-VN') + ' đ');
export const formatDate = (value) => toVietnamTime(value)?.format('DD/MM/YYYY') || '—';
export const formatDateTime = (value) => toVietnamTime(value)?.format('DD/MM/YYYY HH:mm') || '—';
export const formatPercent = (value) => (value === null || value === undefined ? '—' : Number(value).toFixed(2).replace('.', ',') + '%');
