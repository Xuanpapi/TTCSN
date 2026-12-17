/**
 * Quản lý cấu hình toàn hệ thống từ biến môi trường.
 * Đảm bảo single source of truth cho configuration.
 */

const dotenv = require('dotenv');

// Nạp cấu hình từ .env
dotenv.config();

const config = {
  env: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isDevelopment: process.env.NODE_ENV !== 'production',
  port: parseInt(process.env.PORT, 10) || 5000,

  database: {
    host: process.env.PGHOST || 'localhost',
    port: parseInt(process.env.PGPORT, 10) || 5432,
    name: process.env.PGDATABASE || 'hotel_booking_db',
    user: process.env.PGUSER || 'postgres',
    password: process.env.PGPASSWORD || '',
    max: parseInt(process.env.PGPOOL_MAX, 10) || 5,
    idleTimeoutMillis: parseInt(process.env.PG_IDLE_TIMEOUT, 10) || 10000,
  },

  auth: {
    // Phiên lưu ở bảng user_sessions: idle timeout + thời hạn tối đa từ lúc đăng nhập.
    sessionIdleMinutes: parseInt(process.env.SESSION_IDLE_MINUTES, 10) || 30,
    sessionAbsoluteHours: parseInt(process.env.SESSION_ABSOLUTE_HOURS, 10) || 8,
    bcryptSaltRounds: parseInt(process.env.BCRYPT_SALT_ROUNDS, 10) || 10,
  },

  cors: {
    origin: process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim())
      : ['http://localhost:5173'],
  },

  payment: {
    vnpay: {
      tmnCode: process.env.VNP_TMN_CODE || process.env.VNPAY_CODE || '',
      hashSecret: process.env.VNP_HASH_SECRET || process.env.VNPAY_SECRET || '',
      url: process.env.VNP_URL || process.env.VNPAY_URL || 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
      returnUrl: process.env.VNP_RETURN_URL || 'http://localhost:5173/portal/payment-result',
    },
  },

  mail: {
    host: process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT, 10) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    password: process.env.SMTP_PASSWORD || '',
    from: process.env.MAIL_FROM || process.env.SMTP_USER || 'Aurora Hotel <no-reply@aurora.local>',
  },

  scheduler: {
    enableCron: process.env.ENABLE_CRON === 'true',
    timezone: process.env.TZ || 'Asia/Ho_Chi_Minh',
  },
};

module.exports = config;
