import { useState } from 'react';
import { Avatar, Button, Divider, Popover, Tag, Typography } from 'antd';
import { CalendarOutlined, DownOutlined, LockOutlined, LogoutOutlined, UserOutlined, WarningOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABEL } from '../constants/roles';

const ROLE_TAG_COLOR = {
  admin: 'red',
  manager: 'gold',
  receptionist: 'blue',
  housekeeping: 'purple',
  customer: 'green',
};

/** Chữ cái đầu của họ tên, dùng làm avatar khi tài khoản không có ảnh */
const initialOf = (name) => (name || '').trim().charAt(0).toUpperCase();

/**
 * Nút tài khoản ở góc phải header: bấm vào mở panel thông tin tài khoản + nút đăng xuất.
 * Dùng chung cho trang khách (SiteLayout) và trang quản trị (AdminLayout).
 *
 * @param {object} props
 * @param {string} [props.changePasswordPath] - route đổi mật khẩu theo từng khu vực
 * @param {boolean} [props.showMyBookings] - hiện lối tắt "Đơn của tôi" (trang khách)
 */
export default function AccountPanel({ changePasswordPath = '/change-password', showMyBookings = false }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  // Sau logout user = null nhưng component còn một nhịp render trước khi chuyển trang.
  if (!user) return null;

  const initial = initialOf(user.fullName);

  const go = (path) => {
    setOpen(false);
    navigate(path);
  };

  const signOut = async () => {
    setOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  const content = (
    <div className="account-panel">
      <div className="account-panel-head">
        <Avatar size={44} className="account-avatar">{initial || <UserOutlined />}</Avatar>
        <div className="account-panel-id">
          <Typography.Text strong className="account-panel-name">{user.fullName}</Typography.Text>
          <Typography.Text type="secondary" className="account-panel-email">{user.email}</Typography.Text>
          <Tag color={ROLE_TAG_COLOR[user.role]} className="account-panel-role">{ROLE_LABEL[user.role] ?? user.role}</Tag>
        </div>
      </div>
      {user.mustChangePassword && (
        <div className="account-panel-warn"><WarningOutlined /> Tài khoản đang dùng mật khẩu mặc định, bạn nên đổi mật khẩu.</div>
      )}
      <Divider />
      <div className="account-panel-actions">
        {showMyBookings && user.role === 'customer' && (
          <Button type="text" block icon={<CalendarOutlined />} onClick={() => go('/my-bookings')}>Đơn của tôi</Button>
        )}
        <Button type="text" block icon={<LockOutlined />} onClick={() => go(changePasswordPath)}>Đổi mật khẩu</Button>
        <Button type="text" block danger icon={<LogoutOutlined />} onClick={signOut}>Đăng xuất</Button>
      </div>
    </div>
  );

  return (
    <Popover
      content={content}
      trigger="click"
      placement="bottomRight"
      open={open}
      onOpenChange={setOpen}
      arrow={false}
    >
      <Button type="text" className="account-trigger" aria-label="Thông tin tài khoản">
        <Avatar size="small" className="account-avatar">{initial || <UserOutlined />}</Avatar>
        <span className="account-name">{user.fullName}</span>
        <DownOutlined className="account-caret" />
      </Button>
    </Popover>
  );
}
