'use strict';
/**
 * V CARE – MVP server (Express + JSON file store + Server-Sent Events)
 * IMPORTANT: This is an MVP for development and pilot testing.
 * Replace the JSON store with PostgreSQL, real SMS OTP, KMS-based encryption
 * and proper hosting before handling real patient data. See README.md.
 */
const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 4000;
const SECRET = process.env.TOKEN_SECRET || 'dev-only-secret-change-me';
const IS_DEV = process.env.NODE_ENV !== 'production';
const DB_FILE = process.env.DB_FILE || path.join(__dirname, 'data', 'db.json');
const ADMIN_PHONE = process.env.ADMIN_PHONE || '9000000000';
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const PROVIDER_TYPES = ['doctor', 'hospital', 'lab', 'pharmacy'];
const COLLECTION = { doctor: 'doctors', hospital: 'hospitals', lab: 'labs', pharmacy: 'pharmacies' };
const ACTIVE = new Set(['confirmed', 'checked_in', 'in_consultation', 'completed']);
if (!IS_DEV) {
  const weak = !process.env.TOKEN_SECRET || process.env.TOKEN_SECRET.length < 32 || process.env.TOKEN_SECRET.startsWith('dev-only');
  if (weak) { console.error('FATAL: set a strong TOKEN_SECRET (32+ characters) before running in production.'); process.exit(1); }
  if (!process.env.ADMIN_PHONE) { console.error('FATAL: set ADMIN_PHONE for production.'); process.exit(1); }
}
const sseTickets = new Map();
const ipHits = new Map();
// Simple in-memory per-IP limiter (use Redis or the gateway in production)
function rateLimit(name, max, windowMs) {
  return (req, res, next) => {
    const key = `${name}:${req.ip}`; const now = Date.now();
    const arr = (ipHits.get(key) || []).filter((t) => now - t < windowMs);
    if (arr.length >= max) return res.status(429).json(err('RATE_LIMITED', 'Too many requests. Please try later.', 'அதிக கோரிக்கைகள். பின்னர் முயற்சிக்கவும்.'));
    arr.push(now); ipHits.set(key, arr); next();
  };
}

// ---------- tiny JSON store (single process). Replace with PostgreSQL in production. ----------
const emptyDb = () => ({
  users: [], doctors: [], hospitals: [], labs: [], pharmacies: [],
  appointments: [], consultations: [], prescriptions: [], labOrders: [],
  pharmacyOrders: [], notifications: [], audit: [], otps: {}
});
let db = fs.existsSync(DB_FILE) ? JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) : emptyDb();
function save() {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}
const uid = (p) => `${p}_${crypto.randomBytes(6).toString('hex')}`;
const nowIso = () => new Date().toISOString();
const err = (code, en, ta) => ({ error: { code, message_en: en, message_ta: ta } });
const normPhone = (p) => { const d = String(p || '').replace(/\D/g, ''); return d.length >= 10 && d.length <= 13 ? d : null; };
const hashOtp = (phone, otp) => crypto.createHash('sha256').update(`${phone}:${otp}:${SECRET}`).digest('hex');

if (!db.users.some((u) => u.role === 'admin')) {
  db.users.push({ id: uid('usr'), phone: ADMIN_PHONE, role: 'admin', name: 'Super Admin', profileId: null, createdAt: nowIso() });
  save();
}

// ---------- tokens (HMAC-signed, expiring) ----------
function signToken(userId) {
  const payload = Buffer.from(JSON.stringify({ sub: userId, exp: Date.now() + TOKEN_TTL_MS })).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}
function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
  if (data.exp < Date.now()) return null;
  return db.users.find((u) => u.id === data.sub) || null;
}
function auth(...roles) {
  return (req, res, next) => {
    const h = req.headers.authorization || '';
    const user = verifyToken(h.startsWith('Bearer ') ? h.slice(7) : null);
    if (!user) return res.status(401).json(err('UNAUTHORIZED', 'Please log in again.', 'மீண்டும் உள்நுழையவும்.'));
    if (roles.length && !roles.includes(user.role)) return res.status(403).json(err('FORBIDDEN', 'Not allowed for your role.', 'உங்கள் பங்குக்கு அனுமதி இல்லை.'));
    req.user = user; next();
  };
}
const entityOf = (user) => (COLLECTION[user.role] ? db[COLLECTION[user.role]].find((e) => e.id === user.profileId) : null);
function verifiedProvider(req, res, next) {
  const e = entityOf(req.user);
  if (!e || e.status !== 'verified') return res.status(403).json(err('PENDING_VERIFICATION', 'Your profile is not verified yet.', 'உங்கள் Profile இன்னும் சரிபார்க்கப்படவில்லை.'));
  req.entity = e; next();
}

// ---------- real-time (Server-Sent Events) ----------
const clients = new Set();
function emit(target, event, data) {
  for (const c of clients) if (target === 'all' || c.userId === target) c.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}
function notify(userId, type, en, ta) {
  const n = { id: uid('ntf'), userId, type, en, ta, read: false, at: nowIso() };
  db.notifications.push(n);
  emit(userId, 'notification', n);
}
function audit(actorId, action, entity, detail = '') {
  db.audit.push({ id: uid('aud'), actorId, action, entity, detail, at: nowIso() });
}

