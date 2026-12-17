const Joi = require('joi');
const imageSourceSchema = Joi.string().trim().max(500).custom((value, helpers) => {
  const localImagePath = /^\/images\/(?!.*\.\.)[A-Za-z0-9][A-Za-z0-9._/-]*$/i.test(value);
  const uploadedImagePath = /^\/uploads\/rooms\/(?!.*\.\.)[A-Za-z0-9][A-Za-z0-9._-]*$/i.test(value);
  if (localImagePath || uploadedImagePath) return value;
  try {
    const url = new URL(value);
    if (['http:', 'https:'].includes(url.protocol) && url.hostname) return value;
  } catch (error) { /* giá trị không phải URL tuyệt đối */ }
  return helpers.error('any.invalid');
}, 'HTTP(S) URL or local /images path');
const roomTypeSchema = Joi.object({ name: Joi.string().trim().min(2).max(120).required(), code: Joi.string().trim().uppercase().max(30).required(), description: Joi.string().allow('').max(2000), areaM2: Joi.number().min(1), bedType: Joi.string().max(80), capacity: Joi.number().integer().min(1).required(), basePrice: Joi.number().min(0).required(), weekendPrice: Joi.number().min(0), amenities: Joi.array().items(Joi.string()).default([]), images: Joi.array().items(imageSourceSchema).max(12), isActive: Joi.boolean().default(true) }).unknown(false);
const roomTypeUpdateSchema = roomTypeSchema.fork(['name', 'code', 'capacity', 'basePrice'], (schema) => schema.optional()).keys({ isActive: Joi.boolean() });
const roomSchema = Joi.object({ roomTypeId: Joi.number().integer().min(1).required(), roomNumber: Joi.string().trim().max(20).required(), floor: Joi.number().integer().min(0).required(), status: Joi.string().valid('available', 'ready', 'maintenance').default('available'), isActive: Joi.boolean().default(true) }).unknown(false);
const roomUpdateSchema = Joi.object({ roomTypeId: Joi.number().integer().min(1), roomNumber: Joi.string().trim().max(20), floor: Joi.number().integer().min(0), status: Joi.string().valid('available', 'ready', 'maintenance', 'occupied', 'dirty', 'cleaning', 'reserved'), isActive: Joi.boolean() }).min(1).unknown(false);
const rateSchema = Joi.object({ roomTypeId: Joi.number().integer().min(1).required(), rateDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(), price: Joi.number().min(0).required() }).unknown(false);
const rateRangeSchema = Joi.object({ roomTypeId: Joi.number().integer().min(1).required(), startDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(), endDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(), price: Joi.number().min(0).required() }).unknown(false);
const serviceCreateSchema = Joi.object({ name: Joi.string().trim().min(2).max(120).required(), description: Joi.string().allow('').max(1000), unitPrice: Joi.number().min(0).required() }).unknown(false);
const couponSchema = Joi.object({ code: Joi.string().trim().uppercase().min(3).max(40).required(), discountType: Joi.string().valid('percentage', 'fixed').required(), discountValue: Joi.number().positive().required(), startDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(), endDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(), minimumAmount: Joi.number().min(0), maximumDiscount: Joi.number().min(0).allow(null), usageLimit: Joi.number().integer().min(1).allow(null), usagePerUser: Joi.number().integer().min(1) }).unknown(false);
module.exports = { roomTypeSchema, roomTypeUpdateSchema, roomSchema, roomUpdateSchema, rateSchema, rateRangeSchema, serviceCreateSchema, couponSchema };
