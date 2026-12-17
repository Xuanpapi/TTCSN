const ApiError = require('../errors/api-error');
const asyncHandler = require('../utils/async-handler');
const config = require('../config');
const { pool } = require('../config/database');
const { hashSessionToken } = require('../utils/session');

/**
 * Xác thực phiên dựa trên bảng user_sessions.
 * - Token là opaque token, tra theo SHA-256.
 * - Role luôn đọc từ bảng users ở mỗi request (đổi role/khoá tài khoản có hiệu lực ngay).
 * - Mỗi request hợp lệ làm mới idle timeout nhưng không vượt quá absolute_expires_at.
 */
const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) throw new ApiError(401, 'UNAUTHORIZED', 'Bạn chưa đăng nhập');

  const token = header.slice(7).trim();
  if (!token) throw new ApiError(401, 'UNAUTHORIZED', 'Bạn chưa đăng nhập');

  const result = await pool.query(
    `SELECT s.id AS session_id, s.expires_at, s.absolute_expires_at, s.revoked_at, s.revoked_reason,
            u.id, u.email, u.full_name, u.role, u.is_active, u.must_change_password
     FROM user_sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1`,
    [hashSessionToken(token)],
  );
  const row = result.rows[0];
  if (!row) throw new ApiError(401, 'UNAUTHORIZED', 'Phiên đăng nhập không hợp lệ');
  if (row.revoked_at) throw new ApiError(401, 'SESSION_REVOKED', 'Phiên đăng nhập đã bị thu hồi, vui lòng đăng nhập lại');
  if (!row.is_active) throw new ApiError(401, 'ACCOUNT_LOCKED', 'Tài khoản đã bị khóa');

  const now = new Date();
  const absoluteExpiresAt = new Date(row.absolute_expires_at);
  if (new Date(row.expires_at) <= now || absoluteExpiresAt <= now) {
    await pool.query('UPDATE user_sessions SET revoked_at=NOW(), revoked_reason=\'expired\' WHERE id=$1 AND revoked_at IS NULL', [row.session_id]);
    throw new ApiError(401, 'SESSION_EXPIRED', 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
  }

  const idleMs = config.auth.sessionIdleMinutes * 60 * 1000;
  const nextExpiresAt = new Date(Math.min(now.getTime() + idleMs, absoluteExpiresAt.getTime()));
  await pool.query('UPDATE user_sessions SET last_seen_at=NOW(), expires_at=$2 WHERE id=$1', [row.session_id, nextExpiresAt]);

  req.user = { id: String(row.id), email: row.email, fullName: row.full_name, role: row.role, mustChangePassword: Boolean(row.must_change_password) };
  req.session = { id: row.session_id };
  next();
});

const optionalAuthenticate = (req, res, next) => req.headers.authorization ? authenticate(req, res, next) : next();

const authorize = (...roles) => (req, res, next) => {
  if (!req.user) return next(new ApiError(401, 'UNAUTHORIZED', 'Bạn chưa đăng nhập'));
  if (!roles.includes(req.user.role)) return next(new ApiError(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này'));
  next();
};

module.exports = { authenticate, optionalAuthenticate, authorize };
