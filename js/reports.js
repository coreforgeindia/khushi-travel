/* Khushi Travel – reports */
const Reports = {
  types: [['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['yearly', 'Yearly'], ['company', 'Company-wise'], ['driver', 'Driver-wise'], ['vehicle', 'Vehicle-wise'], ['custom', 'Custom range']],
  type: 'daily', chart: null, data: null,
  range(t) {
    const d = new Date(), y = d.getFullYear(), m = pad(d.getMonth() + 1);
    return { daily: [today(), today()], weekly: [daysAgo(6), today()], monthly: [`${y}-${m}-01`, today()], yearly: [`${y}-01-01`, today()] }[t] || [`${y}-${m}-01`, today()];
  },
  async init() {
    const el = Admin.init('reports', 'Reports'); if (!el) return; this.el = el; Admin.loading(el);
    try {
      const { companies, drivers } = await Admin.lookups(); this.cmap = Data.map(companies, 'companyId', 'companyName');
      el.innerHTML = `<div class="report-tabs" id="tabs">${this.types.map(([k, l]) => `<button data-t="${k}" class="${k === this.type ? 'on' : ''}">${l}</button>`).join('')}</div>
        <div class="card" style="margin-bottom:16px"><form id="rf"><div class="toolbar" style="margin:0"><div class="field"><label>From date</label><input type="date" name="fromDate"></div><div class="field"><label>To date</label><input type="date" name="toDate"></div>
        <div class="field"><label>Company</label><select name="companyId">${Admin.companyOptions(companies)}</select></div><div class="actions"><button class="btn" type="submit">Generate report</button></div></div></form></div>
        <div id="out"></div>`;
      const setDates = () => { const [a, b] = this.range(this.type); const f = $('#rf'); f.elements.fromDate.value = a; f.elements.toDate.value = b; };
      setDates();
      $('#tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; this.type = b.dataset.t; $$('#tabs button').forEach(x => x.classList.toggle('on', x === b)); setDates(); this.run(); };
      $('#rf').onsubmit = e => { e.preventDefault(); this.run(); };
      this.run();
    } catch (e) { Admin.fail(el, e, () => this.init()); }
  },
  groupKey() {
    return { yearly: r => r.registrationDate.slice(0, 7), company: r => this.cmap[r.companyId] || r.companyId, driver: r => r.driverName, vehicle: r => r.vehicleNumber }[this.type] || (r => r.registrationDate);
  },
  groupLabel() { return { yearly: 'Month', company: 'Company', driver: 'Driver', vehicle: 'Vehicle' }[this.type] || 'Date'; },
  async run() {
    const f = $('#rf'), v = Form.values(f), out = $('#out');
    if (v.fromDate && v.toDate && v.fromDate > v.toDate) { Toast.error('The start date must be on or before the end date.'); return; }
    Object.keys(v).forEach(k => { if (!v[k]) delete v[k]; });
    out.innerHTML = '<div class="page-loading"><div class="spinner"></div></div>';
    try {
      const rows = Data.passengers((await API.admin('listPassengers', v)).passengers).sort((a, b) => (a.registrationDate + a.registrationTime).localeCompare(b.registrationDate + b.registrationTime));
      const g = new Map(); rows.forEach(r => { const k = this.groupKey()(r) || '—'; const o = g.get(k) || { k, n: 0, ok: 0, pend: 0 }; o.n++; r.verificationStatus === 'Verified' ? o.ok++ : o.pend++; g.set(k, o); });
      this.data = { rows, groups: Array.from(g.values()), v, title: `${this.types.find(t => t[0] === this.type)[1]} report` };
      this.draw();
    } catch (e) { if (e.code !== 'AUTH') out.innerHTML = `<div class="card empty"><strong>Couldn't build the report</strong>${esc(errMsg(e))}</div>`; }
  },
  draw() {
    const { rows, groups, v, title } = this.data, out = $('#out'), range = `${v.fromDate ? Fmt.pretty(v.fromDate) : 'Start'} to ${v.toDate ? Fmt.pretty(v.toDate) : 'today'}`;
    if (!rows.length) { out.innerHTML = '<div class="card empty"><strong>No registrations in this period</strong>Pick a wider date range or another company.</div>'; return; }
    const gl = this.groupLabel();
    out.innerHTML = `<div class="print-title"><h1>Khushi Travel – ${esc(title)}</h1><p>${esc(range)}${v.companyId ? ' · ' + esc(this.cmap[v.companyId] || '') : ''} · Generated ${esc(today())}</p></div>
      <div class="card" style="margin-bottom:16px"><div class="card-head"><div><h2>${esc(title)}</h2><span class="muted small">${esc(range)} · ${rows.length} registration${rows.length === 1 ? '' : 's'}</span></div>
        <div class="no-print" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-secondary btn-sm" id="xc">${Icon('download', 15)} CSV</button><button class="btn btn-secondary btn-sm" id="xx">${Icon('download', 15)} Excel</button><button class="btn btn-secondary btn-sm" id="xp">${Icon('print', 15)} Print</button></div></div>
        <div class="chart-box no-print" style="height:240px;margin-bottom:16px"><canvas id="rc"></canvas></div>
        <div class="table-wrap"><table class="data"><thead><tr><th>${gl}</th><th class="right">Registrations</th><th class="right">Verified</th><th class="right">Needs verification</th></tr></thead><tbody>
        ${groups.map(x => `<tr><td class="cell-main">${esc(x.k)}</td><td class="right mono">${x.n}</td><td class="right mono">${x.ok}</td><td class="right mono">${x.pend}</td></tr>`).join('')}
        <tr><td class="cell-main">Total</td><td class="right mono"><b>${rows.length}</b></td><td class="right mono"><b>${groups.reduce((s, x) => s + x.ok, 0)}</b></td><td class="right mono"><b>${groups.reduce((s, x) => s + x.pend, 0)}</b></td></tr></tbody></table></div></div>
      <div class="card"><div class="card-head"><h2>Records</h2></div><div class="table-wrap"><table class="data"><thead><tr><th>Passenger</th><th>Contact</th><th>Company</th><th>Driver</th><th>Vehicle</th><th>Date</th><th>Time</th><th>Status</th></tr></thead><tbody>
        ${rows.slice(0, 300).map(p => `<tr><td>${esc(p.passengerName)}</td><td>${esc(p.contactNumber)}</td><td>${esc(this.cmap[p.companyId] || p.companyId)}</td><td>${esc(p.driverName)}</td><td>${esc(p.vehicleNumber)}</td><td class="nowrap">${esc(p.registrationDate)}</td><td>${esc(Fmt.clock(p.registrationTime))}</td><td>${esc(p.verificationStatus)}</td></tr>`).join('')}</tbody></table></div>
        ${rows.length > 300 ? `<p class="hint no-print" style="margin-top:10px">Showing 300 of ${rows.length}. Exports include every record.</p>` : ''}</div>`;
    if (this.chart) this.chart.destroy();
    if (window.Chart) this.chart = new Chart($('#rc'), { type: 'bar', data: { labels: groups.map(x => x.k), datasets: [{ data: groups.map(x => x.n), backgroundColor: '#2477E8', borderRadius: 6 }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, x: { grid: { display: false } } } } });
    const name = `khushi-travel-${this.type}-report-${today()}`, cols = Data.passengerCols(this.cmap), sum = [{ key: 'k', label: gl }, { key: 'n', label: 'Registrations' }, { key: 'ok', label: 'Verified' }, { key: 'pend', label: 'Needs verification' }];
    $('#xc').onclick = () => Export.csv(rows, cols, name);
    $('#xx').onclick = () => { try { Export.xlsx([{ name: 'Summary', rows: groups, cols: sum }, { name: 'Records', rows, cols }], name); } catch (e) { Toast.error(errMsg(e)); } };
    $('#xp').onclick = () => window.print();
  }
};
if (document.body.dataset.page === 'reports') Reports.init();
