require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { promisify } = require('node:util');

const User = require('./models/User');
const Room = require('./models/Room');
const Review = require('./models/Review');
const Report = require('./models/Report');
const Appointment = require('./models/Appointment');
const Conversation = require('./models/Conversation');
const Message = require('./models/Message');
const Order = require('./models/Order');
const Category = require('./models/Category');
const University = require('./models/University');
const Notification = require('./models/Notification');
const RoomView = require('./models/RoomView');
const AdminAudit = require('./models/AdminAudit');

const app = express();
const PORT = Number(process.env.PORT || 5000);
const AUTH_SECRET = process.env.AUTH_SECRET || 'development-only-change-this-secret';
const uploadsDirectory = path.join(__dirname, 'uploads');
const privateUploadsDirectory = path.join(__dirname, 'private-uploads');
fs.mkdirSync(uploadsDirectory, { recursive: true });
fs.mkdirSync(privateUploadsDirectory, { recursive: true });

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000,http://127.0.0.1:3000').split(',').map(origin => origin.trim());
app.use(cors({
  origin(origin, callback) { callback(null, !origin || allowedOrigins.includes(origin)); },
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Visitor-Id']
}));
app.use(express.json({ limit: '36mb' }));
app.use('/uploads', express.static(uploadsDirectory));

const scrypt = promisify(crypto.scrypt);
const verificationKey = crypto.scryptSync(AUTH_SECRET, 'room-verification-documents', 32);
const VIP_PACKAGES = {
  vip7: { name: 'Đẩy tin 7 ngày', amount: Number(process.env.VIP_7_DAY_PRICE || 49000), durationDays: 7 },
  vip30: { name: 'Đẩy tin 30 ngày', amount: Number(process.env.VIP_30_DAY_PRICE || 149000), durationDays: 30 }
};
const DEFAULT_ROOM_TYPES = { room: 'Phòng trọ', studio: 'Studio', apartment: 'Căn hộ', shared: 'Ở ghép' };

function safeUser(user) {
  return {
    _id: user._id,
    username: user.username,
    phone: user.phone || '',
    role: user.role || 'tenant',
    verified: Boolean(user.verified),
    verificationDecisionReason: user.verificationDecisionReason || '',
    active: user.active !== false,
    verificationRequestedAt: user.verificationRequestedAt || null
  };
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const key = await scrypt(password, salt, 64);
  return `${salt}:${key.toString('hex')}`;
}

async function passwordMatches(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, digest] = stored.split(':');
  const expected = Buffer.from(digest, 'hex');
  const actual = await scrypt(password, salt, expected.length);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function issueToken(user) {
  const payload = Buffer.from(JSON.stringify({ sub: user._id.toString(), exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })).toString('base64url');
  const signature = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function verifyToken(token) {
  const [payload, signature] = String(token || '').split('.');
  if (!payload || !signature) return null;
  const expected = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest();
  let provided;
  try { provided = Buffer.from(signature, 'base64url'); } catch { return null; }
  if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return data.exp > Date.now() ? data.sub : null;
  } catch { return null; }
}

async function optionalAuth(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    const userId = verifyToken(token);
    if (userId) {
      const user = await User.findById(userId);
      if (user && user.active !== false) req.user = user;
    }
    next();
  } catch (error) { next(error); }
}

function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Vui lòng đăng nhập để tiếp tục.' });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user || !['admin', 'staff'].includes(req.user.role)) return res.status(403).json({ error: 'Bạn không có quyền thực hiện thao tác này.' });
  next();
}

function isAdmin(user) { return user && ['admin', 'staff'].includes(user.role); }
function isOwner(room, user) {
  const ownerId = room?.owner?._id || room?.owner;
  return Boolean(user && ownerId && ownerId.toString() === user._id.toString());
}
function safeRegex(value) { return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function safeMediaUrl(value) {
  const text = String(value || '').trim().slice(0, 500);
  if (text.startsWith('/uploads/') && !text.includes('..')) return text;
  try {
    const parsed = new URL(text);
    return ['http:', 'https:'].includes(parsed.protocol) ? text : '';
  } catch { return ''; }
}

async function createNotification(userId, { type, title, message = '', href = '/' }) {
  if (!userId) return;
  return Notification.create({ user: userId, type, title, message: String(message).slice(0, 500), href: String(href).startsWith('/') ? href : '/' });
}

async function notifyAdmins(notification) {
  const admins = await User.find({ role: { $in: ['admin', 'staff'] }, active: { $ne: false } }).select('_id');
  await Promise.all(admins.map(admin => createNotification(admin._id, notification)));
}

async function writeAdminAudit(actor, action, targetType, targetId, reason = '', metadata = {}) {
  if (!actor?._id) return;
  return AdminAudit.create({ actor: actor._id, action, targetType, targetId: String(targetId || ''), reason: String(reason).slice(0, 1000), metadata });
}

function paymentSettings() {
  const bankCode = String(process.env.PAYMENT_BANK_CODE || '').trim();
  const accountNumber = String(process.env.PAYMENT_ACCOUNT_NUMBER || '').trim();
  const accountName = String(process.env.PAYMENT_ACCOUNT_NAME || '').trim();
  return { configured: Boolean(bankCode && accountNumber && accountName), bankCode, accountNumber, accountName };
}

function orderPaymentDetails(order) {
  const settings = paymentSettings();
  if (!settings.configured) return { configured: false, instructions: 'Quản trị viên chưa cấu hình tài khoản nhận thanh toán. Vui lòng liên hệ hỗ trợ trước khi chuyển khoản.' };
  const paymentReference = String(order.paymentReference || `VIP${String(order._id).slice(-8).toUpperCase()}`).replace(/[^a-z0-9]/gi, '').slice(0, 50);
  const qr = new URL(`https://img.vietqr.io/image/${encodeURIComponent(settings.bankCode)}-${encodeURIComponent(settings.accountNumber)}-compact2.svg`);
  qr.searchParams.set('amount', String(order.amount));
  qr.searchParams.set('addInfo', paymentReference);
  qr.searchParams.set('accountName', settings.accountName);
  return { configured: true, bankCode: settings.bankCode, accountNumber: settings.accountNumber, accountName: settings.accountName, amount: order.amount, paymentReference, addInfo: paymentReference, qrUrl: qr.toString() };
}

function validVideoSignature(buffer, mime) {
  if (mime === 'video/mp4') return buffer.length >= 12 && buffer.toString('ascii', 4, 8) === 'ftyp';
  if (mime === 'video/webm') return buffer.length >= 4 && buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  return false;
}

function distanceKm(from, to) {
  const radians = value => value * Math.PI / 180;
  const [lng1, lat1] = from;
  const [lng2, lat2] = to;
  const dLat = radians(lat2 - lat1);
  const dLng = radians(lng2 - lng1);
  const value = Math.sin(dLat / 2) ** 2 + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dLng / 2) ** 2;
  const normalized = Math.min(1, Math.max(0, value));
  return 6371 * 2 * Math.atan2(Math.sqrt(normalized), Math.sqrt(1 - normalized));
}

