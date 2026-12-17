const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const ApiError = require('../errors/api-error');

const UPLOAD_ROOT = process.env.UPLOAD_DIR ? path.resolve(process.env.UPLOAD_DIR) : path.resolve(__dirname, '../../../uploads');
const ROOM_IMAGE_DIR = path.join(UPLOAD_ROOT, 'rooms');

const MIME_EXTENSIONS = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Tạo thư mục lúc upload (không tạo lúc load module) để sai quyền không làm crash server.
    try {
      fs.mkdirSync(ROOM_IMAGE_DIR, { recursive: true });
      return cb(null, ROOM_IMAGE_DIR);
    } catch (error) {
      return cb(new ApiError(500, 'UPLOAD_DIR_UNAVAILABLE', 'Máy chủ chưa cấu hình được thư mục lưu ảnh'));
    }
  },
  filename: (req, file, cb) => cb(null, `${crypto.randomUUID()}${MIME_EXTENSIONS[file.mimetype]}`),
});

const roomImageUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!MIME_EXTENSIONS[file.mimetype]) {
      return cb(new ApiError(400, 'INVALID_IMAGE_TYPE', 'Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP'));
    }
    return cb(null, true);
  },
}).single('file');

/**
 * Wrapper multer để đổi lỗi MulterError sang ApiError có envelope chuẩn.
 */
const uploadRoomImage = (req, res, next) => {
  roomImageUpload(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new ApiError(400, 'IMAGE_TOO_LARGE', 'Ảnh vượt quá dung lượng 5MB'));
      }
      if (err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT') {
        return next(new ApiError(400, 'UPLOAD_ERROR', 'Mỗi lần chỉ được tải lên 1 ảnh ở trường "file"'));
      }
      return next(new ApiError(400, 'UPLOAD_ERROR', 'Không thể tải ảnh lên, vui lòng thử lại'));
    }
    return next(err);
  });
};

module.exports = { UPLOAD_ROOT, ROOM_IMAGE_DIR, uploadRoomImage };
