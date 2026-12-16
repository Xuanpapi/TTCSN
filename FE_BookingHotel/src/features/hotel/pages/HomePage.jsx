import { useEffect, useState } from 'react';
import { Alert, Button, Card, Col, DatePicker, Empty, Form, InputNumber, Row, Space, Spin, Tag, Typography } from 'antd';
import { ArrowRightOutlined, EnvironmentOutlined, SearchOutlined, StarFilled } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useNavigate } from 'react-router-dom';
import { hotelApi } from '../api/hotel.api';
import { getRoomFallbackImage, getRoomImage } from '../roomImages';
import SafeRoomImage from '../components/SafeRoomImage';
import { formatCurrency } from '../../../utils/formatter';

const { Title, Text } = Typography;
const initial = { checkIn: dayjs().add(1, 'day'), checkOut: dayjs().add(2, 'day'), adults: 2, children: 0, roomCount: 1 };
export default function HomePage() {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const checkIn = Form.useWatch('checkIn', form);
  const checkOut = Form.useWatch('checkOut', form);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (checkIn && checkOut && !checkOut.isAfter(checkIn, 'day')) {
      form.setFieldsValue({ checkOut: checkIn.add(1, 'day') });
    }
  }, [checkIn, checkOut, form]);

  useEffect(() => {
    let active = true;
    const query = {
      checkIn: initial.checkIn.format('YYYY-MM-DD'),
      checkOut: initial.checkOut.format('YYYY-MM-DD'),
      adults: initial.adults,
      children: initial.children,
      roomCount: initial.roomCount,
    };
    hotelApi.getRoomTypes(query)
      .then((data) => { if (active) setRooms(data); })
      .catch((err) => { if (active) setError(err.response?.data?.message || 'Không thể tải danh sách phòng. Vui lòng thử lại.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const search = async (values) => {
    setError('');
    setLoading(true);
    try {
      const query = {
        checkIn: values.checkIn.format('YYYY-MM-DD'),
        checkOut: values.checkOut.format('YYYY-MM-DD'),
        adults: values.adults,
        children: values.children,
        roomCount: values.roomCount,
      };
      setRooms(await hotelApi.getRoomTypes(query));
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải danh sách phòng. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const bookingPath = (room) => {
    const values = form.getFieldsValue();
    const query = new URLSearchParams({
      roomTypeId: String(room.id),
      checkIn: values.checkIn.format('YYYY-MM-DD'),
      checkOut: values.checkOut.format('YYYY-MM-DD'),
      roomCount: String(values.roomCount || 1),
      adults: String(values.adults || 1),
      children: String(values.children || 0),
    });
    return `/booking?${query}`;
  };

  const roomDetailPath = (room) => {
    const values = form.getFieldsValue();
    const query = new URLSearchParams({
      checkIn: values.checkIn.format('YYYY-MM-DD'),
      checkOut: values.checkOut.format('YYYY-MM-DD'),
      roomCount: String(values.roomCount || 1),
      adults: String(values.adults || 1),
      children: String(values.children || 0),
    });
    return `/room-types/${room.id}?${query}`;
  };

  return (
    <div>
      <section className="hero">
        <div className="hero-copy">
          <Tag>Kỳ nghỉ bắt đầu từ đây</Tag>
          <Title>Thảnh thơi ở lại<br /><span>thêm một chút.</span></Title>
          <Text>Chọn ngày lưu trú, khám phá căn phòng phù hợp và đặt trực tiếp với mức giá rõ ràng.</Text>
        </div>
        <div className="hero-visual">
          <img src="/images/hero-stay.jpg" alt="Phòng khách sạn với cửa sổ nhìn ra thành phố" fetchPriority="high" />
          <span className="hero-image-note">Ảnh tham khảo</span>
          <div className="hero-card"><StarFilled /> <b>4.9/5</b> · Hơn 2.000 đánh giá</div>
        </div>
      </section>

      <Card className="search-card">
        <Form form={form} layout="vertical" initialValues={initial} onFinish={search}>
          <div className="search-grid">
            <Form.Item name="checkIn" label="Nhận phòng" rules={[{ required: true, message: 'Chọn ngày nhận phòng' }]}>
              <DatePicker style={{ width: '100%' }} disabledDate={(date) => date && date.isBefore(dayjs(), 'day')} />
            </Form.Item>
            <Form.Item
              name="checkOut"
              label="Trả phòng"
              dependencies={['checkIn']}
              rules={[
                { required: true, message: 'Chọn ngày trả phòng' },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    const arrival = getFieldValue('checkIn');
                    return !value || !arrival || value.isAfter(arrival, 'day')
                      ? Promise.resolve()
                      : Promise.reject(new Error('Ngày trả phòng phải sau ngày nhận phòng'));
                  },
                }),
              ]}
            >
              <DatePicker
                style={{ width: '100%' }}
                disabledDate={(date) => date && (
                  date.isBefore(dayjs(), 'day')
                  || (checkIn && !date.isAfter(checkIn, 'day'))
                )}
              />
            </Form.Item>
            <Form.Item name="adults" label="Người lớn"><InputNumber min={1} max={10} /></Form.Item>
            <Form.Item name="children" label="Trẻ em"><InputNumber min={0} max={10} /></Form.Item>
            <Form.Item name="roomCount" label="Số phòng"><InputNumber min={1} max={10} /></Form.Item>
            <Form.Item className="search-submit">
              <Button block type="primary" size="large" icon={<SearchOutlined />} htmlType="submit" loading={loading}>
                Tìm phòng trống
              </Button>
            </Form.Item>
          </div>
        </Form>
      </Card>

      <main className="content-wrap" id="rooms">
        <div className="section-heading">
          <div>
            <Text className="eyebrow">LƯU TRÚ TẠI AURORA</Text>
            <Title level={2}>Tìm căn phòng hợp với bạn</Title>
          </div>
          <Text type="secondary"><EnvironmentOutlined /> Trung tâm thành phố · Nhận phòng từ 14:00</Text>
        </div>
        {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 18 }} />}
        {loading && !rooms.length ? (
          <div className="rooms-loading"><Spin size="large" /><Text type="secondary">Đang tìm những căn phòng phù hợp…</Text></div>
        ) : !rooms.length ? (
          <Card className="empty-rooms"><Empty description="Chưa có phòng phù hợp với lựa chọn này">
            <Text type="secondary">Thử đổi ngày lưu trú hoặc số lượng khách để xem thêm lựa chọn.</Text>
          </Empty></Card>
        ) : (
          <Row gutter={[20, 22]} className="room-grid">
            {rooms.map((room, index) => {
              const photo = getRoomImage(room, index);
              const photoIsIllustrative = !Array.isArray(room.images) || !room.images.length;
              return (
                <Col xs={24} md={12} xl={8} key={room.id}>
                  <Card className="room-card" cover={
                    <div className="room-photo">
                      <SafeRoomImage src={photo} fallbackSrc={getRoomFallbackImage(room, index)} alt={photoIsIllustrative ? `Ảnh minh họa cho ${room.name}` : `${room.name} tại Aurora Hotel`} loading="lazy" />
                      {photoIsIllustrative && <Tag className="room-photo-note">Ảnh minh họa</Tag>}
                      <span>{room.name}</span>
                    </div>
                  }>
                    <Space direction="vertical" size={8} style={{ width: '100%' }}>
                      <Title level={3}>{room.name}</Title>
                      <Text className="room-description">{room.description}</Text>
                      <div className="amenities">{room.amenities.map((item) => <Tag key={item}>{item}</Tag>)}</div>
                      <div className="room-meta">
                        <span>Từ <b>{formatCurrency(room.basePrice)}</b> / đêm</span>
                        <Text type="secondary">{room.availableRooms} phòng còn trống</Text>
                      </div>
                      <div className="room-card-actions">
                        <Button type="link" onClick={() => navigate(roomDetailPath(room))}>Chi tiết</Button>
                        <Button type="primary" block icon={<ArrowRightOutlined />} disabled={!room.availableRooms} onClick={() => navigate(bookingPath(room))}>
                          {room.availableRooms ? 'Đặt phòng' : 'Hết phòng'}
                        </Button>
                      </div>
                    </Space>
                  </Card>
                </Col>
              );
            })}
          </Row>
        )}
      </main>
    </div>
  );
}
