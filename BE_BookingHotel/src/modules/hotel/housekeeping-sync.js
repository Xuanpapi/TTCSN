/**
 * Đồng bộ trạng thái phòng (hotel_rooms.status) với công việc dọn phòng (hotel_housekeeping_tasks).
 * Mọi hàm nhận `client` để chạy chung transaction với thao tác đổi trạng thái phòng.
 *
 * Quy ước: chỉ phòng dirty / cleaning / maintenance mới có dòng trong bảng dọn phòng.
 * Phòng available / ready được đóng task thành 'ready' (ẩn khỏi danh sách nhưng vẫn giữ lịch sử).
 */

const OPEN_TASK = "status NOT IN ('ready','cancelled')";

/** Giữ lại task mới nhất của phòng, huỷ các task đang mở trùng cũ hơn. */
async function collapseOpenTasks(client, roomId, keepId) {
  await client.query(
    `UPDATE hotel_housekeeping_tasks SET status='cancelled', updated_at=NOW()
     WHERE room_id=$1 AND ${OPEN_TASK} AND id<>$2`,
    [roomId, keepId],
  );
}

/**
 * Cập nhật/tạo/huỷ task dọn phòng theo trạng thái phòng mới.
 *   dirty / cleaning   -> task đang mở chuyển sang cùng trạng thái; chưa có thì tạo mới
 *   maintenance        -> task đang mở chuyển sang 'maintenance'; chưa có thì tạo mới
 *   available / ready  -> đóng toàn bộ task đang mở thành 'ready'
 */
async function syncTaskWithRoomStatus(client, roomId, roomStatus, options = {}) {
  if (roomStatus === 'dirty' || roomStatus === 'cleaning' || roomStatus === 'maintenance') {
    const active = await client.query(
      `SELECT id FROM hotel_housekeeping_tasks WHERE room_id=$1 AND ${OPEN_TASK} ORDER BY id DESC LIMIT 1`,
      [roomId],
    );
    if (active.rows[0]) {
      await client.query('UPDATE hotel_housekeeping_tasks SET status=$1, updated_at=NOW() WHERE id=$2', [roomStatus, active.rows[0].id]);
      await collapseOpenTasks(client, roomId, active.rows[0].id);
    } else {
      await client.query(
        'INSERT INTO hotel_housekeeping_tasks (room_id, booking_id, task_type, priority, status) VALUES ($1, $2, $3, $4, $5)',
        [roomId, options.bookingId || null, options.taskType || (roomStatus === 'maintenance' ? 'maintenance' : 'manual_cleaning'), options.priority || 'normal', roomStatus],
      );
    }
    return;
  }
  if (roomStatus === 'available' || roomStatus === 'ready') {
    await client.query(
      `UPDATE hotel_housekeeping_tasks SET status='ready', updated_at=NOW() WHERE room_id=$1 AND ${OPEN_TASK}`,
      [roomId],
    );
  }
}

/** Đối soát dữ liệu cũ khi khởi động server (idempotent). */
async function reconcileHousekeeping(client) {
  // 1. Huỷ task đang mở trùng, chỉ giữ task mới nhất của mỗi phòng.
  await client.query(`UPDATE hotel_housekeeping_tasks h SET status='cancelled', updated_at=NOW()
    WHERE h.status NOT IN ('ready','cancelled')
      AND EXISTS (SELECT 1 FROM hotel_housekeeping_tasks newer
        WHERE newer.room_id=h.room_id AND newer.status NOT IN ('ready','cancelled') AND newer.id>h.id)`);
  // 2. Đóng task của phòng đã sẵn sàng/trống.
  await client.query(`UPDATE hotel_housekeeping_tasks h SET status='ready', updated_at=NOW()
    FROM hotel_rooms r WHERE h.room_id=r.id AND h.${OPEN_TASK} AND r.status IN ('available','ready')`);
  // 3. Phòng bảo trì: task đang mở chuyển sang maintenance.
  await client.query(`UPDATE hotel_housekeeping_tasks h SET status='maintenance', updated_at=NOW()
    FROM hotel_rooms r WHERE h.room_id=r.id AND h.${OPEN_TASK} AND r.status='maintenance'`);
  // 4. Đồng bộ task đang mở của phòng chờ dọn / đang dọn theo trạng thái phòng.
  await client.query(`UPDATE hotel_housekeeping_tasks h SET status=r.status, updated_at=NOW()
    FROM hotel_rooms r WHERE h.room_id=r.id AND h.${OPEN_TASK} AND r.status IN ('dirty','cleaning') AND h.status<>r.status`);
  // 5. Tạo bù task cho phòng dirty / cleaning / maintenance chưa có task đang mở.
  await client.query(`INSERT INTO hotel_housekeeping_tasks (room_id, booking_id, task_type, priority, status)
    SELECT r.id, NULL, CASE WHEN r.status='maintenance' THEN 'maintenance' ELSE 'manual_cleaning' END, 'normal', r.status
    FROM hotel_rooms r
    WHERE r.is_active=TRUE AND r.status IN ('dirty','cleaning','maintenance')
      AND NOT EXISTS (SELECT 1 FROM hotel_housekeeping_tasks h WHERE h.room_id=r.id AND h.status NOT IN ('ready','cancelled'))`);
}

module.exports = { syncTaskWithRoomStatus, reconcileHousekeeping };
