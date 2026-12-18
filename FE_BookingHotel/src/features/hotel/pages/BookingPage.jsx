import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Col, DatePicker, Descriptions, Form, Input, InputNumber, Modal, Radio, Result, Row, Select, Space, Typography } from 'antd';
import { CalendarOutlined, DeleteOutlined, LockOutlined, PlusOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { hotelApi } from '../api/hotel.api';
import { useAuth } from '../../../context/AuthContext';
import { formatCurrency, formatDate, formatDateTime } from '../../../utils/formatter';

const { Title, Text } = Typography;
const PAYMENT_LABELS = {
  pay_at_hotel: 'Thanh toán tại khách sạn',
  vietqr: 'Đặt cọc qua VietQR',
  momo: 'Ví MoMo Sandbox',
  vnpay: 'VNPay Sandbox',
  card: 'Thẻ ngân hàng Sandbox',
  bank_transfer: 'Chuyển khoản Sandbox',
};
const dateLabel = (value) => (value ? formatDate(value) : 'Chưa chọn');

export default function BookingPage() {
  const [params, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [form] = Form.useForm();
  const [booking, setBooking] = useState(null);
  const [payment, setPayment] = useState(null);
  const [confirmationValues, setConfirmationValues] = useState(null);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checkIn, setCheckIn] = useState(params.get('checkIn') || '');
  const [checkOut, setCheckOut] = useState(params.get('checkOut') || '');
  const roomTypeId = params.get('roomTypeId') || '1';
  const requestedRoomCount = Math.max(1, Number(params.get('roomCount')) || 1);
  const requestedAdults = Math.max(1, Number(params.get('adults')) || 2);
  const requestedChildren = Math.max(0, Number(params.get('children')) || 0);
  const nightCount = checkIn && checkOut && dayjs(checkOut).isAfter(dayjs(checkIn), 'day')
    ? dayjs(checkOut).diff(dayjs(checkIn), 'day')
    : 0;
  const [quoteInputs, setQuoteInputs] = useState({
    roomCount: requestedRoomCount,
    adults: requestedAdults,
    children: requestedChildren,
    paymentMethod: 'pay_at_hotel',
    couponCode: '',
    services: [],
  });
  const [services, setServices] = useState([]);
  const [servicesError, setServicesError] = useState('');
  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState('');
  const [quoteErrorKey, setQuoteErrorKey] = useState('');
  const quoteRequestId = useRef(0);
  useEffect(() => {
    let active = true;
    hotelApi.getPublicServices()
      .then((items) => { if (active) setServices(items || []); })
      .catch((err) => { if (active) setServicesError(err.response?.data?.message || 'Không thể tải danh sách dịch vụ.'); });
    return () => { active = false; };
  }, []);
  const quoteKey = JSON.stringify({ roomTypeId, checkIn, checkOut, ...quoteInputs });
  const quoteMatchesInputs = quote?.requestKey === quoteKey;
  const dateMessage = !checkIn || !checkOut
    ? 'Vui lòng chọn ngày nhận và trả phòng để tính giá.'
    : !dayjs(checkOut).isAfter(dayjs(checkIn), 'day')
      ? 'Ngày trả phòng phải sau ngày nhận phòng.'
      : dayjs(checkIn).isBefore(dayjs(), 'day')
        ? 'Ngày nhận phòng không được ở trong quá khứ.'
        : '';
  const quoteMessage = dateMessage || (quoteErrorKey === quoteKey ? quoteError : '');

  useEffect(() => {
    if (dateMessage) return undefined;
    const requestId = quoteRequestId.current + 1;
    quoteRequestId.current = requestId;
    const requestKey = JSON.stringify({ roomTypeId, checkIn, checkOut, ...quoteInputs });
    const timer = setTimeout(() => {
      setQuoteLoading(true);
      hotelApi.getBookingQuote({
        roomTypeId: Number(roomTypeId),
        checkIn,
        checkOut,
        roomCount: Number(quoteInputs.roomCount || requestedRoomCount),
        adults: Number(quoteInputs.adults || requestedAdults),
        children: Number(quoteInputs.children || 0),
        paymentMethod: quoteInputs.paymentMethod || 'pay_at_hotel',
        couponCode: quoteInputs.couponCode || '',
        services: quoteInputs.services || [],
      })
        .then((result) => {
          if (requestId === quoteRequestId.current) {
            setQuote({ ...result, requestKey });
            setQuoteError('');
            setQuoteErrorKey('');
          }
        })
        .catch((err) => {
          if (requestId === quoteRequestId.current) {
            setQuoteError(err.response?.data?.message || 'Không thể tính giá cho thông tin đã nhập.');
            setQuoteErrorKey(requestKey);
          }
        })
        .finally(() => {
          if (requestId === quoteRequestId.current) setQuoteLoading(false);
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      quoteRequestId.current += 1;
    };
  }, [roomTypeId, checkIn, checkOut, quoteInputs, requestedRoomCount, requestedAdults, dateMessage]);

  const updateStayDates = (nextCheckIn, nextCheckOut) => {
    const nextParams = new URLSearchParams(params);
    if (nextCheckIn) nextParams.set('checkIn', nextCheckIn); else nextParams.delete('checkIn');
    if (nextCheckOut) nextParams.set('checkOut', nextCheckOut); else nextParams.delete('checkOut');
    setSearchParams(nextParams, { replace: true });
    setCheckIn(nextCheckIn);
    setCheckOut(nextCheckOut);
    setConfirmationValues(null);
    setError('');
  };

  const handleCheckInChange = (value) => {
    const nextCheckIn = value ? value.format('YYYY-MM-DD') : '';
    let nextCheckOut = checkOut;
    if (nextCheckIn && nextCheckOut && nextCheckOut <= nextCheckIn) {
      nextCheckOut = value.add(1, 'day').format('YYYY-MM-DD');
    }
    updateStayDates(nextCheckIn, nextCheckOut);
  };

  const handleCheckOutChange = (value) => {
    updateStayDates(checkIn, value ? value.format('YYYY-MM-DD') : '');
  };

  const confirmSandboxPayment = async () => {
    setPaying(true);
    setError('');
    try {
      const result = await hotelApi.confirmSandboxPayment(payment.id);
      setPayment(result);
      if (result?.status === 'success') {
        setBooking((current) => ({ ...current, status: 'confirmed', paymentStatus: 'success', confirmationEmail: result.confirmationEmail }));
      } else {
        setError('Giao dịch không còn ở trạng thái chờ thanh toán. Đơn có thể đã được xác nhận hoặc đã hủy — vui lòng kiểm tra lại hoặc liên hệ lễ tân.');
      }
    } catch (err) {
      if ([409, 410].includes(err.response?.status)) setPayment(null);
      setError(err.response?.data?.message || err.message || 'Thanh toán thất bại');
    } finally {
      setPaying(false);
    }
  };

  const submit = (values) => {
    setError('');
    if (dateMessage) {
      setError(dateMessage);
      return;
    }
    if (!quoteMatchesInputs || quoteLoading || quoteMessage) {
      setError(quoteMessage || 'Đang tính giá, vui lòng thử lại sau.');
      return;
    }
    if (values.paymentMethod !== 'pay_at_hotel' && !user) {
      setError('Vui lòng đăng nhập trước khi thanh toán online để bảo vệ giao dịch.');
      return;
    }
    setConfirmationValues({ ...values, checkIn, checkOut });
  };

  const createBooking = async () => {
    if (!confirmationValues) return;
    const { checkIn: bookingCheckIn, checkOut: bookingCheckOut, ...values } = confirmationValues;
    setSubmitting(true);
    setError('');
    try {
      const roomCount = Number(values.roomCount || requestedRoomCount);
      const hold = await hotelApi.createHold({ roomTypeId: Number(roomTypeId), checkIn: bookingCheckIn, checkOut: bookingCheckOut, roomCount, adults: values.adults, children: values.children });
      // Dựng payload theo đúng whitelist của BE: bookingSchema dùng .unknown(false) nên các
      // field chỉ phục vụ UI (cardNumber, cardName, cardExpiry, cardCvv...) sẽ bị trả 400.
      const created = await hotelApi.createBooking({
        roomTypeId: Number(roomTypeId),
        checkIn: bookingCheckIn,
        checkOut: bookingCheckOut,
        roomCount,
        adults: values.adults,
        children: values.children,
        guestName: values.guestName,
        guestPhone: values.guestPhone,
        guestEmail: values.guestEmail,
        paymentMethod: values.paymentMethod,
        couponCode: values.couponCode || '',
        specialRequest: values.specialRequest || '',
        services: (values.services || []).filter((item) => item?.serviceId).map((item) => ({
          serviceId: Number(item.serviceId),
          quantity: Number(item.quantity || 1),
        })),
        holdToken: hold.holdToken,
      });
      setBooking(created);
      setPayment(created.payment || null);
      setConfirmationValues(null);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Đặt phòng thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  if (booking) {
    return (
      <main className="content-wrap narrow booking-result">
        <Card className="booking-card">
          <Result
            status={booking.status === 'confirmed' ? 'success' : 'info'}
            title={booking.status === 'confirmed' ? 'Đặt phòng thành công' : 'Đơn đã được tạo, đang chờ thanh toán'}
            subTitle={`Mã đặt phòng của bạn: ${booking.bookingCode}${booking.createdAt ? ` · Ngày đặt: ${formatDateTime(booking.createdAt)}` : ''}`}
            extra={(
              <Space direction="vertical" size="middle">
                {booking.status === 'confirmed' && booking.confirmationEmail?.sent && <Alert type="success" showIcon message={booking.confirmationEmail?.testMode ? 'Email xác nhận kèm mã QR đã được gửi qua hộp thư demo (Ethereal). Bấm "Xem email" để mở.' : 'Email xác nhận kèm mã QR đã được gửi đến email của bạn.'} action={booking.confirmationEmail?.previewUrl ? <Button size="small" href={booking.confirmationEmail.previewUrl} target="_blank" rel="noreferrer">Xem email</Button> : null} />}
                {booking.status === 'confirmed' && booking.confirmationEmail?.reason === 'SMTP_NOT_CONFIGURED' && <Alert type="warning" showIcon message="Đơn đặt phòng đã xác nhận. Hệ thống chưa cấu hình SMTP nên chưa gửi được email; hãy cung cấp mã đặt phòng cho lễ tân." />}
                {payment?.status === 'pending' && <Button type="primary" loading={paying} onClick={confirmSandboxPayment}>Thanh toán Sandbox {booking.depositAmount?.toLocaleString('vi-VN')} đ</Button>}
                {error && <Alert type="error" showIcon message={error} />}
                <Space wrap>
                  {user?.role === 'customer' ? (
                    <Button onClick={() => navigate('/my-bookings')}>Xem đơn của tôi</Button>
                  ) : (
                    <Button onClick={() => navigate(`/booking-lookup?code=${encodeURIComponent(booking.bookingCode)}`)}>Tra cứu đơn bằng mã</Button>
                  )}
                  <Button type="primary" onClick={() => navigate('/')}>Về trang chủ</Button>
                </Space>
              </Space>
            )}
          />
        </Card>
      </main>
    );
  }

  return (
    <main className="content-wrap narrow">
      <Card className="booking-card">
        <Text className="eyebrow">BƯỚC CUỐI CÙNG</Text>
        <Title level={2}>Hoàn tất đặt phòng</Title>
        <div className="booking-date-summary">
          <CalendarOutlined />
          <span>
            {dateLabel(checkIn)} – {dateLabel(checkOut)}
            {nightCount > 0 && <Text type="secondary"> · {nightCount} đêm</Text>}
          </span>
        </div>
        <Text type="secondary" style={{ display: 'block', marginTop: 8 }}>Bạn có thể chọn lại ngày nhận/trả phòng bên dưới trước khi gửi yêu cầu đặt phòng.</Text>
        {error && <Alert style={{ marginTop: 16 }} type="error" showIcon message={error} />}
        <Form
          form={form}
          layout="vertical"
          onFinish={submit}
          onValuesChange={(_, values) => setQuoteInputs((current) => {
            const next = {
              roomCount: values.roomCount,
              adults: values.adults,
              children: values.children,
              paymentMethod: values.paymentMethod,
              couponCode: values.couponCode || '',
              services: (values.services || [])
                .filter((item) => item?.serviceId)
                .map((item) => ({ serviceId: Number(item.serviceId), quantity: Number(item.quantity || 1) })),
            };
            return JSON.stringify(next) === JSON.stringify(current) ? current : next;
          })}
          initialValues={{ guestName: user?.fullName, guestEmail: user?.email, adults: requestedAdults, children: requestedChildren, roomCount: requestedRoomCount, paymentMethod: 'pay_at_hotel', services: [] }}
          style={{ marginTop: 24 }}
        >
          <Row gutter={[16, 2]}>
            <Col xs={24} md={12}>
              <Form.Item label="Ngày nhận phòng" required>
                <DatePicker
                  value={checkIn ? dayjs(checkIn) : null}
                  format="DD/MM/YYYY"
                  placeholder="Chọn ngày nhận phòng"
                  style={{ width: '100%' }}
                  onChange={handleCheckInChange}
                  disabledDate={(date) => date && date.isBefore(dayjs(), 'day')}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="Ngày trả phòng" required>
                <DatePicker
                  value={checkOut ? dayjs(checkOut) : null}
                  format="DD/MM/YYYY"
                  placeholder="Chọn ngày trả phòng"
                  style={{ width: '100%' }}
                  onChange={handleCheckOutChange}
                  disabledDate={(date) => date && (
                    date.isBefore(dayjs(), 'day')
                    || (checkIn && !date.isAfter(dayjs(checkIn), 'day'))
                  )}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}><Form.Item name="guestName" label="Họ và tên người đặt" rules={[{ required: true }]}><Input placeholder="Nguyễn Văn A" /></Form.Item></Col>
            <Col xs={24} md={12}><Form.Item name="guestPhone" label="Số điện thoại" rules={[{ required: true }]}><Input placeholder="0901 234 567" /></Form.Item></Col>
            <Col xs={24}><Form.Item name="guestEmail" label="Email nhận xác nhận" rules={[{ required: true, type: 'email' }]}><Input placeholder="you@example.com" /></Form.Item></Col>
            <Col xs={8}><Form.Item name="adults" label="Người lớn"><InputNumber min={1} max={10} /></Form.Item></Col>
            <Col xs={8}><Form.Item name="children" label="Trẻ em"><InputNumber min={0} max={10} /></Form.Item></Col>
            <Col xs={8}><Form.Item name="roomCount" label="Số phòng"><InputNumber min={1} max={10} /></Form.Item></Col>
            <Col span={24}>
              <Card size="small" title="Dịch vụ thêm khi đặt phòng" extra={<Text type="secondary">Tính vào tổng hóa đơn</Text>}>
                {servicesError && <Alert type="warning" showIcon message={servicesError} />}
                <Form.List name="services">
                  {(fields, { add, remove }) => (
                    <Space direction="vertical" style={{ width: '100%' }}>
                      {fields.map((field) => {
                        const currentId = form.getFieldValue(['services', field.name, 'serviceId']);
                        const selectedIds = (form.getFieldValue('services') || []).map((item) => String(item?.serviceId || ''));
                        return (
                          <Row gutter={8} key={field.key} align="middle">
                            <Col xs={15} md={16}>
                              <Form.Item name={[field.name, 'serviceId']} rules={[{ required: true, message: 'Chọn dịch vụ hoặc xóa dòng này' }]} style={{ marginBottom: 8 }}>
                                <Select placeholder="Chọn dịch vụ" options={services.map((item) => ({
                                  value: item.id,
                                  label: `${item.name} · ${formatCurrency(item.unitPrice)}`,
                                  disabled: selectedIds.includes(String(item.id)) && String(currentId) !== String(item.id),
                                }))} />
                              </Form.Item>
                            </Col>
                            <Col xs={6} md={5}>
                              <Form.Item name={[field.name, 'quantity']} style={{ marginBottom: 8 }}>
                                <InputNumber min={1} max={20} style={{ width: '100%' }} aria-label="Số lượng dịch vụ" />
                              </Form.Item>
                            </Col>
                            <Col xs={3} md={3}>
                              <Button danger type="text" icon={<DeleteOutlined />} onClick={() => remove(field.name)} aria-label="Xóa dịch vụ" />
                            </Col>
                          </Row>
                        );
                      })}
                      <Button type="dashed" icon={<PlusOutlined />} onClick={() => add({ quantity: 1 })} disabled={!services.length}>
                        Chọn thêm dịch vụ
                      </Button>
                      <Text type="secondary">Dịch vụ chọn ở đây sẽ được đưa vào đơn; lễ tân có thể ghi nhận thêm dịch vụ trong thời gian lưu trú.</Text>
                    </Space>
                  )}
                </Form.List>
              </Card>
            </Col>
            <Col xs={24}>
              <Form.Item name="paymentMethod" label="Phương thức thanh toán">
                <Radio.Group className="payment-options" options={[
                  { value: 'pay_at_hotel', label: 'Thanh toán tại khách sạn' },
                  { value: 'vietqr', label: 'Đặt cọc 30% qua VietQR' },
                  { value: 'momo', label: 'Ví MoMo Sandbox' },
                  { value: 'vnpay', label: 'VNPay Sandbox' },
                  { value: 'card', label: 'Thẻ Visa/Mastercard Sandbox' },
                  { value: 'bank_transfer', label: 'Chuyển khoản Sandbox' },
                ]} />
              </Form.Item>
            </Col>
            <Col xs={24}>
              <Form.Item noStyle shouldUpdate={(previous, current) => previous.paymentMethod !== current.paymentMethod}>
                {({ getFieldValue }) => {
                  const method = getFieldValue('paymentMethod');
                  if (method === 'card') {
                    return (
                      <Row gutter={16}>
                        <Col xs={24} md={12}><Form.Item name="cardNumber" label="Số thẻ" rules={[{ required: true }]}><Input placeholder="4111 1111 1111 1111" /></Form.Item></Col>
                        <Col xs={24} md={12}><Form.Item name="cardName" label="Tên trên thẻ" rules={[{ required: true }]}><Input placeholder="NGUYEN VAN A" /></Form.Item></Col>
                        <Col xs={12}><Form.Item name="cardExpiry" label="Ngày hết hạn" rules={[{ required: true }]}><Input placeholder="MM/YY" /></Form.Item></Col>
                        <Col xs={12}><Form.Item name="cardCvv" label="CVV" rules={[{ required: true }]}><Input.Password placeholder="123" /></Form.Item></Col>
                      </Row>
                    );
                  }
                  if (method !== 'pay_at_hotel') return <Alert type="info" showIcon message="Môi trường demo sử dụng Sandbox Payment. Sau khi tạo đơn, bấm nút thanh toán để xác nhận giao dịch." />;
                  return null;
                }}
              </Form.Item>
            </Col>
            <Col xs={24} md={12}><Form.Item name="couponCode" label="Mã giảm giá"><Input placeholder="AURORA10" /></Form.Item></Col>
            <Col xs={24} md={12}><Form.Item name="specialRequest" label="Yêu cầu đặc biệt"><Input placeholder="Phòng tầng cao, giường phụ..." /></Form.Item></Col>
            <Col xs={24}>
              <Card size="small" title="Chi phí dự kiến">
                {quoteLoading || (!quoteMatchesInputs && !quoteMessage) ? (
                  <Alert type="info" showIcon message="Đang tính giá theo ngày lưu trú và mã giảm giá..." />
                ) : quoteMessage ? (
                  <Alert type="error" showIcon message={quoteMessage} />
                ) : quoteMatchesInputs && (
                  <Descriptions column={1} size="small">
                    <Descriptions.Item label="Tạm tính tiền phòng">{formatCurrency(quote.grossTotal)}</Descriptions.Item>
                    <Descriptions.Item label="Dịch vụ đã chọn">{formatCurrency(quote.servicesAmount || 0)}</Descriptions.Item>
                    <Descriptions.Item label="Giảm giá tiền phòng">−{formatCurrency(quote.discountAmount)}</Descriptions.Item>
                    <Descriptions.Item label="Tổng tiền"><b>{formatCurrency(quote.totalAmount)}</b></Descriptions.Item>
                    <Descriptions.Item label="Tiền cọc">{formatCurrency(quote.depositAmount)}</Descriptions.Item>
                    <Descriptions.Item label="Còn thanh toán tại khách sạn">{formatCurrency(quote.totalAmount - quote.depositAmount)}</Descriptions.Item>
                  </Descriptions>
                )}
              </Card>
            </Col>
          </Row>
          <Button type="primary" size="large" block htmlType="submit" disabled={quoteLoading || !quoteMatchesInputs || Boolean(quoteMessage)} icon={<LockOutlined />}>Gửi yêu cầu đặt phòng</Button>
          <Text type="secondary" className="booking-hold-note">Phòng được giữ tối đa 15 phút trong quá trình thanh toán.</Text>
        </Form>
      </Card>
      <Modal
        title="Xác nhận yêu cầu đặt phòng"
        open={Boolean(confirmationValues)}
        onCancel={() => {
          if (!submitting) {
            setConfirmationValues(null);
            setError('');
          }
        }}
        onOk={createBooking}
        okText="Đồng ý đặt phòng"
        cancelText="Quay lại chỉnh sửa"
        confirmLoading={submitting}
        closable={!submitting}
        maskClosable={!submitting}
      >
        {confirmationValues && (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Text>Vui lòng kiểm tra thông tin trước khi gửi yêu cầu.</Text>
            <Descriptions column={1} size="small">
              <Descriptions.Item label="Người đặt">{confirmationValues.guestName}</Descriptions.Item>
              <Descriptions.Item label="Điện thoại">{confirmationValues.guestPhone}</Descriptions.Item>
              <Descriptions.Item label="Email">{confirmationValues.guestEmail}</Descriptions.Item>
              <Descriptions.Item label="Ngày nhận – trả">
                {dateLabel(confirmationValues.checkIn)} – {dateLabel(confirmationValues.checkOut)}
                {dayjs(confirmationValues.checkOut).isAfter(dayjs(confirmationValues.checkIn), 'day')
                  ? ` (${dayjs(confirmationValues.checkOut).diff(dayjs(confirmationValues.checkIn), 'day')} đêm)`
                  : ''}
              </Descriptions.Item>
              <Descriptions.Item label="Số khách">{Number(confirmationValues.adults || 0) + Number(confirmationValues.children || 0)} người</Descriptions.Item>
              <Descriptions.Item label="Số phòng">{confirmationValues.roomCount || requestedRoomCount}</Descriptions.Item>
              <Descriptions.Item label="Thanh toán">{PAYMENT_LABELS[confirmationValues.paymentMethod]}</Descriptions.Item>
              <Descriptions.Item label="Tiền phòng">{formatCurrency(quoteMatchesInputs ? quote.roomAmount : 0)}</Descriptions.Item>
              <Descriptions.Item label="Dịch vụ đã chọn">{formatCurrency(quoteMatchesInputs ? quote.servicesAmount : 0)}</Descriptions.Item>
              {quoteMatchesInputs && quote.services?.map((item) => (
                <Descriptions.Item key={item.serviceId} label={`${item.serviceName} × ${item.quantity}`}>
                  {formatCurrency(item.lineTotal)}
                </Descriptions.Item>
              ))}
              <Descriptions.Item label="Giảm giá tiền phòng">−{formatCurrency(quoteMatchesInputs ? quote.discountAmount : 0)}</Descriptions.Item>
              <Descriptions.Item label="Tổng tiền"><b>{formatCurrency(quoteMatchesInputs ? quote.totalAmount : 0)}</b></Descriptions.Item>
              <Descriptions.Item label="Tiền cọc">{formatCurrency(quoteMatchesInputs ? quote.depositAmount : 0)}</Descriptions.Item>
            </Descriptions>
            {error && <Alert type="error" showIcon message={error} />}
          </Space>
        )}
      </Modal>
    </main>
  );
}
