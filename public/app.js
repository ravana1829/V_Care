/* V CARE – frontend (vanilla JS, no build step). Bilingual EN / தமிழ். */
(() => {
'use strict';

const T = {
  en: { login:'Log in', phone:'Mobile number', name:'Your name', otp:'6-digit OTP', sendOtp:'Send OTP', verify:'Verify & continue',
        newProvider:'Doctor / Hospital / Lab / Pharmacy? Register here', register:'Register', back:'Back',
        type:'Account type', speciality:'Speciality', regNo:'Registration number', city:'City', address:'Address',
        registered:'Registration received. The admin will verify your profile.', devOtp:'Development OTP', logout:'Logout',
        find:'Find doctor', appts:'My appointments', records:'My records', notes:'Notifications', medicine:'Order medicine',
        today:'Today', schedule:'Schedule', queue:'Queue', tests:'Tests', stock:'Medicines', orders:'Orders', verifications:'Verifications', audit:'Audit log', stats:'Overview',
        search:'Search by name or speciality', book:'Book', pickDate:'Date', pickSlot:'Choose a free time', cancel:'Cancel', confirmed:'Confirmed',
        checkedIn:'Checked in', inConsult:'In consultation', completed:'Completed', noShow:'No-show', cancelled:'Cancelled',
        checkIn:'Check in', start:'Start consultation', complete:'Complete', consultation:'Consultation notes & prescription',
        findings:'Findings', plan:'Plan', followUp:'Follow-up date', rxLines:'Medicines (one per line: name | dose | frequency | days | rx yes/no)',
        savePlan:'Save notes', savePrx:'Save prescription', labOrder:'Order lab test', lab:'Lab', test:'Test', sendOrder:'Send order',
        days:'Working days', start24:'Start time', end24:'End time', slotLen:'Slot length (minutes)', saveSchedule:'Save schedule',
        approve:'Approve', reject:'Reject', reason:'Reason (required)', nothing:'Nothing here yet.', markRead:'Mark all as read',
        processing:'Processing', release:'Release report', result:'Result', tests_help:'Tests you offer (comma separated)', saveTests:'Save tests',
        meds_help:'Medicines in stock (one per line: name | rx yes/no)', saveMeds:'Save medicines', accept:'Accept', preparing:'Preparing', ready:'Ready', done:'Completed',
        pharmacy:'Pharmacy', items:'Medicines (comma separated)', rxPick:'Prescription (if needed)', none:'None', pickup:'Pickup', delivery:'Delivery',
        placeOrder:'Place order', visits:'Visits', labReports:'Lab reports', prescriptions:'Prescriptions', consultationNotes:'Consultation',
        pendingBadge:'Pending verification', verifiedBadge:'Verified', notVerified:'Your profile is not verified yet. You can use the portal after approval.',
        when:'When', who:'Who', status:'Status', action:'Action', nowsFree:'free', booked:'booked', past:'passed', choose:'Choose', unread:'New' },
  ta: { login:'உள்நுழை', phone:'மொபைல் எண்', name:'உங்கள் பெயர்', otp:'6 இலக்க OTP', sendOtp:'OTP அனுப்பு', verify:'சரிபார்த்து தொடர்',
        newProvider:'மருத்துவர் / மருத்துவமனை / ஆய்வகம் / மருந்தகம்? இங்கே பதிவு செய்யவும்', register:'பதிவு செய்', back:'பின்',
        type:'கணக்கு வகை', speciality:'துறை', regNo:'பதிவு எண்', city:'நகரம்', address:'முகவரி',
        registered:'பதிவு பெறப்பட்டது. நிர்வாகி உங்கள் Profile-ஐ சரிபார்ப்பார்.', devOtp:'சோதனை OTP', logout:'வெளியேறு',
        find:'மருத்துவர் தேடு', appts:'என் Appointments', records:'என் பதிவுகள்', notes:'அறிவிப்புகள்', medicine:'மருந்து Order',
        today:'இன்று', schedule:'அட்டவணை', queue:'Queue', tests:'பரிசோதனைகள்', stock:'மருந்துகள்', orders:'Orders', verifications:'சரிபார்ப்பு', audit:'Audit பதிவு', stats:'சுருக்கம்',
        search:'பெயர் அல்லது துறையால் தேடு', book:'பதிவு செய்', pickDate:'தேதி', pickSlot:'காலியான நேரத்தைத் தேர்வு செய்யவும்', cancel:'ரத்து', confirmed:'உறுதி',
        checkedIn:'வருகை', inConsult:'ஆலோசனையில்', completed:'முடிந்தது', noShow:'வரவில்லை', cancelled:'ரத்து',
        checkIn:'வருகை பதிவு', start:'ஆலோசனை தொடங்கு', complete:'முடி', consultation:'ஆலோசனைக் குறிப்புகள் & மருந்துச் சீட்டு',
        findings:'கண்டறிதல்', plan:'திட்டம்', followUp:'Follow-up தேதி', rxLines:'மருந்துகள் (ஒரு வரிக்கு ஒன்று: பெயர் | அளவு | முறை | நாட்கள் | rx yes/no)',
        savePlan:'குறிப்புகளைச் சேமி', savePrx:'மருந்துச் சீட்டைச் சேமி', labOrder:'பரிசோதனை Order', lab:'ஆய்வகம்', test:'பரிசோதனை', sendOrder:'Order அனுப்பு',
        days:'வேலை நாட்கள்', start24:'தொடக்க நேரம்', end24:'முடிவு நேரம்', slotLen:'Slot நீளம் (நிமிடம்)', saveSchedule:'அட்டவணையைச் சேமி',
        approve:'அனுமதி', reject:'நிராகரி', reason:'காரணம் (கட்டாயம்)', nothing:'இன்னும் எதுவும் இல்லை.', markRead:'எல்லாவற்றையும் படித்ததாகக் குறி',
        processing:'செயலாக்கத்தில்', release:'அறிக்கையை வெளியிடு', result:'முடிவு', tests_help:'நீங்கள் வழங்கும் பரிசோதனைகள் (காற்புள்ளியால் பிரிக்கவும்)', saveTests:'பரிசோதனைகளைச் சேமி',
        meds_help:'இருப்பில் உள்ள மருந்துகள் (ஒரு வரிக்கு ஒன்று: பெயர் | rx yes/no)', saveMeds:'மருந்துகளைச் சேமி', accept:'ஏற்கவும்', preparing:'தயாராகிறது', ready:'தயார்', done:'முடிந்தது',
        pharmacy:'மருந்தகம்', items:'மருந்துகள் (காற்புள்ளியால் பிரிக்கவும்)', rxPick:'மருந்துச் சீட்டு (தேவைப்பட்டால்)', none:'இல்லை', pickup:'நேரில் எடுக்க', delivery:'Delivery',
        placeOrder:'Order செய்', visits:'வருகைகள்', labReports:'ஆய்வக அறிக்கைகள்', prescriptions:'மருந்துச் சீட்டுகள்', consultationNotes:'ஆலோசனை',
        pendingBadge:'சரிபார்ப்பு நிலுவை', verifiedBadge:'சரிபார்க்கப்பட்டது', notVerified:'உங்கள் Profile இன்னும் சரிபார்க்கப்படவில்லை. அனுமதிக்குப் பின் பயன்படுத்தலாம்.',
        when:'நேரம்', who:'யார்', status:'நிலை', action:'செயல்', nowsFree:'காலி', booked:'பதிவானது', past:'கடந்தது', choose:'தேர்வு', unread:'புதியது' }
};
const STATUS_LABEL = { confirmed:'confirmed', checked_in:'checkedIn', in_consultation:'inConsult', completed:'completed', no_show:'noShow', cancelled:'cancelled' };

let lang = localStorage.getItem('vc_lang') || 'en';
let token = localStorage.getItem('vc_token');
let me = null, es = null, current = null, currentKey = null, refresher = null, liveRefresh = null;
const t = (k) => (T[lang][k] || T.en[k] || k);
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const tr = (en, ta) => (lang === 'ta' && ta ? ta : en);

async function api(path, opts = {}) {
  const res = await fetch(path, {
    method: opts.method || 'GET',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) logout(true);
    const e = data.error || {};
    throw new Error(tr(e.message_en || 'Something went wrong.', e.message_ta));
  }
  return data;
}
function toast(msg) {
  const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg;
  $('#toasts').appendChild(el); setTimeout(() => el.remove(), 4000);
}
function fail(e) { toast(e.message || String(e)); }

// ---------- shell ----------
const NAV = {
  patient: [['find','doctors'],['appts','appts'],['records','records'],['medicine','medicine'],['notes','notes']],
  doctor: [['today','docToday'],['schedule','docSchedule']],
  hospital: [['today','hospToday']],
  lab: [['queue','labQueue'],['tests','labTests']],
  pharmacy: [['orders','pharmOrders'],['stock','pharmStock']],
  admin: [['verifications','adminVerify'],['audit','adminAudit'],['stats','adminStats']]
};
const VIEW_FN = { doctors: viewDoctors, appts: viewAppts, records: viewRecords, medicine: viewMedicine, notes: viewNotes,
  docToday: viewDocToday, docSchedule: viewDocSchedule, hospToday: viewHospToday, labQueue: viewLabQueue, labTests: viewLabTests,
  pharmOrders: viewPharmOrders, pharmStock: viewPharmStock, adminVerify: viewAdminVerify, adminAudit: viewAdminAudit, adminStats: viewAdminStats };

function buildNav() {
  const items = NAV[me.role] || [];
  $('#nav').innerHTML = items.map(([label, fn], i) => `<button data-view="${fn}" class="${i === 0 ? 'on' : ''}">${esc(t(label))}</button>`).join('');
  $('#nav').classList.remove('hidden');
  $('#nav').onclick = (e) => { const b = e.target.closest('button[data-view]'); if (b) open(b.dataset.view); };
  $('#who').textContent = `${me.name} · ${me.role}`;
  $('#logoutBtn').classList.remove('hidden');
}
function open(viewKey) {
  currentKey = viewKey;
  liveRefresh = null;
  current = VIEW_FN[viewKey];
  document.querySelectorAll('.nav button').forEach((b) => b.classList.toggle('on', b.dataset.view === viewKey));
  clearInterval(refresher);
  current();
}
function setView(html) { $('#content').innerHTML = html; }
function firstView() { return (NAV[me.role] || [[null, 'doctors']])[0][1]; }

// ---------- login ----------
function viewLogin(mode = 'login', pendingPhone = '') {
  $('#nav').classList.add('hidden'); $('#logoutBtn').classList.add('hidden'); $('#who').textContent = '';
  if (mode === 'register') return viewRegister();
  setView(`
    <div class="card center">
      <h1>${esc(t('login'))}</h1>
      <label for="ph">${esc(t('phone'))}</label><input id="ph" inputmode="numeric" value="${esc(pendingPhone)}" autocomplete="tel">
      <div id="otpBox" class="${pendingPhone ? '' : 'hidden'}">
        <label for="nm">${esc(t('name'))}</label><input id="nm" placeholder="${esc(t('name'))}">
        <label for="otp">${esc(t('otp'))}</label><input id="otp" inputmode="numeric" maxlength="6">
        <p class="hint" id="devHint"></p>
      </div>
      <div class="actions">
        <button class="btn" id="sendBtn" type="button">${esc(t('sendOtp'))}</button>
        <button class="btn sec hidden" id="verBtn" type="button">${esc(t('verify'))}</button>
      </div>
      <p class="hint" style="margin-top:18px">${esc(t('newProvider'))}</p>
      <button class="btn sec" id="regBtn" type="button">${esc(t('register'))}</button>
    </div>`);
  let sent = !!pendingPhone;
  if (sent) { $('#verBtn').classList.remove('hidden'); }
  $('#sendBtn').onclick = async () => {
    try {
      const phone = $('#ph').value;
      const r = await api('/api/auth/otp/request', { method: 'POST', body: { phone } });
      $('#otpBox').classList.remove('hidden'); $('#verBtn').classList.remove('hidden');
      if (r.devOtp) { $('#devHint').textContent = `${t('devOtp')}: ${r.devOtp}`; $('#otp').value = r.devOtp; }
      sent = true;
    } catch (e) { fail(e); }
  };
  $('#verBtn').onclick = async () => {
    try {
      const r = await api('/api/auth/otp/verify', { method: 'POST', body: { phone: $('#ph').value, otp: $('#otp').value, name: $('#nm').value } });
      token = r.token; localStorage.setItem('vc_token', token);
      await start();
    } catch (e) { fail(e); }
  };
  $('#regBtn').onclick = () => viewRegister();
}
function viewRegister() {
  setView(`
    <div class="card center">
      <h1>${esc(t('register'))}</h1>
      <label for="rt">${esc(t('type'))}</label>
      <select id="rt">
        <option value="doctor">Doctor · மருத்துவர்</option><option value="hospital">Hospital · மருத்துவமனை</option>
        <option value="lab">Laboratory · ஆய்வகம்</option><option value="pharmacy">Pharmacy · மருந்தகம்</option>
      </select>
      <label for="rn">${esc(t('name'))}</label><input id="rn">
      <label for="rp">${esc(t('phone'))}</label><input id="rp" inputmode="numeric">
      <label for="rc">${esc(t('city'))}</label><input id="rc">
      <label for="rx">${esc(t('speciality'))} / ${esc(t('address'))} / ${esc(t('regNo'))}</label><input id="rx">
      <div class="actions">
        <button class="btn" id="rgo" type="button">${esc(t('register'))}</button>
        <button class="btn sec" id="rback" type="button">${esc(t('back'))}</button>
      </div>
    </div>`);
  $('#rback').onclick = () => viewLogin();
  $('#rgo').onclick = async () => {
    try {
      const type = $('#rt').value; const extra = $('#rx').value;
      const body = { type, name: $('#rn').value, phone: $('#rp').value, city: $('#rc').value };
      if (type === 'doctor') Object.assign(body, { speciality: extra, registrationNo: extra });
      if (type === 'hospital') body.address = extra;
      await api('/api/providers/register', { method: 'POST', body });
      setView(`<div class="card center"><p>${esc(t('registered'))}</p><button class="btn" id="ok" type="button">${esc(t('login'))}</button></div>`);
      $('#ok').onclick = () => viewLogin();
    } catch (e) { fail(e); }
  };
}

// ---------- start ----------
async function start() {
  try {
    me = await api('/api/me');
  } catch (e) { return logout(true); }
  buildNav();
  if (me.role !== 'patient' && me.role !== 'admin' && me.status !== 'verified') {
    setView(`<div class="card"><h1>${esc(me.name)}</h1><div class="alert">${esc(t('notVerified'))}</div><p class="hint">${esc(me.status)}</p></div>`);
    $('#nav').classList.add('hidden');
    return;
  }
  open(firstView());
  connectEvents();
}
async function connectEvents() {
  if (es) es.close();
  try {
    const { ticket } = await api('/api/events/ticket', { method: 'POST' });
    es = new EventSource('/api/events?ticket=' + encodeURIComponent(ticket));
  } catch (e) { return; }
  es.addEventListener('notification', (ev) => {
    const n = JSON.parse(ev.data);
    toast(tr(n.en, n.ta));
  });
  // Update only the list / slot grid in place. Never re-render the whole screen (keeps date and form state).
  es.addEventListener('slots', () => { if (liveRefresh) liveRefresh().catch(() => {}); });
  es.onerror = () => { es.close(); if (token) setTimeout(connectEvents, 3000); };
}
function logout(silent) {
  token = null; me = null; localStorage.removeItem('vc_token');
  if (es) es.close(); es = null;
  viewLogin();
  if (!silent) toast(t('logout'));
}

// ---------- patient ----------
async function viewDoctors() {
  setView(`<h1>${esc(t('find'))}</h1>
    <div class="card"><input id="q" placeholder="${esc(t('search'))}"></div>
    <div id="docList" class="grid"></div><div id="booking"></div>`);
  const load = async () => {
    const q = $('#q').value.trim();
    const list = await api('/api/doctors' + (q ? '?q=' + encodeURIComponent(q) : ''));
    $('#docList').innerHTML = list.length ? list.map((d) => `
      <div class="card"><b>${esc(d.name)}</b><div class="hint">${esc(d.speciality)} · ${esc(d.city)}</div>
      <div class="actions"><button class="btn" data-doc="${d.id}">${esc(t('book'))}</button></div></div>`).join('') : `<p class="hint">${esc(t('nothing'))}</p>`;
  };
  $('#q').oninput = () => { clearTimeout(window.__q); window.__q = setTimeout(() => load().catch(fail), 250); };
  $('#docList').onclick = (e) => { const b = e.target.closest('[data-doc]'); if (b) openBooking(b.dataset.doc); };
  load().catch(fail);
}
async function openBooking(docId) {
  const box = $('#booking');
  box.innerHTML = `<div class="card" id="bk"><h2>${esc(t('book'))}</h2>
    <label for="bd">${esc(t('pickDate'))}</label><input id="bd" type="date" min="${today()}" max="${addDays(60)}" value="${today()}">
    <div id="slotGrid" class="slots"></div><p class="hint">${esc(t('pickSlot'))}</p>
    <label for="why">Reason / காரணம்</label><input id="why" maxlength="300"></div>`;
  box.scrollIntoView({ behavior: 'smooth' });
  const showSlots = async () => {
    const date = $('#bd').value;
    const r = await api(`/api/doctors/${docId}/slots?date=${date}`);
    if (!r.slots.length) { $('#slotGrid').innerHTML = `<p class="hint">${esc(t('nothing'))}</p>`; return; }
    $('#slotGrid').innerHTML = r.slots.map((s) => {
      const label = s.free ? `${s.time} · ${t('nowsFree')}` : `${s.time} · ${s.past ? t('past') : t('booked')}`;
      return `<button class="slot" data-time="${s.time}" ${s.free ? '' : 'disabled'}>${esc(label)}</button>`;
    }).join('');
  };
  $('#bd').onchange = () => showSlots().catch(fail);
  $('#slotGrid').onclick = async (e) => {
    const b = e.target.closest('[data-time]'); if (!b || b.disabled) return;
    try {
      await api('/api/appointments', { method: 'POST', body: { doctorId: docId, date: $('#bd').value, time: b.dataset.time, reason: $('#why').value } });
      toast(tr('Appointment confirmed.', 'Appointment உறுதி செய்யப்பட்டது.'));
      open('appts');
    } catch (err) { fail(err); await showSlots().catch(() => {}); }
  };
  liveRefresh = showSlots;
  showSlots().catch(fail);
}
const statusPill = (s) => `<span class="pill ${s === 'completed' || s === 'confirmed' ? 'ok' : s === 'cancelled' || s === 'no_show' ? 'bad' : 'warn'}">${esc(t(STATUS_LABEL[s] || s))}</span>`;
async function viewAppts() {
  const list = await api('/api/appointments/me');
  setView(`<h1>${esc(t('appts'))}</h1>` + (list.length ? list.map((a) => `
    <div class="card"><div class="row"><div><b>${esc(a.ref)}</b> · ${esc(a.date)} ${esc(a.time)}<div class="hint">${esc(a.doctorName)} · ${esc(a.doctorCity)}</div></div>
    <div>${statusPill(a.status)}</div></div>
    ${a.status === 'confirmed' ? `<div class="actions"><button class="btn danger" data-cancel="${a.id}">${esc(t('cancel'))}</button></div>` : ''}</div>`).join('') : `<p class="hint">${esc(t('nothing'))}</p>`));
  $('#content').onclick = async (e) => {
    const b = e.target.closest('[data-cancel]'); if (!b) return;
    try { await api(`/api/appointments/${b.dataset.cancel}/cancel`, { method: 'POST' }); open('appts'); } catch (err) { fail(err); }
  };
}
async function viewRecords() {
  const r = await api('/api/records/me');
  const rx = (p) => p.items.map((i) => `${esc(i.medicine)} · ${esc(i.dose)} · ${esc(i.frequency)} · ${i.days}d${i.rxOnly ? ' (Rx)' : ''}`).join('<br>');
  setView(`<h1>${esc(t('records'))}</h1>
    <h2>${esc(t('visits'))}</h2>` + (r.visits.length ? r.visits.map((v) => `<div class="card"><b>${esc(v.date)} ${esc(v.time)}</b> · ${esc(v.doctorName)} ${statusPill(v.status)}
      ${v.consultation ? `<p><b>${esc(t('findings'))}:</b> ${esc(v.consultation.findings)}<br><b>${esc(t('plan'))}:</b> ${esc(v.consultation.plan)}</p>` : ''}
      ${v.prescriptions.map((p) => `<p class="hint">${esc(t('prescriptions'))}: ${rx(p)}</p>`).join('')}</div>`).join('') : `<p class="hint">${esc(t('nothing'))}</p>`) +
    `<h2>${esc(t('labReports'))}</h2>` + (r.labReports.length ? r.labReports.map((l) => `<div class="card"><b>${esc(l.testName)}</b> · ${esc(l.ref)}<p>${esc(t('result'))}: ${esc(l.result)}</p></div>`).join('') : `<p class="hint">${esc(t('nothing'))}</p>`));
}
async function viewMedicine() {
  const [ph, rec, orders] = await Promise.all([api('/api/pharmacies'), api('/api/records/me'), api('/api/pharmacy-orders/me')]);
  const rxOpts = rec.prescriptions.map((p) => `<option value="${p.id}">${esc(p.issuedAt.slice(0, 10))} · ${p.items.length} items</option>`).join('');
  setView(`<h1>${esc(t('medicine'))}</h1>
    <div class="card">
      <label for="pp">${esc(t('pharmacy'))}</label><select id="pp">${ph.map((p) => `<option value="${p.id}">${esc(p.name)} · ${esc(p.city)}</option>`).join('')}</select>
      <label for="pi">${esc(t('items'))}</label><input id="pi" placeholder="Paracetamol 500mg, Vitamin C">
      <label for="pr">${esc(t('rxPick'))}</label><select id="pr"><option value="">${esc(t('none'))}</option>${rxOpts}</select>
      <label for="pf">Delivery</label><select id="pf"><option value="pickup">${esc(t('pickup'))}</option><option value="delivery">${esc(t('delivery'))}</option></select>
      <div class="actions"><button class="btn" id="porder" type="button">${esc(t('placeOrder'))}</button></div>
    </div>
    <h2>${esc(t('orders'))}</h2>` + (orders.length ? orders.map((o) => `<div class="card"><b>${esc(o.ref)}</b> · ${esc(o.items.join(', '))} ${statusPill(o.status === 'completed' ? 'completed' : o.status === 'declined' ? 'cancelled' : 'confirmed')}<div class="hint">${esc(o.status)}</div></div>`).join('') : `<p class="hint">${esc(t('nothing'))}</p>`));
  $('#porder').onclick = async () => {
    try {
      await api('/api/pharmacy-orders', { method: 'POST', body: { pharmacyId: $('#pp').value, items: $('#pi').value.split(',').map((s) => s.trim()).filter(Boolean), prescriptionId: $('#pr').value || null, fulfilment: $('#pf').value } });
      toast(tr('Order sent to pharmacy.', 'Order மருந்தகத்திற்கு அனுப்பப்பட்டது.')); open('medicine');
    } catch (e) { fail(e); }
  };
}
async function viewNotes() {
  const list = await api('/api/notifications');
  setView(`<h1>${esc(t('notes'))}</h1><div class="actions"><button class="btn sec" id="readAll" type="button">${esc(t('markRead'))}</button></div>` +
    (list.length ? list.map((n) => `<div class="card"><div class="row"><b>${esc(tr(n.en, n.ta))}</b><span class="hint">${esc(new Date(n.at).toLocaleString())}</span></div></div>`).join('') : `<p class="hint">${esc(t('nothing'))}</p>`));
  $('#readAll').onclick = async () => { await api('/api/notifications/read-all', { method: 'POST' }); toast('✓'); };
}

// ---------- doctor ----------
async function viewDocToday() {
  const date = today();
  setView(`<h1>${esc(t('today'))}</h1><div class="card"><label for="dd">${esc(t('pickDate'))}</label><input id="dd" type="date" value="${date}"></div><div id="dl"></div>`);
  const load = async () => {
    const list = await api('/api/doctor/appointments?date=' + $('#dd').value);
    $('#dl').innerHTML = list.length ? list.map((a) => `<div class="card"><div class="row"><div><b>${esc(a.time)}</b> · ${esc(a.patientName)} <span class="hint">${esc(a.ref)}</span></div>${statusPill(a.status)}</div>
      <div class="actions">${a.status === 'checked_in' ? `<button class="btn" data-act="start" data-id="${a.id}">${esc(t('start'))}</button>` : ''}
      ${a.status === 'in_consultation' ? `<button class="btn sec" data-act="notes" data-id="${a.id}">${esc(t('consultation'))}</button><button class="btn" data-act="complete" data-id="${a.id}">${esc(t('complete'))}</button>` : ''}
      ${a.status === 'completed' ? `<button class="btn sec" data-act="notes" data-id="${a.id}">${esc(t('consultation'))}</button>` : ''}
      ${a.status === 'confirmed' || a.status === 'checked_in' ? `<button class="btn danger" data-act="noshow" data-id="${a.id}">${esc(t('noShow'))}</button>` : ''}</div></div>`).join('') : `<p class="hint">${esc(t('nothing'))}</p>`;
  };
  $('#dd').onchange = () => load().catch(fail);
  $('#dl').onclick = async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    try {
      const id = b.dataset.id, act = b.dataset.act;
      if (act === 'notes') return openNotes(id);
      const path = act === 'noshow' ? 'no-show' : act;
      await api(`/api/appointments/${id}/${path}`, { method: 'POST' });
      load().catch(fail);
    } catch (err) { fail(err); }
  };
  liveRefresh = load;
  load().catch(fail);
  refresher = setInterval(() => load().catch(() => {}), 20000);
}
async function openNotes(apptId) {
  const labs = await api('/api/labs');
  const labOpts = labs.map((l) => `<option value="${l.id}">${esc(l.name)} · ${esc(l.city)}</option>`).join('');
  const box = $('#dl');
  const card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = `<h2>${esc(t('consultation'))}</h2>
    <label>${esc(t('findings'))}</label><textarea id="fd"></textarea>
    <label>${esc(t('plan'))}</label><textarea id="pl"></textarea>
    <label>${esc(t('followUp'))}</label><input id="fu" type="date" min="${today()}">
    <div class="actions"><button class="btn sec" id="svN" type="button">${esc(t('savePlan'))}</button></div>
    <label>${esc(t('rxLines'))}</label><textarea id="rxl" placeholder="Paracetamol | 500 mg | twice daily | 3 | no"></textarea>
    <div class="actions"><button class="btn" id="svP" type="button">${esc(t('savePrx'))}</button></div>
    <h2>${esc(t('labOrder'))}</h2>
    <label>${esc(t('lab'))}</label><select id="lb">${labOpts}</select>
    <label>${esc(t('test'))}</label><select id="lt"></select>
    <div class="actions"><button class="btn sec" id="svL" type="button">${esc(t('sendOrder'))}</button></div>`;
  box.prepend(card);
  const fillTests = () => { const l = labs.find((x) => x.id === $('#lb').value); $('#lt').innerHTML = (l ? l.tests : []).map((x) => `<option>${esc(x)}</option>`).join(''); };
  $('#lb').onchange = fillTests; fillTests();
  $('#svN').onclick = async () => { try { await api(`/api/appointments/${apptId}/consultation`, { method: 'PUT', body: { findings: $('#fd').value, plan: $('#pl').value, followUpDate: $('#fu').value || null } }); toast('✓'); } catch (e) { fail(e); } };
  $('#svP').onclick = async () => {
    try {
      const items = $('#rxl').value.split('\n').filter((l) => l.trim()).map((l) => { const [medicine, dose, frequency, days, rx] = l.split('|').map((s) => (s || '').trim()); return { medicine, dose, frequency, days: Number(days) || 1, rxOnly: /^y/i.test(rx || '') }; });
      await api(`/api/appointments/${apptId}/prescription`, { method: 'POST', body: { items } }); toast('✓');
    } catch (e) { fail(e); }
  };
  $('#svL').onclick = async () => { try { await api(`/api/appointments/${apptId}/lab-orders`, { method: 'POST', body: { labId: $('#lb').value, testName: $('#lt').value } }); toast('✓'); } catch (e) { fail(e); } };
  card.scrollIntoView({ behavior: 'smooth' });
}
async function viewDocSchedule() {
  const names = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  setView(`<h1>${esc(t('schedule'))}</h1><div class="card">
    <label>${esc(t('days'))}</label><div class="tabs" id="dy">${names.map((n, i) => `<button type="button" data-d="${i}">${n}</button>`).join('')}</div>
    <label for="s0">${esc(t('start24'))}</label><input id="s0" type="time" value="09:00">
    <label for="s1">${esc(t('end24'))}</label><input id="s1" type="time" value="13:00">
    <label for="sl">${esc(t('slotLen'))}</label><select id="sl"><option>5</option><option>10</option><option selected>15</option><option>20</option><option>30</option></select>
    <div class="actions"><button class="btn" id="svS" type="button">${esc(t('saveSchedule'))}</button></div></div>`);
  const sch = await api('/api/doctor/schedule');
  $('#s0').value = sch.start; $('#s1').value = sch.end; $('#sl').value = String(sch.slotMin);
  let days = new Set(sch.days);
  const paint = () => document.querySelectorAll('#dy button').forEach((b) => b.classList.toggle('on', days.has(Number(b.dataset.d))));
  $('#dy').onclick = (e) => { const b = e.target.closest('[data-d]'); if (!b) return; const d = Number(b.dataset.d); days.has(d) ? days.delete(d) : days.add(d); paint(); };
  paint();
  $('#svS').onclick = async () => {
    try { await api('/api/doctor/schedule', { method: 'PUT', body: { days: [...days], start: $('#s0').value, end: $('#s1').value, slotMin: Number($('#sl').value) } }); toast('✓'); }
    catch (e) { fail(e); }
  };
}

// ---------- hospital ----------
async function viewHospToday() {
  setView(`<h1>${esc(t('today'))}</h1><div class="card"><label for="hd">${esc(t('pickDate'))}</label><input id="hd" type="date" value="${today()}"></div><div id="hl"></div>`);
  const load = async () => {
    const list = await api('/api/hospital/appointments?date=' + $('#hd').value);
    $('#hl').innerHTML = list.length ? list.map((a) => `<div class="card"><div class="row"><div><b>${esc(a.time)}</b> · ${esc(a.patientName)} · ${esc(a.doctorName)} <span class="hint">${esc(a.ref)}</span></div>${statusPill(a.status)}</div>
      <div class="actions">${a.status === 'confirmed' ? `<button class="btn" data-act="checkin" data-id="${a.id}">${esc(t('checkIn'))}</button><button class="btn danger" data-act="noshow" data-id="${a.id}">${esc(t('noShow'))}</button>` : ''}</div></div>`).join('') : `<p class="hint">${esc(t('nothing'))}</p>`;
  };
  $('#hd').onchange = () => load().catch(fail);
  $('#hl').onclick = async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    try { await api(`/api/appointments/${b.dataset.id}/${b.dataset.act === 'noshow' ? 'no-show' : 'checkin'}`, { method: 'POST' }); load().catch(fail); } catch (err) { fail(err); }
  };
  liveRefresh = load;
  load().catch(fail);
  refresher = setInterval(() => load().catch(() => {}), 20000);
}

