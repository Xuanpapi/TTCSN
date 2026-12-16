import { Layout, Button, Space, Drawer } from 'antd';
import { CalendarOutlined, LoginOutlined, LogoutOutlined, MenuOutlined } from '@ant-design/icons';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABEL } from '../constants/roles';
import AccountPanel from '../components/AccountPanel';

const { Header, Content, Footer } = Layout;
export default function SiteLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => {
    if (!location.hash) return;
    requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }));
  }, [location.hash, location.pathname]);
  const closeMobile = () => setMobileOpen(false);
  const signOut = async () => {
    await logout();
    closeMobile();
    navigate('/login', { replace: true });
  };
  const goToRooms = () => {
    closeMobile();
    navigate('/#rooms');
  };
  const accountActions = !isAuthenticated ? (
    <Space>
      <Button type="text" onClick={() => navigate('/register')}>Đăng ký</Button>
      <Button type="primary" icon={<LoginOutlined />} onClick={() => navigate('/login')}>Đăng nhập</Button>
    </Space>
  ) : (
    <AccountPanel showMyBookings />
  );
  return (
    <Layout className="site-shell">
      <Header className="site-header">
        <div className="site-header-inner">
          <button type="button" className="brand" aria-label="Aurora Hotel - trang chủ" onClick={() => navigate('/')}>
            <span className="brand-mark">A</span>
            <span><b>AURORA</b><small>HOTEL BOOKING</small></span>
          </button>
          <nav className="site-desktop-nav" aria-label="Điều hướng chính">
            <Button type="text" onClick={goToRooms}>Phòng nghỉ</Button>
            {isAuthenticated && user.role === 'customer' && <Button type="text" icon={<CalendarOutlined />} onClick={() => navigate('/my-bookings')}>Đơn của tôi</Button>}
            <Button type="text" onClick={() => navigate('/booking-lookup')}>Tra cứu đơn</Button>
          </nav>
          <div className="site-header-actions">{accountActions}</div>
          <Button className="site-mobile-trigger" type="text" aria-label="Mở menu" icon={<MenuOutlined />} onClick={() => setMobileOpen(true)} />
        </div>
      </Header>
      <Content><Outlet /></Content>
      <Footer className="site-footer">© 2026 Aurora Hotel · Đặt phòng trực tiếp, minh bạch và thuận tiện</Footer>
      <Drawer title={<span className="brand-inline"><span className="brand-mark">A</span><b>AURORA HOTEL</b></span>} open={mobileOpen} onClose={closeMobile} placement="right" width={320}>
        <div className="mobile-nav-content">
          <Button type="text" onClick={goToRooms}>Phòng nghỉ</Button>
          {isAuthenticated && user.role === 'customer' && <Button type="text" icon={<CalendarOutlined />} onClick={() => { closeMobile(); navigate('/my-bookings'); }}>Đơn của tôi</Button>}
          <Button type="text" onClick={() => { closeMobile(); navigate('/booking-lookup'); }}>Tra cứu đơn</Button>
          {!isAuthenticated ? (
            <>
              <Button type="text" onClick={() => { closeMobile(); navigate('/register'); }}>Tạo tài khoản</Button>
              <Button type="primary" icon={<LoginOutlined />} onClick={() => { closeMobile(); navigate('/login'); }}>Đăng nhập</Button>
            </>
          ) : (
            <>
              <div className="mobile-account-label">
                <div>{user.fullName} · {ROLE_LABEL[user.role]}</div>
                <div>{user.email}</div>
              </div>
              <Button type="text" onClick={() => { closeMobile(); navigate('/change-password'); }}>Đổi mật khẩu</Button>
              <Button type="text" danger icon={<LogoutOutlined />} onClick={signOut}>Đăng xuất</Button>
            </>
          )}
        </div>
      </Drawer>
    </Layout>
  );
}
