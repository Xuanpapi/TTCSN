import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Col, Descriptions, Form, Input, InputNumber, Modal, Popconfirm, Row, Select, Space, Spin, Table, Tag, Typography } from 'antd';
import { CameraOutlined, CheckCircleOutlined, CloseCircleOutlined, EyeOutlined, LoginOutlined, LogoutOutlined, PlusOutlined, PrinterOutlined, QrcodeOutlined, ReloadOutlined, SearchOutlined, UploadOutlined } from '@ant-design/icons';
import { hotelApi } from '../api/hotel.api';
import { useAuth } from '../../../context/AuthContext';
import { formatCurrency, formatDate, formatDateTime } from '../../../utils/formatter';

const BOOKING_STATUS = { pending_payment: 'Chờ thanh toán', confirmed: 'Đã xác nhận', checked_in: 'Đang lưu trú', checked_out: 'Đã trả phòng', completed: 'Hoàn thành', cancelled: 'Đã hủy', expired: 'Đã hết hạn', no_show: 'Không đến' };
const PAYMENT_STATUS = { pending: 'Chờ thanh toán', success: 'Đã thanh toán', failed: 'Thất bại', refunded: 'Đã hoàn tiền', cancelled: 'Đã hủy' };
const STATUS_COLORS = { pending_payment: 'gold', confirmed: 'green', checked_in: 'blue', checked_out: 'cyan', completed: 'green', cancelled: 'default', expired: 'default', no_show: 'default' };
const SERVICE_NAMES = { 'Airport pickup': 'Đón sân bay', Laundry: 'Giặt ủi', Breakfast: 'Bữa sáng', 'Mini-bar': 'Đồ uống minibar', 'Extra bed': 'Kê thêm giường phụ' };
const serviceLabel = (name) => SERVICE_NAMES[name] || name;
const parseQrPayload = (raw) => {
  let value = String(raw || '').trim();
  try {
    if (/^https?:\/\//i.test(value)) {
      const url = new URL(value);
      value = url.searchParams.get('code') || url.searchParams.get('bookingCode') || value;
    }
  } catch { /* giữ nguyên chuỗi nếu không phải URL */ }
  return value.replace(/^AURORA:/i, '').split('|')[0].trim();
};

