const express = require('express');
const asyncHandler = require('../../core/utils/async-handler');
const ApiResponse = require('../../core/utils/response');
const ApiError = require('../../core/errors/api-error');
const { authenticate, optionalAuthenticate, authorize } = require('../../core/middlewares/auth');
const validate = require('../../core/middlewares/validate');
const { searchSchema, quoteSchema, bookingSchema, bookingLookupSchema, anonymousCancelSchema, statusSchema, reviewSchema, roomStatusSchema } = require('./hotel.validation');
const { holdSchema } = require('./hold.validation');
const hotel = require('./hotel.service');
const holds = require('./hold.service');
const payments = require('./payment.service');
const email = require('./email.service');
const { paymentCreateSchema } = require('./payment.validation');
const operations = require('./operations.service');
const { checkInSchema, serviceSchema, checkoutSchema, settlementSchema, taskStatusSchema } = require('./operations.validation');
const management = require('./management.service');
const { roomTypeSchema, roomTypeUpdateSchema, roomSchema, roomUpdateSchema, rateSchema, rateRangeSchema, serviceCreateSchema, couponSchema } = require('./management.validation');
const { userUpdateSchema } = require('./user-management.validation');
const { uploadRoomImage } = require('../../core/middlewares/upload');
const createRateLimiter = require('../../core/middlewares/rate-limiter');

const router = express.Router();
const staff = authorize('admin', 'manager', 'receptionist', 'housekeeping');
const frontDesk = authorize('admin', 'manager', 'receptionist');
const managers = authorize('admin', 'manager');
const roomOperations = authorize('admin', 'manager', 'housekeeping');
const bookingLookupLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Bạn đã tra cứu quá nhiều lần. Vui lòng thử lại sau 15 phút',
  keyGenerator: (req) => req.ip || req.socket.remoteAddress || 'unknown-ip',
});

