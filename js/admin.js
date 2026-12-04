/* Khushi Travel – admin shell, login and dashboard */
const Admin = {
  pages: [['dashboard', 'Dashboard', 'dashboard'], ['companies', 'Companies', 'building'], ['drivers', 'Drivers', 'car'], ['passengers', 'Passengers', 'users'], ['reports', 'Reports', 'chart'], ['settings', 'Settings', 'settings']],
  init(page, title) {
    if (!Auth.require('admin')) return null;
    const nav = this.pages.map(([k, l, i]) => `<a href="${k}.html" class="nav-link ${k === page ? 'active' : ''}">${Icon(i)}<span>${l}</span></a>`).join('');
    $('#app').innerHTML = `
      <aside class="sidebar" id="sidebar"><div class="side-brand">${brandHtml()}</div><nav>${nav}</nav>
        <button class="nav-link logout" id="logoutBtn">${Icon('logout')}<span>Sign out</span></button></aside>
      <div class="scrim" id="scrim"></div>
      <div class="main"><header class="topbar"><button class="icon-btn menu-btn" id="menuBtn" aria-label="Open menu">${Icon('menu', 20)}</button>
        <h1>${esc(title)}</h1><span class="avatar" title="Administrator">A</span></header><main class="content" id="content"></main></div>`;
    const toggle = open => { $('#sidebar').classList.toggle('open', open); $('#scrim').classList.toggle('show', open); };
    $('#menuBtn').onclick = () => toggle(true);
    $('#scrim').onclick = () => toggle(false);
    $('#logoutBtn').onclick = async () => { if (await Modal.confirm('Sign out of the admin panel?', { okText: 'Sign out' })) Auth.logout('admin'); };
    return $('#content');
  },
  loading(el) { el.innerHTML = '<div class="page-loading"><div class="spinner" aria-label="Loading"></div></div>'; },
  fail(el, e, retry) {
    if (e && e.code === 'AUTH') return;
    el.innerHTML = `<div class="card empty"><strong>We couldn't load this page</strong>${esc(errMsg(e))}<br><button class="btn" id="retryBtn">Try again</button></div>`;
    $('#retryBtn').onclick = retry;
  },
  async lookups() {
    const [c, d] = await Promise.all([API.admin('listCompanies'), API.admin('listDrivers')]);
    return { companies: c.companies, drivers: d.drivers };
  },
  companyOptions(companies, selected = '', all = 'All companies') {
    return `<option value="">${all}</option>` + companies.map(c => `<option value="${esc(c.companyId)}" ${c.companyId === selected ? 'selected' : ''}>${esc(c.companyName)}</option>`).join('');
  },
  driverOptions(drivers, selected = '', all = 'All drivers') {
    return `<option value="">${all}</option>` + drivers.map(d => `<option value="${esc(d.driverId)}" ${d.driverId === selected ? 'selected' : ''}>${esc(d.fullName || d.username)}</option>`).join('');
  },
  pager(total, page, size) {
    const pages = Math.max(1, Math.ceil(total / size));
    const from = total ? (page - 1) * size + 1 : 0, to = Math.min(total, page * size);
    return `<div class="pager"><span>Showing ${from}–${to} of ${total}</span><div class="btns">
      <button class="btn btn-secondary btn-sm" data-pg="prev" ${page <= 1 ? 'disabled' : ''}>Previous</button><span>Page ${page} of ${pages}</span>
      <button class="btn btn-secondary btn-sm" data-pg="next" ${page >= pages ? 'disabled' : ''}>Next</button></div></div>`;
  }
};

