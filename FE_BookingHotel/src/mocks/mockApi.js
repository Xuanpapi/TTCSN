import { authStorage } from '../lib/authStorage';

const wait = (value) => new Promise((resolve) => setTimeout(() => resolve({ data: { code: 'OK', data: value } }), 180));
const fail = (message) => { const error = new Error(message); error.response = { data: { message } }; throw error; };
const types = [
  { id: 1, code: 'STD', name: 'Standard', description: 'Phòng tiêu chuẩn, tiện nghi cho kỳ nghỉ ngắn ngày.', areaM2: 24, bedType: '1 giường đôi', capacity: 2, basePrice: 850000, weekendPrice: 950000, amenities: ['Wi-Fi', 'Điều hòa', 'TV', 'Bữa sáng'], images: ['/images/room-standard.jpg'], totalRooms: 6 },
  { id: 2, code: 'DLX', name: 'Deluxe', description: 'Phòng rộng với cửa sổ lớn và ban công riêng.', areaM2: 32, bedType: '1 giường king', capacity: 2, basePrice: 1250000, weekendPrice: 1450000, amenities: ['Wi-Fi', 'Điều hòa', 'TV', 'Bữa sáng', 'Ban công'], images: ['/images/room-deluxe.jpg'], totalRooms: 6 },
  { id: 3, code: 'STE', name: 'Suite', description: 'Không gian cao cấp cho gia đình hoặc nhóm bạn.', areaM2: 55, bedType: '1 king + sofa bed', capacity: 4, basePrice: 2200000, weekendPrice: 2500000, amenities: ['Wi-Fi', 'Điều hòa', 'TV', 'Bữa sáng', 'Ban công', 'Phòng khách'], images: ['/images/room-suite.jpg'], totalRooms: 3 },
];
const bookings = [];
const holds = [];
const reviews = [];
const serviceCatalog = [
  { id: 1, name: 'Đón sân bay', description: 'Đưa đón sân bay', unitPrice: 350000 },
  { id: 2, name: 'Giặt ủi', description: 'Dịch vụ giặt ủi', unitPrice: 80000 },
  { id: 3, name: 'Bữa sáng', description: 'Suất ăn sáng', unitPrice: 120000 },
  { id: 4, name: 'Đồ uống minibar', description: 'Đồ uống tại phòng', unitPrice: 50000 },
  { id: 5, name: 'Kê thêm giường phụ', description: 'Giường phụ trong phòng', unitPrice: 300000 },
];
const ACTIVE_BOOKING_STATUSES = ['pending_payment', 'confirmed', 'checked_in'];
let roomIndex = 0;
const rooms = types.flatMap((type) => Array.from({ length: type.totalRooms }, (_, index) => {
  const currentIndex = roomIndex;
  roomIndex += 1;
  return {
    id: `${type.id}-${index}`,
    roomNumber: `${type.id}${String(index + 1).padStart(2, '0')}`,
    floor: type.id,
    status: currentIndex < 2 ? 'occupied' : currentIndex === 2 ? 'cleaning' : 'available',
    roomTypeId: type.id,
    roomTypeName: type.name,
    basePrice: type.basePrice,
  };
}));
const accounts = [
  { id: '1', email: 'admin@hotel.local', password: 'Admin@123', fullName: 'Quản trị Hotel', role: 'admin' },
  { id: '2', email: 'reception@hotel.local', password: 'Staff@123', fullName: 'Lễ tân Hotel', role: 'receptionist' },
  { id: '4', email: 'housekeeping@hotel.local', password: 'Staff@123', fullName: 'Quản lý Buồng phòng', role: 'housekeeping' },
  { id: '3', email: 'customer@hotel.local', password: 'Customer@123', fullName: 'Khách hàng Demo', role: 'customer' },
];
const currentUser = () => {
  const token = authStorage.getToken();
  if (!token?.startsWith('mock-')) return null;
  const account = accounts.find((item) => `mock-${item.id}` === token);
  return account ? { id: account.id, email: account.email, fullName: account.fullName, role: account.role } : null;
};
const overlaps = (item, dates) => item.checkIn < dates.checkOut && item.checkOut > dates.checkIn;
const todayText = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const applyMockCancellation = (booking) => {
  booking.status = 'cancelled';
  if (booking.paymentStatus === 'success') {
    if (todayText() < booking.checkIn) {
      booking.paymentStatus = 'refunded';
      if (booking.payment?.status === 'success') booking.payment.status = 'refunded';
    }
  } else if (booking.paymentStatus === 'pending') {
    booking.paymentStatus = 'cancelled';
  }
  if (booking.payment?.status === 'pending') booking.payment.status = 'cancelled';
  const hold = holds.find((item) => item.token === booking.holdToken);
  if (hold?.status === 'active') hold.status = 'cancelled';
};
const roomNumbersFor = (type) => Array.from(
  { length: type.totalRooms },
  (_, index) => `${type.id}${String(index + 1).padStart(2, '0')}`,
);
const availableRoomNumbers = (type, checkIn, checkOut, exceptHoldToken) => {
  const now = Date.now();
  holds.forEach((hold) => {
    if (hold.status === 'active' && hold.expiresAt <= now) hold.status = 'expired';
  });
  const occupied = new Set([
    ...bookings
      .filter((booking) => booking.roomTypeId === type.id && ACTIVE_BOOKING_STATUSES.includes(booking.status) && overlaps(booking, { checkIn, checkOut }))
      .flatMap((booking) => booking.roomNumbers),
    ...holds
      .filter((hold) => hold.token !== exceptHoldToken && hold.status === 'active' && hold.roomTypeId === type.id && overlaps(hold, { checkIn, checkOut }))
      .flatMap((hold) => hold.roomNumbers),
  ]);
  return roomNumbersFor(type).filter((roomNumber) => !occupied.has(roomNumber));
};
const availability = (type, checkIn, checkOut) => availableRoomNumbers(type, checkIn, checkOut).length;
const withAvailability = (query = {}) => {
  const roomCount = Math.max(1, Number(query.roomCount) || 1);
  const guestCount = Number(query.adults || 1) + Number(query.children || 0);
  return types
    .filter((type) => type.capacity * roomCount >= guestCount)
    .map((type) => ({
      ...type,
      availableRooms: query.checkIn && query.checkOut
        ? availability(type, query.checkIn, query.checkOut)
        : type.totalRooms,
    }))
    .filter((type) => type.availableRooms >= roomCount);
};

