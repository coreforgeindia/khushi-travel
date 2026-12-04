/* Khushi Travel – API service and shared UI helpers */
const SESSION_KEYS = { admin: 'kt_admin_token', driver: 'kt_driver_token' };

class ApiError extends Error { constructor(msg, code) { super(msg); this.code = code; } }

function friendlyError(msg) {
  const m = String(msg || '');
  const map = [
    [/Admin login required|Driver login required/i, 'Your session has expired. Please sign in again.'],
    [/Invalid admin username or password/i, 'Incorrect username or password.'],
    [/Invalid login or inactive account/i, 'Incorrect username or password, or this account is inactive.'],
    [/Invalid login or password/i, 'Incorrect username or password.'],
    [/Invalid or inactive driver QR/i, 'This QR code is not active. Ask your driver or Khushi Travel for help.'],
    [/No active company assignment/i, 'This driver is not assigned to a company yet. Please contact Khushi Travel.'],
    [/last 4 digits do not match/i, 'Those characters do not match the vehicle. Check the number plate and try again.'],
    [/Enter a valid contact number/i, 'Enter a valid contact number (8 to 15 digits).'],
    [/Username already exists/i, 'That username is already taken. Choose a different one.'],
    [/Admin password not configured/i, 'The admin password has not been set up yet. Set ADMIN_PASSWORD in the Apps Script properties.'],
    [/Profile has already been completed/i, 'Your profile is already complete. Contact the admin to change your name or number.'],
    [/Unknown action/i, 'The server does not support this action yet. Update the Apps Script (see backend-patch.gs).']
  ];
  for (const [re, text] of map) if (re.test(m)) return text;
  return m || 'Something went wrong. Please try again.';
}

const API = {
  configured() { return CONFIG.API_URL && !/^PASTE_/.test(CONFIG.API_URL); },
  token(role) { return sessionStorage.getItem(SESSION_KEYS[role]) || ''; },

  async request(url, options) {
    if (!this.configured()) throw new ApiError('The app is not connected yet. Set API_URL in js/config.js.', 'CONFIG');
    let res;
    try { res = await fetch(url, options); }
    catch (e) { throw new ApiError('Cannot reach the server. Check your internet connection and try again.', 'NETWORK'); }
    let data;
    try { data = await res.json(); }
    catch (e) { throw new ApiError('The server sent an unexpected response. Check that the Apps Script is deployed with access set to "Anyone".', 'BAD_RESPONSE'); }
    if (!data || !data.ok) {
      const raw = data && data.error;
      throw new ApiError(friendlyError(raw), /login required/i.test(raw || '') ? 'AUTH' : 'API');
    }
    return data;
  },

  post(action, payload = {}, role = null) {
    const body = Object.assign({}, payload, { action });
    if (role) body.token = this.token(role);
    return this.request(CONFIG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body)
    });
  },

  get(action, params = {}) {
    let u;
    try { u = new URL(CONFIG.API_URL); } catch (e) { return Promise.reject(new ApiError('The API address in js/config.js is not valid.', 'CONFIG')); }
    u.searchParams.set('action', action);
    Object.entries(params).forEach(([k, v]) => { if (v) u.searchParams.set(k, v); });
    return this.request(u.toString());
  },

  async call(role, action, payload) {
    try { return await this.post(action, payload, role); }
    catch (e) { if (e.code === 'AUTH') Auth.expire(role); throw e; }
  },
  admin(action, payload) { return this.call('admin', action, payload); },
  driver(action, payload) { return this.call('driver', action, payload); }
};