function roomInput(body) {
  const amenities = Array.isArray(body.amenities)
    ? body.amenities
    : String(body.amenities || '').split(',');
  const images = (Array.isArray(body.images) ? body.images : [body.image])
    .map(safeMediaUrl).filter(Boolean).slice(0, 12);
  const coordinates = body.location?.coordinates;
  return {
    title: String(body.title || '').trim(),
    description: String(body.description || '').trim(),
    price: Number(body.price),
    area: Number(body.area),
    roomType: String(body.roomType || 'room').trim().slice(0, 40),
    district: String(body.district || '').trim().slice(0, 80),
    address: String(body.address || '').trim(),
    phone: String(body.phone || '').trim() || 'Chưa cập nhật',
    image: images[0] || safeMediaUrl(body.image),
    images,
    video: safeMediaUrl(body.video),
    amenities: amenities.map(item => String(item).trim()).filter(Boolean).slice(0, 30),
    location: {
      type: 'Point',
      coordinates: Array.isArray(coordinates) ? coordinates.map(Number) : []
    }
  };
}

function validRoomInput(input) {
  return input.title && input.address && Number.isFinite(input.price) && input.price >= 0 &&
    Number.isFinite(input.area) && input.area > 0 && input.location.coordinates.length === 2 &&
    input.location.coordinates.every(Number.isFinite) && input.location.coordinates[0] >= -180 &&
    input.location.coordinates[0] <= 180 && input.location.coordinates[1] >= -90 && input.location.coordinates[1] <= 90;
}

function validImageSignature(buffer, mime) {
  if (mime === 'image/jpeg') return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mime === 'image/png') return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mime === 'image/webp') return buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  return false;
}

app.use('/api', optionalAuth);

app.get('/api/notifications', requireAuth, async (req, res) => {
  const [items, unread] = await Promise.all([
    Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(30),
    Notification.countDocuments({ user: req.user._id, readAt: null })
  ]);
  res.json({ items, unread });
});

app.patch('/api/notifications/read-all', requireAuth, async (req, res) => {
  await Notification.updateMany({ user: req.user._id, readAt: null }, { readAt: new Date() });
  res.json({ message: 'Đã đánh dấu thông báo là đã đọc.' });
});

app.patch('/api/notifications/:id/read', requireAuth, async (req, res) => {
  const item = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id }, { readAt: new Date() }, { new: true }
  );
  if (!item) return res.status(404).json({ error: 'Không tìm thấy thông báo.' });
  res.json(item);
});

app.get('/api/universities', async (_req, res) => {
  res.json(await University.find({ active: true }).sort({ name: 1, campus: 1 }));
});

// Tài khoản, xác thực và hồ sơ cá nhân
app.post('/api/auth/register', async (req, res) => {
  const username = String(req.body.username || '').trim();
  const password = String(req.body.password || '');
  const phone = String(req.body.phone || '').trim();
  const role = ['tenant', 'landlord'].includes(req.body.role) ? req.body.role : 'tenant';
  if (username.length < 3 || password.length < 8) return res.status(400).json({ error: 'Tên tài khoản cần ít nhất 3 ký tự, mật khẩu cần ít nhất 8 ký tự.' });
  try {
    const user = await User.create({ username, passwordHash: await hashPassword(password), phone, role });
    const token = issueToken(user);
    res.status(201).json({ token, user: safeUser(user) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'Tên tài khoản đã tồn tại.' });
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const user = await User.findOne({ username: String(req.body.username || '').trim() });
  if (!user || user.active === false || !(await passwordMatches(String(req.body.password || ''), user.passwordHash))) {
    return res.status(401).json({ error: 'Sai tên đăng nhập hoặc mật khẩu.' });
  }
  res.json({ token: issueToken(user), user: safeUser(user) });
});

app.get('/api/auth/me', requireAuth, (req, res) => res.json({ user: safeUser(req.user) }));

app.put('/api/auth/profile', requireAuth, async (req, res) => {
  req.user.phone = String(req.body.phone || '').trim();
  await req.user.save();
  res.json({ user: safeUser(req.user) });
});

app.put('/api/auth/password', requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (String(newPassword || '').length < 8) return res.status(400).json({ error: 'Mật khẩu mới cần ít nhất 8 ký tự.' });
  if (!(await passwordMatches(String(currentPassword || ''), req.user.passwordHash))) return res.status(400).json({ error: 'Mật khẩu hiện tại chưa đúng.' });
  req.user.passwordHash = await hashPassword(String(newPassword));
  await req.user.save();
  res.json({ message: 'Đã đổi mật khẩu.' });
});

app.post('/api/auth/verification', requireAuth, async (req, res) => {
  if (!process.env.AUTH_SECRET) return res.status(503).json({ error: 'Cấu hình AUTH_SECRET trước khi lưu giấy tờ xác minh.' });
  if (req.user.role !== 'landlord') return res.status(400).json({ error: 'Chỉ tài khoản chủ trọ mới cần gửi yêu cầu xác minh.' });
  const match = String(req.body.dataUrl || '').match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return res.status(400).json({ error: 'Vui lòng tải ảnh giấy tờ xác minh (JPG, PNG hoặc WebP).' });
  const plain = Buffer.from(match[2], 'base64');
  if (!plain.length || plain.length > 5 * 1024 * 1024) return res.status(400).json({ error: 'Ảnh giấy tờ phải nhỏ hơn 5 MB.' });
  if (!validImageSignature(plain, match[1])) return res.status(400).json({ error: 'Tệp ảnh giấy tờ không hợp lệ.' });
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', verificationKey, iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const filename = `${req.user._id}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.bin`;
  await fs.promises.writeFile(path.join(privateUploadsDirectory, filename), Buffer.concat([iv, cipher.getAuthTag(), encrypted]), { flag: 'wx' });
  if (req.user.verificationDocument) await fs.promises.unlink(path.join(privateUploadsDirectory, req.user.verificationDocument)).catch(() => {});
  req.user.verificationDocument = filename;
  req.user.verificationMime = match[1];
  req.user.verificationRequestedAt = new Date();
  req.user.verificationDecisionReason = '';
  await req.user.save();
  await notifyAdmins({ type: 'verification', title: 'Hồ sơ chủ trọ đang chờ xác minh', message: req.user.username, href: '/admin' });
  res.json({ message: 'Đã gửi yêu cầu xác minh. Quản trị viên sẽ kiểm tra hồ sơ của bạn.' });
});

