import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Empty, Select, Table, Tag, Typography, message } from 'antd';
import { ReloadOutlined, ToolOutlined } from '@ant-design/icons';
import { hotelApi } from '../api/hotel.api';

const TASK_STATUS = { dirty: ['Chờ dọn', 'red'], assigned: ['Đã phân công', 'orange'], cleaning: ['Đang dọn', 'purple'], maintenance: ['Bảo trì', 'gold'], ready: ['Đã sẵn sàng', 'green'], cancelled: ['Đã hủy', 'default'] };
const EDITABLE_TASK_STATUS = ['dirty', 'assigned', 'cleaning', 'maintenance', 'ready'];
const PRIORITY = { low: 'Thấp', normal: 'Bình thường', high: 'Cao', urgent: 'Khẩn cấp' };

export default function HousekeepingPage() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const aliveRef = useRef(true);

  const fetchTasks = useCallback(async (silent = false) => {
    if (!silent) { setLoading(true); setError(''); }
    try {
      const data = await hotelApi.getHousekeepingTasks();
      if (aliveRef.current) setTasks(data);
    } catch (err) {
      if (aliveRef.current && !silent) setError(err.response?.data?.message || 'Không thể tải công việc dọn phòng');
    } finally {
      if (aliveRef.current && !silent) setLoading(false);
    }
  }, []);

  // Tự làm mới mỗi 10 giây khi tab đang hiển thị + khi quay lại tab, để thay đổi từ lễ tân/admin hiện ra không cần F5.
  useEffect(() => {
    aliveRef.current = true;
    fetchTasks(false);
    const timer = setInterval(() => { if (document.visibilityState === 'visible') fetchTasks(true); }, 10000);
    const onFocus = () => fetchTasks(true);
    const onVisibility = () => { if (document.visibilityState === 'visible') fetchTasks(true); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      aliveRef.current = false;
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [fetchTasks]);

  const refresh = () => fetchTasks(false);

  const change = async (id, status) => {
    try {
      await hotelApi.updateHousekeepingTask(id, status);
      message.success('Đã cập nhật công việc');
      await fetchTasks(true);
    } catch (err) {
      message.error(err.response?.data?.message || 'Không cập nhật được công việc');
    }
  };

  const markMaintenance = async (row) => {
    try {
      await hotelApi.updateHousekeepingTask(row.id, 'maintenance');
      message.success(`Phòng ${row.roomNumber} đã chuyển sang Bảo trì`);
      await fetchTasks(true);
    } catch (err) {
      message.error(err.response?.data?.message || 'Không chuyển được phòng sang Bảo trì');
    }
  };

  const columns = [
    { title: 'Số phòng', dataIndex: 'roomNumber' },
    { title: 'Tầng', dataIndex: 'floor' },
    { title: 'Đơn đặt phòng', dataIndex: 'bookingId' },
    { title: 'Mức ưu tiên', dataIndex: 'priority', render: (value) => PRIORITY[value] || value },
    { title: 'Trạng thái', dataIndex: 'status', render: (value) => <Tag color={TASK_STATUS[value]?.[1]}>{TASK_STATUS[value]?.[0] || value}</Tag> },
    {
      title: 'Cập nhật',
      render: (_, row) => <Select value={row.status} style={{ width: 150 }} onChange={(value) => change(row.id, value)} options={EDITABLE_TASK_STATUS.map((value) => ({ value, label: TASK_STATUS[value][0] }))} />,
    },
    { title: 'Bảo trì', render: (_, row) => row.status !== 'maintenance' && <Button size="small" icon={<ToolOutlined />} onClick={() => markMaintenance(row)}>Bảo trì</Button> },
  ];

  return (
    <div className="content-wrap admin-page housekeeping-page">
      <div className="section-heading">
        <div><Typography.Text className="eyebrow">BUỒNG PHÒNG</Typography.Text><Typography.Title className="admin-page-title" level={2}>Công việc dọn phòng</Typography.Title></div>
        <Button icon={<ReloadOutlined />} onClick={refresh} loading={loading}>Làm mới</Button>
      </div>
      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}
      <Card className="housekeeping-table">
        <Table
          rowKey="id"
          loading={loading}
          dataSource={tasks}
          columns={columns}
          scroll={{ x: 900 }}
          locale={{ emptyText: <Empty description={loading ? 'Đang tải công việc…' : 'Chưa có công việc dọn phòng'} /> }}
          pagination={{ pageSize: 10, hideOnSinglePage: true }}
        />
      </Card>
    </div>
  );
}