/* ---------- helpers ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  building: '<path d="M3 21h18M6 21V5a1 1 0 011-1h7a1 1 0 011 1v16M15 9h3a1 1 0 011 1v11M9 8h2M9 12h2M9 16h2"/>',
  car: '<path d="M3 17h18M4 13l1.6-5a2 2 0 011.9-1.4h9a2 2 0 011.9 1.4L20 13v4H4v-4z"/><circle cx="7.5" cy="17" r="1.5"/><circle cx="16.5" cy="17" r="1.5"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0M16 4.5a3.5 3.5 0 010 7M18 14.5a6 6 0 013.5 5.5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  logout: '<path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3M21 14v.01M14 21h3M21 17v4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  home: '<path d="M3 11l9-8 9 8M5 10v10h14V10"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
  print: '<path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M7 14h10v7H7z"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 012-2h9"/>'
};
const Icon = (name, size = 18) => `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

function brandHtml(light) {
  const mark = CONFIG.LOGO_URL
    ? `<img src="${esc(CONFIG.LOGO_URL)}" alt="Khushi Travel">`
    : `<div class="logo-mark" title="Logo placeholder">KT</div>`; /* LOGO PLACEHOLDER – set CONFIG.LOGO_URL */
  return `<div class="brand">${mark}<div class="brand-text"><strong>Khushi Travel</strong><span>Transport management</span></div></div>`;
}

const Toast = {
  show(msg, type = 'info') {
    let wrap = $('.toast-wrap');
    if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toast-wrap'; wrap.setAttribute('role', 'status'); document.body.appendChild(wrap); }
    const t = document.createElement('div');
    t.className = 'toast ' + type;
    t.textContent = msg;
    wrap.appendChild(t);
    setTimeout(() => t.remove(), type === 'error' ? 6500 : 3800);
  },
  success(m) { this.show(m, 'success'); },
  error(m) { this.show(m, 'error'); }
};
const errMsg = e => (e && e.message) ? e.message : 'Something went wrong. Please try again.';

const Modal = {
  open({ title, html, footer = '', wide = false, onClose }) {
    const ov = document.createElement('div');
    ov.className = 'modal-overlay';
    ov.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-head"><h2>${esc(title)}</h2><button class="icon-btn" data-close aria-label="Close">${Icon('x')}</button></div>
      <div class="modal-body">${html}</div>${footer ? `<div class="modal-foot">${footer}</div>` : ''}</div>`;
    document.body.appendChild(ov);
    const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); if (onClose) onClose(); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
    $$('[data-close]', ov).forEach(b => b.addEventListener('click', close));
    const first = $('input:not([readonly]):not([type=checkbox]),select,textarea', ov); if (first) first.focus();
    return { el: ov, close };
  },
  confirm(message, { title = 'Please confirm', okText = 'Confirm', danger = false } = {}) {
    return new Promise(resolve => {
      const m = this.open({
        title, html: `<p>${esc(message)}</p>`,
        footer: `<button class="btn btn-secondary" data-no>Cancel</button><button class="btn ${danger ? 'btn-danger' : ''}" data-yes>${esc(okText)}</button>`,
        onClose: () => resolve(false)
      });
      $('[data-no]', m.el).onclick = () => m.close();
      $('[data-yes]', m.el).onclick = () => { m.el.remove(); resolve(true); };
    });
  }
};

function setBusy(btn, busy, label) {
  if (!btn) return;
  if (busy) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<span class="spinner spin"></span>${label ? esc(label) : ''}`; }
  else { btn.disabled = false; if (btn.dataset.label) btn.innerHTML = btn.dataset.label; }
}

/* Form validation: rules = {field: [fn(value)->errorMessage|'' ]} */
const Form = {
  values(form) { const o = {}; new FormData(form).forEach((v, k) => { o[k] = typeof v === 'string' ? v.trim() : v; }); return o; },
  validate(form, rules) {
    let ok = true; const vals = this.values(form);
    $$('.field', form).forEach(f => f.classList.remove('invalid'));
    Object.entries(rules).forEach(([name, checks]) => {
      for (const check of checks) {
        const msg = check(vals[name] || '', vals);
        if (msg) {
          const input = form.elements[name]; const field = input && input.closest('.field');
          if (field) { field.classList.add('invalid'); let er = $('.field-error', field); if (!er) { er = document.createElement('div'); er.className = 'field-error'; field.appendChild(er); } er.textContent = msg; }
          if (ok && input && input.focus) input.focus();
          ok = false; break;
        }
      }
    });
    return ok;
  },
  required: label => v => v ? '' : `${label} is required.`,
  phone: v => (!v || /^[0-9+() -]{8,15}$/.test(v)) ? '' : 'Enter a valid contact number (8 to 15 digits).',
  email: v => (!v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) ? '' : 'Enter a valid email address.',
  minLen: (n, label) => v => (!v || v.length >= n) ? '' : `${label} must be at least ${n} characters.`
};

