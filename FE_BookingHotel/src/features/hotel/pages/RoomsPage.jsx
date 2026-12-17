import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Card, Empty, Select, Tag, Typography, message } from 'antd';
import { hotelApi } from '../api/hotel.api';
import { useAuth } from '../../../context/AuthContext';

const ROOM_STATUS = { available: ['Trống', 'green'], ready: ['Sẵn sàng', 'cyan'], reserved: ['Đã đặt', 'gold'], occupied: ['Đang có khách', 'red'], dirty: ['Chờ dọn', 'orange'], cleaning: ['Đang dọn', 'purple'], maintenance: ['Bảo trì', 'default'] };
const ROOM_STATUS_BG = { available: '#edf5f0', ready: '#eaf5f3', reserved: '#fbf3e4', occupied: '#f7eae8', dirty: '#f6f0e5', cleaning: '#f0edf5', maintenance: '#eff1ef' };
const EDITABLE_STATUS = ['available', 'ready', 'dirty', 'cleaning', 'maintenance'];
const ROOM_STATUS_EDITOR_ROLES = ['admin', 'manager', 'housekeeping'];

export default function RoomsPage() {
  const { user } = useAuth();
  const canEditStatus = ROOM_STATUS_EDITOR_ROLES.includes(user?.role);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const aliveRef = useRef(true);

  const load = useCallback(async (silent = false) => {
    if (!silent) { setLoading(true); setError(''); }
    try {
      const data = await hotelApi.getRooms();
      if (aliveRef.current) setRooms(data);
    } catch (err) {
      if (aliveRef.current && !silent) setError(err.response?.data?.message || 'Không thể tải sơ đồ phòng');
    } finally {
      if (aliveRef.current && !silent) setLoading(false);
    }
  }, []);

  // Tự làm mới mỗi 10 giây khi tab đang hiển thị + khi quay lại tab, để thay đổi từ buồng phòng hiện ra không cần F5.
  useEffect(() => {
    aliveRef.current = true;
    load(false);
    const timer = setInterval(() => { if (document.visibilityState === 'visible') load(true); }, 10000);
    const onFocus = () => load(true);
    const onVisibility = () => { if (document.visibilityState === 'visible') load(true); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      aliveRef.current = false;
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [load]);

  const change = async (id, status) => {
    try {
      await hotelApi.updateRoomStatus(id, status);
      message.success('Đã cập nhật trạng thái phòng');
      await load(true);
    } catch (err) {
      message.error(err.response?.data?.message || 'Không cập nhật được trạng thái phòng');
    }
  };

  const floors = useMemo(() => {
    const map = new Map();
    rooms.forEach((room) => {
      const floor = room.floor ?? '—';
      if (!map.has(floor)) map.set(floor, []);
      map.get(floor).push(room);
    });
    return [...map.entries()]
      .sort((a, b) => String(a[0]).localeCompare(String(b[0]), undefined, { numeric: true }))
      .map(([floor, items]) => ({ floor, items: [...items].sort((a, b) => String(a.roomNumber).localeCompare(String(b.roomNumber), undefined, { numeric: true })) }));
  }, [rooms]);

  const counts = useMemo(() => rooms.reduce((acc, room) => {
    acc[room.status] = (acc[room.status] || 0) + 1;
    return acc;
  }, {}), [rooms]);

  return <div className="content-wrap admin-page room-map-page">
    <div className="section-heading">
      <div><Typography.Text className="eyebrow">TRẠNG THÁI LƯU TRÚ</Typography.Text><Typography.Title className="admin-page-title" level={2}>Sơ đồ phòng</Typography.Title></div>
      <Button onClick={() => load(false)} loading={loading}>Làm mới</Button>
    </div>
    {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}
    <Card className="room-status-summary" style={{ marginBottom: 16 }}>
      <div className="room-status-legend">
        {Object.entries(ROOM_STATUS).map(([status, [label, color]]) => <Tag key={status} color={color}>{label}: {counts[status] || 0}</Tag>)}
      </div>
    </Card>
    {!floors.length && loading ? <Card loading /> : !floors.length ? <Card><Empty description="Chưa có phòng để hiển thị" /></Card> : floors.map(({ floor, items }) => <Card key={floor} title={`Tầng ${floor}`} className="floor-card" style={{ marginBottom: 16 }}>
      <div className="room-map-grid">
        {items.map((room) => <Card key={room.id} className="room-tile" size="small" style={{ background: ROOM_STATUS_BG[room.status] || '#fff', borderColor: '#dce4df' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Typography.Text strong style={{ fontSize: 18 }}>{room.roomNumber}</Typography.Text>
            <Tag color={ROOM_STATUS[room.status]?.[1]}>{ROOM_STATUS[room.status]?.[0] || 'Không xác định'}</Tag>
          </div>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>{room.roomTypeName}</Typography.Text>
          {canEditStatus && <Select size="small" value={EDITABLE_STATUS.includes(room.status) ? room.status : undefined} placeholder="Cập nhật trạng thái" style={{ width: '100%', marginTop: 8 }} onChange={(value) => change(room.id, value)} options={EDITABLE_STATUS.map((value) => ({ value, label: ROOM_STATUS[value][0] }))} />}
          {['occupied', 'reserved'].includes(room.status) && <Typography.Text type="secondary" style={{ display: 'block', marginTop: 6, fontSize: 11 }}>Tự động theo đơn đặt phòng</Typography.Text>}
        </Card>)}
      </div>
    </Card>)}
  </div>;
}