// ---------- schedule & slots ----------
const pad = (n) => String(n).padStart(2, '0');
function slotTimes(s) {
  const [h, m] = s.start.split(':').map(Number); const [eh, em] = s.end.split(':').map(Number);
  const out = []; let t = h * 60 + m; const end = eh * 60 + em;
  while (t + s.slotMin <= end) { out.push(`${pad(Math.floor(t / 60))}:${pad(t % 60)}`); t += s.slotMin; }
  return out;
}
function slotsFor(doc, date) {
  const wd = new Date(`${date}T00:00:00`).getDay();
  if (!doc.schedule.days.includes(wd)) return [];
  const now = Date.now();
  return slotTimes(doc.schedule).map((time) => {
    const booked = db.appointments.some((a) => a.doctorId === doc.id && a.date === date && a.time === time && ACTIVE.has(a.status));
    const past = new Date(`${date}T${time}:00`).getTime() <= now;
    return { time, free: !booked && !past, booked, past };
  });
}
const validDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !Number.isNaN(new Date(`${d}T00:00:00`).getTime());
const validTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t || '');

// ---------- app ----------
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '200kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Auth
const OTP_REQ_PER_PHONE = 3, OTP_REQ_WINDOW = 10 * 60e3, OTP_LOCK = 15 * 60e3;
function otpMeta(phone) {
  db.otpMeta = db.otpMeta || {};
  return db.otpMeta[phone] || (db.otpMeta[phone] = { requests: [], failures: 0, lockedUntil: 0 });
}
app.post('/api/auth/otp/request', rateLimit('otp', 20, 10 * 60e3), (req, res) => {
  const phone = normPhone(req.body.phone);
  if (!phone) return res.status(400).json(err('INVALID_PHONE', 'Enter a valid mobile number.', 'சரியான மொபைல் எண்ணை உள்ளிடவும்.'));
  const m = otpMeta(phone); const now = Date.now();
  if (m.lockedUntil > now) return res.status(429).json(err('LOCKED', 'Too many wrong attempts. Try again later.', 'தவறான முயற்சிகள் அதிகம். பின்னர் முயற்சிக்கவும்.'));
  m.requests = m.requests.filter((t) => now - t < OTP_REQ_WINDOW);
  if (m.requests.length >= OTP_REQ_PER_PHONE) return res.status(429).json(err('OTP_RATE_LIMIT', 'Too many OTP requests. Try later.', 'அதிக OTP கோரிக்கைகள். பின்னர் முயற்சிக்கவும்.'));
  m.requests.push(now);
  const otp = String(crypto.randomInt(100000, 1000000));
  db.otps[phone] = { hash: hashOtp(phone, otp), exp: now + OTP_TTL_MS };
  save();
  // In production the OTP is sent by SMS provider only. devOtp is returned in development only.
  res.json({ sent: true, expiresInSeconds: OTP_TTL_MS / 1000, ...(IS_DEV ? { devOtp: otp } : {}) });
});

app.post('/api/auth/otp/verify', (req, res) => {
  const phone = normPhone(req.body.phone);
  if (!phone) return res.status(400).json(err('INVALID_PHONE', 'Enter a valid mobile number.', 'சரியான மொபைல் எண்ணை உள்ளிடவும்.'));
  const m = otpMeta(phone); const now = Date.now();
  if (m.lockedUntil > now) return res.status(429).json(err('LOCKED', 'Too many wrong attempts. Try again later.', 'தவறான முயற்சிகள் அதிகம். பின்னர் முயற்சிக்கவும்.'));
  const rec = db.otps[phone];
  if (!rec || rec.exp < now) return res.status(400).json(err('OTP_EXPIRED', 'OTP expired. Request a new one.', 'OTP காலாவதியானது. புதியது கேளுங்கள்.'));
  if (rec.hash !== hashOtp(phone, String(req.body.otp || ''))) {
    m.failures++;
    if (m.failures >= 5) { m.lockedUntil = now + OTP_LOCK; m.failures = 0; delete db.otps[phone]; }
    save();
    return res.status(401).json(err('WRONG_OTP', 'Wrong OTP.', 'தவறான OTP.'));
  }
  m.failures = 0; m.lockedUntil = 0; delete db.otps[phone];
  let user = db.users.find((u) => u.phone === phone);
  if (!user) {
    // Only patients self-register through OTP. Providers register first via /api/providers/register.
    const name = String(req.body.name || 'Patient').trim().slice(0, 80) || 'Patient';
    user = { id: uid('usr'), phone, role: 'patient', name, profileId: null, createdAt: nowIso() };
    db.users.push(user);
  }
  save();
  res.json({ token: signToken(user.id), user: { id: user.id, name: user.name, role: user.role } });
});

app.get('/api/me', auth(), (req, res) => {
  const e = entityOf(req.user);
  res.json({ id: req.user.id, name: req.user.name, role: req.user.role, status: e ? e.status : 'active', profileId: req.user.profileId || null });
});

