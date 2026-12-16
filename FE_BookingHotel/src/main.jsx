import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ConfigProvider, App as AntApp } from 'antd';
import viVN from 'antd/locale/vi_VN';
import dayjs from 'dayjs';
import 'dayjs/locale/vi';

import { AuthProvider } from './context/AuthProvider';
import ErrorBoundary from './components/ErrorBoundary';
import App from './App.jsx';
import './index.css';

dayjs.locale('vi');

/** Dấu * bắt buộc đặt SAU nhãn, đúng bản thiết kế — áp dụng cho mọi Form */
const requiredMarkAfter = (label, { required }) => (
  <>
    {label}
    {required && <span style={{ color: '#B54842', marginInlineStart: 4 }}>*</span>}
  </>
);

const theme = {
  token: {
    colorPrimary: '#2D7568',
    colorSuccess: '#2D7568',
    colorWarning: '#B28B4F',
    colorError: '#B54842',
    colorText: '#263634',
    colorTextSecondary: '#53645F',
    colorBorder: '#E2E8E2',
    colorBgLayout: '#F4F6F1',
    borderRadius: 9,
    fontFamily: "'Manrope', 'Segoe UI', sans-serif",
  },
};

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <ConfigProvider locale={viVN} theme={theme} form={{ requiredMark: requiredMarkAfter }}>
        {/* <AntApp> bắt buộc để message/modal nhận được theme + locale (docs/14 mục 3.1.1) */}
        <AntApp>
          <AuthProvider>
            <BrowserRouter>
              <App />
            </BrowserRouter>
          </AuthProvider>
        </AntApp>
      </ConfigProvider>
    </ErrorBoundary>
  </StrictMode>,
);
