import { useState } from 'react';
import { Alert, Button, Card, Descriptions, Form, Input, Popconfirm, Space, Tag, Typography } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { useSearchParams } from 'react-router-dom';
import { hotelApi } from '../api/hotel.api';
import { formatCurrency, formatDate, formatDateTime } from '../../../utils/formatter';

const BOOKING_STATUS = {
  pending_payment: 'Chờ thanh toán',
  confirmed: 'Đã xác nhận',
  checked_in: 'Đang lưu trú',
  checked_out: 'Đã trả phòng',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy',
  expired: 'Đã hết hạn',
  no_show: 'Không đến',
};
const PAYMENT_STATUS = {
  pending: 'Chờ thanh toán',
  success: 'Đã thanh toán',
  failed: 'Thanh toán thất bại',
  refunded: 'Đã hoàn tiền',
  cancelled: 'Đã hủy thanh toán',
};

export default function BookingLookupPage() {
  const [params] = useSearchParams();
  const [form] = Form.useForm();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const lookup = async (values) => {
    setLoading(true);
    setBooking(null);
    setError('');
    setNotice('');
    try {
      setBooking(await hotelApi.lookupBooking(values.bookingCode, values.guestPhone));
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tra cứu đơn đặt phòng');
    } finally {
      setLoading(false);
    }
  };

  const cancel = async () => {
    setCancelling(true);
    setError('');
    setNotice('');
    try {
      const guestPhone = form.getFieldValue('guestPhone');
      const updated = await hotelApi.cancelBookingByCode(booking.bookingCode, guestPhone);
      setBooking(updated);
      setNotice(updated.paymentStatus === 'refunded'
        ? 'Đơn đặt phòng đã được hủy và khoản thanh toán sẽ được hoàn trả theo chính sách.'
        : 'Đơn đặt phòng đã được hủy.');
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể hủy đơn đặt phòng');
    } finally {
      setCancelling(false);
    }
  };

  const canCancel = booking && ['pending_payment', 'confirmed'].includes(booking.status);

  return (
    <main className="content-wrap narrow">
      <Card className="booking-card">
        <Typography.Title level={2}>Tra cứu đơn đặt phòng</Typography.Title>
        <Typography.Paragraph type="secondary">
          Nhập mã đặt phòng và số điện thoại đã dùng khi đặt. Chính sách hủy: miễn phí trước ngày nhận phòng (hoàn tiền nếu đã thanh toán); hủy trong ngày nhận phòng không hoàn tiền.
        </Typography.Paragraph>
        <Form
          form={form}
          layout="vertical"
          initialValues={{ bookingCode: params.get('code') || '' }}
          onFinish={lookup}
        >
          <Form.Item name="bookingCode" label="Mã đặt phòng" rules={[{ required: true, message: 'Nhập mã đặt phòng' }]}>
            <Input placeholder="Ví dụ: BK-12AB34CD56EF7890" autoCapitalize="characters" />
          </Form.Item>
          <Form.Item
            name="guestPhone"
            label="Số điện thoại người đặt"
            rules={[
              { required: true, message: 'Nhập số điện thoại đã dùng khi đặt' },
              { pattern: /^[0-9+().\s-]{8,20}$/, message: 'Số điện thoại không hợp lệ' },
            ]}
          >
            <Input placeholder="Số điện thoại đã dùng khi đặt" />
          </Form.Item>
          <Button type="primary" htmlType="submit" icon={<SearchOutlined />} loading={loading}>Tra cứu đơn</Button>
        </Form>
        {error && <Alert type="error" showIcon message={error} style={{ marginTop: 16 }} />}
        {notice && <Alert type="success" showIcon message={notice} style={{ marginTop: 16 }} />}
      </Card>

      {booking && (
        <Card title={`Đơn đặt phòng #${booking.bookingCode}`} style={{ marginTop: 16 }}>
          <Descriptions column={1}>
            <Descriptions.Item label="Trạng thái">
              <Tag>{BOOKING_STATUS[booking.status] || booking.status}</Tag>
            </Descriptions.Item>
            <Descriptions.Item label="Ngày đặt">{formatDateTime(booking.createdAt)}</Descriptions.Item>
            <Descriptions.Item label="Khách hàng">{booking.guestName}</Descriptions.Item>
            <Descriptions.Item label="Loại phòng">{booking.roomTypeName}</Descriptions.Item>
            <Descriptions.Item label="Phòng">{booking.roomNumbers?.join(', ') || booking.roomNumber || 'Chưa phân phòng'}</Descriptions.Item>
            <Descriptions.Item label="Ngày lưu trú">{formatDate(booking.checkIn)} → {formatDate(booking.checkOut)} ({booking.nights} đêm)</Descriptions.Item>
            <Descriptions.Item label="Tiền phòng">{formatCurrency(booking.roomAmount ?? booking.totalAmount)}</Descriptions.Item>
            {Number(booking.servicesAmount) > 0 && <Descriptions.Item label="Dịch vụ đã chọn / phát sinh">{formatCurrency(booking.servicesAmount)}</Descriptions.Item>}
            {booking.services?.map((service) => (
              <Descriptions.Item key={service.serviceId || service.serviceName} label={`${service.serviceName} × ${service.quantity}`}>
                {formatCurrency(service.lineTotal)}
              </Descriptions.Item>
            ))}
            <Descriptions.Item label="Tổng tiền">{formatCurrency(booking.totalAmount)}</Descriptions.Item>
            <Descriptions.Item label="Tiền cọc">{formatCurrency(booking.depositAmount)}</Descriptions.Item>
            <Descriptions.Item label="Giảm giá">{formatCurrency(booking.discountAmount)}</Descriptions.Item>
            <Descriptions.Item label="Thanh toán">{PAYMENT_STATUS[booking.paymentStatus] || booking.paymentStatus}</Descriptions.Item>
          </Descriptions>
          <Space wrap>
            {canCancel && (
              <Popconfirm
                title="Hủy đơn đặt phòng này?"
                description={booking.paymentStatus === 'success'
                  ? 'Theo chính sách: hủy trước ngày nhận phòng sẽ được hoàn tiền; hủy trong ngày nhận phòng không hoàn tiền.'
                  : 'Đơn sẽ được hủy và phòng được giải phóng.'}
                okText="Hủy đơn"
                cancelText="Giữ đơn"
                onConfirm={cancel}
              >
                <Button danger loading={cancelling}>Hủy đơn đặt phòng</Button>
              </Popconfirm>
            )}
          </Space>
        </Card>
      )}
    </main>
  );
}
