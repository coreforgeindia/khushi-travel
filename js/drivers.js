/* Khushi Travel – driver management */
const Drivers = {
  async init() {
    const el = Admin.init('drivers', 'Drivers'); if (!el) return;
    this.el = el; this.list();
  },
  qrStatus(d) {
    if (d.status !== 'Active') return '<span class="badge b-grey">Disabled</span>';
    if (!isTrue(d.profileCompleted)) return '<span class="badge b-amber">Awaiting profile</span>';
    if (!(d.assignments || []).length) return '<span class="badge b-amber">No company</span>';
    return '<span class="badge b-green">Ready</span>';
  },
  companyChecks(companies, assignedIds = []) {
    const act = companies.filter(c => c.status === 'Active' || assignedIds.includes(c.companyId));
    if (!act.length) return '<div class="alert alert-warn">Add a company first, then assign drivers to it.</div>';
    return `<div class="check-list">${act.map(c => {
      const was = assignedIds.includes(c.companyId);
      return `<label><input type="checkbox" name="co" value="${esc(c.companyId)}" ${was ? 'checked disabled' : ''}> ${esc(c.companyName)}${was ? ' <span class="muted small">(assigned)</span>' : ''}</label>`;
    }).join('')}</div>`;
  },
  async list() {
    Admin.loading(this.el);
    try {
      const { companies, drivers } = await Admin.lookups();
      this.companies = companies; this.drivers = drivers;
      let q = '', st = '';
      this.el.innerHTML = `<div class="toolbar"><div class="field grow"><label for="q">Search</label><input id="q" type="search" placeholder="Name, username, vehicle or contact number"></div>
        <div class="field"><label for="st">Status</label><select id="st"><option value="">All</option><option>Active</option><option>Inactive</option></select></div>
        <div class="actions"><button class="btn" id="add">${Icon('plus')} Create driver</button></div></div><div id="tbl"></div>`;
      const draw = () => {
        const rows = drivers.filter(d => (!st || d.status === st) && (!q || [d.fullName, d.username, d.vehicleNumber, d.contactNumber, d.driverId].some(v => String(v).toLowerCase().includes(q))));
        $('#tbl').innerHTML = rows.length ? `<div class="table-wrap"><table class="data"><thead><tr><th>Driver</th><th>Contact</th><th>Vehicle</th><th>Companies</th><th>QR</th><th>Account</th><th></th></tr></thead><tbody>${rows.map(d => `<tr>
          <td><div class="cell-main">${esc(d.fullName) || '<span class="muted">Not set yet</span>'}</div><div class="cell-sub">${esc(d.driverId)} · @${esc(d.username)}</div></td>
          <td>${esc(d.contactNumber) || '—'}</td><td>${esc(d.vehicleNumber) || '—'}</td>
          <td>${(d.assignments || []).map(a => `<span class="chip">${esc(a.companyName)}</span>`).join('') || '<span class="muted">None</span>'}</td>
          <td>${this.qrStatus(d)}</td><td><span class="badge ${d.status === 'Active' ? 'b-green' : 'b-grey'}">${esc(d.status)}</span></td>
          <td><div class="row-actions"><button class="icon-btn" title="Edit driver" data-a="edit" data-id="${esc(d.driverId)}">${Icon('edit')}</button>
            <button class="icon-btn" title="Reset password" data-a="pwd" data-id="${esc(d.driverId)}">${Icon('key')}</button>
            <button class="icon-btn" title="View QR" data-a="qr" data-id="${esc(d.driverId)}">${Icon('qr')}</button>
            <button class="icon-btn" title="Passenger history" data-a="hist" data-id="${esc(d.driverId)}">${Icon('list')}</button></div></td></tr>`).join('')}</tbody></table></div>`
          : `<div class="card empty"><strong>${drivers.length ? 'No drivers match your search' : 'No drivers yet'}</strong>${drivers.length ? 'Try a different search or status.' : 'Create a driver account and share the username and temporary password.'}</div>`;
        $$('[data-a]').forEach(b => b.onclick = () => this[b.dataset.a](drivers.find(d => d.driverId === b.dataset.id)));
      };
      $('#q').oninput = debounce(e => { q = e.target.value.trim().toLowerCase(); draw(); }, 150);
      $('#st').onchange = e => { st = e.target.value; draw(); };
      $('#add').onclick = () => this.create();
      draw();
    } catch (e) { Admin.fail(this.el, e, () => this.list()); }
  },
  credentials(username, password, heading) {
    const m = Modal.open({ title: heading, html: `<div class="alert alert-ok">Share these details with the driver. The password is not shown again.</div>
      <dl class="dl"><dt>Username</dt><dd>${esc(username)}</dd><dt>Temporary password</dt><dd class="mono">${esc(password)}</dd></dl>`,
      footer: `<button class="btn btn-secondary" id="cp">${Icon('copy', 15)} Copy details</button><button class="btn" data-close>Done</button>` });
    $('#cp', m.el).onclick = () => QRKit.copy(`Username: ${username}\nPassword: ${password}`);
  },
  create() {
    const m = Modal.open({
      title: 'Create driver', html: `<form id="f" novalidate>
        <div class="field"><label>Username</label><input type="text" name="username" autocomplete="off" autocapitalize="off" maxlength="40"></div>
        <div class="field"><label>Temporary password</label><div style="display:flex;gap:8px"><input type="text" name="password" value="${Data.genPassword()}" autocomplete="off"><button type="button" class="btn btn-secondary" id="gen">Generate</button></div><span class="hint">The driver signs in with this, then completes their profile.</span></div>
        <div class="field"><label>Assigned companies</label>${this.companyChecks(this.companies)}</div></form>`,
      footer: `<button class="btn btn-secondary" data-close>Cancel</button><button class="btn" id="save">Create driver</button>`
    });
    $('#gen', m.el).onclick = () => { $('[name=password]', m.el).value = Data.genPassword(); };
    $('#save', m.el).onclick = async e => {
      const f = $('#f', m.el);
      if (!Form.validate(f, { username: [Form.required('Username'), v => /^[A-Za-z0-9._-]{3,}$/.test(v) ? '' : 'Use at least 3 letters, digits, dots, dashes or underscores.'], password: [Form.required('Password'), Form.minLen(6, 'Password')] })) return;
      const ids = $$('[name=co]:checked', m.el).map(x => x.value);
      if (!ids.length) { Toast.error('Assign at least one company.'); return; }
      const v = Form.values(f); setBusy(e.currentTarget, true, 'Creating…');
      try {
        const r = await API.admin('createDriver', { username: v.username, password: v.password, companyId: ids[0] });
        for (const id of ids.slice(1)) await API.admin('assignDriver', { driverId: r.driver.driverId, companyId: id });
        m.close(); this.credentials(v.username, v.password, 'Driver created'); this.list();
      } catch (err) { Toast.error(errMsg(err)); setBusy(e.currentTarget, false); }
    };
  },
  edit(d) {
    const ids = (d.assignments || []).map(a => a.companyId);
    const m = Modal.open({
      title: 'Edit driver', wide: true, html: `<form id="f" novalidate><div class="form-grid">
        <div class="field"><label>Driver ID</label><input type="text" value="${esc(d.driverId)}" readonly></div>
        <div class="field"><label>Username</label><input type="text" name="username" value="${esc(d.username)}" autocomplete="off"></div>
        <div class="field"><label>Full name</label><input type="text" name="fullName" value="${esc(d.fullName)}"></div>
        <div class="field"><label>Contact number</label><input type="tel" name="contactNumber" value="${esc(d.contactNumber)}"></div>
        <div class="field"><label>Vehicle number</label><input type="text" name="vehicleNumber" value="${esc(d.vehicleNumber)}" style="text-transform:uppercase"></div>
        <div class="field"><label>Account status</label><select name="status"><option ${d.status === 'Active' ? 'selected' : ''}>Active</option><option ${d.status !== 'Active' ? 'selected' : ''}>Inactive</option></select></div>
        <div class="field full"><label>Companies</label>${this.companyChecks(this.companies, ids)}<span class="hint">One driver can work for several companies. Tick more companies to add them. Existing assignments can't be removed from here.</span></div></div></form>`,
      footer: `<button class="btn btn-secondary" data-close>Cancel</button><button class="btn" id="save">Save changes</button>`
    });
    $('#save', m.el).onclick = async e => {
      const f = $('#f', m.el);
      if (!Form.validate(f, { username: [Form.required('Username')], contactNumber: [Form.phone] })) return;
      const v = Form.values(f); v.vehicleNumber = (v.vehicleNumber || '').toUpperCase(); setBusy(e.currentTarget, true, 'Saving…');
      try {
        await API.admin('updateDriver', Object.assign({ driverId: d.driverId }, { username: v.username, fullName: v.fullName, contactNumber: v.contactNumber, vehicleNumber: v.vehicleNumber, status: v.status }));
        for (const cb of $$('[name=co]:checked:not(:disabled)', m.el)) await API.admin('assignDriver', { driverId: d.driverId, companyId: cb.value });
        m.close(); Toast.success('Driver updated.'); this.list();
      } catch (err) { Toast.error(errMsg(err)); setBusy(e.currentTarget, false); }
    };
  },
  pwd(d) {
    const m = Modal.open({
      title: 'Reset password', html: `<p style="margin-bottom:14px">Set a new temporary password for <b>${esc(d.fullName || d.username)}</b>.</p><form id="f" novalidate><div class="field"><label>New password</label>
        <div style="display:flex;gap:8px"><input type="text" name="password" value="${Data.genPassword()}" autocomplete="off"><button type="button" class="btn btn-secondary" id="gen">Generate</button></div></div></form>`,
      footer: `<button class="btn btn-secondary" data-close>Cancel</button><button class="btn" id="save">Reset password</button>`
    });
    $('#gen', m.el).onclick = () => { $('[name=password]', m.el).value = Data.genPassword(); };
    $('#save', m.el).onclick = async e => {
      const f = $('#f', m.el); if (!Form.validate(f, { password: [Form.required('Password'), Form.minLen(6, 'Password')] })) return;
      const pw = Form.values(f).password; setBusy(e.currentTarget, true, 'Saving…');
      try { await API.admin('updateDriver', { driverId: d.driverId, password: pw }); m.close(); this.credentials(d.username, pw, 'Password reset'); }
      catch (err) { Toast.error(errMsg(err)); setBusy(e.currentTarget, false); }
    };
  },
  async qr(d) {
    const asg = d.assignments || [];
    const m = Modal.open({ title: `QR code – ${d.fullName || d.username}`, html: '<div class="page-loading"><div class="spinner"></div></div>' });
    try {
      const r = await API.admin('adminDriverQr', { driverId: d.driverId });
      if (!asg.length) { $('.modal-body', m.el).innerHTML = '<div class="alert alert-warn">This driver has no company assignment yet. Assign a company first.</div>'; return; }
      let cur = asg[0];
      $('.modal-body', m.el).innerHTML = `${isTrue(d.profileCompleted) ? '' : '<div class="alert alert-warn">This driver has not completed their profile. The QR will not work until they do.</div>'}
        ${asg.length > 1 ? `<div class="field"><label>Company</label><select id="sel">${asg.map(a => `<option value="${esc(a.assignmentId)}">${esc(a.companyName)}</option>`).join('')}</select></div>` : ''}
        <div style="text-align:center"><div class="qr-box" id="qrb" style="display:inline-block;padding:14px;border:1px solid var(--border);border-radius:16px;line-height:0"></div>
        <p class="cell-main" id="cap"></p><p class="muted small">The QR stays the same when the vehicle number changes.</p>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px"><button class="btn btn-secondary btn-sm" id="dl">${Icon('download', 15)} Download PNG</button><button class="btn btn-secondary btn-sm" id="cl">${Icon('copy', 15)} Copy link</button></div></div>`;
      const draw = () => { QRKit.render($('#qrb', m.el), QRKit.customerUrl(r.qrToken, cur.assignmentId), 220); $('#cap', m.el).textContent = cur.companyName; };
      const sel = $('#sel', m.el); if (sel) sel.onchange = () => { cur = asg.find(a => a.assignmentId === sel.value); draw(); };
      $('#dl', m.el).onclick = () => QRKit.download($('#qrb', m.el), `qr-${(d.fullName || d.username).replace(/\W+/g, '-')}-${cur.companyName.replace(/\W+/g, '-')}`, cur.companyName);
      $('#cl', m.el).onclick = () => QRKit.copy(QRKit.customerUrl(r.qrToken, cur.assignmentId));
      draw();
    } catch (e) { $('.modal-body', m.el).innerHTML = `<div class="alert alert-error">${esc(errMsg(e))}</div>`; }
  },
  async hist(d) {
    const m = Modal.open({ title: `Passengers – ${d.fullName || d.username}`, wide: true, html: '<div class="page-loading"><div class="spinner"></div></div>' });
    try {
      const rows = Data.passengers((await API.admin('listPassengers', { driverId: d.driverId })).passengers), cmap = Data.map(this.companies, 'companyId', 'companyName');
      $('.modal-body', m.el).innerHTML = rows.length ? `<p class="muted small" style="margin-bottom:10px">${rows.length} registration${rows.length === 1 ? '' : 's'}</p><div class="table-wrap"><table class="data"><thead><tr><th>Passenger</th><th>Company</th><th>Vehicle</th><th>Date</th><th>Status</th></tr></thead><tbody>${rows.slice(0, 200).map(p => `<tr><td><div class="cell-main">${esc(p.passengerName)}</div><div class="cell-sub">${esc(p.contactNumber)}</div></td><td>${esc(cmap[p.companyId] || p.companyId)}</td><td>${esc(p.vehicleNumber)}</td><td class="nowrap">${esc(Fmt.pretty(p.registrationDate))} ${esc(Fmt.clock(p.registrationTime))}</td><td>${Data.verifyBadge(p.verificationStatus)}</td></tr>`).join('')}</tbody></table></div>`
        : '<div class="empty"><strong>No passengers yet</strong>Registrations through this driver\'s QR will appear here.</div>';
    } catch (e) { $('.modal-body', m.el).innerHTML = `<div class="alert alert-error">${esc(errMsg(e))}</div>`; }
  }
};
if (document.body.dataset.page === 'drivers') Drivers.init();