// Provider registration (creates a pending profile; admin must verify)
app.post('/api/providers/register', rateLimit('reg', 10, 60 * 60e3), (req, res) => {
  const { type, name, city = '' } = req.body;
  const phone = normPhone(req.body.phone);
  if (!PROVIDER_TYPES.includes(type)) return res.status(400).json(err('INVALID_TYPE', 'Choose a valid provider type.', 'சரியான வகையைத் தேர்வு செய்யவும்.'));
  if (!phone || !String(name || '').trim()) return res.status(400).json(err('MISSING_FIELDS', 'Name and phone are required.', 'பெயர் மற்றும் எண் அவசியம்.'));
  if (db.users.some((u) => u.phone === phone)) return res.status(409).json(err('PHONE_EXISTS', 'This phone is already registered.', 'இந்த எண் ஏற்கெனவே பதிவாகியுள்ளது.'));
  const profileId = uid(type);
  const base = { id: profileId, userId: null, name: String(name).trim().slice(0, 120), city: String(city).trim().slice(0, 80), status: 'pending', createdAt: nowIso() };
  let entity;
  if (type === 'doctor') entity = { ...base, speciality: String(req.body.speciality || 'General').slice(0, 80), registrationNo: String(req.body.registrationNo || '').slice(0, 60), schedule: { days: [1, 2, 3, 4, 5, 6], start: '09:00', end: '13:00', slotMin: 15 } };
  if (type === 'hospital') entity = { ...base, address: String(req.body.address || '').slice(0, 200), departments: ['General'] };
  if (type === 'lab') entity = { ...base, tests: [] };
  if (type === 'pharmacy') entity = { ...base, medicines: [] };
  const user = { id: uid('usr'), phone, role: type, name: entity.name, profileId, createdAt: nowIso() };
  entity.userId = user.id;
  db.users.push(user);
  db[COLLECTION[type]].push(entity);
  audit(user.id, 'provider.register', type, profileId);
  save();
  res.status(201).json({ ok: true, status: 'pending' });
});

// Public directory (verified only)
const pubDoctor = (d) => ({ id: d.id, name: d.name, speciality: d.speciality, city: d.city, schedule: d.schedule });
app.get('/api/doctors', (req, res) => {
  const q = String(req.query.q || '').toLowerCase(); const city = String(req.query.city || '').toLowerCase();
  res.json(db.doctors.filter((d) => d.status === 'verified'
    && (!q || d.name.toLowerCase().includes(q) || d.speciality.toLowerCase().includes(q))
    && (!city || d.city.toLowerCase().includes(city))).map(pubDoctor));
});
app.get('/api/hospitals', (req, res) => res.json(db.hospitals.filter((h) => h.status === 'verified').map((h) => ({ id: h.id, name: h.name, city: h.city, address: h.address, departments: h.departments }))));
app.get('/api/labs', (req, res) => res.json(db.labs.filter((l) => l.status === 'verified').map((l) => ({ id: l.id, name: l.name, city: l.city, tests: l.tests }))));
app.get('/api/pharmacies', (req, res) => res.json(db.pharmacies.filter((p) => p.status === 'verified').map((p) => ({ id: p.id, name: p.name, city: p.city, medicines: p.medicines.map((m) => m.name) }))));

app.get('/api/doctors/:id/slots', auth('patient', 'doctor', 'hospital', 'admin'), (req, res) => {
  const doc = db.doctors.find((d) => d.id === req.params.id && d.status === 'verified');
  if (!doc) return res.status(404).json(err('NOT_FOUND', 'Doctor not found.', 'மருத்துவர் கிடைக்கவில்லை.'));
  if (!validDate(req.query.date)) return res.status(400).json(err('INVALID_DATE', 'Invalid date.', 'தவறான தேதி.'));
  res.json({ doctor: pubDoctor(doc), date: req.query.date, slots: slotsFor(doc, req.query.date) });
});

// Appointments
const enrichAppt = (a) => {
  const doc = db.doctors.find((d) => d.id === a.doctorId);
  const pat = db.users.find((u) => u.id === a.patientId);
  return { ...a, doctorName: doc ? doc.name : '', doctorCity: doc ? doc.city : '', patientName: pat ? pat.name : '' };
};

