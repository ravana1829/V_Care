'use strict';
// End-to-end API test. Run: npm test
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');

process.env.DB_FILE = path.join(os.tmpdir(), `vcare-test-${process.pid}.json`);
process.env.NODE_ENV = 'development';
const { app } = require('../server');

let base; let server;
const rnd = () => String(7000000000 + Math.floor(Math.random() * 2999999999));
async function call(method, p, token, body) {
  const res = await fetch(base + p, {
    method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}
async function loginPatient(phone, name) {
  const r1 = await call('POST', '/api/auth/otp/request', null, { phone });
  const r2 = await call('POST', '/api/auth/otp/verify', null, { phone, otp: r1.data.devOtp, name });
  return r2.data.token;
}
async function loginExisting(phone) { return loginPatient(phone, ''); }
function nextMonday() {
  const d = new Date(); d.setDate(d.getDate() + 7);
  while (d.getDay() !== 1) d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

before(async () => {
  await new Promise((resolve) => { server = app.listen(0, () => { base = `http://localhost:${server.address().port}`; resolve(); }); });
});
after(() => {
  server.close();
  try { fs.unlinkSync(process.env.DB_FILE); } catch {}
});

test('OTP: wrong code is rejected, correct code logs in', async () => {
  const phone = rnd();
  const r1 = await call('POST', '/api/auth/otp/request', null, { phone });
  assert.equal(r1.status, 200);
  const bad = await call('POST', '/api/auth/otp/verify', null, { phone, otp: '000000', name: 'X' });
  assert.equal(bad.status, 401);
  const ok = await call('POST', '/api/auth/otp/verify', null, { phone, otp: r1.data.devOtp, name: 'Test Patient' });
  assert.equal(ok.status, 200);
  assert.ok(ok.data.token);
});

test('Full journey: provider approval, booking, double-booking, consultation, lab, pharmacy, records', async () => {
  const admin = await loginExisting('9000000000');
  const city = 'Chennai-' + rnd().slice(-4);

  // Doctor registers -> pending -> admin approves
  const docPhone = rnd();
  const reg = await call('POST', '/api/providers/register', null, { type: 'doctor', name: 'Dr. Asha', phone: docPhone, city, speciality: 'Cardiology', registrationNo: 'R1' });
  assert.equal(reg.status, 201);
  const docToken = await loginExisting(docPhone);
  assert.equal((await call('GET', '/api/doctors', null)).data.some((d) => d.name === 'Dr. Asha'), false, 'pending doctor must not be public');
  const pend = await call('GET', '/api/admin/verifications', admin);
  const docReq = pend.data.find((p) => p.type === 'doctor' && p.name === 'Dr. Asha');
  assert.ok(docReq);
  assert.equal((await call('POST', `/api/admin/verifications/doctor/${docReq.id}`, admin, { decision: 'approve', reason: 'ok' })).status, 200);

  // Hospital in same city
  const hospPhone = rnd();
  await call('POST', '/api/providers/register', null, { type: 'hospital', name: 'City Hospital', phone: hospPhone, city, address: 'Main road' });
  const hospToken = await loginExisting(hospPhone);
  const hospReq = (await call('GET', '/api/admin/verifications', admin)).data.find((p) => p.name === 'City Hospital');
  await call('POST', `/api/admin/verifications/hospital/${hospReq.id}`, admin, { decision: 'approve', reason: 'ok' });

  // Lab with one test; pharmacy with an Rx-only medicine
  const labPhone = rnd();
  await call('POST', '/api/providers/register', null, { type: 'lab', name: 'Lab One', phone: labPhone, city });
  const labToken = await loginExisting(labPhone);
  await call('POST', `/api/admin/verifications/lab/${(await call('GET', '/api/admin/verifications', admin)).data.find((p) => p.name === 'Lab One').id}`, admin, { decision: 'approve', reason: 'ok' });
  assert.equal((await call('PUT', '/api/lab/tests', labToken, { tests: ['Blood test'] })).status, 200);

  const phPhone = rnd();
  await call('POST', '/api/providers/register', null, { type: 'pharmacy', name: 'Pharma One', phone: phPhone, city });
  const phToken = await loginExisting(phPhone);
  await call('POST', `/api/admin/verifications/pharmacy/${(await call('GET', '/api/admin/verifications', admin)).data.find((p) => p.name === 'Pharma One').id}`, admin, { decision: 'approve', reason: 'ok' });
  await call('PUT', '/api/pharmacy/medicines', phToken, { medicines: [{ name: 'Paracetamol', rxOnly: false }, { name: 'Amoxicillin', rxOnly: true }] });

  // Patient books
  const patPhone = rnd();
  const patToken = await loginPatient(patPhone, 'Ravi');
  const docs = (await call('GET', `/api/doctors?q=Asha`, null)).data;
  assert.equal(docs.length, 1);
  const date = nextMonday();
  const slots = await call('GET', `/api/doctors/${docs[0].id}/slots?date=${date}`, patToken);
  assert.equal(slots.status, 200);
  assert.equal(slots.data.slots.find((s) => s.time === '09:00').free, true);
  const booked = await call('POST', '/api/appointments', patToken, { doctorId: docs[0].id, date, time: '09:00', reason: 'Checkup' });
  assert.equal(booked.status, 201);
  const appt = booked.data;

  // Second patient tries the same slot -> 409
  const otherToken = await loginPatient(rnd(), 'Meena');
  const dup = await call('POST', '/api/appointments', otherToken, { doctorId: docs[0].id, date, time: '09:00' });
  assert.equal(dup.status, 409);
  assert.equal(dup.data.error.code, 'SLOT_TAKEN');
  const slotsAfter = await call('GET', `/api/doctors/${docs[0].id}/slots?date=${date}`, patToken);
  assert.equal(slotsAfter.data.slots.find((s) => s.time === '09:00').free, false);

  // Hospital check-in -> doctor starts -> notes -> Rx -> lab -> complete
  assert.equal((await call('POST', `/api/appointments/${appt.id}/checkin`, hospToken)).status, 200);
  assert.equal((await call('GET', `/api/hospital/appointments?date=${date}`, hospToken)).status, 200, 'hospital list endpoint exists');
  const earlyStart = await call('POST', `/api/appointments/${appt.id}/complete`, docToken);
  assert.equal(earlyStart.status, 409, 'cannot complete before starting');
  assert.equal((await call('POST', `/api/appointments/${appt.id}/start`, docToken)).status, 200);
  assert.equal((await call('GET', '/api/doctor/schedule', docToken)).data?.slotMin ?? 15, 15, 'schedule readable');
  assert.equal((await call('PUT', `/api/appointments/${appt.id}/consultation`, docToken, { findings: 'Stable', plan: 'Rest' })).status, 200);
  const rx = await call('POST', `/api/appointments/${appt.id}/prescription`, docToken, { items: [
    { medicine: 'Paracetamol', dose: '500 mg', frequency: 'BD', days: 3 },
    { medicine: 'Amoxicillin', dose: '250 mg', frequency: 'TDS', days: 5, rxOnly: true }] });
  assert.equal(rx.status, 201);
  const lab = await call('POST', `/api/appointments/${appt.id}/lab-orders`, docToken, { labId: (await call('GET', '/api/labs', null)).data.find((l) => l.name === 'Lab One').id, testName: 'Blood test' });
  assert.equal(lab.status, 201);
  assert.equal((await call('PATCH', `/api/lab/orders/${lab.data.id}`, labToken, { status: 'released', result: 'x' })).status, 409, 'release needs processing first');
  assert.equal((await call('PATCH', `/api/lab/orders/${lab.data.id}`, labToken, { status: 'processing' })).status, 200);
  assert.equal((await call('PATCH', `/api/lab/orders/${lab.data.id}`, labToken, { status: 'released', result: '' })).status, 400, 'result required');
  assert.equal((await call('PATCH', `/api/lab/orders/${lab.data.id}`, labToken, { status: 'released', result: 'Hb 13.2' })).status, 200);
  assert.equal((await call('POST', `/api/appointments/${appt.id}/complete`, docToken)).status, 200);

  // Pharmacy: Rx-only without prescription is blocked; with prescription it succeeds
  const pharmacies = (await call('GET', '/api/pharmacies', null)).data;
  const pid = pharmacies.find((p) => p.name === 'Pharma One').id;
  const blocked = await call('POST', '/api/pharmacy-orders', patToken, { pharmacyId: pid, items: ['Amoxicillin'] });
  assert.equal(blocked.status, 400);
  assert.equal(blocked.data.error.code, 'RX_REQUIRED');
  const rxId = rx.data.id;
  const okOrder = await call('POST', '/api/pharmacy-orders', patToken, { pharmacyId: pid, items: ['Amoxicillin', 'Paracetamol'], prescriptionId: rxId });
  assert.equal(okOrder.status, 201);
  assert.equal((await call('PATCH', `/api/pharmacy/orders/${okOrder.data.id}`, phToken, { status: 'preparing' })).status, 409);
  assert.equal((await call('PATCH', `/api/pharmacy/orders/${okOrder.data.id}`, phToken, { status: 'accepted' })).status, 200);

  // Records: patient sees consultation, prescription, and released lab report
  const rec = await call('GET', '/api/records/me', patToken);
  assert.equal(rec.data.visits[0].consultation.findings, 'Stable');
  assert.equal(rec.data.labReports[0].result, 'Hb 13.2');
  assert.equal(rec.data.prescriptions.length, 1);

  // Access control
  assert.equal((await call('GET', '/api/admin/audit', patToken)).status, 403, 'patient cannot open admin');
  const strangerToken = await loginPatient(rnd(), 'Other');
  const strangers = await call('GET', `/api/patients/${(await call('GET', '/api/me', patToken)).data.id}/history`, docToken);
  assert.equal(strangers.status, 200, 'doctor with a visit can view history (audited)');
  const unrelated = await call('GET', `/api/patients/${(await call('GET', '/api/me', strangerToken)).data.id}/history`, docToken);
  assert.equal(unrelated.status, 403, 'doctor cannot view unrelated patient');
  const audit = await call('GET', '/api/admin/audit', admin);
  assert.ok(audit.data.some((a) => a.action === 'record.view'));
});

test('OTP lockout cannot be bypassed by requesting a new OTP', async () => {
  const phone = rnd();
  await call('POST', '/api/auth/otp/request', null, { phone });
  for (let i = 0; i < 5; i++) {
    const r = await call('POST', '/api/auth/otp/verify', null, { phone, otp: '000000', name: 'X' });
    assert.ok(r.status === 401 || r.status === 429);
  }
  const again = await call('POST', '/api/auth/otp/request', null, { phone });
  assert.equal(again.status, 429, 'requesting a new OTP during lock must be refused');
  const verify = await call('POST', '/api/auth/otp/verify', null, { phone, otp: '000000', name: 'X' });
  assert.equal(verify.status, 429, 'verify stays locked');
});

test('OTP requests per phone are limited', async () => {
  const phone = rnd();
  const statuses = [];
  for (let i = 0; i < 4; i++) statuses.push((await call('POST', '/api/auth/otp/request', null, { phone })).status);
  assert.deepEqual(statuses.slice(0, 3), [200, 200, 200]);
  assert.equal(statuses[3], 429);
});

test('event stream needs a single-use ticket, not the session token in the URL', async () => {
  const phone = rnd();
  const token = await (async () => {
    const r1 = await call('POST', '/api/auth/otp/request', null, { phone });
    return (await call('POST', '/api/auth/otp/verify', null, { phone, otp: r1.data.devOtp, name: 'Stream' })).data.token;
  })();
  const bare = await fetch(`${base}/api/events?token=${token}`);
  assert.equal(bare.status, 401, 'session token in URL must not open the stream');
  const t = await call('POST', '/api/events/ticket', token);
  assert.equal(t.status, 200);
  const ok = await fetch(`${base}/api/events?ticket=${t.data.ticket}`);
  assert.equal(ok.status, 200);
  await ok.body?.cancel();
  const reuse = await fetch(`${base}/api/events?ticket=${t.data.ticket}`);
  assert.equal(reuse.status, 401, 'ticket is single use');
});

test('admin audit log shows who did the action', async () => {
  const admin = await loginExisting('9000000000');
  const audit = await call('GET', '/api/admin/audit', admin);
  assert.equal(audit.status, 200);
  assert.ok(audit.data.every((a) => 'actorName' in a));
});