export const mockAuth = {
  login: async ({ email, password }) => {
    const found = accounts.find((account) => account.email === email && account.password === password);
    if (!found) fail('Email hoặc mật khẩu không chính xác');
    const user = { id: found.id, email: found.email, fullName: found.fullName, role: found.role, mustChangePassword: false };
    return wait({ token: 'mock-' + found.id, expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(), user });
  },
  register: async ({ email, password, fullName }) => {
    const user = { id: 'u-' + Date.now(), email, fullName, role: 'customer', mustChangePassword: false };
    accounts.push({ ...user, password });
    return wait({ token: 'mock-' + user.id, expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(), user });
  },
  me: async () => {
    const user = currentUser();
    if (!user) fail('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
    return wait({ ...user, mustChangePassword: false });
  },
  changePassword: async () => wait(null),
};

export const mockHotel = {
  getRoomTypes: async (query) => wait(withAvailability(query)),
  getBookingQuote: async (body) => {
    const type = types.find((item) => item.id === Number(body.roomTypeId));
    if (!type) fail('Không tìm thấy loại phòng');
    const roomCount = Number(body.roomCount || 1);
    const adults = Number(body.adults || 1);
    const children = Number(body.children || 0);
    if (adults + children > type.capacity * roomCount) fail('Số lượng khách vượt quá sức chứa các phòng đã chọn');
    if (body.couponCode?.trim()) fail('Mã giảm giá không có trong dữ liệu mô phỏng');
    const nights = Math.round((Date.parse(`${body.checkOut}T00:00:00Z`) - Date.parse(`${body.checkIn}T00:00:00Z`)) / 86400000);
    if (nights < 1) fail('Ngày nhận và trả phòng không hợp lệ');
    const nightlyPrices = Array.from({ length: nights }, (_, index) => {
      const date = new Date(Date.parse(`${body.checkIn}T00:00:00Z`) + index * 86400000);
      return {
        date: date.toISOString().slice(0, 10),
        price: [0, 6].includes(date.getUTCDay()) ? Number(type.weekendPrice || type.basePrice) : Number(type.basePrice),
      };
    });
    const grossTotal = nightlyPrices.reduce((sum, night) => sum + night.price, 0) * roomCount;
    const selectedServices = (body.services || []).map((item) => {
      const service = serviceCatalog.find((entry) => entry.id === Number(item.serviceId));
      if (!service) fail('Không tìm thấy dịch vụ đang chọn');
      const quantity = Math.min(20, Math.max(1, Number(item.quantity || 1)));
      return { serviceId: service.id, serviceName: service.name, unitPrice: service.unitPrice, quantity, lineTotal: service.unitPrice * quantity };
    });
    if (new Set(selectedServices.map((item) => item.serviceId)).size !== selectedServices.length) fail('Danh sách dịch vụ không được trùng nhau');
    const servicesAmount = selectedServices.reduce((sum, item) => sum + item.lineTotal, 0);
    const totalAmount = grossTotal + servicesAmount;
    const paymentMethod = body.paymentMethod || 'pay_at_hotel';
    return wait({
      roomTypeId: type.id,
      roomTypeName: type.name,
      roomCount,
      adults,
      children,
      paymentMethod,
      nights,
      nightlyPrices,
      grossTotal,
      discountAmount: 0,
      roomAmount: grossTotal,
      services: selectedServices,
      servicesAmount,
      totalAmount,
      depositAmount: paymentMethod === 'pay_at_hotel' ? 0 : Math.round(totalAmount * 0.3),
    });
  },
  getPublicServices: async () => wait(serviceCatalog),
  getRoomType: async (id, query) => {
    const type = withAvailability(query).find((item) => String(item.id) === String(id));
    if (!type) fail('Không tìm thấy loại phòng hoặc không còn đủ phòng trống');
    const result = { ...type };
    if (query?.checkIn && query?.checkOut) {
      const nights = Math.round((Date.parse(`${query.checkOut}T00:00:00Z`) - Date.parse(`${query.checkIn}T00:00:00Z`)) / 86400000);
      if (nights > 0) {
        const nightlyPrices = Array.from({ length: nights }, (_, index) => {
          const date = new Date(Date.parse(`${query.checkIn}T00:00:00Z`) + index * 86400000);
          return {
            date: date.toISOString().slice(0, 10),
            price: [0, 6].includes(date.getUTCDay()) ? Number(type.weekendPrice || type.basePrice) : Number(type.basePrice),
          };
        });
        result.nightlyPrices = nightlyPrices;
        result.nights = nights;
        result.totalPrice = nightlyPrices.reduce((sum, night) => sum + night.price, 0);
      }
    }
    const typeReviews = reviews.filter((review) => String(review.roomTypeId) === String(type.id));
    result.reviewCount = typeReviews.length;
    result.rating = typeReviews.length
      ? Number((typeReviews.reduce((sum, review) => sum + Number(review.rating), 0) / typeReviews.length).toFixed(2))
      : 0;
    return wait(result);
  },
  createHold: async (body) => {
    const type = types.find((item) => item.id === Number(body.roomTypeId));
    const roomCount = Number(body.roomCount || 1);
    const guestCount = Number(body.adults || 1) + Number(body.children || 0);
    if (!type) fail('Không tìm thấy loại phòng');
    if (!body.checkIn || !body.checkOut || body.checkOut <= body.checkIn) fail('Ngày nhận và trả phòng không hợp lệ');
    if (!Number.isInteger(roomCount) || roomCount < 1) fail('Số phòng không hợp lệ');
    if (guestCount < 1 || guestCount > type.capacity * roomCount) fail('Số lượng khách vượt quá sức chứa các phòng đã chọn');
    const roomNumbers = availableRoomNumbers(type, body.checkIn, body.checkOut);
    if (roomNumbers.length < roomCount) fail('Không đủ phòng trống trong khoảng thời gian đã chọn');
    const token = `HLD-${globalThis.crypto?.randomUUID?.() || Date.now()}`;
    const hold = {
      token,
      status: 'active',
      roomTypeId: type.id,
      roomCount,
      roomNumbers: roomNumbers.slice(0, roomCount),
      checkIn: body.checkIn,
      checkOut: body.checkOut,
      expiresAt: Date.now() + 15 * 60 * 1000,
    };
    holds.push(hold);
    return wait({ holdToken: token, roomCount, roomNumbers: hold.roomNumbers, ttlMinutes: 15 });
  },
  createBooking: async (body) => {
    const type = types.find((item) => item.id === Number(body.roomTypeId));
    if (!type) fail('Không tìm thấy loại phòng');
    const roomCount = Number(body.roomCount || 1);
    const guestCount = Number(body.adults || 1) + Number(body.children || 0);
    if (guestCount < 1 || guestCount > type.capacity * roomCount) fail('Số lượng khách vượt quá sức chứa các phòng đã chọn');
    const hold = holds.find((item) => item.token === body.holdToken);
    if (body.holdToken && (!hold || hold.status !== 'active' || hold.expiresAt <= Date.now())) fail('Thời gian giữ phòng đã hết, vui lòng tìm phòng lại');
    if (hold && (hold.roomTypeId !== type.id || hold.checkIn !== body.checkIn || hold.checkOut !== body.checkOut || hold.roomCount !== roomCount)) {
      fail('Thông tin đặt phòng không khớp với phòng đã giữ');
    }
    const roomNumbers = hold
      ? hold.roomNumbers
      : availableRoomNumbers(type, body.checkIn, body.checkOut).slice(0, roomCount);
    if (roomNumbers.length < roomCount) fail('Không đủ phòng trống trong khoảng thời gian đã chọn');
    const nights = Math.max(1, Math.round((Date.parse(`${body.checkOut}T00:00:00Z`) - Date.parse(`${body.checkIn}T00:00:00Z`)) / 86400000));
    let totalAmount = 0;
    for (let index = 0; index < nights; index += 1) {
      const date = new Date(Date.parse(`${body.checkIn}T00:00:00Z`) + index * 86400000);
      const weekendPrice = Number(type.weekendPrice) > 0 ? Number(type.weekendPrice) : Number(type.basePrice);
      totalAmount += [0, 6].includes(date.getUTCDay()) ? weekendPrice : Number(type.basePrice);
    }
    totalAmount *= roomCount;
    const roomAmount = totalAmount;
    const selectedServices = (body.services || []).map((item) => {
      const service = serviceCatalog.find((entry) => entry.id === Number(item.serviceId));
      if (!service) fail('Không tìm thấy dịch vụ đang chọn');
      const quantity = Math.min(20, Math.max(1, Number(item.quantity || 1)));
      return { id: `bs-${Date.now()}-${service.id}`, serviceId: service.id, serviceName: service.name, unitPrice: service.unitPrice, quantity, lineTotal: service.unitPrice * quantity };
    });
    if (new Set(selectedServices.map((item) => item.serviceId)).size !== selectedServices.length) fail('Danh sách dịch vụ không được trùng nhau');
    const servicesAmount = selectedServices.reduce((sum, item) => sum + item.lineTotal, 0);
    totalAmount = roomAmount + servicesAmount;
    const paymentMethod = body.paymentMethod || 'pay_at_hotel';
    const onlinePayment = paymentMethod !== 'pay_at_hotel';
    const bookingId = `b-${Date.now()}`;
    const payment = onlinePayment ? {
      id: `p-${Date.now()}`,
      bookingId,
      amount: Math.round(totalAmount * 0.3),
      method: paymentMethod,
      status: 'pending',
    } : null;
    const booking = {
      id: bookingId,
      bookingCode: 'HTL' + Date.now().toString(36).toUpperCase(),
      roomTypeId: type.id,
      roomTypeName: type.name,
      roomNumber: roomNumbers[0],
      roomNumbers,
      roomCount,
      status: onlinePayment ? 'pending_payment' : 'confirmed',
      paymentStatus: 'pending',
      paymentMethod,
      payment,
      guestName: body.guestName,
      guestEmail: body.guestEmail,
      guestPhone: body.guestPhone,
      adults: Number(body.adults || 1),
      children: Number(body.children || 0),
      checkIn: body.checkIn,
      checkOut: body.checkOut,
      specialRequest: body.specialRequest || '',
      nights,
      roomAmount,
      services: selectedServices,
      servicesAmount,
      totalAmount,
      depositAmount: payment?.amount || 0,
      userId: currentUser()?.id,
      holdToken: hold?.token,
      reviewed: false,
      createdAt: new Date().toISOString(),
    };
    if (hold && !onlinePayment) hold.status = 'converted';
    bookings.unshift(booking);
    return wait(booking);
  },
  getBookings: async () => {
    const user = currentUser();
    if (!user) fail('Vui lòng đăng nhập để xem đơn đặt phòng');
    const visible = bookings.filter((booking) => booking.userId === user.id || ['admin', 'manager', 'receptionist', 'housekeeping'].includes(user.role));
    return wait(visible.map((booking) => ({
      ...booking,
      reviewed: reviews.some((review) => String(review.bookingId) === String(booking.id)),
    })));
  },
  lookupBooking: async (bookingCode, guestPhone) => {
    const normalizePhone = (value) => {
      const digits = String(value || '').replace(/\D/g, '');
      return digits.startsWith('84') && digits.length === 11 ? `0${digits.slice(2)}` : digits;
    };
    const booking = bookings.find((item) => item.bookingCode.toUpperCase() === String(bookingCode).trim().toUpperCase()
      && normalizePhone(item.guestPhone) === normalizePhone(guestPhone));
    if (!booking) fail('Không tìm thấy đơn đặt phòng với thông tin đã nhập');
    return wait({
      bookingCode: booking.bookingCode,
      status: booking.status,
      paymentStatus: booking.paymentStatus,
      guestName: booking.guestName,
      roomNumber: booking.roomNumber,
      roomNumbers: booking.roomNumbers,
      roomTypeName: booking.roomTypeName,
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      nights: booking.nights,
      roomAmount: booking.roomAmount ?? booking.totalAmount,
      servicesAmount: booking.servicesAmount || 0,
      services: booking.services || [],
      totalAmount: booking.totalAmount,
      depositAmount: booking.depositAmount,
      discountAmount: booking.discountAmount || 0,
      createdAt: booking.createdAt,
    });
  },
  cancelBookingByCode: async (bookingCode, guestPhone) => {
    const normalizePhone = (value) => {
      const digits = String(value || '').replace(/\D/g, '');
      return digits.startsWith('84') && digits.length === 11 ? `0${digits.slice(2)}` : digits;
    };
    const booking = bookings.find((item) => item.bookingCode.toUpperCase() === String(bookingCode).trim().toUpperCase()
      && normalizePhone(item.guestPhone) === normalizePhone(guestPhone));
    if (!booking) fail('Không tìm thấy đơn đặt phòng với thông tin đã nhập');
    if (!['pending_payment', 'confirmed'].includes(booking.status)) fail('Đơn đặt phòng hiện không thể tự hủy');
    applyMockCancellation(booking);
    return mockHotel.lookupBooking(bookingCode, guestPhone);
  },
  cancelBooking: async (id) => {
    const booking = bookings.find((item) => item.id === id);
    if (!booking) fail('Không tìm thấy đơn đặt phòng');
    if (!['pending_payment', 'confirmed'].includes(booking.status)) fail('Đơn đặt phòng hiện không thể hủy');
    applyMockCancellation(booking);
    return wait(booking);
  },
  updateBookingStatus: async (id, status) => {
    const booking = bookings.find((item) => item.id === id);
    if (!booking) fail('Không tìm thấy đơn đặt phòng');
    if (status === 'confirmed' && booking.status === 'pending_payment') {
      booking.status = 'confirmed';
      booking.paymentMethod = 'pay_at_hotel';
      booking.depositAmount = 0;
      if (booking.payment?.status === 'pending') booking.payment.status = 'cancelled';
      const hold = holds.find((item) => item.token === booking.holdToken);
      if (hold?.status === 'active') hold.status = 'converted';
    } else if (status === 'cancelled' && !['cancelled', 'expired', 'completed'].includes(booking.status)) {
      applyMockCancellation(booking);
    } else if (status === 'no_show' && booking.status === 'confirmed') {
      booking.status = 'no_show';
    } else if (booking.status !== status) {
      fail('Không thể chuyển trạng thái đơn đặt phòng');
    }
    return wait(booking);
  },
  confirmSandboxPayment: async (paymentId) => {
    const booking = bookings.find((item) => item.payment?.id === String(paymentId) || item.payment?.id === paymentId);
    if (!booking || !booking.payment) fail('Không tìm thấy giao dịch thanh toán');
    if (booking.payment.status === 'success') return wait({ ...booking.payment });
    if (booking.payment.status !== 'pending') fail('Giao dịch không còn chờ thanh toán. Đơn có thể đã được xác nhận hoặc đã hủy.');
    booking.payment.status = 'success';
    booking.payment.paidAt = new Date().toISOString();
    booking.paymentStatus = 'success';
    booking.status = 'confirmed';
    const hold = holds.find((item) => item.token === booking.holdToken);
    if (hold?.status === 'active') hold.status = 'converted';
    return wait({ ...booking.payment, confirmationEmail: { sent: false, reason: 'MOCK_MODE' } });
  },
  failSandboxPayment: async (paymentId) => {
    const booking = bookings.find((item) => item.payment?.id === String(paymentId) || item.payment?.id === paymentId);
    if (!booking || !booking.payment) fail('Không tìm thấy giao dịch thanh toán');
    if (booking.payment.status !== 'pending') fail('Giao dịch không còn chờ thanh toán. Đơn có thể đã được xác nhận hoặc đã hủy.');
    booking.payment.status = 'failed';
    booking.paymentStatus = 'failed';
    booking.status = 'cancelled';
    const hold = holds.find((item) => item.token === booking.holdToken);
    if (hold?.status === 'active') hold.status = 'cancelled';
    return wait(booking.payment);
  },
  getDashboard: async () => {
    const paidPayments = bookings.map((item) => item.payment).filter((item) => item?.status === 'success');
    const thisMonth = new Date().toISOString().slice(0, 7);
    const total = paidPayments.reduce((sum, item) => sum + Number(item.amount), 0);
    const thisMonthTotal = paidPayments
      .filter((item) => item.paidAt?.startsWith(thisMonth))
      .reduce((sum, item) => sum + Number(item.amount), 0);
    const bookingStats = {
      total: bookings.length,
      confirmed: bookings.filter((item) => item.status === 'confirmed').length,
      checked_in: bookings.filter((item) => item.status === 'checked_in').length,
      cancelled: bookings.filter((item) => item.status === 'cancelled').length,
    };
    bookingStats.cancellationRate = bookingStats.total
      ? Number(((bookingStats.cancelled / bookingStats.total) * 100).toFixed(1))
      : 0;
    const roomStats = {
      total: rooms.length,
      available: rooms.filter((room) => ['available', 'ready'].includes(room.status)).length,
      occupied: rooms.filter((room) => room.status === 'occupied').length,
      cleaning: rooms.filter((room) => ['dirty', 'cleaning'].includes(room.status)).length,
      maintenance: rooms.filter((room) => room.status === 'maintenance').length,
    };
    return wait({
      rooms: roomStats,
      bookings: bookingStats,
      revenue: { total, thisMonth: thisMonthTotal },
      popularRoomTypes: types.map((type) => ({
        name: type.name,
        bookings: bookings.filter((item) => item.roomTypeId === type.id && !['cancelled', 'expired'].includes(item.status)).length,
      })),
    });
  },
  getAnalytics: async () => {
    const paidPayments = bookings.map((item) => item.payment).filter((item) => item?.status === 'success' && item.paidAt);
    const revenueByDate = new Map();
    paidPayments.forEach((payment) => {
      const date = payment.paidAt.slice(0, 10);
      revenueByDate.set(date, (revenueByDate.get(date) || 0) + Number(payment.amount));
    });
    const statusCounts = new Map();
    bookings.forEach((booking) => statusCounts.set(booking.status, (statusCounts.get(booking.status) || 0) + 1));
    const paymentMethods = new Map();
    paidPayments.forEach((payment) => {
      const current = paymentMethods.get(payment.method) || { method: payment.method, count: 0, amount: 0 };
      current.count += 1;
      current.amount += Number(payment.amount);
      paymentMethods.set(payment.method, current);
    });
    const occupied = rooms.filter((room) => room.status === 'occupied').length;
    const available = rooms.filter((room) => ['available', 'ready'].includes(room.status)).length;
    return wait({
      revenueByDay: [...revenueByDate].map(([date, revenue]) => ({ date, revenue })),
      bookingsByStatus: [...statusCounts].map(([status, count]) => ({ status, count })),
      paymentMethods: [...paymentMethods.values()],
      occupancy: { rooms: rooms.length, occupied, available, rate: rooms.length ? Math.round((occupied / rooms.length) * 10000) / 100 : 0 },
    });
  },
  getRooms: async () => {
    const today = todayText();
    return wait(rooms.map((room) => {
      const hasConfirmed = bookings.some((booking) => booking.status === 'confirmed'
        && booking.checkOut > today
        && (booking.roomNumbers || []).includes(room.roomNumber));
      const status = ['occupied', 'dirty', 'cleaning', 'maintenance'].includes(room.status)
        ? room.status
        : hasConfirmed ? 'reserved' : room.status === 'reserved' ? 'available' : room.status;
      return { ...room, status };
    }));
  },
  updateRoomStatus: async (id, status) => {
    const room = rooms.find((item) => String(item.id) === String(id));
    if (!room) fail('Không tìm thấy phòng');
    room.status = status;
    return wait({ ...room });
  },
  getReviews: async (roomTypeId) => wait(reviews
    .filter((review) => !roomTypeId || String(review.roomTypeId) === String(roomTypeId))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))),
  createReview: async ({ bookingId, rating, comment = '' }) => {
    const booking = bookings.find((item) => String(item.id) === String(bookingId));
    if (!booking) fail('Không tìm thấy đơn đặt phòng');
    if (booking.status !== 'completed') fail('Chỉ khách đã hoàn tất lưu trú mới được đánh giá');
    if (reviews.some((review) => String(review.bookingId) === String(bookingId))) fail('Bạn đã đánh giá đơn đặt phòng này rồi');
    const review = {
      id: `rv-${Date.now()}`,
      bookingId: booking.id,
      roomTypeId: booking.roomTypeId,
      guestName: booking.guestName,
      rating: Number(rating),
      comment,
      createdAt: new Date().toISOString(),
    };
    reviews.push(review);
    return wait(review);
  },
};