router.get('/room-types', validate(searchSchema, 'query'), asyncHandler(async (req, res) => ApiResponse.success(res, await hotel.getRoomTypes(req.validatedQuery || req.query))));
router.get('/room-types/:id', asyncHandler(async (req, res) => ApiResponse.success(res, await hotel.getRoomType(req.params.id, req.query))));
router.get('/reviews', asyncHandler(async (req, res) => ApiResponse.success(res, await hotel.getReviews(req.query.roomTypeId))));
router.post('/bookings/quote', optionalAuthenticate, validate(quoteSchema), asyncHandler(async (req, res) => ApiResponse.success(res, await hotel.getBookingQuote(req.body, req.user))));
router.post('/bookings/lookup', bookingLookupLimiter, validate(bookingLookupSchema), asyncHandler(async (req, res) => ApiResponse.success(res, await hotel.lookupBooking(req.body.bookingCode, req.body.guestPhone))));
router.post('/bookings/lookup/:code/cancel', bookingLookupLimiter, validate(anonymousCancelSchema), asyncHandler(async (req, res) => ApiResponse.success(res, await hotel.cancelBookingByCode(req.params.code, req.body.guestPhone), 'Booking cancelled')));
router.post('/holds', optionalAuthenticate, validate(holdSchema), asyncHandler(async (req, res) => ApiResponse.created(res, await holds.createHold(req.body, req.user), 'Room hold created')));
router.get('/holds/:token', asyncHandler(async (req, res) => ApiResponse.success(res, await holds.getHold(req.params.token))));
router.delete('/holds/:token', optionalAuthenticate, asyncHandler(async (req, res) => ApiResponse.success(res, await holds.cancelHold(req.params.token, req.user), 'Room hold cancelled')));
router.post('/bookings', optionalAuthenticate, validate(bookingSchema), asyncHandler(async (req, res) => ApiResponse.created(res, await hotel.createBooking(req.body, req.user), 'Booking created')));
router.get('/frontdesk/lookup', authenticate, frontDesk, asyncHandler(async (req, res) => ApiResponse.success(res, await operations.findBooking(req.query.value))));
router.get('/bookings', authenticate, asyncHandler(async (req, res) => ApiResponse.success(res, await hotel.getBookings(req.user, req.query))));
router.get('/bookings/staff', authenticate, authorize('admin', 'manager', 'receptionist'), asyncHandler(async (req, res) => ApiResponse.success(res, await hotel.getBookings(req.user, req.query))));
router.get('/bookings/:id', authenticate, asyncHandler(async (req, res) => ApiResponse.success(res, await hotel.getBookingById(req.params.id, req.user))));
router.get('/bookings/:id/qr', authenticate, asyncHandler(async (req, res) => {
  const booking = await hotel.getBookingById(req.params.id, req.user);
  if (!['confirmed', 'checked_in'].includes(booking.status)) {
    throw new ApiError(422, 'CHECK_IN_QR_UNAVAILABLE', 'Mã QR check-in chỉ khả dụng sau khi đơn được xác nhận');
  }
  const qrDataUrl = await email.createCheckInQr(booking.bookingCode);
  return ApiResponse.success(res, { qrDataUrl });
}));
router.patch('/bookings/:id/cancel', authenticate, asyncHandler(async (req, res) => ApiResponse.success(res, await hotel.cancelBooking(req.params.id, req.user), 'Booking cancelled')));
router.post('/bookings/:id/confirmation-email', authenticate, asyncHandler(async (req, res) => {
  await hotel.getBookingById(req.params.id, req.user);
  return ApiResponse.success(res, await email.sendBookingConfirmationEmail(req.params.id, { force: true }), 'Confirmation email processed');
}));
router.post('/bookings/:id/check-in', authenticate, frontDesk, validate(checkInSchema), asyncHandler(async (req, res) => ApiResponse.success(res, await operations.checkIn(req.params.id, req.body, req.user), 'Guest checked in')));
router.get('/services/public', asyncHandler(async (req, res) => ApiResponse.success(res, await operations.getServices())));
router.get('/services', authenticate, staff, asyncHandler(async (req, res) => ApiResponse.success(res, await operations.getServices())));
router.get('/bookings/:id/services', authenticate, frontDesk, asyncHandler(async (req, res) => ApiResponse.success(res, await operations.getBookingServices(req.params.id))));
router.post('/bookings/:id/services', authenticate, frontDesk, validate(serviceSchema), asyncHandler(async (req, res) => ApiResponse.created(res, await operations.addService(req.params.id, req.body, req.user), 'Service added')));
router.post('/bookings/:id/check-out', authenticate, frontDesk, validate(checkoutSchema), asyncHandler(async (req, res) => ApiResponse.success(res, await operations.checkout(req.params.id, req.body, req.user), 'Guest checked out')));
router.get('/bookings/:id/invoice', authenticate, frontDesk, asyncHandler(async (req, res) => ApiResponse.success(res, await operations.getInvoice(req.params.id))));
router.post('/bookings/:id/invoice/settle', authenticate, frontDesk, validate(settlementSchema), asyncHandler(async (req, res) => ApiResponse.success(res, await operations.settleInvoice(req.params.id, req.body.paymentMethod, req.user), 'Invoice settled')));
router.post('/payments', authenticate, validate(paymentCreateSchema), asyncHandler(async (req, res) => ApiResponse.created(res, await payments.createPayment(req.body, req.user), 'Payment request created')));
router.post('/payments/:id/sandbox-success', authenticate, asyncHandler(async (req, res) => ApiResponse.success(res, await payments.applySandboxResult(req.params.id, 'success', req.user), 'Sandbox payment successful')));
router.post('/payments/:id/sandbox-fail', authenticate, asyncHandler(async (req, res) => ApiResponse.success(res, await payments.applySandboxResult(req.params.id, 'failed', req.user), 'Sandbox payment failed')));
router.get('/payments/:id', authenticate, asyncHandler(async (req, res) => ApiResponse.success(res, await payments.getTransaction(req.params.id, req.user))));
router.patch('/bookings/:id/status', authenticate, authorize('admin', 'manager', 'receptionist'), validate(statusSchema), asyncHandler(async (req, res) => ApiResponse.success(res, await hotel.updateBookingStatus(req.params.id, req.body.status, req.user), 'Booking status updated')));
router.post('/reviews', authenticate, validate(reviewSchema), asyncHandler(async (req, res) => ApiResponse.created(res, await hotel.createReview(req.body, req.user), 'Review created')));
router.get('/rooms', authenticate, staff, asyncHandler(async (req, res) => ApiResponse.success(res, await hotel.getRooms())));
router.patch('/rooms/:id/status', authenticate, roomOperations, validate(roomStatusSchema), asyncHandler(async (req, res) => ApiResponse.success(res, await hotel.updateRoomStatus(req.params.id, req.body.status), 'Room status updated')));
router.get('/dashboard', authenticate, frontDesk, asyncHandler(async (req, res) => ApiResponse.success(res, await hotel.getDashboard())));
router.get('/analytics', authenticate, frontDesk, asyncHandler(async (req, res) => ApiResponse.success(res, await management.analytics())));
router.get('/audit-logs', authenticate, managers, asyncHandler(async (req, res) => ApiResponse.success(res, await management.auditLogs(req.query.limit))));
router.get('/management/users', authenticate, authorize('admin'), asyncHandler(async (req, res) => ApiResponse.success(res, await management.users())));
router.patch('/management/users/:id', authenticate, authorize('admin'), validate(userUpdateSchema), asyncHandler(async (req, res) => ApiResponse.success(res, await management.updateUser(req.params.id, req.body, req.user))));
router.get('/management/room-types', authenticate, managers, asyncHandler(async (req, res) => ApiResponse.success(res, await management.roomTypes())));
router.post('/management/room-types', authenticate, managers, validate(roomTypeSchema), asyncHandler(async (req, res) => ApiResponse.created(res, await management.createRoomType(req.body, req.user))));
router.patch('/management/room-types/:id', authenticate, managers, validate(roomTypeUpdateSchema), asyncHandler(async (req, res) => ApiResponse.success(res, await management.updateRoomType(req.params.id, req.body, req.user))));
router.delete('/management/room-types/:id', authenticate, managers, asyncHandler(async (req, res) => ApiResponse.success(res, await management.deleteRoomType(req.params.id, req.user), 'Đã ẩn loại phòng')));
router.post('/management/uploads/room-image', authenticate, managers, uploadRoomImage, asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'FILE_REQUIRED', 'Vui lòng chọn ảnh để tải lên');
  return ApiResponse.created(res, { url: `/uploads/rooms/${req.file.filename}` }, 'Tải ảnh lên thành công');
}));
router.get('/management/rooms', authenticate, managers, asyncHandler(async (req, res) => ApiResponse.success(res, await management.rooms())));
router.post('/management/rooms', authenticate, managers, validate(roomSchema), asyncHandler(async (req, res) => ApiResponse.created(res, await management.createRoom(req.body, req.user))));
router.patch('/management/rooms/:id', authenticate, managers, validate(roomUpdateSchema), asyncHandler(async (req, res) => ApiResponse.success(res, await management.updateRoom(req.params.id, req.body, req.user))));
router.delete('/management/rooms/:id', authenticate, managers, asyncHandler(async (req, res) => ApiResponse.success(res, await management.deleteRoom(req.params.id, req.user), 'Đã ẩn phòng')));
router.get('/management/rates', authenticate, managers, asyncHandler(async (req, res) => ApiResponse.success(res, await management.listRates(req.query.roomTypeId))));
router.post('/management/rates', authenticate, managers, validate(rateSchema), asyncHandler(async (req, res) => ApiResponse.success(res, await management.upsertRate(req.body, req.user))));
router.post('/management/rates/range', authenticate, managers, validate(rateRangeSchema), asyncHandler(async (req, res) => ApiResponse.created(res, await management.upsertRateRange(req.body, req.user), 'Đã áp giá theo khoảng ngày')));
router.get('/management/services', authenticate, managers, asyncHandler(async (req, res) => ApiResponse.success(res, await management.services())));
router.post('/management/services', authenticate, managers, validate(serviceCreateSchema), asyncHandler(async (req, res) => ApiResponse.created(res, await management.createService(req.body, req.user))));
router.get('/management/coupons', authenticate, managers, asyncHandler(async (req, res) => ApiResponse.success(res, await management.coupons())));
router.post('/management/coupons', authenticate, managers, validate(couponSchema), asyncHandler(async (req, res) => ApiResponse.created(res, await management.createCoupon(req.body, req.user))));
router.get('/housekeeping/tasks', authenticate, roomOperations, asyncHandler(async (req, res) => ApiResponse.success(res, await operations.getHousekeepingTasks(req.query.status))));
router.patch('/housekeeping/tasks/:id', authenticate, roomOperations, validate(taskStatusSchema), asyncHandler(async (req, res) => ApiResponse.success(res, await operations.updateHousekeepingTask(req.params.id, req.body.status, req.user), 'Housekeeping task updated')));

module.exports = router;
