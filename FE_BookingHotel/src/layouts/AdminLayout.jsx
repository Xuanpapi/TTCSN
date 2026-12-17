import { useState } from 'react';
import { Layout, Menu, Button, Drawer } from 'antd';
import { DashboardOutlined, HomeOutlined, LoginOutlined, ClearOutlined, SettingOutlined, MenuOutlined } from '@ant-design/icons';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AccountPanel from '../components/AccountPanel';

const { Header, Sider, Content } = Layout;

export default function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // Đặt sau toàn bộ hook: sau logout state user = null nhưng layout còn render một nhịp
  // trước khi RoleRoute chuyển hướng, đọc user.role sẽ làm trắng cả trang.
  if (!user) return null;
  const isManager = user.role === 'admin' || user.role === 'manager';
  const isReceptionist = user.role === 'receptionist';
  const isHousekeeping = user.role === 'housekeeping';
  const menu = [
    ...(!isHousekeeping ? [{ key: '/admin/dashboard', icon: <DashboardOutlined />, label: 'Tổng quan' }] : []),
    ...(isManager || isReceptionist ? [{ key: '/admin/front-desk', icon: <LoginOutlined />, label: 'Quầy lễ tân' }] : []),
    { key: '/admin/rooms', icon: <HomeOutlined />, label: 'Sơ đồ phòng' },
    ...(!isReceptionist ? [{ key: '/admin/housekeeping', icon: <ClearOutlined />, label: 'Dọn phòng' }] : []),
    ...(isManager ? [{ key: '/admin/management', icon: <SettingOutlined />, label: 'Giá & khuyến mãi' }] : []),
  ];
  const openRoute = (path) => {
    navigate(path);
    setMobileMenuOpen(false);
  };
  const renderNavigationMenu = () => (
    <Menu
      mode="inline"
      selectedKeys={[location.pathname]}
      items={menu}
      onClick={({ key }) => openRoute(key)}
    />
  );

  return (
    <Layout className="admin-shell">
      <Header className="admin-header">
        <div className="admin-header-left">
          <Button className="admin-menu-trigger" type="text" aria-label="Mở điều hướng quản trị" icon={<MenuOutlined />} onClick={() => setMobileMenuOpen(true)} />
          <div className="admin-brand"><span className="brand-mark">A</span><b>AURORA HOTEL</b></div>
        </div>
        <div className="admin-header-actions">
          <AccountPanel changePasswordPath="/admin/change-password" />
        </div>
      </Header>
      <Layout className="admin-main">
        <Sider className="admin-sidebar" width={244} breakpoint="lg" collapsedWidth="0" trigger={null}>
          {renderNavigationMenu()}
        </Sider>
        <Content className="admin-content"><Outlet /></Content>
      </Layout>
      <Drawer title={<span className="admin-brand"><span className="brand-mark">A</span><b>AURORA HOTEL</b></span>} open={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} placement="left" width={288}>
        <div className="admin-mobile-menu">{renderNavigationMenu()}</div>
      </Drawer>
    </Layout>
  );
}
