import { useEffect, useState } from 'react';
import { Alert, Button, Card, Col, Empty, Progress, Row, Statistic, Table, Typography } from 'antd';
import { CalendarOutlined, DollarOutlined, HomeOutlined, ReloadOutlined, TeamOutlined } from '@ant-design/icons';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { hotelApi } from '../api/hotel.api';
import { formatCurrency } from '../../../utils/formatter';

const { Title, Text } = Typography;
const BOOKING_STATUS = { pending_payment: 'Chờ thanh toán', confirmed: 'Đã xác nhận', checked_in: 'Đang lưu trú', checked_out: 'Đã trả phòng', completed: 'Hoàn thành', cancelled: 'Đã hủy', expired: 'Đã hết hạn', no_show: 'Không đến' };
const PAYMENT_METHOD = { pay_at_hotel: 'Thanh toán tại khách sạn', vietqr: 'VietQR', vnpay: 'VNPay', momo: 'MoMo', card: 'Thẻ ngân hàng', bank_transfer: 'Chuyển khoản' };

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([hotelApi.getDashboard(), hotelApi.getAnalytics()])
      .then(([dashboard, chart]) => {
        if (!active) return;
        setData(dashboard);
        setAnalytics(chart);
        setError('');
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Không thể tải dữ liệu tổng quan.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reloadKey]);

  if (loading && !data) return <div className="content-wrap"><Card loading /></div>;

  return (
    <div className="content-wrap admin-page">
      <div className="section-heading">
        <div><Text className="eyebrow">VẬN HÀNH KHÁCH SẠN</Text><Title level={2}>Tổng quan thống kê</Title></div>
        <Button icon={<ReloadOutlined />} loading={loading} onClick={() => { setLoading(true); setReloadKey((key) => key + 1); }}>Làm mới</Button>
      </div>
      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 18 }} action={<Button size="small" onClick={() => { setLoading(true); setReloadKey((key) => key + 1); }}>Thử lại</Button>} />}
      {data && analytics && <>
        <Row gutter={[16, 16]} className="admin-kpis">
          <Col xs={12} md={8} xl={4}><Card><Statistic title="Tổng doanh thu" value={formatCurrency(data.revenue.total)} prefix={<DollarOutlined />} /></Card></Col>
          <Col xs={12} md={8} xl={4}><Card><Statistic title="Doanh thu tháng" value={formatCurrency(data.revenue.thisMonth)} prefix={<DollarOutlined />} /></Card></Col>
          <Col xs={12} md={8} xl={4}><Card><Statistic title="Tổng số lượt đặt phòng" value={data.bookings.total} prefix={<CalendarOutlined />} /></Card></Col>
          <Col xs={12} md={8} xl={4}><Card><Statistic title="Khách đang lưu trú" value={data.bookings.checked_in} prefix={<TeamOutlined />} /></Card></Col>
          <Col xs={12} md={8} xl={4}><Card><Statistic title="Tổng số phòng" value={data.rooms.total} prefix={<HomeOutlined />} /></Card></Col>
          <Col xs={12} md={8} xl={4}><Card><Statistic title="Tỷ lệ hủy phòng" value={data.bookings.cancellationRate} suffix="%" /></Card></Col>
        </Row>
        <Row gutter={[16, 16]} className="dashboard-row">
          <Col xs={24} lg={8}>
            <Card title="Tỷ lệ sử dụng phòng" className="dashboard-card">
              <div className="occupancy-content">
                <Progress type="circle" percent={analytics.occupancy.rate} strokeColor="#2D7568" trailColor="#e9eee9" />
                <div className="dashboard-note">{analytics.occupancy.occupied}/{analytics.occupancy.rooms} phòng đang sử dụng · {analytics.occupancy.available} còn trống</div>
                <Text type="secondary">Công suất tính theo trạng thái phòng hiện tại</Text>
              </div>
            </Card>
          </Col>
          <Col xs={24} lg={16}>
            <Card title="Doanh thu 30 ngày gần nhất" className="dashboard-card">
              {analytics.revenueByDay?.length ? (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={analytics.revenueByDay} margin={{ top: 10, right: 12, bottom: 4, left: 4 }}>
                    <CartesianGrid stroke="#e7ece7" strokeDasharray="3 5" vertical={false} />
                    <XAxis dataKey="date" tickLine={false} axisLine={false} tickFormatter={(value) => { const [, month, day] = String(value).split('-'); return day && month ? `${day}/${month}` : value; }} />
                    <YAxis tickLine={false} axisLine={false} width={66} tickFormatter={(value) => `${Math.round(value / 1000000)}tr`} />
                    <Tooltip formatter={(value) => [formatCurrency(value), 'Doanh thu']} />
                    <Bar dataKey="revenue" fill="#2D7568" radius={[5, 5, 0, 0]} maxBarSize={38} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có dữ liệu doanh thu trong khoảng thời gian này" />}
            </Card>
          </Col>
        </Row>
        <Row gutter={[16, 16]} className="dashboard-row">
          <Col xs={24} lg={12}>
            <Card title="Đơn đặt phòng theo trạng thái" className="dashboard-card">
              <Table
                pagination={false}
                rowKey="status"
                dataSource={analytics.bookingsByStatus}
                locale={{ emptyText: 'Chưa có đơn đặt phòng để hiển thị' }}
                columns={[
                  { title: 'Trạng thái', dataIndex: 'status', render: (value) => BOOKING_STATUS[value] || value },
                  { title: 'Số lượng', dataIndex: 'count', align: 'right' },
                ]}
              />
            </Card>
          </Col>
          <Col xs={24} lg={12}>
            <Card title="Phương thức thanh toán" className="dashboard-card">
              {analytics.paymentMethods?.length ? (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={analytics.paymentMethods} margin={{ top: 10, right: 10, bottom: 4, left: 0 }}>
                    <CartesianGrid stroke="#e7ece7" strokeDasharray="3 5" vertical={false} />
                    <XAxis dataKey="method" tickFormatter={(value) => PAYMENT_METHOD[value] || value} tickLine={false} axisLine={false} />
                    <YAxis tickLine={false} axisLine={false} width={66} tickFormatter={(value) => `${Math.round(value / 1000000)}tr`} />
                    <Tooltip labelFormatter={(value) => PAYMENT_METHOD[value] || value} formatter={(value) => [formatCurrency(value), 'Số tiền']} />
                    <Bar dataKey="amount" fill="#2D7568" radius={[5, 5, 0, 0]} maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có giao dịch thanh toán để thống kê" />}
            </Card>
          </Col>
        </Row>
      </>}
    </div>
  );
}
