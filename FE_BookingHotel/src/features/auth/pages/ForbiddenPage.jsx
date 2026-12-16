import { Result, Button, Space, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { ROLE_LABEL } from '../../../constants/roles';
import { homePathOf } from '../../../routes/paths';

const { Text } = Typography;

export default function ForbiddenPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const switchAccount = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <main className="standalone-status">
      <button type="button" className="brand status-brand" aria-label="Aurora Hotel - trang chủ" onClick={() => navigate('/')}>
        <span className="brand-mark">A</span><span><b>AURORA</b><small>HOTEL BOOKING</small></span>
      </button>
      <Result
        status="403"
        title="Bạn chưa có quyền truy cập"
        subTitle={(
          <>
            Trang này chỉ dành cho một số vai trò nhất định.
            {user && <div className="status-user"><Text type="secondary">Đang đăng nhập: <Text strong>{user.email}</Text> ({ROLE_LABEL[user.role] ?? user.role})</Text></div>}
          </>
        )}
        extra={(
          <Space wrap>
            {user && <Button type="primary" onClick={() => navigate(homePathOf(user.role), { replace: true })}>Về trang của tôi</Button>}
            <Button onClick={switchAccount}>{user ? 'Đăng nhập tài khoản khác' : 'Đăng nhập'}</Button>
          </Space>
        )}
      />
    </main>
  );
}
