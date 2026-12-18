/**
 * Chuẩn hóa thời gian API về giờ Việt Nam (UTC+7).
 * Việt Nam không có DST nên cộng cố định 7 giờ là chính xác quanh năm.
 */

const VN_TIMEZONE = 'Asia/Ho_Chi_Minh';
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const ISO_WITH_TIMEZONE_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i;

const toVietnamISO = (value) => {
  if (!(value instanceof Date)) return null;
  if (Number.isNaN(value.getTime())) return null;
  return new Date(value.getTime() + VN_OFFSET_MS).toISOString().replace('Z', '+07:00');
};

const serializeVietnamTime = (value) => {
  if (value instanceof Date) return toVietnamISO(value) || value;
  if (typeof value === 'string' && ISO_WITH_TIMEZONE_PATTERN.test(value.trim())) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return toVietnamISO(date);
  }
  if (Array.isArray(value)) return value.map(serializeVietnamTime);
  if (value && typeof value === 'object') {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return value;
    const result = {};
    for (const [key, item] of Object.entries(value)) result[key] = serializeVietnamTime(item);
    return result;
  }
  return value;
};

module.exports = { VN_TIMEZONE, toVietnamISO, serializeVietnamTime };