// Danh sách và quản lý tin phòng
app.get('/api/rooms', async (req, res) => {
  const mine = req.query.mine === 'true';
  if (mine && !req.user) return res.status(401).json({ error: 'Vui lòng đăng nhập.' });
  const clauses = [];
  if (mine) clauses.push({ owner: req.user._id });
  else {
    clauses.push({ ownerSuspended: { $ne: true } });
    const visibility = [{ status: 'approved' }, { status: { $exists: false } }];
    if (req.user) visibility.push({ owner: req.user._id });
    clauses.push({ $or: visibility });
  }
  const range = (param, op, field) => {
    if (req.query[param] !== undefined && req.query[param] !== '') {
      const value = Number(req.query[param]);
      if (Number.isFinite(value)) field[op] = value;
    }
  };
  const price = {}; range('minPrice', '$gte', price); range('maxPrice', '$lte', price);
  const area = {}; range('minArea', '$gte', area); range('maxArea', '$lte', area);
  if (Object.keys(price).length) clauses.push({ price });
  if (Object.keys(area).length) clauses.push({ area });
  if (req.query.roomType) clauses.push({ roomType: String(req.query.roomType).slice(0, 40) });
  if (req.query.district) clauses.push({ district: new RegExp(safeRegex(String(req.query.district).slice(0, 80)), 'i') });
  if (req.query.amenities) {
    const selected = String(req.query.amenities).split(',').map(value => value.trim()).filter(Boolean).slice(0, 15);
    if (selected.length) clauses.push({ amenities: { $all: selected.map(value => new RegExp(safeRegex(value), 'i')) } });
  }
  if (req.query.q) {
    const pattern = new RegExp(safeRegex(String(req.query.q).slice(0, 100)), 'i');
    clauses.push({ $or: [{ title: pattern }, { address: pattern }, { description: pattern }] });
  }
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const radiusKm = Math.min(Math.max(Number(req.query.radiusKm) || 0, 0), 100);
  if (radiusKm && Number.isFinite(lat) && Number.isFinite(lng)) {
    clauses.push({ location: { $geoWithin: { $centerSphere: [[lng, lat], radiusKm / 6378.1] } } });
  }
  let selectedUniversity = null;
  if (req.query.universityId) {
    if (!mongoose.isValidObjectId(req.query.universityId)) return res.status(400).json({ error: 'Trường đại học không hợp lệ.' });
    selectedUniversity = await University.findOne({ _id: req.query.universityId, active: true }).select('name campus location');
    if (!selectedUniversity) return res.status(404).json({ error: 'Không tìm thấy trường đại học.' });
    const universityRadiusKm = Math.min(Math.max(Number(req.query.universityRadiusKm) || 5, 0.5), 100);
    clauses.push({ location: { $geoWithin: { $centerSphere: [selectedUniversity.location.coordinates, universityRadiusKm / 6378.1] } } });
  }
  const sortMap = { price_asc: { price: 1 }, price_desc: { price: -1 }, area_desc: { area: -1 }, newest: { createdAt: -1 } };
  const query = clauses.length ? { $and: clauses } : {};
  let rooms;
  if (req.query.sort && sortMap[req.query.sort]) {
    rooms = await Room.find(query).populate('owner', 'username verified').sort(sortMap[req.query.sort]).limit(300);
  } else {
    const now = new Date();
    const [featured, regular] = await Promise.all([
      Room.find({ $and: [query, { featuredUntil: { $gt: now } }] }).populate('owner', 'username verified').sort({ featuredUntil: -1, createdAt: -1 }).limit(300),
      Room.find({ $and: [query, { $or: [{ featuredUntil: null }, { featuredUntil: { $lte: now } }, { featuredUntil: { $exists: false } }] }] }).populate('owner', 'username verified').sort({ createdAt: -1 }).limit(300)
    ]);
    rooms = [...featured, ...regular].slice(0, 300);
  }
  const result = rooms.map(room => {
    const item = room.toObject();
    if (selectedUniversity && item.location?.coordinates) {
      item.distanceFromUniversityKm = Number(distanceKm(selectedUniversity.location.coordinates, item.location.coordinates).toFixed(2));
      item.nearUniversity = `${selectedUniversity.name}${selectedUniversity.campus ? ` · ${selectedUniversity.campus}` : ''}`;
    }
    return item;
  });
  res.json(result);
});

app.get('/api/rooms/:id', async (req, res) => {
  const room = await Room.findById(req.params.id).populate('owner', 'username verified');
  if (!room) return res.status(404).json({ error: 'Không tìm thấy tin phòng.' });
  if (room.ownerSuspended && !isOwner(room, req.user) && !isAdmin(req.user)) return res.status(404).json({ error: 'Không tìm thấy tin phòng.' });
  if (!['approved', undefined].includes(room.status) && !isOwner(room, req.user) && !isAdmin(req.user)) return res.status(404).json({ error: 'Không tìm thấy tin phòng.' });
  if (['approved', undefined].includes(room.status) && !isOwner(room, req.user) && !isAdmin(req.user)) {
    const suppliedId = String(req.headers['x-visitor-id'] || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 100);
    const identity = req.user ? `user:${req.user._id}` : `visitor:${suppliedId || req.ip || 'anonymous'}`;
    const viewerKey = crypto.createHmac('sha256', AUTH_SECRET).update(identity).digest('hex');
    try {
      await RoomView.create({ room: room._id, viewerKey, viewedOn: new Date().toISOString().slice(0, 10) });
      await Room.updateOne({ _id: room._id }, { $inc: { viewCount: 1 } });
      room.viewCount = (room.viewCount || 0) + 1;
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
  }
  res.json(room);
});

app.post('/api/rooms', requireAuth, async (req, res) => {
  if (!['landlord', 'admin'].includes(req.user.role)) return res.status(403).json({ error: 'Hãy đăng ký tài khoản chủ trọ để đăng tin.' });
  const input = roomInput(req.body);
  if (!validRoomInput(input)) return res.status(400).json({ error: 'Vui lòng kiểm tra tiêu đề, giá, diện tích, địa chỉ và vị trí ghim.' });
  if (!(await Category.exists({ type: 'roomType', normalized: input.roomType, active: true }))) return res.status(400).json({ error: 'Loại phòng không còn hợp lệ. Hãy tải lại biểu mẫu.' });
  const room = await Room.create({ ...input, owner: req.user._id, status: 'pending' });
  await notifyAdmins({ type: 'room', title: 'Tin phòng mới chờ duyệt', message: room.title, href: '/admin' });
  res.status(201).json(room);
});

app.put('/api/rooms/:id', requireAuth, async (req, res) => {
  const room = await Room.findById(req.params.id);
  if (!room) return res.status(404).json({ error: 'Không tìm thấy tin phòng.' });
  if (!isOwner(room, req.user) && !isAdmin(req.user)) return res.status(403).json({ error: 'Bạn chỉ có thể sửa tin của mình.' });
  const input = roomInput(req.body);
  if (!validRoomInput(input)) return res.status(400).json({ error: 'Dữ liệu tin phòng chưa hợp lệ.' });
  if (!(await Category.exists({ type: 'roomType', normalized: input.roomType, active: true }))) return res.status(400).json({ error: 'Loại phòng không còn hợp lệ. Hãy tải lại biểu mẫu.' });
  Object.assign(room, input);
  if (!isAdmin(req.user)) room.status = 'pending';
  await room.save();
  res.json(room);
});

app.delete('/api/rooms/:id', requireAuth, async (req, res) => {
  const room = await Room.findById(req.params.id);
  if (!room) return res.status(404).json({ error: 'Không tìm thấy tin phòng.' });
  if (!isOwner(room, req.user) && !isAdmin(req.user)) return res.status(403).json({ error: 'Bạn chỉ có thể xóa tin của mình.' });
  const conversations = await Conversation.find({ room: room._id }).select('_id');
  await Promise.all([
    room.deleteOne(), Review.deleteMany({ room: room._id }), Report.deleteMany({ room: room._id }),
    Appointment.deleteMany({ room: room._id }), Conversation.deleteMany({ room: room._id }),
    Message.deleteMany({ conversation: { $in: conversations.map(item => item._id) } }), Order.deleteMany({ room: room._id }),
    User.updateMany({}, { $pull: { favorites: room._id } })
  ]);
  res.json({ message: 'Đã xóa tin phòng.' });
});

// Yêu thích, đánh giá và báo tin
app.get('/api/favorites', requireAuth, async (req, res) => {
  const user = await User.findById(req.user._id).populate({ path: 'favorites', match: { $and: [{ $or: [{ status: 'approved' }, { status: { $exists: false } }] }, { ownerSuspended: { $ne: true } }] } });
  res.json((user.favorites || []).filter(Boolean));
});

app.put('/api/favorites/:roomId', requireAuth, async (req, res) => {
  const room = await Room.findById(req.params.roomId);
  if (!room || room.ownerSuspended || !['approved', undefined].includes(room.status)) return res.status(404).json({ error: 'Không tìm thấy tin phòng.' });
  await User.updateOne({ _id: req.user._id }, { $addToSet: { favorites: room._id } });
  res.json({ message: 'Đã lưu vào danh sách yêu thích.' });
});

app.delete('/api/favorites/:roomId', requireAuth, async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $pull: { favorites: req.params.roomId } });
  res.json({ message: 'Đã bỏ khỏi danh sách yêu thích.' });
});

