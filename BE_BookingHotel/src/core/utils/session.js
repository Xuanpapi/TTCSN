/**
 * Tiện ích quản lý phiên đăng nhập phía server.
 * Token là chuỗi ngẫu nhiên (opaque), DB chỉ lưu SHA-256 để lộ DB cũng không lấy được token.
 * Phiên có 2 mốc hết hạn: idle (trượt theo hoạt động) và absolute (tối đa từ lúc đăng nhập).
 */

const crypto = require('crypto');
const config = require('../config');

const generateSessionToken = () => crypto.randomBytes(32).toString('base64url');

const hashSessionToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

/**
 * Tính mốc hết hạn cho một phiên.
 * expires_at = min(now + idle, absolute_expires_at), không bao giờ vượt quá mốc absolute.
 */
const sessionExpiryDates = (now = new Date()) => {
  const idleMs = config.auth.sessionIdleMinutes * 60 * 1000;
  const absoluteMs = config.auth.sessionAbsoluteHours * 60 * 60 * 1000;
  const absoluteExpiresAt = new Date(now.getTime() + absoluteMs);
  const expiresAt = new Date(Math.min(now.getTime() + idleMs, absoluteExpiresAt.getTime()));
  return { expiresAt, absoluteExpiresAt };
};

module.exports = {
  generateSessionToken,
  hashSessionToken,
  sessionExpiryDates,
};