// ---------- lab ----------
async function viewLabQueue() {
  const list = await api('/api/lab/queue');
  const active = list.filter((o) => o.status !== 'released');
  const done = list.filter((o) => o.status === 'released');
  const card = (o) => `<div class="card"><div class="row"><div><b>${esc(o.ref)}</b> · ${esc(o.testName)} · ${esc(o.patientName)}</div>${statusPill(o.status === 'released' ? 'completed' : 'confirmed')}</div>
      ${o.status !== 'released' ? `<label>${esc(t('result'))}</label><textarea data-res="${o.id}">${esc(o.result || '')}</textarea>
      <div class="actions">${o.status === 'requested' ? `<button class="btn sec" data-st="processing" data-id="${o.id}">${esc(t('processing'))}</button>` : ''}
      ${o.status === 'processing' ? `<button class="btn" data-st="released" data-id="${o.id}">${esc(t('release'))}</button>` : ''}</div>` : `<p>${esc(t('result'))}: ${esc(o.result)}</p>`}</div>`;
  setView(`<h1>${esc(t('queue'))}</h1>` + (active.length ? active.map(card).join('') : `<p class="hint">${esc(t('nothing'))}</p>`) +
    `<h2>${esc(t('completed'))}</h2>` + (done.length ? done.map(card).join('') : `<p class="hint">${esc(t('nothing'))}</p>`));
  $('#content').onclick = async (e) => {
    const b = e.target.closest('[data-st]'); if (!b) return;
    const ta = document.querySelector(`[data-res="${b.dataset.id}"]`);
    try { await api(`/api/lab/orders/${b.dataset.id}`, { method: 'PATCH', body: { status: b.dataset.st, result: ta ? ta.value : '' } }); open('labQueue'); } catch (err) { fail(err); }
  };
}
async function viewLabTests() {
  const me2 = await api('/api/me');
  const labs = await api('/api/labs');
  const mine = labs.find((l) => l.id === me2.profileId) || {};
  setView(`<h1>${esc(t('tests'))}</h1><div class="card"><label>${esc(t('tests_help'))}</label><textarea id="tt">${esc((mine.tests || []).join(', '))}</textarea>
    <div class="actions"><button class="btn" id="stt" type="button">${esc(t('saveTests'))}</button></div></div>`);
  $('#stt').onclick = async () => { try { await api('/api/lab/tests', { method: 'PUT', body: { tests: $('#tt').value.split(',') } }); toast('✓'); } catch (e) { fail(e); } };
}