app.get('/api/rooms/:id/reviews', async (req, res) => {
  const room = await Room.findById(req.params.id).select('status ownerSuspended');
  if (!room || room.ownerSuspended || !['approved', undefined].includes(room.status)) return res.status(404).json({ error: 'Không tìm thấy tin phòng.' });
  const reviews = await Review.find({ room: req.params.id }).populate('user', 'username').sort({ createdAt: -1 }).limit(100);
  const summary = await Review.aggregate([{ $match: { room: new mongoose.Types.ObjectId(req.params.id) } }, { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } }]);
  res.json({ reviews, average: summary[0]?.average || 0, count: summary[0]?.count || 0 });
});

app.post('/api/rooms/:id/reviews', requireAuth, async (req, res) => {
  const rating = Number(req.body.rating);
  const room = await Room.findById(req.params.id);
  if (!room || room.ownerSuspended || !['approved', undefined].includes(room.status)) return res.status(404).json({ error: 'Không tìm thấy tin phòng.' });
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: 'Chọn số sao từ 1 đến 5.' });
  const review = await Review.findOneAndUpdate(
    { room: room._id, user: req.user._id },
    { $set: { rating, comment: String(req.body.comment || '').trim().slice(0, 1500) } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  ).populate('user', 'username');
  res.status(201).json(review);
});

app.post('/api/rooms/:id/reports', requireAuth, async (req, res) => {
  const room = await Room.findById(req.params.id);
  if (!room || !['approved', undefined].includes(room.status)) return res.status(404).json({ error: 'Không tìm thấy tin phòng.' });
  const allowedReasons = ['incorrect', 'scam', 'unavailable', 'other'];
  if (!allowedReasons.includes(req.body.reason)) return res.status(400).json({ error: 'Vui lòng chọn lý do báo tin.' });
  await Report.create({ room: room._id, user: req.user._id, reason: req.body.reason, detail: String(req.body.detail || '').trim().slice(0, 1500) });
  await notifyAdmins({ type: 'report', title: 'Có báo cáo vi phạm mới', message: room.title, href: '/admin' });
  res.status(201).json({ message: 'Đã gửi báo tin cho quản trị viên.' });
});

// Liên hệ trực tiếp và lịch hẹn xem phòng
app.get('/api/appointments', requireAuth, async (req, res) => {
  const query = isAdmin(req.user) ? {} : { $or: [{ tenant: req.user._id }, { owner: req.user._id }] };
  const items = await Appointment.find(query).populate('room', 'title address').populate('tenant', 'username phone').populate('owner', 'username phone').sort({ requestedAt: 1 });
  res.json(items);
});

app.post('/api/rooms/:id/appointments', requireAuth, async (req, res) => {
  const room = await Room.findById(req.params.id);
  if (!room || room.ownerSuspended || !['approved', undefined].includes(room.status) || !room.owner) return res.status(404).json({ error: 'Tin này chưa hỗ trợ đặt lịch.' });
  if (room.owner.toString() === req.user._id.toString()) return res.status(400).json({ error: 'Bạn không thể tự đặt lịch cho phòng của mình.' });
  const requestedAt = new Date(req.body.requestedAt);
  if (Number.isNaN(requestedAt.getTime()) || requestedAt.getTime() < Date.now()) return res.status(400).json({ error: 'Chọn thời gian xem phòng trong tương lai.' });
  const appointment = await Appointment.create({ room: room._id, tenant: req.user._id, owner: room.owner, requestedAt, message: String(req.body.message || '').trim().slice(0, 1000) });
  await createNotification(room.owner, { type: 'appointment', title: 'Yêu cầu xem phòng mới', message: room.title, href: '/account' });
  res.status(201).json(appointment);
});

app.patch('/api/appointments/:id', requireAuth, async (req, res) => {
  const appointment = await Appointment.findById(req.params.id);
  if (!appointment) return res.status(404).json({ error: 'Không tìm thấy lịch hẹn.' });
  if (appointment.owner.toString() !== req.user._id.toString() && !isAdmin(req.user)) return res.status(403).json({ error: 'Chỉ chủ trọ mới có thể xác nhận lịch này.' });
  if (!['confirmed', 'rejected'].includes(req.body.status)) return res.status(400).json({ error: 'Trạng thái lịch hẹn không hợp lệ.' });
  appointment.status = req.body.status;
  await appointment.save();
  await createNotification(appointment.tenant, {
    type: 'appointment', title: req.body.status === 'confirmed' ? 'Lịch xem phòng đã được xác nhận' : 'Lịch xem phòng bị từ chối',
    message: `Lịch hẹn ${new Date(appointment.requestedAt).toLocaleString('vi-VN')}.`, href: '/account'
  });
  res.json(appointment);
});