app.post('/api/appointments', auth('patient'), (req, res) => {
  const { doctorId, date, time, reason = '' } = req.body;
  const doc = db.doctors.find((d) => d.id === doctorId && d.status === 'verified');
  if (!doc) return res.status(404).json(err('NOT_FOUND', 'Doctor not found.', 'மருத்துவர் கிடைக்கவில்லை.'));
  if (!validDate(date) || !validTime(time)) return res.status(400).json(err('INVALID_SLOT', 'Invalid date or time.', 'தவறான தேதி அல்லது நேரம்.'));
  const slot = slotsFor(doc, date).find((s) => s.time === time);
  if (!slot) return res.status(400).json(err('NOT_IN_SCHEDULE', 'This time is not in the doctor schedule.', 'இந்த நேரம் மருத்துவர் அட்டவணையில் இல்லை.'));
  if (slot.past) return res.status(400).json(err('SLOT_IN_PAST', 'This time has passed.', 'இந்த நேரம் கடந்துவிட்டது.'));
  // Node runs this handler synchronously, so check + insert is atomic in this single-process MVP.
  // In production use a DB transaction with a UNIQUE(doctor_id, date, time) constraint.
  if (!slot.free) return res.status(409).json(err('SLOT_TAKEN', 'This slot was just booked. Please choose another.', 'இந்த நேரம் இப்போதுதான் பதிவு செய்யப்பட்டது. வேறு நேரத்தைத் தேர்ந்தெடுக்கவும்.'));
  const appt = {
    id: uid('apt'), ref: `VC-APT-${1000 + db.appointments.length + 1}`, patientId: req.user.id,
    doctorId: doc.id, date, time, status: 'confirmed', reason: String(reason).slice(0, 300), createdAt: nowIso(),
    history: [{ to: 'confirmed', by: req.user.id, at: nowIso() }]
  };
  db.appointments.push(appt);
  audit(req.user.id, 'appointment.create', 'appointment', appt.id);
  notify(req.user.id, 'booking', 'Your appointment is confirmed.', 'உங்கள் Appointment உறுதி செய்யப்பட்டது.');
  emit('all', 'slots', { doctorId: doc.id, date });
  save();
  res.status(201).json(enrichAppt(appt));
});

app.get('/api/appointments/me', auth('patient'), (req, res) => {
  res.json(db.appointments.filter((a) => a.patientId === req.user.id).map(enrichAppt).sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time)));
});

function notPastStart(req, res, next) {
  const a = db.appointments.find((x) => x.id === req.params.id);
  if (a && new Date(`${a.date}T${a.time}:00`).getTime() <= Date.now()) {
    return res.status(409).json(err('TOO_LATE', 'This appointment time has passed and cannot be cancelled.', 'இந்த நேரம் கடந்துவிட்டது. ரத்து செய்ய முடியாது.'));
  }
  next();
}

// Generic status transition with role / ownership checks and audit
function transition(req, res, { to, from, check, en, ta }) {
  const a = db.appointments.find((x) => x.id === req.params.id);
  if (!a) return res.status(404).json(err('NOT_FOUND', 'Appointment not found.', 'Appointment கிடைக்கவில்லை.'));
  if (!check(a)) return res.status(403).json(err('FORBIDDEN', 'Not allowed for this appointment.', 'இந்த Appointment-க்கு அனுமதி இல்லை.'));
  if (!from.includes(a.status)) return res.status(409).json(err('BAD_STATE', `Cannot move from ${a.status} to ${to}.`, 'தற்போதைய நிலையிலிருந்து மாற்ற முடியாது.'));
  a.status = to; a.history.push({ to, by: req.user.id, at: nowIso() });
  audit(req.user.id, `appointment.${to}`, 'appointment', a.id);
  notify(a.patientId, 'status', en, ta);
  emit('all', 'slots', { doctorId: a.doctorId, date: a.date });
  save();
  res.json(enrichAppt(a));
}
const isMyDoctorAppt = (req) => (a) => a.doctorId === req.entity.id;

app.post('/api/appointments/:id/cancel', auth('patient'), notPastStart, (req, res) => transition(req, res, {
  to: 'cancelled', from: ['confirmed'], check: (a) => a.patientId === req.user.id,
  en: 'Your appointment was cancelled.', ta: 'உங்கள் Appointment ரத்து செய்யப்பட்டது.'
}));
app.post('/api/appointments/:id/checkin', auth('hospital'), verifiedProvider, (req, res) => transition(req, res, {
  to: 'checked_in', from: ['confirmed'],
  check: (a) => (db.doctors.find((d) => d.id === a.doctorId) || {}).city === req.entity.city,
  en: 'You are checked in. Please wait for your doctor.', ta: 'நீங்கள் வருகை பதிவு செய்யப்பட்டீர்கள். மருத்துவருக்காக காத்திருங்கள்.'
}));
app.post('/api/appointments/:id/start', auth('doctor'), verifiedProvider, (req, res) => transition(req, res, {
  to: 'in_consultation', from: ['checked_in'], check: isMyDoctorAppt(req),
  en: 'Your consultation has started.', ta: 'உங்கள் ஆலோசனை தொடங்கியது.'
}));
app.post('/api/appointments/:id/complete', auth('doctor'), verifiedProvider, (req, res) => transition(req, res, {
  to: 'completed', from: ['in_consultation'], check: isMyDoctorAppt(req),
  en: 'Your consultation is complete. Records are updated.', ta: 'உங்கள் ஆலோசனை முடிந்தது. பதிவுகள் புதுப்பிக்கப்பட்டன.'
}));
app.post('/api/appointments/:id/no-show', auth('doctor', 'hospital'), verifiedProvider, (req, res) => transition(req, res, {
  to: 'no_show', from: ['confirmed', 'checked_in'],
  check: (a) => req.user.role === 'doctor' ? a.doctorId === req.entity.id : (db.doctors.find((d) => d.id === a.doctorId) || {}).city === req.entity.city,
  en: 'You were marked as not attended.', ta: 'நீங்கள் வரவில்லை எனக் குறிக்கப்பட்டது.'
}));

