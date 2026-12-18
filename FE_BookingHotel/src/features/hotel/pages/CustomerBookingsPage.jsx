import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Descriptions, Empty, Input, List, Modal, Popconfirm, Rate, Space, Spin, Tag, Typography, Form } from 'antd';
import { CalendarOutlined, EnvironmentOutlined, QrcodeOutlined, SearchOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { hotelApi } from '../api/hotel.api';
import { formatCurrency, formatDate, formatDateTime } from '../../../utils/formatter';

const { Title, Text } = Typography;
const BOOKING_STATUS = { pending_payment: 'Chờ thanh toán', confirmed: 'Đã xác nhận', checked_in: 'Đang lưu trú', checked_out: 'Đã trả phòng', completed: 'Hoàn thành', cancelled: 'Đã hủy', expired: 'Đã hết hạn', no_show: 'Không đến' };
const PAYMENT_STATUS = { pending: 'Chờ thanh toán', success: 'Đã thanh toán', failed: 'Thanh toán thất bại', refunded: 'Đã hoàn tiền', cancelled: 'Đã hủy thanh toán' };

export default function CustomerBookingsPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrError, setQrError] = useState('');
  const [qrLoading, setQrLoading] = useState(false);
  const [reviewing, setReviewing] = useState(null);
  const [error, setError] = useState('');
  const [emailInfo, setEmailInfo] = useState('');
  const [resendingEmail, setResendingEmail] = useState(false);
  const [loading, setLoading] = useState(true);
  const [form] = Form.useForm();
  const detailRequestId = useRef(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await hotelApi.getBookings());
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải đơn đặt phòng');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    hotelApi.getBookings()
      .then((data) => { if (active) setItems(data); })
      .catch((err) => { if (active) setError(err.response?.data?.message || 'Không thể tải đơn đặt phòng'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const cancel = async (id) => {
    try {
      await hotelApi.cancelBooking(id);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể hủy đơn đặt phòng');
    }
  };

  const openDetail = async (item) => {
    const requestId = detailRequestId.current + 1;
    detailRequestId.current = requestId;
    setSelected(null);
    setQrDataUrl('');
    setQrError('');
    setQrLoading(false);
    try {
      const booking = await hotelApi.getBooking(item.id);
      if (requestId !== detailRequestId.current) return;
      setSelected(booking);
      if (!['confirmed', 'checked_in'].includes(booking.status)) return;
      setQrLoading(true);
      try {
        const result = await hotelApi.getBookingQr(item.id);
        if (requestId === detailRequestId.current) setQrDataUrl(result.qrDataUrl);
      } catch (err) {
        if (requestId === detailRequestId.current) {
          setQrError(err.response?.data?.message || 'Không thể tải mã QR check-in');
        }
      } finally {
        if (requestId === detailRequestId.current) setQrLoading(false);
      }
    } catch (err) {
      if (requestId === detailRequestId.current) {
        setError(err.response?.data?.message || 'Không thể tải chi tiết đơn đặt phòng');
      }
    }
  };

  const closeDetail = () => {
    detailRequestId.current += 1;
    setSelected(null);
    setQrDataUrl('');
    setQrError('');
    setQrLoading(false);
    setEmailInfo('');
  };

  const resendEmail = async () => {
    setResendingEmail(true);
    setEmailInfo('');
    try {
      const result = await hotelApi.resendConfirmationEmail(selected.id);
      setEmailInfo(result.sent ? 'Đã gửi lại email xác nhận kèm QR.' : 'Chưa gửi được email. Hãy kiểm tra cấu hình SMTP backend.');
    } catch (err) {
      setEmailInfo(err.response?.data?.message || 'Không thể gửi lại email');
    } finally {
      setResendingEmail(false);
    }
  };

  const submitReview = async (values) => {
    try {
      await hotelApi.createReview({ bookingId: reviewing.id, rating: values.rating, comment: values.comment });
      setReviewing(null);
      form.resetFields();
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể gửi đánh giá');
    }
  };

  const filteredItems = items.filter((item) => !query || (item.bookingCode || '').toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <main className="content-wrap">
      <div className="section-heading">
        <div><Text className="eyebrow">TÀI KHOẢN CỦA BẠN</Text><Title level={2}>Đơn đặt phòng</Title></div>
        <Space wrap className="booking-list-tools">
          <Input allowClear prefix={<SearchOutlined />} placeholder="Tra cứu theo mã đơn" value={query} onChange={(event) => setQuery(event.target.value)} />
          <Button type="primary" onClick={() => navigate('/#rooms')}>Đặt phòng mới</Button>
        </Space>
      </div>
      <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>Chính sách hủy: hủy trước ngày nhận phòng được miễn phí (hoàn tiền nếu đã thanh toán); hủy trong ngày nhận phòng không hoàn tiền.</Text>
      {error && <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />}
      {loading ? (
        <Card loading />
      ) : !items.length ? (
        <Card className="empty-bookings"><Empty description="Bạn chưa có đơn đặt phòng nào"><Text type="secondary">Khi đặt phòng, thông tin chuyến đi sẽ hiển thị tại đây.</Text><div><Button type="primary" onClick={() => navigate('/#rooms')}>Khám phá phòng</Button></div></Empty></Card>
      ) : !filteredItems.length ? (
        <Card><Empty description="Không tìm thấy mã đặt phòng phù hợp" /></Card>
      ) : (
        <List
          grid={{ gutter: 16, column: 1 }}
          dataSource={filteredItems}
          renderItem={(item) => (
            <List.Item>
              <Card className="booking-list-card">
                <div className="booking-list-details">
                  <Tag color={item.status === 'cancelled' ? 'default' : item.status === 'completed' ? 'green' : 'blue'}>{BOOKING_STATUS[item.status] || item.status}</Tag>
                  <Title level={4}>#{item.bookingCode}</Title>
                  <Space direction="vertical" size={5}>
                    <Text><EnvironmentOutlined /> {item.roomTypeName} {item.roomNumbers?.length ? `· Phòng ${item.roomNumbers.join(', ')}` : item.roomNumber ? `· Phòng ${item.roomNumber}` : ''}</Text>
                    <Text><CalendarOutlined /> {formatDate(item.checkIn)} → {formatDate(item.checkOut)} ({item.nights} đêm)</Text>
                    <Text strong>{formatCurrency(item.totalAmount)}</Text>
                  </Space>
                </div>
                <Space wrap>
                  {['pending_payment', 'confirmed'].includes(item.status) && (
                    <Popconfirm
                      title="Hủy đơn đặt phòng?"
                      description={item.paymentStatus === 'success'
                        ? 'Theo chính sách: hủy trước ngày nhận phòng sẽ được hoàn tiền; hủy trong ngày nhận phòng không hoàn tiền.'
                        : 'Đơn sẽ được hủy và phòng được giải phóng.'}
                      onConfirm={() => cancel(item.id)}
                      okText="Hủy đơn"
                      cancelText="Giữ lại"
                    >
                      <Button danger>Hủy đặt phòng</Button>
                    </Popconfirm>
                  )}
                  <Button onClick={() => openDetail(item)}>Chi tiết</Button>
                  {item.status === 'completed' && !item.reviewed && <Button onClick={() => setReviewing(item)}>Đánh giá</Button>}
                  {item.status === 'completed' && item.reviewed && <Typography.Text type="secondary">Đã đánh giá</Typography.Text>}
                </Space>
              </Card>
            </List.Item>
          )}
        />
      )}
      <Modal open={Boolean(selected)} title={selected ? `Đơn đặt phòng #${selected.bookingCode}` : ''} footer={null} onCancel={closeDetail}>
        {selected && <Space direction="vertical" style={{ width: '100%' }}>
          <Descriptions column={1}>
            <Descriptions.Item label="Trạng thái"><Tag>{BOOKING_STATUS[selected.status] || selected.status}</Tag></Descriptions.Item>
            <Descriptions.Item label="Ngày đặt">{formatDateTime(selected.createdAt)}</Descriptions.Item>
            <Descriptions.Item label="Khách hàng">{selected.guestName} · {selected.guestPhone}</Descriptions.Item>
            <Descriptions.Item label="Phòng">{selected.roomNumbers?.join(', ')}</Descriptions.Item>
            <Descriptions.Item label="Lưu trú">{formatDate(selected.checkIn)} → {formatDate(selected.checkOut)}</Descriptions.Item>
            <Descriptions.Item label="Tiền phòng">{formatCurrency(selected.roomAmount ?? selected.totalAmount)}</Descriptions.Item>
            {Number(selected.servicesAmount) > 0 && <Descriptions.Item label="Dịch vụ đã chọn / phát sinh">{formatCurrency(selected.servicesAmount)}</Descriptions.Item>}
            {selected.services?.map((service) => (
              <Descriptions.Item key={service.serviceId || service.serviceName} label={`${service.serviceName} × ${service.quantity}`}>
                {formatCurrency(service.lineTotal)}
              </Descriptions.Item>
            ))}
            <Descriptions.Item label="Tổng tiền">{formatCurrency(selected.totalAmount)}</Descriptions.Item>
            <Descriptions.Item label="Thanh toán">{PAYMENT_STATUS[selected.paymentStatus] || selected.paymentStatus}</Descriptions.Item>
          </Descriptions>
          <Card size="small" title={<><QrcodeOutlined /> Mã QR nhận phòng</>}>
            {qrLoading ? (
              <div className="qr-box"><Spin tip="Đang tải mã QR..." /></div>
            ) : qrDataUrl ? (
              <div className="qr-box">
                <img className="checkin-qr-image" src={qrDataUrl} alt={`Mã QR check-in cho đơn ${selected.bookingCode}`} />
                <Text type="secondary">Đưa mã QR này cho lễ tân để check-in.</Text>
                <Text copyable code>{selected.qrToken}</Text>
              </div>
            ) : qrError ? (
              <Alert type="error" showIcon message={qrError} description={selected.qrToken ? `Mã tra cứu dự phòng: ${selected.qrToken}` : null} />
            ) : (
              <Alert type="info" showIcon message="Mã QR check-in sẽ khả dụng sau khi đơn được xác nhận." />
            )}
          </Card>
          {['confirmed', 'checked_in'].includes(selected.status) && <>
            <Button loading={resendingEmail} onClick={resendEmail}>Gửi lại email xác nhận kèm mã QR</Button>
            {emailInfo && <Alert type={emailInfo.startsWith('Đã') ? 'success' : 'warning'} message={emailInfo} showIcon />}
          </>}
        </Space>}
      </Modal>
      <Modal open={Boolean(reviewing)} title="Đánh giá sau lưu trú" onCancel={() => setReviewing(null)} onOk={() => form.submit()}>
        <Form form={form} layout="vertical" onFinish={submitReview}>
          <Form.Item name="rating" label="Số sao" rules={[{ required: true }]}><Rate /></Form.Item>
          <Form.Item name="comment" label="Nhận xét"><Input.TextArea rows={4} /></Form.Item>
        </Form>
      </Modal>
    </main>
  );
}
