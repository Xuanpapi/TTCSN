import { Button, Result } from 'antd';
import { useNavigate } from 'react-router-dom';

export default function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <main className="standalone-status">
      <button type="button" className="brand status-brand" aria-label="Aurora Hotel - trang chủ" onClick={() => navigate('/')}>
        <span className="brand-mark">A</span><span><b>AURORA</b><small>HOTEL BOOKING</small></span>
      </button>
      <Result status="404" title="Không tìm thấy trang" subTitle="Đường dẫn này không tồn tại hoặc đã được thay đổi." extra={<Button type="primary" onClick={() => navigate('/')}>Về trang chủ</Button>} />
    </main>
  );
}