function sweepNoShows() {
  const now = Date.now(); let changed = false;
  for (const a of db.appointments) {
    if (a.status !== 'confirmed') continue;
    if (new Date(`${a.date}T${a.time}:00`).getTime() + 30 * 60e3 > now) continue;
    a.status = 'no_show'; a.history.push({ to: 'no_show', by: 'system', at: nowIso() });
    notify(a.patientId, 'status', 'You were marked as not attended.', 'நீங்கள் வரவில்லை எனக் குறிக்கப்பட்டது.');
    changed = true;
  }
  if (changed) { emit('all', 'slots', {}); save(); }
}
setInterval(sweepNoShows, 5 * 60e3).unref();

app.get('/api/hospital/appointments', auth('hospital'), verifiedProvider, (req, res) => {
  const date = req.query.date;
  if (!validDate(date)) return res.status(400).json(err('INVALID_DATE', 'Invalid date.', 'தவறான தேதி.'));
  sweepNoShows();
  res.json(db.appointments.filter((a) => a.date === date && ((db.doctors.find((d) => d.id === a.doctorId) || {}).city === req.entity.city))
    .map(enrichAppt).sort((x, y) => x.time.localeCompare(y.time)));
});

// Doctor: list, schedule, consultation, prescription, lab order
app.get('/api/doctor/appointments', auth('doctor'), verifiedProvider, (req, res) => {
  const date = req.query.date;
  if (!validDate(date)) return res.status(400).json(err('INVALID_DATE', 'Invalid date.', 'தவறான தேதி.'));
  res.json(db.appointments.filter((a) => a.doctorId === req.entity.id && a.date === date).map(enrichAppt).sort((x, y) => x.time.localeCompare(y.time)));
});
app.get('/api/doctor/schedule', auth('doctor'), verifiedProvider, (req, res) => res.json(req.entity.schedule));
app.put('/api/doctor/schedule', auth('doctor'), verifiedProvider, (req, res) => {
  const { days, start, end, slotMin } = req.body;
  if (!Array.isArray(days) || !days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) return res.status(400).json(err('INVALID_DAYS', 'Choose valid days.', 'சரியான நாட்களைத் தேர்வு செய்யவும்.'));
  if (!validTime(start) || !validTime(end) || start >= end) return res.status(400).json(err('INVALID_TIME', 'Start must be before end.', 'தொடக்க நேரம் முடிவு நேரத்துக்கு முன் இருக்க வேண்டும்.'));
  const m = Number(slotMin);
  if (![5, 10, 15, 20, 30].includes(m)) return res.status(400).json(err('INVALID_SLOT_LENGTH', 'Slot length must be 5, 10, 15, 20 or 30 minutes.', 'Slot நீளம் 5, 10, 15, 20 அல்லது 30 நிமிடமாக இருக்க வேண்டும்.'));
  req.entity.schedule = { days: [...new Set(days)].sort(), start, end, slotMin: m };
  audit(req.user.id, 'schedule.update', 'doctor', req.entity.id);
  emit('all', 'slots', { doctorId: req.entity.id });
  save();
  res.json(req.entity.schedule);
});

app.put('/api/appointments/:id/consultation', auth('doctor'), verifiedProvider, (req, res) => {
  const a = db.appointments.find((x) => x.id === req.params.id);
  if (!a || a.doctorId !== req.entity.id) return res.status(404).json(err('NOT_FOUND', 'Appointment not found.', 'Appointment கிடைக்கவில்லை.'));
  if (!['in_consultation', 'completed'].includes(a.status)) return res.status(409).json(err('BAD_STATE', 'Start the consultation first.', 'முதலில் ஆலோசனையைத் தொடங்கவும்.'));
  const c = db.consultations.find((x) => x.appointmentId === a.id) || { id: uid('con'), appointmentId: a.id, doctorId: a.doctorId, patientId: a.patientId, createdAt: nowIso() };
  Object.assign(c, { findings: String(req.body.findings || '').slice(0, 4000), plan: String(req.body.plan || '').slice(0, 4000), followUpDate: validDate(req.body.followUpDate) ? req.body.followUpDate : null, updatedAt: nowIso() });
  if (!db.consultations.includes(c)) db.consultations.push(c);
  audit(req.user.id, 'consultation.save', 'appointment', a.id);
  save();
  res.json(c);
});