/* Dates and records */
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const isTrue = v => v === true || String(v).toUpperCase() === 'TRUE';
const Fmt = {
  date(v) {
    if (!v) return ''; const s = String(v);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const d = new Date(s); return isNaN(d) ? s : ymd(d);
  },
  time(v) {
    if (!v) return ''; const s = String(v);
    if (/^\d{2}:\d{2}(:\d{2})?$/.test(s)) return s;
    const d = new Date(s); return isNaN(d) ? s : `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  },
  pretty(v) {
    const s = Fmt.date(v); const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); if (!m) return s;
    return new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  },
  clock(v) { return Fmt.time(v).slice(0, 5); }
};
const today = () => ymd(new Date());
const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return ymd(d); };

const Data = {
  passengers(list) {
    return (list || []).map(p => Object.assign({}, p, {
      registrationDate: Fmt.date(p.registrationDate), registrationTime: Fmt.time(p.registrationTime),
      contactNumber: String(p.contactNumber ?? ''), vehicleNumber: String(p.vehicleNumber ?? '')
    }));
  },
  sortRecent(rows) { return rows.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))); },
  map(list, key, val) { const m = {}; (list || []).forEach(x => { m[x[key]] = x[val]; }); return m; },
  count(rows, fn) { const m = new Map(); rows.forEach(r => { const k = fn(r) || '—'; m.set(k, (m.get(k) || 0) + 1); }); return m; },
  verifyBadge(s) { return `<span class="badge ${s === 'Verified' ? 'b-green' : 'b-amber'}">${esc(s || 'Pending')}</span>`; },
  passengerCols(companyMap) {
    return [
      { key: 'passengerId', label: 'Passenger ID' }, { key: 'passengerName', label: 'Passenger Name' },
      { key: 'contactNumber', label: 'Contact Number' }, { label: 'Company', get: r => companyMap[r.companyId] || r.companyId },
      { key: 'driverName', label: 'Driver' }, { key: 'vehicleNumber', label: 'Vehicle Number' },
      { key: 'employeeId', label: 'Employee ID' }, { key: 'department', label: 'Department' },
      { key: 'travelPurpose', label: 'Travel Purpose' }, { key: 'notes', label: 'Notes' },
      { key: 'registrationDate', label: 'Travel Date' }, { key: 'registrationTime', label: 'Registration Time' },
      { key: 'verificationStatus', label: 'Verification Status' }
    ];
  },
  genPassword(len = 10) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    const a = new Uint32Array(len); crypto.getRandomValues(a);
    return Array.from(a, n => chars[n % chars.length]).join('');
  }
};

const Export = {
  cell(v) { let s = String(v ?? ''); if (/^[=@\t\r]/.test(s)) s = "'" + s; return s; },
  save(blob, filename) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  rowsToArray(rows, cols) { return rows.map(r => cols.map(c => this.cell(c.get ? c.get(r) : r[c.key]))); },
  csv(rows, cols, name) {
    const q = v => '"' + String(v).replace(/"/g, '""') + '"';
    const lines = [cols.map(c => q(c.label)).join(',')].concat(this.rowsToArray(rows, cols).map(r => r.map(q).join(',')));
    this.save(new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }), name + '.csv');
  },
  xlsx(sheets, name) {
    if (!window.XLSX) throw new Error('The Excel library did not load. Check your internet connection.');
    const wb = XLSX.utils.book_new();
    sheets.forEach(s => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([s.cols.map(c => c.label)].concat(this.rowsToArray(s.rows, s.cols))), s.name.slice(0, 31)));
    XLSX.writeFile(wb, name + '.xlsx');
  }
};