/* ---------- Login (admin/index.html) ---------- */
const AdminLogin = {
  init() {
    if (Auth.has('admin')) { location.replace('dashboard.html'); return; }
    const flash = Auth.flash(); if (flash) $('#loginAlert').innerHTML = `<div class="alert alert-info">${esc(flash)}</div>`;
    $('#brand').innerHTML = brandHtml();
    $('#loginForm').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, btn = $('button[type=submit]', f);
      if (!Form.validate(f, { username: [Form.required('Username')], password: [Form.required('Password')] })) return;
      setBusy(btn, true, 'Signing in…');
      try {
        const r = await API.post('adminLogin', Form.values(f));
        Auth.login('admin', r.token); location.replace('dashboard.html');
      } catch (err) { $('#loginAlert').innerHTML = `<div class="alert alert-error">${esc(errMsg(err))}</div>`; setBusy(btn, false); }
    });
  }
};

/* ---------- Dashboard ---------- */
const Dashboard = {
  charts: [],
  async init() {
    const el = Admin.init('dashboard', 'Dashboard'); if (!el) return;
    this.load(el);
  },
  async load(el) {
    Admin.loading(el);
    try {
      const [dash, comp, drv, pas] = await Promise.all([API.admin('dashboard'), API.admin('listCompanies'), API.admin('listDrivers'), API.admin('listPassengers')]);
      this.render(el, dash.stats, comp.companies, drv.drivers, Data.passengers(pas.passengers));
    } catch (e) { Admin.fail(el, e, () => this.load(el)); }
  },
  render(el, s, companies, drivers, rows) {
    const cmap = Data.map(companies, 'companyId', 'companyName');
    const vehicles = new Set(drivers.filter(d => d.status === 'Active' && d.vehicleNumber).map(d => String(d.vehicleNumber).toUpperCase().replace(/\s/g, ''))).size;
    const cards = [['Total Companies', s.totalCompanies, 'building'], ['Total Drivers', s.totalDrivers, 'car'], ['Total Vehicles', vehicles, 'car'],
      ['Total Passengers', s.totalPassengers, 'users'], ["Today's Registrations", s.todayRegistrations, 'list'], ['Monthly Registrations', s.monthRegistrations, 'chart']];
    el.innerHTML = `<div class="stat-grid">${cards.map(([l, v, i]) => `<div class="card stat"><div class="si">${Icon(i, 22)}</div><div><b class="mono">${v}</b><span>${l}</span></div></div>`).join('')}</div>
      <div class="chart-grid">
        <div class="card wide"><div class="card-head"><h2>Registrations, last 14 days</h2></div><div class="chart-box"><canvas id="chDate"></canvas></div></div>
        <div class="card"><div class="card-head"><h2>Passengers by company</h2></div><div class="chart-box"><canvas id="chCompany"></canvas></div></div>
        <div class="card"><div class="card-head"><h2>Passengers by driver</h2></div><div class="chart-box"><canvas id="chDriver"></canvas></div></div>
      </div>
      <div class="card"><div class="card-head"><h2>Recent activity</h2><a href="passengers.html" class="btn btn-secondary btn-sm">View all passengers</a></div>
      <div id="recent"></div></div>`;
    this.charts.forEach(c => c.destroy()); this.charts = [];
    const days = Array.from({ length: 14 }, (_, i) => daysAgo(13 - i));
    const byDate = Data.count(rows, r => r.registrationDate);
    this.chart('chDate', 'line', days.map(d => d.slice(5)), days.map(d => byDate.get(d) || 0));
    const top = m => Array.from(m.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const tc = top(Data.count(rows, r => cmap[r.companyId] || r.companyId)), td = top(Data.count(rows, r => r.driverName));
    this.chart('chCompany', 'bar', tc.map(x => x[0]), tc.map(x => x[1]));
    this.chart('chDriver', 'bar', td.map(x => x[0]), td.map(x => x[1]));
    const recent = rows.slice(0, 8);
    $('#recent').innerHTML = recent.length ? `<div class="table-wrap"><table class="data"><thead><tr><th>Passenger</th><th>Company</th><th>Driver</th><th>Vehicle</th><th>When</th><th>Status</th></tr></thead><tbody>${recent.map(p => `<tr>
      <td><div class="cell-main">${esc(p.passengerName)}</div><div class="cell-sub">${esc(p.contactNumber)}</div></td><td>${esc(cmap[p.companyId] || p.companyId)}</td><td>${esc(p.driverName)}</td>
      <td>${esc(p.vehicleNumber)}</td><td class="nowrap">${esc(Fmt.pretty(p.registrationDate))}<div class="cell-sub">${esc(Fmt.clock(p.registrationTime))}</div></td><td>${Data.verifyBadge(p.verificationStatus)}</td></tr>`).join('')}</tbody></table></div>`
      : `<div class="empty"><strong>No registrations yet</strong>Passengers will appear here once they scan a driver's QR code.</div>`;
  },
  chart(id, type, labels, data) {
    if (!window.Chart) { $('#' + id).parentElement.innerHTML = '<div class="empty">Charts could not load. Check your internet connection.</div>'; return; }
    if (!labels.length) { $('#' + id).parentElement.innerHTML = '<div class="empty">No data yet</div>'; return; }
    Chart.defaults.font.family = "Inter, system-ui, sans-serif"; Chart.defaults.color = '#718096';
    const c = new Chart($('#' + id), {
      type, data: { labels, datasets: [{ data, label: 'Passengers', backgroundColor: type === 'bar' ? '#2477E8' : 'rgba(36,119,232,.12)', borderColor: '#2477E8', borderWidth: 2, borderRadius: 6, tension: .3, fill: type === 'line', pointRadius: 3 }] },
      options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#E5EAF2' } }, x: { grid: { display: false } } } }
    });
    this.charts.push(c);
  }
};
if (document.body.dataset.page === 'dashboard') Dashboard.init();
if (document.body.dataset.page === 'login') AdminLogin.init();

/* ---------- Settings ---------- */
const Settings = {
  init() {
    const el = Admin.init('settings', 'Settings'); if (!el) return;
    const host = API.configured() ? CONFIG.API_URL.replace(/^(https:\/\/script\.google\.com\/macros\/s\/)(.{6}).*(.{4})$/, '$1$2…$3') : 'Not set';
    el.innerHTML = `<div class="card" style="max-width:720px;margin-bottom:16px"><div class="card-head"><h2>Backend connection</h2><span id="hs"></span></div>
      <dl class="dl"><dt>Apps Script URL</dt><dd class="small" style="word-break:break-all">${esc(host)}</dd><dt>Spreadsheet</dt><dd><a target="_blank" rel="noopener" href="https://docs.google.com/spreadsheets/d/1A2qT5QZoUck3-V-Mv4pfbDcUyTCNuThxIQYP4sMAOaY/edit">Open Google Sheet</a></dd>
      <dt>Customer QR links</dt><dd class="small" style="word-break:break-all">${esc(QRKit.customerUrl('TOKEN', 'ASSIGNMENT').replace('TOKEN', '…').replace('ASSIGNMENT', '…'))}</dd></dl>
      <div style="margin-top:16px"><button class="btn btn-secondary" id="test">Test connection</button></div></div>
      <div class="card" style="max-width:720px"><div class="card-head"><h2>Account</h2></div><p class="muted" style="margin-bottom:14px">The admin username and password are kept in the Apps Script project properties, not in this app. Change them there, then sign in again.</p>
      <button class="btn btn-secondary" id="out">${Icon('logout', 15)} Sign out</button></div>`;
    const test = async () => {
      const b = $('#test'); setBusy(b, true, 'Testing…');
      try { const r = await API.get('health'); $('#hs').innerHTML = '<span class="badge b-green">Connected</span>'; Toast.success(r.message || 'Connected.'); }
      catch (e) { $('#hs').innerHTML = '<span class="badge b-red">Not connected</span>'; Toast.error(errMsg(e)); }
      setBusy(b, false);
    };
    $('#test').onclick = test; $('#out').onclick = () => Auth.logout('admin'); test();
  }
};
if (document.body.dataset.page === 'settings') Settings.init();
