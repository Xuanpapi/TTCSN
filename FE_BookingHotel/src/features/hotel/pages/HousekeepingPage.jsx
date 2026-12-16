import { useEffect, useState } from 'react';
import { Alert, Button, Card, Empty, Select, Table, Tag, Typography, message } from 'antd';
import { ReloadOutlined, ToolOutlined } from '@ant-design/icons';
import { hotelApi } from '../api/hotel.api';

const TASK_STATUS = { dirty: ['Chờ dọn', 'red'], assigned: ['Đã phân công', 'orange'], cleaning: ['Đang dọn', 'purple'], ready: ['Đã sẵn sàng', 'green'], cancelled: ['Đã hủy', 'default'] };
const PRIORITY = { low: 'Thấp', normal: 'Bình thường', high: 'Cao', urgent: 'Khẩn cấp' };

export default function HousekeepingPage() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    hotelApi.getHousekeepingTasks()
      .then((data) => { if (active) setTasks(data); })
      .catch((err) => { if (active) setError(err.response?.data?.message || 'Không thể tải công việc dọn phòng'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const refresh = async () => {
    setLoading(true);
    setError('');
    try {
      setTasks(await hotelApi.getHousekeepingTasks());
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải công việc dọn phòng');
    } finally {
      setLoading(false);
    }
  };

  const change = async (id, status) => {
    try {
      await hotelApi.updateHousekeepingTask(id, status);
      message.success('Đã cập nhật công việc');
      await refresh();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không cập nhật được công việc');
    }
  };

  const markMaintenance = async (row) => {
    try {
      await hotelApi.updateRoomStatus(row.roomId, 'maintenance');
      await hotelApi.updateHousekeepingTask(row.id, 'cancelled');
      message.success(`Phòng ${row.roomNumber} đã chuyển sang Bảo trì`);
      await refresh();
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
      render: (_, row) => <Select value={row.status} style={{ width: 150 }} onChange={(value) => change(row.id, value)} options={Object.entries(TASK_STATUS).map(([value, label]) => ({ value, label: label[0] }))} />,
    },
    { title: 'Bảo trì', render: (_, row) => <Button size="small" icon={<ToolOutlined />} onClick={() => markMaintenance(row)}>Bảo trì</Button> },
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
