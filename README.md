# BookingHotel

## Chạy bằng Docker Compose

1. Tạo file biến môi trường từ mẫu:

   ```powershell
   Copy-Item .env.docker.example .env
   ```

2. Đổi `POSTGRES_PASSWORD` và `JWT_SECRET` trong `.env`.

3. Khởi động toàn bộ hệ thống:

   ```powershell
   docker compose up -d --build
   ```

   Frontend được mở tại `http://localhost:8080`. Backend được proxy qua `/api`
   và PostgreSQL được lưu trong volume `postgres_data`.

4. Dừng hệ thống:

   ```powershell
   docker compose down
   ```

   Dữ liệu PostgreSQL vẫn được giữ lại trong volume. Chỉ dùng
   `docker compose down -v` khi muốn xóa dữ liệu database.