export default function FrontDeskPage() {
  const { user } = useAuth();
  const canViewBookingInbox = ['admin', 'manager', 'receptionist'].includes(user?.role);
  const canManageBooking = ['admin', 'manager', 'receptionist'].includes(user?.role);
  const [lookupForm] = Form.useForm();
  const [checkInForm] = Form.useForm();
  const [serviceForm] = Form.useForm();
  const [booking, setBooking] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [bookingFilter, setBookingFilter] = useState('');
  const [bookingReload, setBookingReload] = useState(0);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [bookingListError, setBookingListError] = useState('');
  const [services, setServices] = useState([]);
  const [charges, setCharges] = useState([]);
  const [invoice, setInvoice] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [settlingInvoice, setSettlingInvoice] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [error, setError] = useState('');
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [scanOpen, setScanOpen] = useState(false);
  const [scanError, setScanError] = useState('');
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanTimerRef = useRef(null);
  const fileInputRef = useRef(null);
  const detailRequestId = useRef(0);

  const stopScanner = () => {
    if (scanTimerRef.current) { clearInterval(scanTimerRef.current); scanTimerRef.current = null; }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setScanning(false);
  };

  useEffect(() => () => stopScanner(), []);

  const loadBooking = async (value) => {
    const requestId = detailRequestId.current + 1;
    detailRequestId.current = requestId;
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailError('');
    setBooking(null);
    setCharges([]);
    setInvoice(null);
    try {
      const item = await hotelApi.lookupStaffBooking(value);
      if (requestId !== detailRequestId.current) return;
      const [bookingServices, bookingInvoice] = await Promise.all([
        hotelApi.getBookingServices(item.id),
        ['checked_out', 'completed'].includes(item.status)
          ? hotelApi.getInvoice(item.id).catch(() => null)
          : Promise.resolve(null),
      ]);
      if (requestId !== detailRequestId.current) return;
      setBooking(item);
      setCharges(bookingServices);
      setInvoice(bookingInvoice);
    } catch (err) {
      if (requestId !== detailRequestId.current) return;
      setDetailError(err.response?.data?.message || 'Không thể tải thông tin đơn đặt phòng');
    } finally {
      if (requestId === detailRequestId.current) setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    detailRequestId.current += 1;
    setDetailOpen(false);
    setDetailLoading(false);
    setDetailError('');
    setBooking(null);
    setCharges([]);
    setInvoice(null);
  };

  const finishScan = (raw) => {
    const value = parseQrPayload(raw);
    if (!value) return;
    stopScanner();
    setScanOpen(false);
    lookupForm.setFieldsValue({ value });
    loadBooking(value);
  };

  const startCamera = async () => {
    setScanError('');
    if (typeof window === 'undefined' || !('BarcodeDetector' in window)) {
      setScanError('Trình duyệt chưa hỗ trợ quét QR trực tiếp. Bạn có thể tải ảnh QR lên hoặc nhập mã đặt phòng thủ công.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setScanError('Không tìm thấy camera trên thiết bị. Hãy tải ảnh QR lên hoặc nhập mã thủ công.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      setScanning(true);
      scanTimerRef.current = setInterval(async () => {
        const video = videoRef.current;
        if (!video || video.readyState < 2) return;
        try {
          const codes = await detector.detect(video);
          if (codes?.[0]?.rawValue) finishScan(codes[0].rawValue);
        } catch { /* bỏ qua khung hình chưa nhận diện được */ }
      }, 500);
    } catch (err) {
      stopScanner();
      setScanError('Không thể mở camera. Hãy cấp quyền camera hoặc tải ảnh QR lên.');
    }
  };

  const scanFromImage = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setScanError('');
    if (typeof window === 'undefined' || !('BarcodeDetector' in window)) {
      setScanError('Trình duyệt chưa hỗ trợ giải mã ảnh QR. Vui lòng nhập mã đặt phòng thủ công.');
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      const codes = await detector.detect(bitmap);
      bitmap.close?.();
      if (codes?.[0]?.rawValue) finishScan(codes[0].rawValue);
      else setScanError('Không tìm thấy mã QR trong ảnh. Thử ảnh rõ hơn hoặc nhập mã thủ công.');
    } catch (err) {
      setScanError('Không thể đọc ảnh QR. Vui lòng thử ảnh khác hoặc nhập mã thủ công.');
    }
  };

  const openScanner = () => { setScanError(''); setScanOpen(true); };
  const closeScanner = () => { stopScanner(); setScanOpen(false); setScanError(''); };

  useEffect(() => {
    let active = true;
    hotelApi.getServices()
      .then((data) => { if (active) setServices(data); })
      .catch((err) => { if (active) setError(err.response?.data?.message || 'Không thể tải danh sách dịch vụ'); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!canViewBookingInbox) return undefined;
    let active = true;
    hotelApi.getStaffBookings()
      .then((data) => {
        if (!active) return;
        setBookings(data);
        setBookingListError('');
      })
      .catch((err) => {
        if (active) setBookingListError(err.response?.data?.message || 'Không thể tải danh sách đặt phòng');
      })
      .finally(() => { if (active) setBookingsLoading(false); });
    return () => { active = false; };
  }, [canViewBookingInbox, bookingReload]);

  const refreshBookings = () => {
    setBookingsLoading(true);
    setBookingReload((current) => current + 1);
  };

  const confirmBooking = async () => {
    setDetailError('');
    setConfirming(true);
    try {
      const item = await hotelApi.updateBookingStatus(booking.id, 'confirmed');
      setBooking(item);
      refreshBookings();
    } catch (err) {
      setDetailError(err.response?.data?.message || 'Xác nhận đơn đặt phòng thất bại');
    } finally {
      setConfirming(false);
    }
  };

  const checkIn = async (values) => {
    setDetailError('');
    try {
      const item = await hotelApi.checkIn(booking.id, values);
      setBooking(item);
      refreshBookings();
    } catch (err) {
      setDetailError(err.response?.data?.message || 'Nhận phòng thất bại');
    }
  };

  const addService = async (values) => {
    setDetailError('');
    try {
      await hotelApi.addService(booking.id, values);
      const [updatedBooking, updatedCharges] = await Promise.all([
        hotelApi.lookupStaffBooking(booking.bookingCode),
        hotelApi.getBookingServices(booking.id),
      ]);
      setBooking(updatedBooking);
      setCharges(updatedCharges);
      if (updatedBooking.status === 'checked_out') setInvoice(await hotelApi.getInvoice(booking.id));
      serviceForm.resetFields();
      serviceForm.setFieldsValue({ quantity: 1 });
      refreshBookings();
    } catch (err) {
      setDetailError(err.response?.data?.message || 'Không thể thêm dịch vụ');
    }
  };

  const checkOut = async () => {
    await finishCheckOut(true);
  };

  const finishCheckOut = async (settleRemaining) => {
    setDetailError('');
    try {
      const result = await hotelApi.checkout(booking.id, { settleRemaining, paymentMethod: 'pay_at_hotel' });
      setBooking(result.booking);
      setInvoice(result.invoice);
      refreshBookings();
    } catch (err) {
      setDetailError(err.response?.data?.message || 'Trả phòng thất bại');
    }
  };

  const settleInvoice = async () => {
    setDetailError('');
    setSettlingInvoice(true);
    try {
      const result = await hotelApi.settleInvoice(booking.id, 'pay_at_hotel');
      setBooking(result.booking);
      setInvoice(result.invoice);
      refreshBookings();
    } catch (err) {
      setDetailError(err.response?.data?.message || 'Không thể thu khoản còn lại');
    } finally {
      setSettlingInvoice(false);
    }
  };

  const changeBookingStatus = async (status) => {
    setUpdatingStatus(true);
    setDetailError('');
    try {
      setBooking(await hotelApi.updateBookingStatus(booking.id, status));
      refreshBookings();
    } catch (err) {
      setDetailError(err.response?.data?.message || 'Không thể cập nhật trạng thái đơn');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const statusLabel = (value) => BOOKING_STATUS[value] || value;
  const canAddServices = Boolean(
    (booking && ['pending_payment', 'confirmed', 'checked_in'].includes(booking.status))
    || (booking?.status === 'checked_out' && Number(invoice?.remainingAmount) > 0),
  );
  const visibleBookings = bookingFilter
    ? bookings.filter((item) => item.status === bookingFilter)
    : bookings;

  const bookingColumns = [
    { title: 'Mã đơn', dataIndex: 'bookingCode', render: (value) => <Typography.Text strong>{value}</Typography.Text> },
    { title: 'Khách đặt', dataIndex: 'guestName' },
    { title: 'Điện thoại', dataIndex: 'guestPhone' },
    { title: 'Loại phòng', dataIndex: 'roomTypeName' },
    { title: 'Nhận – trả', render: (_, item) => `${formatDate(item.checkIn)} – ${formatDate(item.checkOut)}` },
    { title: 'Ngày đặt', dataIndex: 'createdAt', render: (value) => formatDateTime(value) },
    { title: 'Trạng thái', dataIndex: 'status', render: (value) => <Tag color={STATUS_COLORS[value]}>{statusLabel(value)}</Tag> },
    { title: 'Thanh toán', dataIndex: 'paymentStatus', render: (value) => PAYMENT_STATUS[value] || value },
    { title: 'Tổng tiền', dataIndex: 'totalAmount', align: 'right', render: (value) => formatCurrency(value) },
    { title: '', key: 'action', render: (_, item) => <Button type="link" icon={<EyeOutlined />} onClick={() => loadBooking(item.bookingCode)}>Mở đơn</Button> },
  ];

  return (
    <div className="content-wrap admin-page front-desk-page">
      <div className="section-heading">
        <div>
          <Typography.Text className="eyebrow">LỄ TÂN</Typography.Text>
          <Typography.Title className="admin-page-title" level={2}>Quầy lễ tân</Typography.Title>
        </div>
        <Typography.Text type="secondary">Tra cứu và theo dõi các yêu cầu đặt phòng</Typography.Text>
      </div>
      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}

      {canViewBookingInbox && (
        <Card
          title="Yêu cầu đặt phòng mới nhất"
          extra={(
            <Space wrap>
              <Select
                allowClear
                placeholder="Mọi trạng thái"
                value={bookingFilter || undefined}
                onChange={(value) => setBookingFilter(value || '')}
                options={Object.entries(BOOKING_STATUS).map(([value, label]) => ({ value, label }))}
                style={{ width: 180 }}
              />
              <Button icon={<ReloadOutlined />} loading={bookingsLoading} onClick={refreshBookings}>Làm mới</Button>
            </Space>
          )}
        >
          {bookingListError && <Alert type="error" showIcon message={bookingListError} style={{ marginBottom: 16 }} />}
          <Table
            rowKey="id"
            loading={bookingsLoading}
            dataSource={visibleBookings}
            columns={bookingColumns}
            pagination={{ pageSize: 8, hideOnSinglePage: true }}
            scroll={{ x: 1050 }}
            locale={{ emptyText: 'Chưa có yêu cầu đặt phòng nào' }}
          />
        </Card>
      )}

      {canManageBooking && (
        <Card className="frontdesk-lookup-card" style={{ marginTop: 16 }}>
          <Form className="frontdesk-lookup" form={lookupForm} layout="inline" onFinish={(values) => loadBooking(values.value)}>
            <Form.Item name="value" rules={[{ required: true, message: 'Nhập mã đặt phòng hoặc số điện thoại' }]}>
              <Input placeholder="Mã đặt phòng / số điện thoại / mã QR" />
            </Form.Item>
            <Button type="primary" htmlType="submit" icon={<SearchOutlined />}>Tìm đơn đặt phòng</Button>
            <Button icon={<QrcodeOutlined />} onClick={openScanner}>Quét QR</Button>
          </Form>
        </Card>
      )}

      <Modal open={scanOpen} title="Quét mã QR trên điện thoại khách" footer={null} onCancel={closeScanner}>
        <Space direction="vertical" style={{ width: '100%' }}>
          <Alert type="info" showIcon message="Đưa mã QR trong email/đơn đặt phòng của khách vào khung hình hoặc tải ảnh QR lên. Mã QR chứa mã đặt phòng." />
          <div className="qr-scan-preview">
            <video ref={videoRef} muted playsInline style={{ width: '100%', maxHeight: 320, objectFit: 'contain' }} />
          </div>
          {scanError && <Alert type="warning" showIcon message={scanError} />}
          <Space wrap>
            {!scanning
              ? <Button type="primary" icon={<CameraOutlined />} onClick={startCamera}>Bật camera quét QR</Button>
              : <Button onClick={stopScanner}>Tạm dừng camera</Button>}
            <Button icon={<UploadOutlined />} onClick={() => fileInputRef.current?.click()}>Tải ảnh QR lên</Button>
            <input ref={fileInputRef} type="file" accept="image/*" onChange={scanFromImage} style={{ display: 'none' }} />
          </Space>
        </Space>
      </Modal>

      <Modal
        open={detailOpen}
        title={booking ? `Đơn đặt phòng #${booking.bookingCode}` : 'Chi tiết đơn đặt phòng'}
        footer={null}
        width={1120}
        onCancel={closeDetail}
        destroyOnHidden
        className="frontdesk-detail-modal"
        styles={{ body: { maxHeight: '75vh', overflowY: 'auto' } }}
      >
        {detailLoading ? (
          <div className="frontdesk-detail-loading"><Spin tip="Đang tải thông tin đơn..." /></div>
        ) : detailError && !booking ? (
          <Alert type="error" showIcon message={detailError} />
        ) : booking ? (
          <Space direction="vertical" size={16} style={{ width: '100%' }}>
            {detailError && <Alert type="error" showIcon message={detailError} />}
            <Row gutter={[16, 16]}>
          <Col xs={24} lg={12}>
            <Card
              title="Thông tin đặt phòng"
              extra={<Tag color={STATUS_COLORS[booking.status]}>{statusLabel(booking.status)}</Tag>}
            >
              <Descriptions column={1} size="small">
                <Descriptions.Item label="Khách hàng">{booking.guestName} · {booking.guestPhone}</Descriptions.Item>
                <Descriptions.Item label="Email">{booking.guestEmail}</Descriptions.Item>
                <Descriptions.Item label="Phòng">{booking.roomTypeName} · {booking.roomNumbers?.join(', ')}</Descriptions.Item>
                <Descriptions.Item label="Thời gian lưu trú">{formatDate(booking.checkIn)} → {formatDate(booking.checkOut)}</Descriptions.Item>
                <Descriptions.Item label="Ngày đặt">{formatDateTime(booking.createdAt)}</Descriptions.Item>
                <Descriptions.Item label="Tiền phòng">{formatCurrency(booking.roomAmount ?? booking.totalAmount)}</Descriptions.Item>
                <Descriptions.Item label="Dịch vụ đã ghi nhận">{formatCurrency(booking.servicesAmount || 0)}</Descriptions.Item>
                <Descriptions.Item label="Tổng hiện tại"><b>{formatCurrency(booking.totalAmount)}</b></Descriptions.Item>
                <Descriptions.Item label="Thanh toán">{PAYMENT_STATUS[booking.paymentStatus] || booking.paymentStatus}</Descriptions.Item>
                {booking.specialRequest && <Descriptions.Item label="Yêu cầu đặc biệt">{booking.specialRequest}</Descriptions.Item>}
              </Descriptions>
              {booking.status === 'pending_payment' && (
                <Space direction="vertical" style={{ width: '100%', marginTop: 20 }}>
                  <Alert
                    type="warning"
                    showIcon
                    message="Đơn chưa được thanh toán"
                    description="Xác nhận đơn để giữ phòng cho khách; khách sẽ thanh toán khi nhận phòng. Giao dịch thanh toán trực tuyến đang chờ sẽ bị hủy."
                  />
                  <Popconfirm
                    title="Xác nhận đơn đặt phòng này?"
                    description="Đơn sẽ chuyển sang trạng thái Đã xác nhận và email xác nhận sẽ được gửi cho khách."
                    okText="Xác nhận"
                    cancelText="Hủy"
                    onConfirm={confirmBooking}
                  >
                    <Button type="primary" icon={<CheckCircleOutlined />} loading={confirming}>Xác nhận đặt phòng</Button>
                  </Popconfirm>
                </Space>
              )}
              {canManageBooking && ['pending_payment', 'confirmed'].includes(booking.status) && (
                <Space wrap style={{ marginTop: 16 }}>
                  <Popconfirm
                    title="Hủy đơn đặt phòng này?"
                    description={booking.paymentStatus === 'success' ? 'Theo chính sách: hủy trước ngày nhận phòng sẽ hoàn tiền khoản đã thu; hủy trong ngày nhận phòng không hoàn tiền.' : 'Đơn sẽ bị hủy và các khoản giữ phòng đang chờ sẽ được giải phóng.'}
                    okText="Hủy đơn"
                    cancelText="Giữ đơn"
                    onConfirm={() => changeBookingStatus('cancelled')}
                  >
                    <Button danger icon={<CloseCircleOutlined />} loading={updatingStatus}>Hủy đơn</Button>
                  </Popconfirm>
                  {booking.status === 'confirmed' && (
                    <Popconfirm
                      title="Đánh dấu khách không đến?"
                      description="Đơn sẽ chuyển sang trạng thái Không đến."
                      okText="Xác nhận"
                      cancelText="Quay lại"
                      onConfirm={() => changeBookingStatus('no_show')}
                    >
                      <Button loading={updatingStatus}>Đánh dấu không đến</Button>
                    </Popconfirm>
                  )}
                </Space>
              )}
              {booking.status === 'confirmed' && (
                <Form form={checkInForm} layout="vertical" onFinish={checkIn} style={{ marginTop: 20 }}>
                  <Typography.Title level={5}>Thông tin giấy tờ nhận phòng</Typography.Title>
                  <Row gutter={12}>
                    <Col span={12}><Form.Item name="fullName" label="Họ và tên" initialValue={booking.guestName}><Input /></Form.Item></Col>
                    <Col span={12}><Form.Item name="documentType" label="Loại giấy tờ" initialValue="cccd"><Select options={[{ value: 'cccd', label: 'Căn cước công dân' }, { value: 'passport', label: 'Hộ chiếu' }]} /></Form.Item></Col>
                    <Col span={24}><Form.Item name="documentNumber" label="Số giấy tờ"><Input /></Form.Item></Col>
                  </Row>
                  <Button type="primary" htmlType="submit" icon={<LoginOutlined />}>Làm thủ tục nhận phòng</Button>
                </Form>
              )}
              {booking.status === 'checked_in' && (
                <Space direction="vertical" style={{ width: '100%', marginTop: 20 }}>
                  <Space wrap>
                    <Button type="primary" icon={<LogoutOutlined />} onClick={checkOut}>Trả phòng và thanh toán</Button>
                    <Popconfirm
                      title="Trả phòng, thu tiền sau?"
                      description="Đơn sẽ ở trạng thái Đã trả phòng cho đến khi hóa đơn được thanh toán đủ."
                      okText="Trả phòng"
                      cancelText="Quay lại"
                      onConfirm={() => finishCheckOut(false)}
                    >
                      <Button danger>Trả phòng, thu sau</Button>
                    </Popconfirm>
                  </Space>
                </Space>
              )}
              {booking.status === 'checked_out' && invoice?.remainingAmount > 0 && (
                <Space direction="vertical" style={{ width: '100%', marginTop: 20 }}>
                  <Alert type="warning" showIcon message={`Hóa đơn còn ${formatCurrency(invoice.remainingAmount)} chưa thanh toán.`} />
                  <Popconfirm
                    title="Xác nhận đã thu đủ khoản còn lại?"
                    description="Thao tác này ghi nhận thanh toán tại khách sạn và hoàn tất đơn."
                    okText="Đã thu tiền"
                    cancelText="Quay lại"
                    onConfirm={settleInvoice}
                  >
                    <Button type="primary" loading={settlingInvoice}>Thu khoản còn lại</Button>
                  </Popconfirm>
                </Space>
              )}
            </Card>
          </Col>
          <Col xs={24} lg={12}>
            <Card title="Dịch vụ phát sinh">
              {canAddServices && (
                <Space direction="vertical" style={{ width: '100%', marginBottom: 16 }}>
                  <Typography.Text type="secondary">
                    {booking.status === 'pending_payment'
                      ? 'Đơn đang chờ thanh toán: tiền cọc 30% được cập nhật theo dịch vụ đã thêm.'
                      : booking.status === 'checked_out'
                        ? 'Đơn đã trả phòng nhưng còn nợ: dịch vụ sẽ được cộng vào khoản còn phải thu.'
                        : 'Thêm dịch vụ khách đã gọi; khoản phí sẽ được cộng vào hóa đơn khi trả phòng.'}
                  </Typography.Text>
                  <Form form={serviceForm} layout="inline" onFinish={addService} initialValues={{ quantity: 1 }}>
                    <Form.Item name="serviceId" rules={[{ required: true, message: 'Chọn dịch vụ' }]}>
                      <Select style={{ width: 240 }} placeholder="Chọn dịch vụ" options={services.map((item) => ({ value: item.id, label: `${serviceLabel(item.name)} · ${formatCurrency(item.unitPrice)}` }))} />
                    </Form.Item>
                    <Form.Item name="quantity" rules={[{ required: true, message: 'Nhập số lượng' }]}>
                      <InputNumber min={1} max={20} placeholder="SL" />
                    </Form.Item>
                    <Button type="primary" htmlType="submit" icon={<PlusOutlined />}>Thêm dịch vụ</Button>
                  </Form>
                </Space>
              )}
              <Table
                size="small"
                pagination={false}
                rowKey="id"
                dataSource={charges}
                scroll={{ x: 520 }}
                columns={[
                  { title: 'Dịch vụ', dataIndex: 'serviceName', render: (value) => serviceLabel(value) },
                  { title: 'Số lượng', dataIndex: 'quantity' },
                  { title: 'Thành tiền', dataIndex: 'lineTotal', render: (value) => formatCurrency(value) },
                ]}
              />
            </Card>
            {invoice && (
              <Card
                title="Hóa đơn"
                style={{ marginTop: 16 }}
                extra={<Button size="small" icon={<PrinterOutlined />} onClick={() => window.print()}>In hóa đơn</Button>}
              >
                <Descriptions column={1}>
                  <Descriptions.Item label="Số hóa đơn">{invoice.invoice_number || invoice.invoiceNumber}</Descriptions.Item>
                  <Descriptions.Item label="Tiền phòng">{formatCurrency(invoice.roomAmount)}</Descriptions.Item>
                  <Descriptions.Item label="Dịch vụ">{formatCurrency(invoice.servicesAmount)}</Descriptions.Item>
                  <Descriptions.Item label="Tổng cộng"><b>{formatCurrency(invoice.totalAmount)}</b></Descriptions.Item>
                  <Descriptions.Item label="Đã thanh toán">{formatCurrency(invoice.paidAmount)}</Descriptions.Item>
                  <Descriptions.Item label="Còn lại">{formatCurrency(invoice.remainingAmount)}</Descriptions.Item>
                </Descriptions>
                <div className="invoice-print-area">
                  <h2>AURORA HOTEL</h2>
                  <h4>HÓA ĐƠN THANH TOÁN</h4>
                  <p><b>Số hóa đơn:</b> {invoice.invoice_number || invoice.invoiceNumber}</p>
                  <p><b>Mã đơn:</b> {booking.bookingCode}</p>
                  <p><b>Khách hàng:</b> {booking.guestName} · {booking.guestPhone}</p>
                  <p><b>Phòng:</b> {booking.roomTypeName} · {(booking.roomNumbers || []).join(', ')}</p>
                  <p><b>Thời gian lưu trú:</b> {formatDate(booking.checkIn)} → {formatDate(booking.checkOut)}</p>
                  <p><b>Ngày đặt:</b> {formatDateTime(booking.createdAt)}</p>
                  <table className="invoice-print-table">
                    <tbody>
                      <tr><td>Tiền phòng</td><td>{formatCurrency(invoice.roomAmount)}</td></tr>
                      <tr><td>Dịch vụ phát sinh</td><td>{formatCurrency(invoice.servicesAmount)}</td></tr>
                      <tr><td><b>Tổng cộng</b></td><td><b>{formatCurrency(invoice.totalAmount)}</b></td></tr>
                      <tr><td>Đã thanh toán</td><td>{formatCurrency(invoice.paidAmount)}</td></tr>
                      <tr><td>Còn lại</td><td>{formatCurrency(invoice.remainingAmount)}</td></tr>
                    </tbody>
                  </table>
                  <p style={{ marginTop: 24 }}>Cảm ơn quý khách đã sử dụng dịch vụ của Aurora Hotel!</p>
                </div>
              </Card>
            )}
          </Col>
            </Row>
          </Space>
        ) : null}
      </Modal>
    </div>
  );
}