// Prescription line format: "medicine | dose | frequency | days | rx" (rx = yes/no)
app.post('/api/appointments/:id/prescription', auth('doctor'), verifiedProvider, (req, res) => {
  const a = db.appointments.find((x) => x.id === req.params.id);
  if (!a || a.doctorId !== req.entity.id) return res.status(404).json(err('NOT_FOUND', 'Appointment not found.', 'Appointment கிடைக்கவில்லை.'));
  const items = (Array.isArray(req.body.items) ? req.body.items : []).slice(0, 30).map((i) => ({
    medicine: String(i.medicine || '').slice(0, 120), dose: String(i.dose || '').slice(0, 60),
    frequency: String(i.frequency || '').slice(0, 60), days: Math.max(1, Math.min(365, Number(i.days) || 1)), rxOnly: !!i.rxOnly
  })).filter((i) => i.medicine);
  if (!items.length) return res.status(400).json(err('EMPTY', 'Add at least one medicine.', 'குறைந்தது ஒரு மருந்தைச் சேர்க்கவும்.'));
  const p = { id: uid('rx'), appointmentId: a.id, patientId: a.patientId, doctorId: a.doctorId, items, issuedAt: nowIso(), valid: true };
  db.prescriptions.push(p);
  audit(req.user.id, 'prescription.create', 'appointment', a.id);
  notify(a.patientId, 'prescription', 'A new prescription is available in your records.', 'உங்கள் பதிவுகளில் புதிய மருந்துச் சீட்டு உள்ளது.');
  save();
  res.status(201).json(p);
});

app.post('/api/appointments/:id/lab-orders', auth('doctor'), verifiedProvider, (req, res) => {
  const a = db.appointments.find((x) => x.id === req.params.id);
  if (!a || a.doctorId !== req.entity.id) return res.status(404).json(err('NOT_FOUND', 'Appointment not found.', 'Appointment கிடைக்கவில்லை.'));
  const lab = db.labs.find((l) => l.id === req.body.labId && l.status === 'verified');
  if (!lab || !lab.tests.includes(req.body.testName)) return res.status(400).json(err('INVALID_TEST', 'Choose a test offered by a verified lab.', 'சரிபார்க்கப்பட்ட ஆய்வகம் வழங்கும் பரிசோதனையைத் தேர்வு செய்யவும்.'));
  const o = { id: uid('lab'), ref: `VC-LAB-${300 + db.labOrders.length + 1}`, appointmentId: a.id, patientId: a.patientId, doctorId: a.doctorId, labId: lab.id, testName: req.body.testName, status: 'requested', result: null, createdAt: nowIso() };
  db.labOrders.push(o);
  audit(req.user.id, 'laborder.create', 'lab_order', o.id);
  notify(lab.userId, 'laborder', 'New lab order in your queue.', 'உங்கள் வரிசையில் புதிய ஆய்வக Order.');
  save();
  res.status(201).json(o);
});

// Patient records (own only). Doctor can view a patient only with an existing appointment (audited).
app.get('/api/records/me', auth('patient'), (req, res) => {
  const appts = db.appointments.filter((a) => a.patientId === req.user.id);
  res.json({
    visits: appts.map((a) => ({
      id: a.id, ref: a.ref, date: a.date, time: a.time, status: a.status, ...enrichAppt(a),
      consultation: db.consultations.find((c) => c.appointmentId === a.id) || null,
      prescriptions: db.prescriptions.filter((p) => p.appointmentId === a.id)
    })),
    labReports: db.labOrders.filter((o) => o.patientId === req.user.id && o.status === 'released').map((o) => ({ id: o.id, ref: o.ref, testName: o.testName, result: o.result, releasedAt: o.releasedAt })),
    prescriptions: db.prescriptions.filter((p) => p.patientId === req.user.id)
  });
});
app.get('/api/patients/:patientId/history', auth('doctor'), verifiedProvider, (req, res) => {
  const linked = db.appointments.some((a) => a.patientId === req.params.patientId && a.doctorId === req.entity.id);
  if (!linked) return res.status(403).json(err('NO_CARE_RELATION', 'No care relationship with this patient.', 'இந்த நோயாளியுடன் சிகிச்சை உறவு இல்லை.'));
  audit(req.user.id, 'record.view', 'patient', req.params.patientId);
  save();
  res.json(db.appointments.filter((a) => a.patientId === req.params.patientId && a.doctorId === req.entity.id).map((a) => ({
    date: a.date, time: a.time, status: a.status, consultation: db.consultations.find((c) => c.appointmentId === a.id) || null
  })));
});

// Lab
app.put('/api/lab/tests', auth('lab'), verifiedProvider, (req, res) => {
  const tests = (Array.isArray(req.body.tests) ? req.body.tests : []).map((t) => String(t).trim()).filter(Boolean).slice(0, 200);
  req.entity.tests = [...new Set(tests)];
  audit(req.user.id, 'lab.tests.update', 'lab', req.entity.id);
  save();
  res.json({ tests: req.entity.tests });
});
app.get('/api/lab/queue', auth('lab'), verifiedProvider, (req, res) => {
  res.json(db.labOrders.filter((o) => o.labId === req.entity.id).map((o) => ({ ...o, patientName: (db.users.find((u) => u.id === o.patientId) || {}).name || '' })));
});
app.patch('/api/lab/orders/:id', auth('lab'), verifiedProvider, (req, res) => {
  const o = db.labOrders.find((x) => x.id === req.params.id && x.labId === req.entity.id);
  if (!o) return res.status(404).json(err('NOT_FOUND', 'Order not found.', 'Order கிடைக்கவில்லை.'));
  const { status, result } = req.body;
  if (status === 'processing' && o.status === 'requested') o.status = 'processing';
  else if (status === 'released') {
    if (o.status !== 'processing') return res.status(409).json(err('BAD_STATE', 'Move to processing first.', 'முதலில் processing நிலைக்கு மாற்றவும்.'));
    if (!String(result || '').trim()) return res.status(400).json(err('RESULT_REQUIRED', 'Enter the result before release.', 'வெளியிடும் முன் முடிவை உள்ளிடவும்.'));
    o.result = String(result).slice(0, 4000); o.status = 'released'; o.releasedAt = nowIso();
    // Safe notification: no result values in the message
    notify(o.patientId, 'report', 'A new report is available. Log in to view.', 'புதிய அறிக்கை கிடைத்துள்ளது. பார்க்க உள்நுழையவும்.');
  } else return res.status(400).json(err('BAD_STATUS', 'Unsupported status change.', 'ஆதரிக்கப்படாத நிலை மாற்றம்.'));
  audit(req.user.id, `laborder.${o.status}`, 'lab_order', o.id);
  save();
  res.json(o);
});

