/**
 * Nghiệp vụ coupon dùng chung giữa các luồng booking / payment / hold.
 * Khi booking bị hủy hoặc hết hạn, phải trả lại lượt dùng coupon
 * để used_count và usage_per_user không bị trừ vĩnh viễn.
 */

const { pool } = require('../../core/config/database');

/**
 * Hoàn lại lượt dùng coupon của một booking.
 * Chỉ xóa usage + giảm used_count nếu booking thực sự đã dùng coupon.
 *
 * @param {import('pg').Pool | import('pg').PoolClient} client - client đang nằm trong transaction
 * @param {number|string} bookingId
 */
async function releaseCouponUsage(client = pool, bookingId) {
  const booking = (await client.query('SELECT coupon_id FROM hotel_bookings WHERE id=$1', [bookingId])).rows[0];
  if (!booking?.coupon_id) return;
  const removed = await client.query('DELETE FROM hotel_coupon_usages WHERE booking_id=$1', [bookingId]);
  if (removed.rowCount) {
    await client.query('UPDATE hotel_coupons SET used_count=GREATEST(used_count-1,0) WHERE id=$1', [booking.coupon_id]);
  }
}

module.exports = { releaseCouponUsage };
