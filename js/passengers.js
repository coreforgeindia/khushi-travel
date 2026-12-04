/* Khushi Travel – passenger database */
const Passengers = {
  s: { rows: [], sort: { key: 'createdAt', dir: 'desc' }, page: 1, size: 15, sel: new Set(), name: '', contact: '' },
  async init() {
    const el = Admin.init('passengers', 'Passengers'); if (!el) return;
    this.el = el; Admin.loading(el);
    try {
      const { companies, drivers } = await Admin.lookups(); this.companies = companies; this.drivers = drivers;
      this.cmap = Data.map(companies, 'companyId', 'companyName');
      el.innerHTML = `<div class="card" style="margin-bottom:16px"><form id="flt"><div class="toolbar" style="margin:0">
        <div class="field"><label>Company</label><select name="companyId">${Admin.companyOptions(companies)}</select></div>
        <div class="field"><label>Driver</label><select name="driverId">${Admin.driverOptions(drivers)}</select></div>
        <div class="field"><label>Vehicle number</label><input type="text" name="vehicleNumber" placeholder="e.g. KA01"></div>
        <div class="field"><label>From date</label><input type="date" name="fromDate"></div>
        <div class="field"><label>To date</label><input type="date" name="toDate"></div>
        <div class="field"><label>Passenger name</label><input type="search" id="fName" placeholder="Search name"></div>
        <div class="field"><label>Contact number</label><input type="search" id="fPhone" placeholder="Search number"></div>
        <div class="actions"><button class="btn" type="submit">Apply filters</button><button class="btn btn-secondary" type="button" id="clr">Clear</button></div></div></form></div>
        <div class="toolbar"><div class="muted" id="count" style="flex:1"></div><div class="actions"><select id="fmt" style="width:auto" aria-label="Export format"><option value="csv">CSV</option><option value="xlsx">Excel (.xlsx)</option></select>
          <button class="btn btn-secondary" id="expSel">${Icon('download', 15)} Export selected</button><button class="btn btn-secondary" id="expAll">${Icon('download', 15)} Export filtered</button></div></div>
        <div id="tbl"></div>`;
      const flt = $('#flt');
      flt.onsubmit = e => { e.preventDefault(); this.fetch(); };
      $('#clr').onclick = () => { flt.reset(); $('#fName').value = ''; $('#fPhone').value = ''; this.s.name = this.s.contact = ''; this.fetch(); };
      $('#fName').oninput = debounce(e => { this.s.name = e.target.value.trim().toLowerCase(); this.s.page = 1; this.draw(); }, 150);
      $('#fPhone').oninput = debounce(e => { this.s.contact = e.target.value.trim().toLowerCase(); this.s.page = 1; this.draw(); }, 150);
      $('#expSel').onclick = () => this.export(true); $('#expAll').onclick = () => this.export(false);
      this.fetch();
    } catch (e) { Admin.fail(el, e, () => this.init()); }
  },
  async fetch() {
    const t = $('#tbl'); t.innerHTML = '<div class="page-loading"><div class="spinner"></div></div>';
    const v = Form.values($('#flt')); Object.keys(v).forEach(k => { if (!v[k]) delete v[k]; });
    try {
      this.s.rows = Data.passengers((await API.admin('listPassengers', v)).passengers); this.s.sel.clear(); this.s.page = 1; this.draw();
    } catch (e) { if (e.code !== 'AUTH') t.innerHTML = `<div class="card empty"><strong>Couldn't load passengers</strong>${esc(errMsg(e))}<br><button class="btn" id="rt">Try again</button></div>`; const rt = $('#rt'); if (rt) rt.onclick = () => this.fetch(); }
  },
  filtered() {
    const { rows, name, contact, sort } = this.s;
    const out = rows.filter(r => (!name || r.passengerName.toLowerCase().includes(name)) && (!contact || r.contactNumber.toLowerCase().includes(contact)));
    const val = r => sort.key === 'company' ? (this.cmap[r.companyId] || '') : String(r[sort.key] ?? '');
    out.sort((a, b) => val(a).localeCompare(val(b), undefined, { numeric: true }) * (sort.dir === 'asc' ? 1 : -1));
    return out;
  },
  draw() {
    const all = this.filtered(), { page, size } = this.s, slice = all.slice((page - 1) * size, page * size);
    $('#count').textContent = `${all.length} passenger${all.length === 1 ? '' : 's'} found` + (this.s.sel.size ? ` · ${this.s.sel.size} selected` : '');
    $('#expSel').disabled = !this.s.sel.size; $('#expAll').disabled = !all.length;
    const th = (k, l) => `<th class="sortable" data-sort="${k}">${l}${this.s.sort.key === k ? (this.s.sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}</th>`;
    $('#tbl').innerHTML = all.length ? `<div class="table-wrap"><table class="data"><thead><tr><th><input type="checkbox" id="all" aria-label="Select page" ${slice.every(r => this.s.sel.has(r.passengerId)) ? 'checked' : ''}></th>
      ${th('passengerId', 'ID')}${th('passengerName', 'Passenger')}${th('contactNumber', 'Contact')}${th('company', 'Company')}${th('driverName', 'Driver')}${th('vehicleNumber', 'Vehicle')}${th('registrationDate', 'Travel date')}${th('registrationTime', 'Time')}${th('verificationStatus', 'Status')}<th></th></tr></thead>
      <tbody>${slice.map(p => `<tr><td><input type="checkbox" data-sel="${esc(p.passengerId)}" ${this.s.sel.has(p.passengerId) ? 'checked' : ''} aria-label="Select ${esc(p.passengerName)}"></td>
      <td class="small mono">${esc(p.passengerId)}</td><td class="cell-main">${esc(p.passengerName)}</td><td>${esc(p.contactNumber)}</td><td>${esc(this.cmap[p.companyId] || p.companyId)}</td><td>${esc(p.driverName)}</td><td>${esc(p.vehicleNumber)}</td>
      <td class="nowrap">${esc(Fmt.pretty(p.registrationDate))}</td><td>${esc(Fmt.clock(p.registrationTime))}</td><td>${Data.verifyBadge(p.verificationStatus)}</td>
      <td><div class="row-actions"><button class="icon-btn" title="View details" data-v="${esc(p.passengerId)}">${Icon('eye')}</button><button class="icon-btn" title="Edit" data-e="${esc(p.passengerId)}">${Icon('edit')}</button><button class="icon-btn danger" title="Delete" data-d="${esc(p.passengerId)}">${Icon('trash')}</button></div></td></tr>`).join('')}</tbody></table></div>${Admin.pager(all.length, page, size)}`
      : `<div class="card empty"><strong>No passengers found</strong>${this.s.rows.length ? 'Try changing or clearing the filters.' : 'No one has registered yet.'}</div>`;
    const get = id => this.s.rows.find(r => r.passengerId === id);
    $$('[data-sort]').forEach(h => h.onclick = () => { const k = h.dataset.sort, s = this.s.sort; s.dir = s.key === k && s.dir === 'asc' ? 'desc' : 'asc'; s.key = k; this.draw(); });
    $$('[data-sel]').forEach(c => c.onchange = () => { c.checked ? this.s.sel.add(c.dataset.sel) : this.s.sel.delete(c.dataset.sel); this.draw(); });
    const allBox = $('#all'); if (allBox) allBox.onchange = () => { slice.forEach(r => allBox.checked ? this.s.sel.add(r.passengerId) : this.s.sel.delete(r.passengerId)); this.draw(); };
    $$('[data-v]').forEach(b => b.onclick = () => this.view(get(b.dataset.v)));
    $$('[data-e]').forEach(b => b.onclick = () => this.edit(get(b.dataset.e)));
    $$('[data-d]').forEach(b => b.onclick = () => this.del(get(b.dataset.d)));
    $$('[data-pg]').forEach(b => b.onclick = () => { this.s.page += b.dataset.pg === 'next' ? 1 : -1; this.draw(); });
  },
  export(selectedOnly) {
    const rows = selectedOnly ? this.filtered().filter(r => this.s.sel.has(r.passengerId)) : this.filtered();
    if (!rows.length) { Toast.error('There are no records to export.'); return; }
    const cols = Data.passengerCols(this.cmap), name = `passengers-${today()}`;
    try { $('#fmt').value === 'xlsx' ? Export.xlsx([{ name: 'Passengers', rows, cols }], name) : Export.csv(rows, cols, name); Toast.success(`Exported ${rows.length} record${rows.length === 1 ? '' : 's'}.`); }
    catch (e) { Toast.error(errMsg(e)); }
  },
  view(p) {
    const rows = [['Passenger ID', p.passengerId], ['Name', p.passengerName], ['Contact', p.contactNumber], ['Company', this.cmap[p.companyId] || p.companyId], ['Driver', p.driverName], ['Driver ID', p.driverId], ['Vehicle', p.vehicleNumber], ['Employee ID', p.employeeId], ['Department', p.department], ['Travel purpose', p.travelPurpose], ['Notes', p.notes], ['Travel date', Fmt.pretty(p.registrationDate)], ['Registration time', Fmt.time(p.registrationTime)], ['Verification', p.verificationStatus]];
    Modal.open({ title: 'Passenger details', html: `<dl class="dl">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v) || '—'}</dd>`).join('')}</dl>`, footer: '<button class="btn" data-close>Close</button>' });
  },
  edit(p) {
    const m = Modal.open({
      title: 'Edit passenger', wide: true, html: `<form id="f" novalidate><div class="form-grid">
        <div class="field"><label>Full name</label><input type="text" name="passengerName" value="${esc(p.passengerName)}"></div>
        <div class="field"><label>Contact number</label><input type="tel" name="contactNumber" value="${esc(p.contactNumber)}"></div>
        <div class="field"><label>Employee ID</label><input type="text" name="employeeId" value="${esc(p.employeeId)}"></div>
        <div class="field"><label>Department</label><input type="text" name="department" value="${esc(p.department)}"></div>
        <div class="field"><label>Vehicle number</label><input type="text" name="vehicleNumber" value="${esc(p.vehicleNumber)}" style="text-transform:uppercase"></div>
        <div class="field"><label>Verification status</label><select name="verificationStatus">${['Verified', 'Needs admin verification'].map(o => `<option ${p.verificationStatus === o ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
        <div class="field full"><label>Travel purpose</label><input type="text" name="travelPurpose" value="${esc(p.travelPurpose)}"></div>
        <div class="field full"><label>Notes</label><textarea name="notes">${esc(p.notes)}</textarea></div></div></form>`,
      footer: '<button class="btn btn-secondary" data-close>Cancel</button><button class="btn" id="save">Save changes</button>'
    });
    $('#save', m.el).onclick = async e => {
      const f = $('#f', m.el); if (!Form.validate(f, { passengerName: [Form.required('Name')], contactNumber: [Form.required('Contact number'), Form.phone] })) return;
      const v = Form.values(f); v.vehicleNumber = (v.vehicleNumber || '').toUpperCase(); setBusy(e.currentTarget, true, 'Saving…');
      try {
        const r = await API.admin('updatePassenger', Object.assign({ passengerId: p.passengerId }, v));
        Object.assign(p, Data.passengers([r.passenger])[0]); m.close(); Toast.success('Passenger updated.'); this.draw();
      } catch (err) { Toast.error(errMsg(err)); setBusy(e.currentTarget, false); }
    };
  },
  async del(p) {
    if (!await Modal.confirm(`Delete the record for ${p.passengerName}? This permanently removes it from the sheet.`, { title: 'Delete passenger', okText: 'Delete', danger: true })) return;
    try { await API.admin('deletePassenger', { passengerId: p.passengerId }); this.s.rows = this.s.rows.filter(r => r !== p); this.s.sel.delete(p.passengerId); Toast.success('Passenger deleted.'); this.draw(); }
    catch (e) { Toast.error(errMsg(e)); }
  }
};
if (document.body.dataset.page === 'passengers') Passengers.init();
