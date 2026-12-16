import { useEffect, useState } from 'react';
import { Alert, Button, Card, Form, Input, InputNumber, Table, Tag } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { hotelApi } from '../api/hotel.api';
import { formatCurrency } from '../../../utils/formatter';

export default function ServicesTab() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();
  const load = () => hotelApi.getManagementServices().then(setItems).catch((err) => setError(err.response?.data?.message || 'Không tải được danh mục dịch vụ'));
  useEffect(() => { load(); }, []);
  const submit = async (values) => {
    setSaving(true); setError('');
    try {
      await hotelApi.createService({ name: values.name, description: values.description || '', unitPrice: values.unitPrice });
      form.resetFields();
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Không tạo được dịch vụ');
    } finally {
      setSaving(false);
    }
  };
  return <Card>
    <Form layout="inline" form={form} onFinish={submit}>
      <Form.Item name="name" rules={[{ required: true, message: 'Nhập tên dịch vụ' }]}><Input placeholder="Tên dịch vụ" style={{ width: 200 }} /></Form.Item>
      <Form.Item name="description"><Input placeholder="Mô tả" style={{ width: 240 }} /></Form.Item>
      <Form.Item name="unitPrice" rules={[{ required: true, message: 'Nhập đơn giá' }]}><InputNumber min={0} placeholder="Đơn giá" style={{ width: 160 }} /></Form.Item>
      <Form.Item><Button type="primary" htmlType="submit" loading={saving} icon={<PlusOutlined />}>Thêm dịch vụ</Button></Form.Item>
    </Form>
    {error && <Alert style={{ marginTop: 12 }} type="error" showIcon message={error} />}
    <Table style={{ marginTop: 16 }} rowKey="id" dataSource={items} columns={[
      { title: 'Tên dịch vụ', dataIndex: 'name' },
      { title: 'Mô tả', dataIndex: 'description' },
      { title: 'Đơn giá', dataIndex: 'unitPrice', render: (value) => formatCurrency(value) },
      { title: 'Trạng thái', dataIndex: 'isActive', render: (value) => <Tag color={value ? 'green' : 'default'}>{value ? 'Đang dùng' : 'Ngừng'}</Tag> },
    ]} />
  </Card>;
}
