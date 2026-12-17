import { useState } from 'react';
import { Alert, Button, Card, Form, Input, Typography } from 'antd';
import { LockOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../../../lib/authApi';
import { useAuth } from '../../../context/AuthContext';
import { getErrorMessage } from '../../../lib/axiosClient';
import { homePathOf } from '../../../routes/paths';

export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const { updateUser, user } = useAuth();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async ({ oldPassword, newPassword }) => {
    setLoading(true);
    setError('');
    try {
      const result = await authApi.changePassword({ oldPassword, newPassword });
      updateUser({ mustChangePassword: false });
      navigate(user.role === 'customer' ? '/my-bookings' : homePathOf(user.role));
      return result;
    } catch (err) {
      setError(getErrorMessage(err, 'Không thể đổi mật khẩu'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="content-wrap narrow password-page">
      <Card className="booking-card password-card">
        <Typography.Text className="eyebrow">BẢO MẬT TÀI KHOẢN</Typography.Text>
        <Typography.Title level={2}>Đổi mật khẩu</Typography.Title>
        <Typography.Text type="secondary">Bảo vệ tài khoản bằng mật khẩu mới.</Typography.Text>
        {error && <Alert style={{ marginTop: 16 }} type="error" showIcon message={error} />}
        <Form layout="vertical" onFinish={submit} style={{ marginTop: 24 }}>
          <Form.Item label="Mật khẩu hiện tại" name="oldPassword" rules={[{ required: true }]}>
            <Input.Password prefix={<LockOutlined />} autoComplete="current-password" />
          </Form.Item>
          <Form.Item label="Mật khẩu mới" name="newPassword" rules={[{ required: true, min: 8, pattern: /^(?=.*[A-Za-z])(?=.*\d)/, message: 'Mật khẩu từ 8 ký tự, gồm chữ và số' }]}>
            <Input.Password prefix={<LockOutlined />} autoComplete="new-password" />
          </Form.Item>
          <Form.Item
            name="confirmPassword"
            label="Nhập lại mật khẩu mới"
            dependencies={['newPassword']}
            rules={[
              { required: true, message: 'Nhập lại mật khẩu mới' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  return !value || getFieldValue('newPassword') === value
                    ? Promise.resolve()
                    : Promise.reject(new Error('Mật khẩu xác nhận không khớp'));
                },
              }),
            ]}
          >
            <Input.Password prefix={<LockOutlined />} autoComplete="new-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={loading}>Lưu mật khẩu mới</Button>
        </Form>
      </Card>
    </main>
  );
}
