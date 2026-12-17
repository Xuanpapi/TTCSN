import { useEffect, useState } from 'react';
import { Alert, Button, Card, DatePicker, Form, Input, InputNumber, Popconfirm, Select, Space, Switch, Table, Tabs, Tag, Typography, Upload, message } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined, StopOutlined, UploadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { hotelApi } from '../api/hotel.api';
import { formatCurrency } from '../../../utils/formatter';
import ServicesTab from './ServicesTab';
import SafeRoomImage from '../components/SafeRoomImage';

const parseImageList = (value) => String(value || '').split(/[\n,]+/).map((source) => source.trim()).filter(Boolean);
const isAllowedImageSource = (source) => {
  const value = String(source || '').trim();
  if (/^\/images\/(?!.*\.\.)[A-Za-z0-9][A-Za-z0-9._/-]*$/i.test(value)) return true;
  if (/^\/uploads\/rooms\/(?!.*\.\.)[A-Za-z0-9][A-Za-z0-9._-]*$/i.test(value)) return true;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && Boolean(url.hostname);
  } catch { return false; }
};
const validateImageList = (_, value) => {
  const sources = parseImageList(value);
  if (sources.length > 12) return Promise.reject(new Error('Chỉ được thêm tối đa 12 ảnh'));
  if (sources.some((source) => !isAllowedImageSource(source))) {
    return Promise.reject(new Error('Mỗi ảnh phải là URL http(s) hoặc đường dẫn /images/..., /uploads/...'));
  }
  return Promise.resolve();
};

const ROOM_STATUS_LABELS = { available: 'Trống', ready: 'Sẵn sàng', reserved: 'Đã đặt', occupied: 'Đang có khách', dirty: 'Chờ dọn', cleaning: 'Đang dọn', maintenance: 'Bảo trì' };
const ROOM_STATUS_COLORS = { available: 'green', ready: 'cyan', reserved: 'gold', occupied: 'red', dirty: 'orange', cleaning: 'purple', maintenance: 'default' };
const ROOM_STATUS_FOR_NEW = ['available', 'ready', 'maintenance'];