// ---------- pharmacy ----------
async function viewPharmOrders() {
  const list = await api('/api/pharmacy/queue');
  const next = { requested: ['accepted', 'accept'], accepted: ['preparing', 'preparing'], preparing: ['ready', 'ready'], ready: ['completed', 'done'] };
  setView(`<h1>${esc(t('orders'))}</h1>` + (list.length ? list.map((o) => `<div class="card"><div class="row"><div><b>${esc(o.ref)}</b> · ${esc(o.items.join(', '))} · ${esc(o.fulfilment)}</div><span class="pill">${esc(o.status)}</span></div>
    <div class="actions">${next[o.status] ? `<button class="btn" data-ph="${next[o.status][0]}" data-id="${o.id}">${esc(t(next[o.status][1]))}</button>` : ''}
    ${o.status === 'requested' ? `<button class="btn danger" data-ph="declined" data-id="${o.id}">✕</button>` : ''}</div></div>`).join('') : `<p class="hint">${esc(t('nothing'))}</p>`));
  $('#content').onclick = async (e) => {
    const b = e.target.closest('[data-ph]'); if (!b) return;
    try { await api(`/api/pharmacy/orders/${b.dataset.id}`, { method: 'PATCH', body: { status: b.dataset.ph } }); open('pharmOrders'); } catch (err) { fail(err); }
  };
}
async function viewPharmStock() {
  const me2 = await api('/api/me');
  const list = await api('/api/pharmacies');
  const mine = list.find((p) => p.id === me2.profileId) || { medicines: [] };
  setView(`<h1>${esc(t('stock'))}</h1><div class="card"><label>${esc(t('meds_help'))}</label><textarea id="mt">${esc(mine.medicines.join('\n'))}</textarea>
    <p class="hint">Example: Paracetamol 500mg | no</p>
    <div class="actions"><button class="btn" id="smd" type="button">${esc(t('saveMeds'))}</button></div></div>`);
  $('#smd').onclick = async () => {
    try {
      const medicines = $('#mt').value.split('\n').filter((l) => l.trim()).map((l) => { const [name, rx] = l.split('|').map((s) => s.trim()); return { name, rxOnly: /^y/i.test(rx || '') }; });
      await api('/api/pharmacy/medicines', { method: 'PUT', body: { medicines } }); toast('✓');
    } catch (e) { fail(e); }
  };
}