// Pharmacy
app.put('/api/pharmacy/medicines', auth('pharmacy'), verifiedProvider, (req, res) => {
  const list = (Array.isArray(req.body.medicines) ? req.body.medicines : []).map((m) => ({ name: String(m.name || '').trim().slice(0, 120), rxOnly: !!m.rxOnly })).filter((m) => m.name).slice(0, 500);
  req.entity.medicines = list;
  audit(req.user.id, 'pharmacy.medicines.update', 'pharmacy', req.entity.id);
  save();
  res.json({ medicines: list });
});
app.post('/api/pharmacy-orders', auth('patient'), (req, res) => {
  const ph = db.pharmacies.find((p) => p.id === req.body.pharmacyId && p.status === 'verified');
  if (!ph) return res.status(404).json(err('NOT_FOUND', 'Pharmacy not found.', 'மருந்தகம் கிடைக்கவில்லை.'));
  const names = (Array.isArray(req.body.items) ? req.body.items : []).map(String);
  if (!names.length) return res.status(400).json(err('EMPTY', 'Add at least one medicine.', 'குறைந்தது ஒரு மருந்தைச் சேர்க்கவும்.'));
  const rx = req.body.prescriptionId ? db.prescriptions.find((p) => p.id === req.body.prescriptionId && p.patientId === req.user.id && p.valid) : null;
  if (req.body.prescriptionId && !rx) return res.status(400).json(err('INVALID_RX', 'Prescription not found or not valid.', 'Prescription கிடைக்கவில்லை அல்லது செல்லுபடியாகாது.'));
  const missing = [];
  for (const n of names) {
    const med = ph.medicines.find((m) => m.name.toLowerCase() === n.toLowerCase());
    if (!med) missing.push(n);
    else if (med.rxOnly && !rx) return res.status(400).json(err('RX_REQUIRED', `${n} needs a valid prescription.`, `${n} க்கு செல்லுபடியான Prescription தேவை.`));
  }
  if (missing.length) return res.status(400).json(err('NOT_STOCKED', `Not available: ${missing.join(', ')}`, `கிடைக்கவில்லை: ${missing.join(', ')}`));
  const o = { id: uid('pho'), ref: `VC-PH-${80 + db.pharmacyOrders.length + 1}`, patientId: req.user.id, pharmacyId: ph.id, prescriptionId: rx ? rx.id : null, items: names, status: 'requested', fulfilment: req.body.fulfilment === 'delivery' ? 'delivery' : 'pickup', createdAt: nowIso() };
  db.pharmacyOrders.push(o);
  audit(req.user.id, 'pharmacy-order.create', 'pharmacy_order', o.id);
  notify(ph.userId, 'order', 'New medicine order in your queue.', 'உங்கள் வரிசையில் புதிய மருந்து Order.');
  save();
  res.status(201).json(o);
});
app.get('/api/pharmacy-orders/me', auth('patient'), (req, res) => res.json(db.pharmacyOrders.filter((o) => o.patientId === req.user.id)));
app.get('/api/pharmacy/queue', auth('pharmacy'), verifiedProvider, (req, res) => res.json(db.pharmacyOrders.filter((o) => o.pharmacyId === req.entity.id)));
const PH_NEXT = { requested: ['accepted', 'declined'], accepted: ['preparing'], preparing: ['ready'], ready: ['completed'] };
app.patch('/api/pharmacy/orders/:id', auth('pharmacy'), verifiedProvider, (req, res) => {
  const o = db.pharmacyOrders.find((x) => x.id === req.params.id && x.pharmacyId === req.entity.id);
  if (!o) return res.status(404).json(err('NOT_FOUND', 'Order not found.', 'Order கிடைக்கவில்லை.'));
  if (!(PH_NEXT[o.status] || []).includes(req.body.status)) return res.status(409).json(err('BAD_STATE', `Cannot move from ${o.status} to ${req.body.status}.`, 'தற்போதைய நிலையிலிருந்து மாற்ற முடியாது.'));
  o.status = req.body.status;
  audit(req.user.id, `pharmacy-order.${o.status}`, 'pharmacy_order', o.id);
  notify(o.patientId, 'order', 'Your medicine order status changed.', 'உங்கள் மருந்து Order நிலை மாறியது.');
  save();
  res.json(o);
});

