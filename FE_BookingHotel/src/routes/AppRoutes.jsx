import { Navigate, Route, Routes } from 'react-router-dom';
import { Spin } from 'antd';
import { useAuth } from '../context/AuthContext';
import { homePathOf, safeRedirectPath } from './paths';
import { MANAGEMENT_ROLES, ROLES, STAFF_ROLES } from '../constants/roles';
import RoleRoute from './RoleRoute';
import SiteLayout from '../layouts/SiteLayout';
import AdminLayout from '../layouts/AdminLayout';
import HomePage from '../features/hotel/pages/HomePage';
import BookingPage from '../features/hotel/pages/BookingPage';
import BookingLookupPage from '../features/hotel/pages/BookingLookupPage';
import CustomerBookingsPage from '../features/hotel/pages/CustomerBookingsPage';
import AdminDashboardPage from '../features/hotel/pages/AdminDashboardPage';
import RoomsPage from '../features/hotel/pages/RoomsPage';
import FrontDeskPage from '../features/hotel/pages/FrontDeskPage';
import HousekeepingPage from '../features/hotel/pages/HousekeepingPage';
import ManagementPage from '../features/hotel/pages/ManagementPage';
import RoomTypeDetailPage from '../features/hotel/pages/RoomTypeDetailPage';
import LoginPage from '../features/auth/pages/LoginPage';
import RegisterPage from '../features/auth/pages/RegisterPage';
import ChangePasswordPage from '../features/auth/pages/ChangePasswordPage';
import NotFoundPage from '../features/auth/pages/NotFoundPage';
import ForbiddenPage from '../features/auth/pages/ForbiddenPage';

function Root() { const { isAuthenticated, user } = useAuth(); return isAuthenticated && STAFF_ROLES.includes(user.role) ? <Navigate to={homePathOf(user.role)} replace /> : <HomePage />; }
function GuestRoute({ children }) {
  const { isAuthenticated, user } = useAuth();
  if (isAuthenticated) return <Navigate to={safeRedirectPath(user.role)} replace />;
  return children;
}
export default function AppRoutes() {
  const { initializing } = useAuth();
  // Chờ kiểm tra phiên với server (/auth/me) rồi mới điều hướng, tránh nháy sang trang sai role.
  if (initializing) return <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}><Spin size="large" /></div>;
  return <Routes>
    <Route element={<RoleRoute><SiteLayout /></RoleRoute>}>
      <Route path="/" element={<Root />} />
      <Route path="/booking" element={<BookingPage />} />
      <Route path="/booking-lookup" element={<BookingLookupPage />} />
      <Route path="/room-types/:id" element={<RoomTypeDetailPage />} />
    </Route>
    <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
    <Route path="/register" element={<GuestRoute><RegisterPage /></GuestRoute>} />
    <Route element={<RoleRoute allowed={[ROLES.CUSTOMER]}><SiteLayout /></RoleRoute>}><Route path="/my-bookings" element={<CustomerBookingsPage />} /></Route>
    <Route element={<RoleRoute allowed={[ROLES.CUSTOMER]}><SiteLayout /></RoleRoute>}><Route path="/change-password" element={<ChangePasswordPage />} /></Route>
    <Route element={<RoleRoute allowed={STAFF_ROLES}><AdminLayout /></RoleRoute>}>
      <Route path="/admin/dashboard" element={<RoleRoute allowed={[ROLES.ADMIN, ROLES.MANAGER, ROLES.RECEPTIONIST]}><AdminDashboardPage /></RoleRoute>} />
      <Route path="/admin/rooms" element={<RoomsPage />} />
      <Route path="/admin/front-desk" element={<RoleRoute allowed={[ROLES.ADMIN, ROLES.MANAGER, ROLES.RECEPTIONIST]}><FrontDeskPage /></RoleRoute>} />
      <Route path="/admin/housekeeping" element={<RoleRoute allowed={[ROLES.ADMIN, ROLES.MANAGER, ROLES.HOUSEKEEPING]}><HousekeepingPage /></RoleRoute>} />
      <Route path="/admin/management" element={<RoleRoute allowed={MANAGEMENT_ROLES}><ManagementPage /></RoleRoute>} />
      <Route path="/admin/change-password" element={<ChangePasswordPage />} />
    </Route>
    <Route path="/403" element={<RoleRoute><ForbiddenPage /></RoleRoute>} />
    <Route path="*" element={<RoleRoute><NotFoundPage /></RoleRoute>} />
  </Routes>;
}
