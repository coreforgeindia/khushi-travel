/* Khushi Travel – company management */
const Companies = {
  async init() {
    const el = Admin.init('companies', 'Companies'); if (!el) return;
    this.el = el; this.id = new URLSearchParams(location.search).get('id');
    this.id ? this.profile() : this.list();
  },
  fields(c = {}) {
    return `<div class="form-grid">
      <div class="field full"><label>Company name</label><input type="text" name="companyName" value="${esc(c.companyName)}" maxlength="120"></div>
      ${c.companyId ? `<div class="field"><label>Company ID</label><input type="text" value="${esc(c.companyId)}" readonly></div>` : ''}
      <div class="field"><label>Contact person <span class="opt">(optional)</span></label><input type="text" name="contactPerson" value="${esc(c.contactPerson)}"></div>
      <div class="field"><label>Contact number <span class="opt">(optional)</span></label><input type="tel" name="contactNumber" value="${esc(c.contactNumber)}"></div>
      <div class="field"><label>Email <span class="opt">(optional)</span></label><input type="email" name="email" value="${esc(c.email)}"></div>
      <div class="field"><label>GST number <span class="opt">(optional)</span></label><input type="text" name="gstNumber" value="${esc(c.gstNumber)}" maxlength="15" style="text-transform:uppercase"></div>
      <div class="field full"><label>Address <span class="opt">(optional)</span></label><textarea name="address">${esc(c.address)}</textarea></div>
      <div class="field full"><label>Notes <span class="opt">(optional)</span></label><textarea name="notes">${esc(c.notes)}</textarea></div></div>`;
  },
  rules: {
    companyName: [Form.required('Company name')], contactNumber: [Form.phone], email: [Form.email],
    gstNumber: [v => (!v || /^[0-9A-Za-z]{15}$/.test(v)) ? '' : 'A GST number has 15 letters and digits.']
  },
  form(company, onDone) {
    const edit = !!company;
    const m = Modal.open({
      title: edit ? 'Edit company' : 'Add company', html: `<form id="coForm" novalidate>${this.fields(company || {})}</form>`,
      footer: `<button class="btn btn-secondary" data-close>Cancel</button><button class="btn" id="coSave">${edit ? 'Save changes' : 'Add company'}</button>`
    });
    $('#coSave', m.el).onclick = async e => {
      const f = $('#coForm', m.el); if (!Form.validate(f, this.rules)) return;
      const payload = Form.values(f); payload.gstNumber = (payload.gstNumber || '').toUpperCase();
      if (edit) payload.companyId = company.companyId;
      setBusy(e.currentTarget, true, 'Saving…');
      try { await API.admin(edit ? 'updateCompany' : 'createCompany', payload); m.close(); Toast.success(edit ? 'Company updated.' : 'Company added.'); onDone(); }
      catch (err) { Toast.error(errMsg(err)); setBusy(e.currentTarget, false); }
    };
  },
  async toggle(c, onDone) {
    const next = c.status === 'Active' ? 'Inactive' : 'Active';
    if (!await Modal.confirm(next === 'Inactive' ? `Deactivate ${c.companyName}? Its drivers stay assigned, but you can reactivate the company at any time.` : `Reactivate ${c.companyName}?`, { okText: next === 'Inactive' ? 'Deactivate' : 'Reactivate', danger: next === 'Inactive' })) return;
    try { await API.admin('setCompanyStatus', { companyId: c.companyId, status: next }); Toast.success(`Company ${next === 'Active' ? 'reactivated' : 'deactivated'}.`); onDone(); }
    catch (e) { Toast.error(errMsg(e)); }
  },
  async list() {
    Admin.loading(this.el);
    try {
      const { companies, drivers } = await Admin.lookups();
      const count = {}; drivers.forEach(d => (d.assignments || []).forEach(a => { count[a.companyId] = (count[a.companyId] || 0) + 1; }));
      let q = '', st = '';
      this.el.innerHTML = `<div class="toolbar"><div class="field grow"><label for="q">Search</label><input id="q" type="search" placeholder="Company, contact person or ID"></div>
        <div class="field"><label for="st">Status</label><select id="st"><option value="">All</option><option>Active</option><option>Inactive</option></select></div>
        <div class="actions"><button class="btn" id="add">${Icon('plus')} Add company</button></div></div><div id="tbl"></div>`;
      const draw = () => {
        const rows = companies.filter(c => (!st || c.status === st) && (!q || [c.companyName, c.contactPerson, c.companyId, c.email].some(v => String(v).toLowerCase().includes(q))));
        $('#tbl').innerHTML = rows.length ? `<div class="table-wrap"><table class="data"><thead><tr><th>Company</th><th>Contact</th><th>Drivers</th><th>Status</th><th></th></tr></thead><tbody>${rows.map(c => `<tr>
          <td><a class="cell-main" href="companies.html?id=${encodeURIComponent(c.companyId)}">${esc(c.companyName)}</a><div class="cell-sub">${esc(c.companyId)}</div></td>
          <td>${esc(c.contactPerson) || '<span class="muted">—</span>'}<div class="cell-sub">${esc(c.contactNumber)} ${esc(c.email)}</div></td>
          <td class="mono">${count[c.companyId] || 0}</td><td><span class="badge ${c.status === 'Active' ? 'b-green' : 'b-grey'}">${esc(c.status)}</span></td>
          <td><div class="row-actions"><a class="icon-btn" title="View profile" href="companies.html?id=${encodeURIComponent(c.companyId)}">${Icon('eye')}</a>
            <button class="icon-btn" title="Edit" data-edit="${esc(c.companyId)}">${Icon('edit')}</button>
            <button class="btn btn-secondary btn-sm" data-tog="${esc(c.companyId)}">${c.status === 'Active' ? 'Deactivate' : 'Activate'}</button></div></td></tr>`).join('')}</tbody></table></div>`
          : `<div class="card empty"><strong>${companies.length ? 'No companies match your search' : 'No companies yet'}</strong>${companies.length ? 'Try a different search or status.' : 'Add your first corporate client to start assigning drivers.'}${companies.length ? '' : '<br><button class="btn" id="add2">Add company</button>'}</div>`;
        $$('[data-edit]').forEach(b => b.onclick = () => this.form(companies.find(c => c.companyId === b.dataset.edit), () => this.list()));
        $$('[data-tog]').forEach(b => b.onclick = () => this.toggle(companies.find(c => c.companyId === b.dataset.tog), () => this.list()));
        const a2 = $('#add2'); if (a2) a2.onclick = () => this.form(null, () => this.list());
      };
      $('#q').oninput = debounce(e => { q = e.target.value.trim().toLowerCase(); draw(); }, 150);
      $('#st').onchange = e => { st = e.target.value; draw(); };
      $('#add').onclick = () => this.form(null, () => this.list());
      draw();
    } catch (e) { Admin.fail(this.el, e, () => this.list()); }
  },
  async profile() {
    Admin.loading(this.el);
    try {
      const [{ companies, drivers }, pr] = await Promise.all([Admin.lookups(), API.admin('listPassengers', { companyId: this.id })]);
      const c = companies.find(x => x.companyId === this.id);
      if (!c) { this.el.innerHTML = `<a class="back-link" href="companies.html">${Icon('back')} All companies</a><div class="card empty"><strong>Company not found</strong>It may have been removed from the sheet.</div>`; return; }
      const rows = Data.sortRecent(Data.passengers(pr.passengers)), assigned = drivers.filter(d => (d.assignments || []).some(a => a.companyId === c.companyId));
      const todayN = rows.filter(r => r.registrationDate === today()).length;
      this.el.innerHTML = `<a class="back-link" href="companies.html">${Icon('back')} All companies</a>
        <div class="card" style="margin-bottom:16px"><div class="card-head"><div><h2>${esc(c.companyName)}</h2><span class="muted small">${esc(c.companyId)}</span></div>
          <div><span class="badge ${c.status === 'Active' ? 'b-green' : 'b-grey'}">${esc(c.status)}</span> <button class="btn btn-secondary btn-sm" id="ed">${Icon('edit', 15)} Edit</button></div></div>
          <dl class="dl"><dt>Contact person</dt><dd>${esc(c.contactPerson) || '—'}</dd><dt>Contact number</dt><dd>${esc(c.contactNumber) || '—'}</dd><dt>Email</dt><dd>${esc(c.email) || '—'}</dd>
          <dt>GST number</dt><dd>${esc(c.gstNumber) || '—'}</dd><dt>Address</dt><dd>${esc(c.address) || '—'}</dd><dt>Notes</dt><dd>${esc(c.notes) || '—'}</dd></dl></div>
        <div class="stat-grid"><div class="card stat"><div class="si">${Icon('car', 22)}</div><div><b>${assigned.length}</b><span>Assigned drivers</span></div></div>
          <div class="card stat"><div class="si">${Icon('users', 22)}</div><div><b>${rows.length}</b><span>Total passengers</span></div></div>
          <div class="card stat"><div class="si">${Icon('list', 22)}</div><div><b>${todayN}</b><span>Registered today</span></div></div></div>
        <div class="card" style="margin-bottom:16px"><div class="card-head"><h2>Assigned drivers</h2></div>${assigned.length ? `<div class="table-wrap"><table class="data"><thead><tr><th>Driver</th><th>Vehicle</th><th>Contact</th><th>Status</th></tr></thead><tbody>${assigned.map(d => `<tr><td class="cell-main">${esc(d.fullName || d.username)}<div class="cell-sub">${esc(d.driverId)}</div></td><td>${esc(d.vehicleNumber) || '—'}</td><td>${esc(d.contactNumber) || '—'}</td><td><span class="badge ${d.status === 'Active' ? 'b-green' : 'b-grey'}">${esc(d.status)}</span></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No drivers are assigned to this company yet.<br>Assign them from the Drivers page.</div>'}</div>
        <div class="card"><div class="card-head"><h2>Registration history</h2>${rows.length ? '<button class="btn btn-secondary btn-sm" id="exp">' + Icon('download', 15) + ' Export CSV</button>' : ''}</div>
          ${rows.length ? `<div class="table-wrap"><table class="data"><thead><tr><th>Passenger</th><th>Driver</th><th>Vehicle</th><th>Date</th><th>Status</th></tr></thead><tbody>${rows.slice(0, 100).map(p => `<tr><td><div class="cell-main">${esc(p.passengerName)}</div><div class="cell-sub">${esc(p.contactNumber)}</div></td><td>${esc(p.driverName)}</td><td>${esc(p.vehicleNumber)}</td><td class="nowrap">${esc(Fmt.pretty(p.registrationDate))} ${esc(Fmt.clock(p.registrationTime))}</td><td>${Data.verifyBadge(p.verificationStatus)}</td></tr>`).join('')}</tbody></table></div>${rows.length > 100 ? `<p class="hint" style="margin-top:10px">Showing the latest 100 of ${rows.length}. Export for the full history.</p>` : ''}` : '<div class="empty"><strong>No registrations yet</strong>Passengers appear here after scanning a QR code for this company.</div>'}</div>`;
      $('#ed').onclick = () => this.form(c, () => this.profile());
      const ex = $('#exp'); if (ex) ex.onclick = () => Export.csv(rows, Data.passengerCols({ [c.companyId]: c.companyName }), 'passengers-' + c.companyName.replace(/\W+/g, '-').toLowerCase() + '-' + today());
    } catch (e) { Admin.fail(this.el, e, () => this.profile()); }
  }
};
if (document.body.dataset.page === 'companies') Companies.init();