app.get('/api/conversations', requireAuth, async (req, res) => {
  const items = await Conversation.find({ participants: req.user._id }).populate('room', 'title image address').populate('participants', 'username role').sort({ lastMessageAt: -1 });
  res.json(items);
});

app.post('/api/conversations', requireAuth, async (req, res) => {
  const room = await Room.findById(req.body.roomId);
  if (!room || room.ownerSuspended || !room.owner || !['approved', undefined].includes(room.status)) return res.status(404).json({ error: 'Tin này chưa hỗ trợ chat.' });
  if (room.owner.toString() === req.user._id.toString()) return res.status(400).json({ error: 'Đây là tin của bạn.' });
  let conversation = await Conversation.findOne({ room: room._id, participants: { $all: [req.user._id, room.owner] } });
  if (!conversation) conversation = await Conversation.create({ room: room._id, participants: [req.user._id, room.owner] });
  const text = String(req.body.message || '').trim().slice(0, 4000);
  if (text) {
    await Message.create({ conversation: conversation._id, sender: req.user._id, text });
    conversation.lastMessage = text;
    conversation.lastMessageAt = new Date();
    await conversation.save();
    await createNotification(room.owner, { type: 'message', title: 'Tin nhắn mới về phòng trọ', message: text, href: `/messages?conversationId=${conversation._id}` });
  }
  res.status(201).json({ conversationId: conversation._id });
});

app.get('/api/conversations/:id/messages', requireAuth, async (req, res) => {
  const conversation = await Conversation.findOne({ _id: req.params.id, participants: req.user._id });
  if (!conversation) return res.status(404).json({ error: 'Không tìm thấy cuộc trò chuyện.' });
  const messages = await Message.find({ conversation: conversation._id }).populate('sender', 'username').sort({ createdAt: 1 }).limit(500);
  res.json(messages);
});

app.post('/api/conversations/:id/messages', requireAuth, async (req, res) => {
  const conversation = await Conversation.findOne({ _id: req.params.id, participants: req.user._id });
  if (!conversation) return res.status(404).json({ error: 'Không tìm thấy cuộc trò chuyện.' });
  const text = String(req.body.text || '').trim();
  if (!text) return res.status(400).json({ error: 'Tin nhắn không được để trống.' });
  const message = await Message.create({ conversation: conversation._id, sender: req.user._id, text: text.slice(0, 4000) });
  conversation.lastMessage = message.text;
  conversation.lastMessageAt = message.createdAt;
  await conversation.save();
  await Promise.all(conversation.participants.filter(id => id.toString() !== req.user._id.toString()).map(userId =>
    createNotification(userId, { type: 'message', title: 'Tin nhắn mới', message: message.text, href: `/messages?conversationId=${conversation._id}` })
  ));
  res.status(201).json(await message.populate('sender', 'username'));
});

// Tải ảnh hoặc video lên máy chủ ứng dụng.
app.post('/api/uploads', requireAuth, async (req, res) => {
  if (!['landlord', 'admin'].includes(req.user.role)) return res.status(403).json({ error: 'Chỉ chủ trọ mới có thể tải ảnh/video tin phòng.' });
  const match = String(req.body.dataUrl || '').match(/^data:(image\/(?:jpeg|png|webp)|video\/(?:mp4|webm));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return res.status(400).json({ error: 'Chỉ hỗ trợ ảnh JPG/PNG/WebP hoặc video MP4/WebM.' });
  const mime = match[1];
  const buffer = Buffer.from(match[2], 'base64');
  const isVideo = mime.startsWith('video/');
  const maxBytes = isVideo ? 20 * 1024 * 1024 : 5 * 1024 * 1024;
  if (!buffer.length || buffer.length > maxBytes) return res.status(400).json({ error: isVideo ? 'Video phải nhỏ hơn 20 MB.' : 'Ảnh phải nhỏ hơn 5 MB.' });
  if (isVideo ? !validVideoSignature(buffer, mime) : !validImageSignature(buffer, mime)) return res.status(400).json({ error: 'Tệp không hợp lệ hoặc sai định dạng.' });
  const ext = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'video/mp4': '.mp4', 'video/webm': '.webm' }[mime];
  const filename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
  await fs.promises.writeFile(path.join(uploadsDirectory, filename), buffer, { flag: 'wx' });
  res.status(201).json({ url: `/uploads/${filename}`, type: isVideo ? 'video' : 'image' });
});

// Đơn hàng dịch vụ đẩy tin (xác nhận thanh toán thủ công qua trang quản trị)
app.get('/api/packages', (_req, res) => res.json(Object.entries(VIP_PACKAGES).map(([code, item]) => ({ code, ...item }))));

app.get('/api/categories', async (req, res) => {
  const type = ['area', 'amenity', 'roomType'].includes(req.query.type) ? { type: req.query.type } : {};
  res.json(await Category.find({ ...type, active: true }).sort({ type: 1, name: 1 }));
});

app.get('/api/orders', requireAuth, async (req, res) => {
  await Order.updateMany({ status: 'pending', expiresAt: { $ne: null, $lte: new Date() } }, { status: 'expired' });
  const query = req.user.role === 'admin' ? {} : { user: req.user._id };
  const orders = await Order.find(query).populate('room', 'title').populate('user', 'username').sort({ createdAt: -1 });
  res.json(orders.map(order => ({ ...order.toObject(), payment: orderPaymentDetails(order) })));
});