export default function ManagementPage() {
  const [types, setTypes] = useState([]); const [rooms, setRooms] = useState([]); const [rates, setRates] = useState([]); const [coupons, setCoupons] = useState([]); const [error, setError] = useState('');
  const [editingType, setEditingType] = useState(null); const [editingRoom, setEditingRoom] = useState(null);
  const [typeForm] = Form.useForm(); const [roomForm] = Form.useForm(); const [rangeForm] = Form.useForm();
  const [brokenPreviewImages, setBrokenPreviewImages] = useState([]);
  const [uploadingImages, setUploadingImages] = useState(0);
  const imagesInput = Form.useWatch('images', typeForm) || '';
  const previewImages = parseImageList(imagesInput);
  const previewImageKey = previewImages.join('|');
  useEffect(() => { setBrokenPreviewImages([]); }, [previewImageKey]);
  const setImageList = (list) => { typeForm.setFieldsValue({ images: list.join(', ') }); typeForm.validateFields(['images']).catch(() => {}); };
  const appendUploadedImage = (url) => {
    const current = parseImageList(typeForm.getFieldValue('images'));
    if (current.length >= 12) { message.warning('Chỉ được thêm tối đa 12 ảnh'); return false; }
    if (!current.includes(url)) setImageList([...current, url]);
    return true;
  };
  const beforeUploadRoomImage = (file) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { message.error('Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP'); return Upload.LIST_IGNORE; }
    if (file.size > 5 * 1024 * 1024) { message.error('Ảnh vượt quá dung lượng 5MB'); return Upload.LIST_IGNORE; }
    if (parseImageList(typeForm.getFieldValue('images')).length >= 12) { message.warning('Chỉ được thêm tối đa 12 ảnh'); return Upload.LIST_IGNORE; }
    return true;
  };
  const uploadRoomImage = async ({ file, onSuccess, onError }) => {
    setUploadingImages((count) => count + 1);
    try {
      const data = await hotelApi.uploadRoomImage(file);
      const url = data?.url;
      if (!url) throw new Error('Không nhận được đường dẫn ảnh');
      if (appendUploadedImage(url)) message.success('Đã tải ảnh lên');
      onSuccess?.(data);
    } catch (err) {
      message.error(err.response?.data?.message || err.message || 'Không thể tải ảnh lên');
      onError?.(err);
    } finally {
      setUploadingImages((count) => Math.max(0, count - 1));
    }
  };
  const removeRoomImage = (source) => setImageList(parseImageList(typeForm.getFieldValue('images')).filter((item) => item !== source));
  const load = () => Promise.all([hotelApi.getManagementRoomTypes(), hotelApi.getManagementRooms(), hotelApi.getDailyRates(), hotelApi.getCoupons()]).then(([roomTypes, managementRooms, dailyRates, couponList]) => { setTypes(roomTypes); setRooms(managementRooms); setRates(dailyRates); setCoupons(couponList); }).catch((err) => setError(err.response?.data?.message || 'Không thể tải dữ liệu quản trị'));
  useEffect(() => { load(); }, []);
  const showSuccess = (text) => { message.success(text); load(); };
  const showError = (err) => setError(err.response?.data?.message || 'Thao tác thất bại');
  const typePayload = (values) => ({
    ...values,
    weekendPrice: values.weekendPrice ?? values.basePrice,
    amenities: values.amenities ? values.amenities.split(',').map((value) => value.trim()).filter(Boolean) : [],
    images: values.images ? values.images.split(/[\n,]+/).map((value) => value.trim()).filter(Boolean) : [],
  });
  const saveType = async (values) => { try { if (editingType) { await hotelApi.updateRoomType(editingType.id, typePayload(values)); setEditingType(null); showSuccess('Đã cập nhật loại phòng'); } else { await hotelApi.createRoomType(typePayload(values)); showSuccess('Đã thêm loại phòng'); } typeForm.resetFields(); } catch (err) { showError(err); } };
  const saveRoom = async (values) => { try { if (editingRoom) { await hotelApi.updateRoom(editingRoom.id, values); setEditingRoom(null); showSuccess('Đã cập nhật phòng'); } else { await hotelApi.createRoom(values); showSuccess('Đã thêm phòng'); } roomForm.resetFields(); } catch (err) { showError(err); } };
  const editType = (record) => { setEditingType(record); typeForm.setFieldsValue({ ...record, amenities: record.amenities?.join(', ') || '', images: record.images?.join(', ') || '', isActive: record.isActive }); };
  const editRoom = (record) => { setEditingRoom(record); roomForm.setFieldsValue({ roomTypeId: record.roomTypeId, roomNumber: record.roomNumber, floor: record.floor, status: record.status, isActive: record.isActive }); };
  const hideType = async (id) => { try { await hotelApi.deleteRoomType(id); showSuccess('Đã xóa mềm loại phòng và các phòng trực thuộc'); } catch (err) { showError(err); } };
  const hideRoom = async (id) => { try { await hotelApi.deleteRoom(id); showSuccess('Đã xóa mềm phòng và chuyển sang bảo trì'); } catch (err) { showError(err); } };
  const addRate = async (values) => { try { await hotelApi.createDailyRate({ roomTypeId: values.roomTypeId, rateDate: values.rateDate.format('YYYY-MM-DD'), price: values.price }); showSuccess('Đã lưu giá theo ngày'); } catch (err) { showError(err); } };
  const addRateRange = async (values) => { try { await hotelApi.createDailyRateRange({ roomTypeId: values.roomTypeId, startDate: values.dates[0].format('YYYY-MM-DD'), endDate: values.dates[1].format('YYYY-MM-DD'), price: values.price }); rangeForm.resetFields(); showSuccess('Đã áp giá theo khoảng ngày / mùa lễ'); } catch (err) { showError(err); } };
  const typeName = (id) => types.find((item) => Number(item.id) === Number(id))?.name || `#${id}`;
  const addCoupon = async ({ dates, ...values }) => { try { await hotelApi.createCoupon({ ...values, startDate: dates[0].format('YYYY-MM-DD'), endDate: dates[1].format('YYYY-MM-DD') }); showSuccess('Đã tạo mã giảm giá'); } catch (err) { showError(err); } };
  const activeTypes = types.filter((item) => item.isActive !== false);

  const typeColumns = [
    { title: 'Tên loại phòng', dataIndex: 'name' }, { title: 'Mã', dataIndex: 'code' }, { title: 'Sức chứa', dataIndex: 'capacity' }, { title: 'Giá thường', dataIndex: 'basePrice', render: (value) => formatCurrency(value) },
    { title: 'Trạng thái', dataIndex: 'isActive', render: (value) => <Tag color={value ? 'green' : 'default'}>{value ? 'Đang sử dụng' : 'Đã ẩn'}</Tag> },
    { title: 'Thao tác', render: (_, row) => <Space><Button icon={<EditOutlined />} onClick={() => editType(row)}>Sửa</Button>{row.isActive !== false && <Popconfirm title="Xóa loại phòng này?" description="Hệ thống sẽ xóa mềm, dữ liệu và lịch sử đặt phòng vẫn được giữ lại." onConfirm={() => hideType(row.id)} okText="Xóa mềm" cancelText="Hủy"><Button danger icon={<StopOutlined />}>Xóa</Button></Popconfirm>}</Space> },
  ];
  const roomColumns = [
    { title: 'Số phòng', dataIndex: 'roomNumber' }, { title: 'Loại phòng', dataIndex: 'roomTypeName' }, { title: 'Tầng', dataIndex: 'floor' },
    { title: 'Trạng thái', dataIndex: 'status', render: (value) => <Tag color={ROOM_STATUS_COLORS[value]}>{ROOM_STATUS_LABELS[value] || value}</Tag> },
    { title: 'Sử dụng', dataIndex: 'isActive', render: (value) => <Tag color={value ? 'green' : 'default'}>{value ? 'Đang sử dụng' : 'Đã ẩn'}</Tag> },
    { title: 'Thao tác', render: (_, row) => <Space><Button icon={<EditOutlined />} onClick={() => editRoom(row)}>Sửa</Button>{row.isActive !== false && <Popconfirm title="Xóa phòng này?" description="Phòng sẽ xóa mềm và chuyển sang bảo trì, lịch sử đặt phòng vẫn được giữ lại." onConfirm={() => hideRoom(row.id)} okText="Xóa mềm" cancelText="Hủy"><Button danger icon={<StopOutlined />}>Xóa</Button></Popconfirm>}</Space> },
  ];

  return <div className="content-wrap admin-page management-page"><div className="section-heading"><div><Typography.Text className="eyebrow">CẤU HÌNH VẬN HÀNH</Typography.Text><Typography.Title className="admin-page-title" level={2}>Quản trị khách sạn</Typography.Title></div></div>{error && <Alert type="error" showIcon message={error} closable onClose={() => setError('')} />}<Tabs items={[
    { key: 'structure', label: 'Cấu trúc phòng', children: <div>
      <Card title={editingType ? 'Sửa loại phòng' : 'Thêm loại phòng'}><Form form={typeForm} layout="vertical" onFinish={saveType} initialValues={{ isActive: true }}><Space wrap align="start"><Form.Item name="name" label="Tên loại phòng" rules={[{ required: true, message: 'Nhập tên loại phòng' }]}><Input placeholder="Phòng Deluxe" /></Form.Item><Form.Item name="code" label="Mã loại phòng" rules={[{ required: true, message: 'Nhập mã loại phòng' }]}><Input placeholder="DLX" /></Form.Item><Form.Item name="capacity" label="Sức chứa" rules={[{ required: true, message: 'Nhập sức chứa' }]}><InputNumber min={1} /></Form.Item><Form.Item name="basePrice" label="Giá ngày thường" rules={[{ required: true, message: 'Nhập giá' }]}><InputNumber min={0} /></Form.Item><Form.Item name="weekendPrice" label="Giá cuối tuần"><InputNumber min={0} /></Form.Item><Form.Item name="amenities" label="Tiện nghi"><Input placeholder="Wifi, Điều hòa, Ban công" /></Form.Item><Form.Item name="description" label="Mô tả"><Input placeholder="Mô tả loại phòng" style={{ width: 240 }} /></Form.Item><Form.Item name="areaM2" label="Diện tích (m²)"><InputNumber min={1} /></Form.Item><Form.Item name="bedType" label="Loại giường"><Input placeholder="1 giường đôi" /></Form.Item><Form.Item name="images" label="Ảnh phòng (URL http(s) hoặc /images/..., tối đa 12)" rules={[{ validator: validateImageList }]}><Input placeholder="/images/room-deluxe.jpg hoặc https://..." style={{ width: 300 }} /></Form.Item><Form.Item label="Tải ảnh từ máy tính" extra="JPG, PNG hoặc WEBP, tối đa 5MB mỗi ảnh. Ảnh tải lên sẽ tự thêm vào danh sách ảnh."><Upload multiple accept="image/jpeg,image/png,image/webp" showUploadList={false} beforeUpload={beforeUploadRoomImage} customRequest={uploadRoomImage}><Button icon={<UploadOutlined />} loading={uploadingImages > 0}>Tải ảnh lên</Button></Upload></Form.Item>{previewImages.length > 0 && <div className="room-image-previews">{previewImages.map((src, index) => <div key={`${src}-${index}`} className="room-image-preview-item"><SafeRoomImage className="room-image-preview" src={src} fallbackSrc="/images/room-standard.jpg" alt={`Xem trước ảnh ${index + 1}`} onFallback={() => setBrokenPreviewImages((current) => current.includes(src) ? current : [...current, src])} /><Button className="room-image-remove" size="small" shape="circle" danger icon={<DeleteOutlined />} onClick={() => removeRoomImage(src)} aria-label={`Xóa ảnh ${index + 1}`} /></div>)}</div>}{brokenPreviewImages.length > 0 && <Alert type="warning" showIcon message={`${brokenPreviewImages.length} ảnh không tải được; bản xem trước đang dùng ảnh dự phòng. Kiểm tra lại URL trước khi lưu.`} />}<Form.Item name="isActive" label="Trạng thái" valuePropName="checked"><Switch checkedChildren="Đang dùng" unCheckedChildren="Đã ẩn" /></Form.Item><Form.Item label=" "><Space><Button type="primary" htmlType="submit" icon={editingType ? <EditOutlined /> : <PlusOutlined />}>{editingType ? 'Lưu thay đổi' : 'Thêm loại phòng'}</Button>{editingType && <Button onClick={() => { setEditingType(null); typeForm.resetFields(); }}>Hủy sửa</Button>}</Space></Form.Item></Space></Form></Card>
      <Card title="Danh sách loại phòng" style={{ marginTop: 16 }}><Table rowKey="id" dataSource={types} columns={typeColumns} scroll={{ x: 850 }} /></Card>
      <Card title={editingRoom ? 'Sửa phòng cụ thể' : 'Thêm phòng cụ thể'} style={{ marginTop: 16 }}><Form form={roomForm} layout="vertical" onFinish={saveRoom} initialValues={{ status: 'available', isActive: true }}><Space wrap align="start"><Form.Item name="roomTypeId" label="Loại phòng" rules={[{ required: true, message: 'Chọn loại phòng' }]}><Select placeholder="Chọn loại phòng" style={{ width: 180 }} options={activeTypes.map((item) => ({ value: item.id, label: item.name }))} /></Form.Item><Form.Item name="roomNumber" label="Số phòng" rules={[{ required: true, message: 'Nhập số phòng' }]}><Input placeholder="101" /></Form.Item><Form.Item name="floor" label="Tầng" rules={[{ required: true, message: 'Nhập tầng' }]}><InputNumber min={1} /></Form.Item><Form.Item name="status" label="Trạng thái"><Select style={{ width: 170 }} options={ROOM_STATUS_FOR_NEW.map((value) => ({ value, label: ROOM_STATUS_LABELS[value] }))} /></Form.Item><Form.Item name="isActive" label="Trạng thái sử dụng" valuePropName="checked"><Switch checkedChildren="Đang dùng" unCheckedChildren="Đã ẩn" /></Form.Item><Form.Item label=" "><Space><Button type="primary" htmlType="submit" icon={editingRoom ? <EditOutlined /> : <PlusOutlined />}>{editingRoom ? 'Lưu thay đổi' : 'Thêm phòng'}</Button>{editingRoom && <Button onClick={() => { setEditingRoom(null); roomForm.resetFields(); }}>Hủy sửa</Button>}</Space></Form.Item></Space></Form></Card>
      <Card title="Danh sách phòng cụ thể" style={{ marginTop: 16 }}><Table rowKey="id" dataSource={rooms} columns={roomColumns} scroll={{ x: 1050 }} /></Card>
    </div> },
    { key: 'rates', label: 'Giá theo ngày', children: <div>
      <Card title="Áp giá theo khoảng ngày / mùa lễ" style={{ marginBottom: 16 }}>
        <Form form={rangeForm} layout="inline" onFinish={addRateRange}>
          <Form.Item name="roomTypeId" rules={[{ required: true, message: 'Chọn loại phòng' }]}><Select placeholder="Loại phòng" style={{ width: 180 }} options={activeTypes.map((item) => ({ value: item.id, label: item.name }))} /></Form.Item>
          <Form.Item name="dates" rules={[{ required: true, message: 'Chọn khoảng ngày' }]}><DatePicker.RangePicker disabledDate={(date) => date && date.isBefore(dayjs(), 'day')} /></Form.Item>
          <Form.Item name="price" rules={[{ required: true, message: 'Nhập giá' }]}><InputNumber min={0} placeholder="Giá mỗi đêm" /></Form.Item>
          <Button type="primary" htmlType="submit">Áp giá theo mùa</Button>
        </Form>
      </Card>
      <Card title="Giá lẻ theo từng ngày">
        <Form layout="inline" onFinish={addRate}><Form.Item name="roomTypeId" rules={[{ required: true, message: 'Chọn loại phòng' }]}><Select placeholder="Loại phòng" style={{ width: 180 }} options={activeTypes.map((item) => ({ value: item.id, label: item.name }))} /></Form.Item><Form.Item name="rateDate" rules={[{ required: true, message: 'Chọn ngày' }]}><DatePicker disabledDate={(date) => date && date.isBefore(dayjs(), 'day')} /></Form.Item><Form.Item name="price" rules={[{ required: true, message: 'Nhập giá' }]}><InputNumber min={0} placeholder="Giá" /></Form.Item><Button type="primary" htmlType="submit">Lưu giá</Button></Form>
        <Table style={{ marginTop: 16 }} rowKey="id" dataSource={rates} columns={[{ title: 'Loại phòng', dataIndex: 'roomTypeId', render: (value) => typeName(value) }, { title: 'Ngày', dataIndex: 'rateDate' }, { title: 'Giá', dataIndex: 'price', render: (value) => formatCurrency(value) }]} />
      </Card>
    </div> },
    { key: 'services', label: 'Dịch vụ', children: <ServicesTab /> },
    { key: 'coupons', label: 'Mã giảm giá', children: <Card><Form layout="inline" onFinish={addCoupon}><Form.Item name="code" rules={[{ required: true }]}><Input placeholder="AURORA10" /></Form.Item><Form.Item name="discountType" initialValue="percentage"><Select style={{ width: 140 }} options={[{ value: 'percentage', label: 'Phần trăm' }, { value: 'fixed', label: 'Số tiền' }]} /></Form.Item><Form.Item name="discountValue" rules={[{ required: true }]}><InputNumber min={1} placeholder="Mức giảm" /></Form.Item><Form.Item name="dates" rules={[{ required: true }]}><DatePicker.RangePicker /></Form.Item><Button type="primary" htmlType="submit">Tạo mã giảm giá</Button></Form><Table style={{ marginTop: 16 }} rowKey="id" dataSource={coupons} columns={[{ title: 'Mã giảm giá', dataIndex: 'code' }, { title: 'Loại giảm', dataIndex: 'discount_type' }, { title: 'Mức giảm', dataIndex: 'discount_value' }, { title: 'Hiệu lực', render: (_, row) => `${row.start_date} → ${row.end_date}` }]} /></Card> },
  ]} /></div>;
}