// Notifications (safe text only)
app.get('/api/notifications', auth(), (req, res) => res.json(db.notifications.filter((n) => n.userId === req.user.id).slice(-100).reverse()));
app.post('/api/notifications/read-all', auth(), (req, res) => {
  db.notifications.forEach((n) => { if (n.userId === req.user.id) n.read = true; });
  save(); res.json({ ok: true });
});

// Admin
app.get('/api/admin/verifications', auth('admin'), (req, res) => {
  const pending = [];
  for (const type of PROVIDER_TYPES) for (const e of db[COLLECTION[type]]) if (e.status === 'pending') pending.push({ type, id: e.id, userId: e.userId, name: e.name, city: e.city, createdAt: e.createdAt });
  res.json(pending);
});
app.post('/api/admin/verifications/:type/:id', auth('admin'), (req, res) => {
  const coll = COLLECTION[req.params.type];
  const e = coll && db[coll].find((x) => x.id === req.params.id);
  if (!e) return res.status(404).json(err('NOT_FOUND', 'Request not found.', 'கோரிக்கை கிடைக்கவில்லை.'));
  if (e.userId === req.user.id) return res.status(403).json(err('SELF_APPROVAL', 'You cannot decide on your own request.', 'உங்கள் சொந்த கோரிக்கையை நீங்களே முடிவு செய்ய முடியாது.'));
  const { decision, reason } = req.body;
  if (!['approve', 'reject'].includes(decision)) return res.status(400).json(err('BAD_DECISION', 'Decision must be approve or reject.', 'முடிவு approve அல்லது reject ஆக இருக்க வேண்டும்.'));
  if (!String(reason || '').trim()) return res.status(400).json(err('REASON_REQUIRED', 'A reason is required.', 'காரணம் அவசியம்.'));
  e.status = decision === 'approve' ? 'verified' : 'rejected';
  e.decisionReason = String(reason).slice(0, 300);
  audit(req.user.id, `verification.${decision}`, req.params.type, e.id);
  notify(e.userId, 'verification', e.status === 'verified' ? 'Your profile is verified.' : 'Your profile was not approved. Check the reason.', e.status === 'verified' ? 'உங்கள் Profile சரிபார்க்கப்பட்டது.' : 'உங்கள் Profile அங்கீகரிக்கப்படவில்லை. காரணத்தைப் பார்க்கவும்.');
  save();
  res.json({ id: e.id, status: e.status });
});
app.get('/api/admin/audit', auth('admin'), (req, res) => res.json(db.audit.slice(-200).reverse().map((a) => {
  const u = db.users.find((x) => x.id === a.actorId);
  return { ...a, actorName: u ? u.name : (a.actorId || 'system') };
})));
app.get('/api/admin/stats', auth('admin'), (req, res) => {
  const count = (arr, f) => arr.filter(f).length;
  res.json({
    pendingVerifications: PROVIDER_TYPES.reduce((n, t) => n + count(db[COLLECTION[t]], (e) => e.status === 'pending'), 0),
    verifiedProviders: PROVIDER_TYPES.reduce((n, t) => n + count(db[COLLECTION[t]], (e) => e.status === 'verified'), 0),
    appointments: db.appointments.length,
    activeAppointments: count(db.appointments, (a) => ACTIVE.has(a.status)),
    labOrders: db.labOrders.length, pharmacyOrders: db.pharmacyOrders.length
  });
});

// Real-time stream
app.post('/api/events/ticket', auth(), (req, res) => {
  const ticket = crypto.randomBytes(24).toString('base64url');
  sseTickets.set(ticket, { userId: req.user.id, exp: Date.now() + 60 * 1000 });
  res.json({ ticket });
});
app.get('/api/events', (req, res) => {
  const key = String(req.query.ticket || '');
  const tk = sseTickets.get(key); sseTickets.delete(key);
  const user = tk && tk.exp > Date.now() ? db.users.find((u) => u.id === tk.userId) : null;
  if (!user) return res.status(401).end();
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  res.flushHeaders();
  const client = { userId: user.id, res };
  clients.add(client);
  const ping = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => { clients.delete(client); clearInterval(ping); });
});

app.use('/api', (req, res) => res.status(404).json(err('NOT_FOUND', 'Unknown API route.', 'API பாதை கிடைக்கவில்லை.')));
app.use((e, req, res, next) => {
  if (e.type === 'entity.parse.failed') return res.status(400).json(err('BAD_JSON', 'Invalid request body.', 'தவறான request.'));
  console.error(e);
  res.status(500).json(err('SERVER_ERROR', 'Something went wrong.', 'ஏதோ தவறு நடந்தது.'));
});

if (require.main === module) {
  app.listen(PORT, () => console.log(`V CARE running on http://localhost:${PORT} (${IS_DEV ? 'development' : 'production'})`));
}
module.exports = { app, slotsFor };