// ---------- admin ----------
async function viewAdminVerify() {
  const list = await api('/api/admin/verifications');
  setView(`<h1>${esc(t('verifications'))}</h1>` + (list.length ? list.map((p) => `<div class="card"><div class="row"><div><b>${esc(p.name)}</b> · ${esc(p.type)} · ${esc(p.city)}</div><span class="pill warn">${esc(t('pendingBadge'))}</span></div>
    <label>${esc(t('reason'))}</label><input data-rs="${p.id}">
    <div class="actions"><button class="btn" data-dec="approve" data-type="${p.type}" data-id="${p.id}">${esc(t('approve'))}</button>
    <button class="btn danger" data-dec="reject" data-type="${p.type}" data-id="${p.id}">${esc(t('reject'))}</button></div></div>`).join('') : `<p class="hint">${esc(t('nothing'))}</p>`));
  $('#content').onclick = async (e) => {
    const b = e.target.closest('[data-dec]'); if (!b) return;
    const reason = document.querySelector(`[data-rs="${b.dataset.id}"]`).value;
    try { await api(`/api/admin/verifications/${b.dataset.type}/${b.dataset.id}`, { method: 'POST', body: { decision: b.dataset.dec, reason } }); open('adminVerify'); } catch (err) { fail(err); }
  };
}
async function viewAdminAudit() {
  const list = await api('/api/admin/audit');
  setView(`<h1>${esc(t('audit'))}</h1><div class="card" style="overflow:auto"><table><tr><th>${esc(t('when'))}</th><th>${esc(t('who'))}</th><th>Action</th><th>Entity</th></tr>
    ${list.map((a) => `<tr><td>${esc(new Date(a.at).toLocaleString())}</td><td>${esc(a.actorName || a.actorId)}</td><td>${esc(a.action)}</td><td>${esc(a.entity)} ${esc(a.detail)}</td></tr>`).join('')}</table></div>`);
}
async function viewAdminStats() {
  const s = await api('/api/admin/stats');
  const items = [['Pending verifications', s.pendingVerifications], ['Verified providers', s.verifiedProviders], ['Appointments', s.appointments], ['Active appointments', s.activeAppointments], ['Lab orders', s.labOrders], ['Pharmacy orders', s.pharmacyOrders]];
  setView(`<h1>${esc(t('stats'))}</h1><div class="grid">${items.map(([k, v]) => `<div class="card"><div class="hint">${esc(k)}</div><div style="font-size:30px;font-weight:800">${v}</div></div>`).join('')}</div>`);
}

// ---------- wiring ----------
$('#langBtn').onclick = () => { lang = lang === 'en' ? 'ta' : 'en'; localStorage.setItem('vc_lang', lang); $('#langBtn').textContent = lang === 'en' ? 'தமிழ்' : 'English'; if (me) buildNav(); if (me) open(currentKey || firstView()); else viewLogin(); };
$('#logoutBtn').onclick = () => logout(false);
$('#langBtn').textContent = lang === 'en' ? 'தமிழ்' : 'English';
if (token) start(); else viewLogin();
})();
