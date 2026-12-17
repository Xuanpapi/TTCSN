import { useState } from 'react';
import { Alert, Button, Card, Divider, Form, Input, Typography } from 'antd';
import { LockOutlined, MailOutlined, UserOutlined } from '@ant-design/icons';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { safeRedirectPath } from '../../../routes/paths';
import { getErrorMessage } from '../../../lib/axiosClient';

const { Title, Text } = Typography;
const demoAccounts = [
  { role: 'Khách hàng', email: 'customer@hotel.local', password: 'Customer@123' },
  { role: 'Lễ tân', email: 'reception@hotel.local', password: 'Staff@123' },
  { role: 'Quản lý phòng', email: 'housekeeping@hotel.local', password: 'Staff@123' },
  { role: 'Quản trị viên', email: 'admin@hotel.local', password: 'Admin@123' },
];

export default function LoginPage() {
  const { login, sessionNotice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form] = Form.useForm();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async ({ email, password }) => {
    setLoading(true);
    setError('');
    try {
      const user = await login(email.trim(), password);
      navigate(safeRedirectPath(user.role, location.state?.from));
    } catch (err) {
      setError(getErrorMessage(err, 'Đăng nhập thất bại'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-visual">
        <button type="button" className="brand auth-visual-brand" aria-label="Aurora Hotel - trang chủ" onClick={() => navigate('/')}>
          <span className="brand-mark large">A</span>
          <span><b>AURORA</b><small>HOTEL BOOKING</small></span>
        </button>
        <div className="auth-visual-copy">
          <Text className="auth-kicker">CHÀO MỪNG TRỞ LẠI</Text>
          <Title>Khoảng nghỉ<br />đang chờ bạn.</Title>
          <Text>Đăng nhập để xem lại hành trình, quản lý đặt phòng và tiếp tục lên kế hoạch cho kỳ nghỉ.</Text>
        </div>
        <Text className="auth-photo-caption">Một kỳ nghỉ bắt đầu từ cảm giác được chào đón.</Text>
      </section>
      <main className="auth-panel">
        <Card className="auth-card">
          <div className="brand-inline"><span className="brand-mark">A</span><b>AURORA HOTEL</b></div>
          <Title level={2}>Đăng nhập</Title>
          <Text type="secondary">Dùng email đã đăng ký để tiếp tục.</Text>
          {(error || sessionNotice) && <Alert style={{ marginTop: 20 }} type="error" showIcon message={error || sessionNotice} />}
          <Form form={form} layout="vertical" onFinish={submit} style={{ marginTop: 24 }}>
            <Form.Item label="Email" name="email" rules={[{ required: true, type: 'email', message: 'Nhập email hợp lệ' }]}>
              <Input size="large" prefix={<MailOutlined />} placeholder="name@example.com" autoComplete="email" />
            </Form.Item>
            <Form.Item label="Mật khẩu" name="password" rules={[{ required: true, message: 'Nhập mật khẩu' }]}>
              <Input.Password size="large" prefix={<LockOutlined />} placeholder="Mật khẩu" autoComplete="current-password" />
            </Form.Item>
            <Button type="primary" size="large" block htmlType="submit" loading={loading}>Đăng nhập</Button>
          </Form>
          <div className="login-hint">Chưa có tài khoản? <Link to="/register">Tạo tài khoản khách hàng</Link></div>
          <Divider plain>Tài khoản dùng thử</Divider>
          <Text className="demo-instruction" type="secondary">Chọn một vai trò để điền thông tin đăng nhập.</Text>
          <div className="demo-accounts">
            {demoAccounts.map((account) => (
              <Button key={account.email} icon={<UserOutlined />} onClick={() => form.setFieldsValue({ email: account.email, password: account.password })}>
                {account.role}
              </Button>
            ))}
          </div>
        </Card>
      </main>
    </div>
  );
}
