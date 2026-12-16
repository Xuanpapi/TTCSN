import { useEffect, useState } from 'react';
import { Button, Card, Col, Descriptions, Empty, List, Rate, Row, Space, Tag, Typography } from 'antd';
import { ArrowLeftOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { hotelApi } from '../api/hotel.api';
import { getRoomFallbackImage, getRoomImage } from '../roomImages';
import SafeRoomImage from '../components/SafeRoomImage';
import { formatCurrency } from '../../../utils/formatter';

const { Title, Text, Paragraph } = Typography;

export default function RoomTypeDetailPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [room, setRoom] = useState(null);
  const [error, setError] = useState('');
  const [reviews, setReviews] = useState([]);
  const [reviewsError, setReviewsError] = useState('');
  const [reviewsLoading, setReviewsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    hotelApi.getRoomType(id, Object.fromEntries(params.entries()))
      .then((data) => { if (active) setRoom(data); })
      .catch((err) => { if (active) setError(err.response?.data?.message || 'Không thể tải thông tin phòng.'); });
    return () => { active = false; };
  }, [id, params]);

  useEffect(() => {
    let active = true;
    setReviewsLoading(true);
    hotelApi.getReviews(id)
      .then((data) => { if (active) { setReviews(Array.isArray(data) ? data : []); setReviewsError(''); } })
      .catch((err) => { if (active) setReviewsError(err.response?.data?.message || 'Không thể tải đánh giá.'); })
      .finally(() => { if (active) setReviewsLoading(false); });
    return () => { active = false; };
  }, [id]);

  if (error) return <main className="content-wrap narrow"><Card className="detail-card"><Text type="danger">{error}</Text><div><Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/')}>Quay lại danh sách phòng</Button></div></Card></main>;
  if (!room) return <main className="content-wrap narrow"><Card className="detail-card" loading /></main>;

  const checkIn = params.get('checkIn') || '';
  const checkOut = params.get('checkOut') || '';
  const bookingQuery = new URLSearchParams({
    roomTypeId: String(room.id),
    checkIn,
    checkOut,
    roomCount: params.get('roomCount') || '1',
    adults: params.get('adults') || '2',
    children: params.get('children') || '0',
  }).toString();
  const hasApiImages = Array.isArray(room.images) && room.images.length > 0;
  const images = hasApiImages ? room.images : [getRoomImage(room)];

  return (
    <main className="content-wrap narrow">
      <Card className="detail-card">
        <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/#rooms')}>Quay lại các phòng</Button>
        <div className={`detail-gallery${hasApiImages ? '' : ' detail-gallery-illustrative'}`}>
          {images.map((src, index) => (
            <SafeRoomImage
              className="room-detail-image"
              src={src}
              fallbackSrc={getRoomFallbackImage(room, index)}
              alt={`${room.name} - góc phòng ${index + 1}`}
              key={`${src}-${index}`}
            />
          ))}
          {!hasApiImages && <span className="illustrative-label">Ảnh minh họa</span>}
        </div>
        <Text className="eyebrow">KHÔNG GIAN LƯU TRÚ</Text>
        <Title level={2}>{room.name}</Title>
        <Paragraph>{room.description}</Paragraph>
        <Descriptions className="detail-facts" column={{ xs: 1, sm: 2 }} size="small">
          <Descriptions.Item label="Diện tích">{room.areaM2} m²</Descriptions.Item>
          <Descriptions.Item label="Sức chứa">{room.capacity} khách</Descriptions.Item>
          <Descriptions.Item label="Giường">{room.bedType}</Descriptions.Item>
          <Descriptions.Item label="Đánh giá"><Rate disabled value={room.rating} /> <Text type="secondary">({room.reviewCount})</Text></Descriptions.Item>
        </Descriptions>
        <div className="amenities">{room.amenities.map((item) => <Tag key={item}><CheckCircleOutlined /> {item}</Tag>)}</div>
        {room.nightlyPrices?.length > 0 && (
          <div className="nightly-prices">
            <Text strong>Giá theo ngày</Text>
            {room.nightlyPrices.map((night) => <div className="nightly-price" key={night.date}><span>{night.date}</span><span>{formatCurrency(night.price)}</span></div>)}
            <div className="nightly-price nightly-total"><span>Tổng {room.nights} đêm</span><span>{formatCurrency(room.totalPrice)}</span></div>
          </div>
        )}
        <Row align="middle" justify="space-between" gutter={[16, 12]} className="detail-booking">
          <Col><Text type="secondary">Từ</Text><Title level={3}>{formatCurrency(room.basePrice)} <Text type="secondary">/ đêm</Text></Title></Col>
          <Col><Button type="primary" size="large" onClick={() => navigate(`/booking?${bookingQuery}`)}>Chọn phòng</Button></Col>
        </Row>
      </Card>
      <Card title={`Đánh giá khách hàng${room.reviewCount ? ` (${room.reviewCount})` : ''}`} style={{ marginTop: 16 }}>
        {reviewsLoading ? (
          <Text type="secondary">Đang tải đánh giá...</Text>
        ) : reviewsError ? (
          <Text type="danger">{reviewsError}</Text>
        ) : reviews.length ? (
          <List
            itemLayout="vertical"
            dataSource={reviews}
            renderItem={(review) => (
              <List.Item key={review.id}>
                <Space direction="vertical" size={4} style={{ width: '100%' }}>
                  <Space wrap>
                    <Text strong>{review.guestName}</Text>
                    <Rate disabled value={review.rating} style={{ fontSize: 14 }} />
                    {review.createdAt && <Text type="secondary">{new Date(review.createdAt).toLocaleDateString('vi-VN')}</Text>}
                  </Space>
                  {review.comment && <Paragraph style={{ marginBottom: 0 }}>{review.comment}</Paragraph>}
                </Space>
              </List.Item>
            )}
          />
        ) : (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có đánh giá cho loại phòng này" />
        )}
      </Card>
    </main>
  );
}
