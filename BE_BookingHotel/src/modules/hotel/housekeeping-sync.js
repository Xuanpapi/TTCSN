/**
 * Đồng bộ trạng thái phòng (hotel_rooms.status) với công việc dọn phòng (hotel_housekeeping_tasks).
 * Mọi hàm nhận `client` để chạy chung transaction với thao tác đổi trạng thái phòng.
 */

const ACTIVE_TASK = "status NOT IN ('ready','cancelled')";

/**
 * Cập nhật/tạo/huỷ task dọn phòng theo trạng thái phòng mới.
 *   dirty / cleaning   -> task đang mở chuyển sang cùng trạng thái; chưa có thì tạo mới
 *   maintenance        -> huỷ toàn bộ task đang mở
 *   available / ready  -> đóng toàn bộ task đang mở thành 'ready'
 */
async function syncTaskWithRoomStatus(client, roomId, roomStatus, options = {}) {
  if (roomStatus === 'dirty' || roomStatus === 'cleaning') {
    const active = await client.query(
      `SELECT id FROM hotel_housekeeping_tasks WHERE room_id=$1 AND ${ACTIVE_TASK} ORDER BY id DESC LIMIT 1`,
      [roomId],
    );
    if (active.rows[0]) {
      await client.query('UPDATE hotel_housekeeping_tasks SET status=$1, updated_at=NOW() WHERE id=$2', [roomStatus, active.rows[0].id]);
    } else {
      await client.query(
        'INSERT INTO hotel_housekeeping_tasks (room_id, booking_id, task_type, priority, status) VALUES ($1, $2, $3, $4, $5)',
        [roomId, options.bookingId || null, options.taskType || 'manual_cleaning', options.priority || 'normal', roomStatus],
      );
    }
    return;
  }
  if (roomStatus === 'maintenance') {
    await client.query(
      `UPDATE hotel_housekeeping_tasks SET status='cancelled', updated_at=NOW() WHERE room_id=$1 AND ${ACTIVE_TASK}`,
      [roomId],
    );
    return;
  }
  if (roomStatus === 'available' || roomStatus === 'ready') {
    await client.query(
      `UPDATE hotel_housekeeping_tasks SET status='ready', updated_at=NOW() WHERE room_id=$1 AND ${ACTIVE_TASK}`,
      [roomId],
    );
  }
}

/** Đối soát dữ liệu cũ khi khởi động server (idempotent). */
async function reconcileHousekeeping(client) {
  // 1. Huỷ task của phòng đang bảo trì, đóng task của phòng đã sẵn sàng/trống.
  await client.query(`UPDATE hotel_housekeeping_tasks h SET status='cancelled', updated_at=NOW()
    FROM hotel_rooms r WHERE h.room_id=r.id AND h.${ACTIVE_TASK} AND r.status='maintenance'`);
  await client.query(`UPDATE hotel_housekeeping_tasks h SET status='ready', updated_at=NOW()
    FROM hotel_rooms r WHERE h.room_id=r.id AND h.${ACTIVE_TASK} AND r.status IN ('available','ready')`);
  // 2. Đồng bộ task đang mở của phòng chờ dọn / đang dọn theo trạng thái phòng.
  await client.query(`UPDATE hotel_housekeeping_tasks h SET status=r.status, updated_at=NOW()
    FROM hotel_rooms r WHERE h.room_id=r.id AND h.${ACTIVE_TASK} AND r.status IN ('dirty','cleaning') AND h.status<>r.status`);
  // 3. Tạo bù task cho phòng chờ dọn / đang dọn nhưng chưa có task đang mở.
  await client.query(`INSERT INTO hotel_housekeeping_tasks (room_id, booking_id, task_type, priority, status)
    SELECT r.id, NULL, 'manual_cleaning', 'normal', r.status FROM hotel_rooms r
    WHERE r.is_active=TRUE AND r.status IN ('dirty','cleaning')
      AND NOT EXISTS (SELECT 1 FROM hotel_housekeeping_tasks h WHERE h.room_id=r.id AND h.status NOT IN ('ready','cancelled'))`);
}

module.exports = { syncTaskWithRoomStatus, reconcileHousekeeping };