app.post('/api/rooms/:id/orders', requireAuth, async (req, res) => {
  const room = await Room.findById(req.params.id);
  if (!room || !isOwner(room, req.user)) return res.status(404).json({ error: 'Bạn chỉ có thể đẩy tin của mình.' });
  const plan = VIP_PACKAGES[req.body.packageCode];
  if (!plan) return res.status(400).json({ error: 'Gói dịch vụ không hợp lệ.' });
  const order = new Order({
    room: room._id, user: req.user._id, packageCode: req.body.packageCode,
    amount: plan.amount, durationDays: plan.durationDays,
    paymentNote: String(req.body.paymentNote || '').trim().slice(0, 1000),
    paymentReference: `VIP${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
  });
  await order.save();
  await createNotification(req.user._id, { type: 'payment', title: 'Đã tạo yêu cầu thanh toán', message: `${plan.name} · ${order.paymentReference}`, href: '/account' });
  await notifyAdmins({ type: 'payment', title: 'Có đơn VIP mới', message: `${order.paymentReference} · ${order.amount.toLocaleString('vi-VN')} VNĐ`, href: '/admin' });
  res.status(201).json({ order, payment: orderPaymentDetails(order) });
});

app.patch('/api/orders/:id/receipt', requireAuth, async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) return res.status(404).json({ error: 'Không tìm thấy đơn thanh toán.' });
  if (order.status !== 'pending' || (order.expiresAt && order.expiresAt <= new Date())) return res.status(409).json({ error: 'Đơn không còn chờ thanh toán.' });
  order.transactionCode = String(req.body.transactionCode || '').trim().slice(0, 100);
  order.paymentNote = String(req.body.paymentNote || '').trim().slice(0, 1000);
  if (!order.transactionCode && !order.paymentNote) return res.status(400).json({ error: 'Nhập mã giao dịch hoặc ghi chú thanh toán trước khi gửi.' });
  await order.save();
  await notifyAdmins({ type: 'payment', title: 'Khách đã gửi mã giao dịch', message: `${order.paymentReference} · ${order.transactionCode || order.paymentNote}`, href: '/admin' });
  res.json({ message: 'Đã gửi thông tin giao dịch để quản trị viên xác nhận.', order });
});

// Bảng điều khiển quản trị
app.get('/api/admin/stats', requireAuth, requireAdmin, async (req, res) => {
  await Order.updateMany({ status: 'pending', expiresAt: { $ne: null, $lte: new Date() } }, { status: 'expired' });
  const now = new Date();
  const defaultFrom = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const from = req.query.from ? new Date(`${req.query.from}T00:00:00`) : defaultFrom;
  const to = req.query.to ? new Date(`${req.query.to}T23:59:59.999`) : now;
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to) return res.status(400).json({ error: 'Khoảng ngày thống kê không hợp lệ.' });
  const period = { createdAt: { $gte: from, $lte: to } };
  const [users, rooms, pendingRooms, reports, pendingReports, appointments, orders, pendingOrders, newUsers, newListings, views, revenueRows] = await Promise.all([
    User.countDocuments(), Room.countDocuments(), Room.countDocuments({ status: 'pending' }),
    Report.countDocuments(), Report.countDocuments({ status: 'pending' }), Appointment.countDocuments(),
    Order.countDocuments(), Order.countDocuments({ status: 'pending' }),
    User.countDocuments(period), Room.countDocuments(period), RoomView.countDocuments(period),
    Order.aggregate([{ $match: { status: 'paid', ...period } }, { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }])
  ]);
  res.json({ users, rooms, pendingRooms, reports, pendingReports, appointments, orders, pendingOrders, newUsers, newListings, views, revenue: revenueRows[0]?.total || 0, paidOrders: revenueRows[0]?.count || 0, from, to });
});

app.get('/api/admin/categories', requireAuth, requireAdmin, async (_req, res) => {
  res.json(await Category.find().sort({ type: 1, name: 1 }));
});

app.post('/api/admin/categories', requireAuth, requireAdmin, async (req, res) => {
  const type = ['area', 'amenity', 'roomType'].includes(req.body.type) ? req.body.type : '';
  const name = String(req.body.name || '').trim().slice(0, 80);
  if (!type || name.length < 2) return res.status(400).json({ error: 'Nhập loại danh mục và tên có ít nhất 2 ký tự.' });
  const normalized = type === 'roomType' ? String(req.body.code || '').trim().toLowerCase() : name.toLocaleLowerCase('vi');
  if (type === 'roomType' && !/^[a-z0-9_-]{2,40}$/.test(normalized)) return res.status(400).json({ error: 'Mã loại phòng chỉ được chứa chữ không dấu, số, gạch ngang hoặc gạch dưới (2–40 ký tự).' });
  try {
    const category = await Category.create({ type, name, normalized });
    res.status(201).json(category);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'Danh mục này đã tồn tại.' });
    throw error;
  }
});

app.delete('/api/admin/categories/:id', requireAuth, requireAdmin, async (req, res) => {
  await Category.findByIdAndDelete(req.params.id);
  res.json({ message: 'Đã xóa danh mục.' });
});

app.get('/api/admin/universities', requireAuth, requireAdmin, async (_req, res) => {
  res.json(await University.find().sort({ name: 1, campus: 1 }));
});

function universityInput(body) {
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  return {
    name: String(body.name || '').trim().slice(0, 120),
    campus: String(body.campus || '').trim().slice(0, 120),
    city: String(body.city || '').trim().slice(0, 80),
    address: String(body.address || '').trim().slice(0, 240),
    location: { type: 'Point', coordinates: [lng, lat] }
  };
}

function validUniversityInput(input, body) {
  const [lng, lat] = input.location.coordinates;
  return input.name.length >= 2 && String(body.lat ?? '').trim() !== '' && String(body.lng ?? '').trim() !== '' && Number.isFinite(lat) && lat >= -90 && lat <= 90 && Number.isFinite(lng) && lng >= -180 && lng <= 180;
}

app.post('/api/admin/universities', requireAuth, requireAdmin, async (req, res) => {
  const input = universityInput(req.body);
  if (!validUniversityInput(input, req.body)) return res.status(400).json({ error: 'Nhập tên trường và tọa độ hợp lệ.' });
  try {
    const university = await University.create(input);
    await writeAdminAudit(req.user, 'university.create', 'university', university._id, '', { name: university.name, campus: university.campus });
    res.status(201).json(university);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'Cơ sở trường này đã tồn tại.' });
    throw error;
  }
});

app.patch('/api/admin/universities/:id', requireAuth, requireAdmin, async (req, res) => {
  const university = await University.findById(req.params.id);
  if (!university) return res.status(404).json({ error: 'Không tìm thấy trường đại học.' });
  const input = universityInput(req.body);
  if (!validUniversityInput(input, req.body)) return res.status(400).json({ error: 'Nhập tên trường và tọa độ hợp lệ.' });
  Object.assign(university, input);
  if (typeof req.body.active === 'boolean') university.active = req.body.active;
  try {
    await university.save();
    await writeAdminAudit(req.user, 'university.update', 'university', university._id, '', { name: university.name, campus: university.campus });
    res.json(university);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'Cơ sở trường này đã tồn tại.' });
    throw error;
  }
});

app.delete('/api/admin/universities/:id', requireAuth, requireAdmin, async (req, res) => {
  const university = await University.findByIdAndDelete(req.params.id);
  if (!university) return res.status(404).json({ error: 'Không tìm thấy trường đại học.' });
  await writeAdminAudit(req.user, 'university.delete', 'university', university._id, '', { name: university.name, campus: university.campus });
  res.json({ message: 'Đã xóa trường đại học.' });
});

app.get('/api/admin/rooms', requireAuth, requireAdmin, async (req, res) => {
  const status = ['pending', 'approved', 'rejected'].includes(req.query.status) ? req.query.status : undefined;
  const query = status ? { status } : {};
  res.json(await Room.find(query).populate('owner', 'username phone verified').sort({ createdAt: -1 }).limit(500));
});

app.patch('/api/admin/rooms/:id', requireAuth, requireAdmin, async (req, res) => {
  if (!['approved', 'rejected'].includes(req.body.status)) return res.status(400).json({ error: 'Chọn duyệt hoặc từ chối tin.' });
  const room = await Room.findById(req.params.id);
  if (!room) return res.status(404).json({ error: 'Không tìm thấy tin phòng.' });
  if (req.body.status === 'approved') {
    if (!room.owner) return res.status(400).json({ error: 'Tin này chưa gắn với tài khoản chủ trọ.' });
    const owner = await User.findById(room.owner).select('verified');
    if (!owner?.verified) return res.status(400).json({ error: 'Hãy xác minh chủ trọ trước khi duyệt tin.' });
  }
  room.status = req.body.status;
  room.rejectionReason = String(req.body.rejectionReason || '').trim().slice(0, 500);
  await room.save();
  if (room.owner) await createNotification(room.owner, {
    type: 'room', title: req.body.status === 'approved' ? 'Tin phòng đã được duyệt' : 'Tin phòng chưa được duyệt',
    message: room.rejectionReason || room.title, href: `/rooms/${room._id}`
  });
  await writeAdminAudit(req.user, `room.${req.body.status}`, 'room', room._id, room.rejectionReason, { title: room.title });
  res.json(room);
});

app.get('/api/admin/users', requireAuth, requireAdmin, async (_req, res) => {
  if (_req.user.role !== 'admin') return res.status(403).json({ error: 'Chỉ quản trị viên mới quản lý tài khoản.' });
  const users = await User.find().select('-passwordHash -verificationDocument -verificationMime').sort({ createdAt: -1 }).limit(500);
  res.json(users);
});

app.patch('/api/admin/users/:id', requireAuth, requireAdmin, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Chỉ quản trị viên mới quản lý tài khoản.' });
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
  if (user._id.toString() === req.user._id.toString() && (req.body.active === false || req.body.role && req.body.role !== 'admin')) {
    return res.status(400).json({ error: 'Bạn không thể tự khóa hoặc tự hạ quyền tài khoản quản trị của mình.' });
  }
  if (user.role === 'admin' && req.user.role !== 'admin') return res.status(403).json({ error: 'Chỉ quản trị viên mới quản lý tài khoản admin.' });
  if (typeof req.body.verified === 'boolean') {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Chỉ quản trị viên mới xác minh tài khoản.' });
    const previousVerified = user.verified;
    user.verified = req.body.verified;
    user.verificationDecisionReason = String(req.body.verificationDecisionReason || '').trim().slice(0, 500);
    const rejectingPendingRequest = !user.verified && Boolean(user.verificationRequestedAt);
    if (user.verified && user.verificationDocument) {
      await fs.promises.unlink(path.join(privateUploadsDirectory, user.verificationDocument)).catch(() => {});
      user.verificationDocument = '';
      user.verificationMime = '';
    }
    if (!user.verified && user.verificationDocument && (rejectingPendingRequest || previousVerified)) {
      await fs.promises.unlink(path.join(privateUploadsDirectory, user.verificationDocument)).catch(() => {});
      user.verificationDocument = '';
      user.verificationMime = '';
    }
    if (user.verified || rejectingPendingRequest) user.verificationRequestedAt = null;
    if (previousVerified !== user.verified || rejectingPendingRequest) {
      await writeAdminAudit(req.user, user.verified ? 'verification.approve' : 'verification.reject', 'user', user._id, user.verificationDecisionReason, { username: user.username });
      await createNotification(user._id, {
        type: 'verification', title: user.verified ? 'Hồ sơ chủ trọ đã được xác minh' : 'Hồ sơ xác minh chưa được chấp nhận',
        message: user.verificationDecisionReason || (user.verified ? 'Bạn có thể tiếp tục sử dụng các chức năng dành cho chủ trọ.' : 'Vui lòng kiểm tra hồ sơ và gửi lại giấy tờ.'), href: '/account'
      });
    }
  }
  if (typeof req.body.active === 'boolean') user.active = req.body.active;
  if (['tenant', 'landlord', 'staff', 'admin'].includes(req.body.role)) user.role = req.body.role;
  await user.save();
  if (typeof req.body.active === 'boolean') {
    await Room.updateMany({ owner: user._id }, { ownerSuspended: !user.active });
    await writeAdminAudit(req.user, req.body.active ? 'user.unlock' : 'user.lock', 'user', user._id, String(req.body.reason || '').trim(), { username: user.username });
  }
  res.json(safeUser(user));
});

app.get('/api/admin/users/:id/verification-document', requireAuth, requireAdmin, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Chỉ quản trị viên mới xem được giấy tờ xác minh.' });
  if (!process.env.AUTH_SECRET) return res.status(503).json({ error: 'Cấu hình AUTH_SECRET để xem giấy tờ xác minh.' });
  const user = await User.findById(req.params.id);
  if (!user?.verificationDocument) return res.status(404).json({ error: 'Không có giấy tờ xác minh đang chờ.' });
  const stored = await fs.promises.readFile(path.join(privateUploadsDirectory, user.verificationDocument));
  if (stored.length < 28) return res.status(500).json({ error: 'Tệp xác minh bị lỗi.' });
  const decipher = crypto.createDecipheriv('aes-256-gcm', verificationKey, stored.subarray(0, 12));
  decipher.setAuthTag(stored.subarray(12, 28));
  const plain = Buffer.concat([decipher.update(stored.subarray(28)), decipher.final()]);
  await writeAdminAudit(req.user, 'verification.document_view', 'user', user._id, '', { username: user.username });
  res.json({ dataUrl: `data:${user.verificationMime};base64,${plain.toString('base64')}` });
});

app.get('/api/admin/reports', requireAuth, requireAdmin, async (req, res) => {
  const query = ['pending', 'reviewed', 'actioned'].includes(req.query.status) ? { status: req.query.status } : {};
  res.json(await Report.find(query).populate('room', 'title address status').populate('user', 'username phone').populate('handledBy', 'username').sort({ createdAt: -1 }).limit(500));
});

app.patch('/api/admin/reports/:id', requireAuth, requireAdmin, async (req, res) => {
  if (!['reviewed', 'actioned'].includes(req.body.status)) return res.status(400).json({ error: 'Trạng thái báo tin không hợp lệ.' });
  const report = await Report.findById(req.params.id);
  if (!report) return res.status(404).json({ error: 'Không tìm thấy báo tin.' });
  const resolution = String(req.body.resolution || '').trim().slice(0, 1000);
  if (req.body.status === 'reviewed') {
    report.status = 'reviewed';
    report.handledBy = req.user._id;
    report.handledAt = new Date();
    report.resolution = resolution;
    await report.save();
    await writeAdminAudit(req.user, 'report.review', 'report', report._id, resolution, { reason: report.reason });
    return res.json(report);
  }

  const action = String(req.body.action || 'dismiss');
  if (!['hide_room', 'restore_room', 'lock_owner', 'dismiss'].includes(action)) return res.status(400).json({ error: 'Thao tác xử lý báo cáo không hợp lệ.' });
  const room = await Room.findById(report.room);
  if (!room && action !== 'dismiss') return res.status(404).json({ error: 'Tin liên quan đã bị xóa.' });
  let affectedUser = null;
  if (action === 'hide_room') {
    room.status = 'rejected';
    room.rejectionReason = resolution || 'Tin bị ẩn trong quá trình xử lý báo cáo.';
    await room.save();
    affectedUser = room.owner;
  } else if (action === 'restore_room') {
    const owner = room.owner ? await User.findById(room.owner) : null;
    if (!owner?.verified) return res.status(409).json({ error: 'Chủ trọ cần được xác minh trước khi khôi phục tin.' });
    room.status = 'approved';
    room.rejectionReason = '';
    await room.save();
    affectedUser = room.owner;
  } else if (action === 'lock_owner') {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Chỉ quản trị viên mới có thể khóa tài khoản.' });
    affectedUser = room.owner ? await User.findById(room.owner) : null;
    if (!affectedUser) return res.status(404).json({ error: 'Không tìm thấy tài khoản chủ tin.' });
    if (affectedUser._id.toString() === req.user._id.toString() || affectedUser.role === 'admin') return res.status(400).json({ error: 'Không thể khóa tài khoản quản trị viên đang hoạt động.' });
    affectedUser.active = false;
    await affectedUser.save();
    await Room.updateMany({ owner: affectedUser._id }, { ownerSuspended: true });
  }
  report.status = 'actioned';
  report.action = action;
  report.resolution = resolution;
  report.handledBy = req.user._id;
  report.handledAt = new Date();
  await report.save();
  if (affectedUser) await createNotification(affectedUser, {
    type: 'moderation', title: action === 'restore_room' ? 'Tin phòng đã được khôi phục' : action === 'lock_owner' ? 'Tài khoản đã bị khóa' : 'Tin phòng đã bị ẩn',
    message: resolution || 'Quản trị viên đã xử lý báo cáo liên quan đến tin của bạn.', href: '/account'
  });
  await createNotification(report.user, { type: 'report', title: 'Báo cáo của bạn đã được xử lý', message: resolution || 'Quản trị viên đã xem xét báo cáo.', href: `/rooms/${room?._id || report.room}` });
  await writeAdminAudit(req.user, `report.${action}`, 'report', report._id, resolution, { roomId: String(report.room), ownerId: String(room?.owner || '') });
  res.json(report);
});

app.get('/api/admin/audit', requireAuth, requireAdmin, async (_req, res) => {
  res.json(await AdminAudit.find().populate('actor', 'username').sort({ createdAt: -1 }).limit(200));
});

app.patch('/api/admin/orders/:id', requireAuth, requireAdmin, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Chỉ quản trị viên mới xác nhận thanh toán.' });
  if (!['paid', 'rejected'].includes(req.body.status)) return res.status(400).json({ error: 'Trạng thái thanh toán không hợp lệ.' });
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
  if (order.status !== 'pending') return res.status(409).json({ error: 'Đơn hàng đã được xử lý.' });
  order.status = req.body.status;
  order.paymentNote = String(req.body.paymentNote || '').trim().slice(0, 1000);
  order.transactionCode = String(req.body.transactionCode || '').trim().slice(0, 100);
  order.confirmedBy = req.user._id;
  await order.save();
  if (order.status === 'paid') {
    const room = await Room.findById(order.room);
    if (room) {
      const start = room.featuredUntil && room.featuredUntil > new Date() ? room.featuredUntil : new Date();
      room.featuredUntil = new Date(start.getTime() + order.durationDays * 24 * 60 * 60 * 1000);
      await room.save();
    }
  }
  await createNotification(order.user, {
    type: 'payment', title: order.status === 'paid' ? 'Thanh toán đã được xác nhận' : 'Thanh toán bị từ chối',
    message: `${order.packageCode} · ${order.paymentNote || order.paymentReference}`, href: '/account'
  });
  await writeAdminAudit(req.user, `order.${order.status}`, 'order', order._id, order.paymentNote, { amount: order.amount, transactionCode: order.transactionCode });
  res.json(order);
});

app.use((error, _req, res, _next) => {
  console.error(error);
  if (error.name === 'CastError') return res.status(400).json({ error: 'Mã dữ liệu không hợp lệ.' });
  if (error.code === 11000) return res.status(409).json({ error: 'Dữ liệu đã tồn tại.' });
  res.status(500).json({ error: 'Đã xảy ra lỗi máy chủ.' });
});

async function start() {
  const mongoUrl = process.env.MONGODB_URI || 'mongodb://localhost:27017/real_estate_map';
  await mongoose.connect(mongoUrl);
  for (const [code, name] of Object.entries(DEFAULT_ROOM_TYPES)) {
    await Category.updateOne({ type: 'roomType', normalized: code }, { $setOnInsert: { type: 'roomType', name, normalized: code, active: true } }, { upsert: true });
  }
  const legacyUsers = await User.collection.find({ password: { $exists: true }, passwordHash: { $exists: false } }).toArray();
  for (const legacy of legacyUsers) {
    await User.collection.updateOne({ _id: legacy._id }, {
      $set: { passwordHash: await hashPassword(String(legacy.password)), role: legacy.role || 'landlord', active: true },
      $unset: { password: '' }
    });
  }
  if (legacyUsers.length) console.log(`Đã chuyển ${legacyUsers.length} tài khoản cũ sang lưu mật khẩu an toàn.`);
  await Room.updateMany({ status: { $exists: false } }, { $set: { status: 'approved' } });
  const suspendedUsers = await User.find({ active: false }).select('_id');
  if (suspendedUsers.length) await Room.updateMany({ owner: { $in: suspendedUsers.map(user => user._id) } }, { ownerSuspended: true });
  if (process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD) {
    const exists = await User.findOne({ username: process.env.ADMIN_USERNAME });
    if (!exists) {
      await User.create({
        username: process.env.ADMIN_USERNAME,
        passwordHash: await hashPassword(process.env.ADMIN_PASSWORD),
        role: 'admin', verified: true, active: true
      });
      console.log('Đã tạo tài khoản quản trị viên ban đầu theo cấu hình môi trường.');
    }
  } else {
    console.warn('Chưa cấu hình ADMIN_USERNAME và ADMIN_PASSWORD; chưa có tài khoản quản trị viên ban đầu.');
  }
  if (!process.env.AUTH_SECRET) console.warn('Đang dùng AUTH_SECRET mặc định; hãy đổi secret trước khi đưa website lên mạng.');
  app.listen(PORT, () => console.log(`API đang chạy tại cổng ${PORT}`));
}

start().catch(error => {
  console.error('Không thể khởi động API:', error);
  process.exit(1);
});
