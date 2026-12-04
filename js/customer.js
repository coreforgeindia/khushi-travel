/* Khushi Travel – customer registration (no login) */
const Customer = {
  busy: false,
  q: new URLSearchParams(location.search),
  fail(msg, title = 'This link can’t be used') {
    $('#main').innerHTML = `<div class="card empty"><strong>${esc(title)}</strong>${esc(msg)}</div>`;
  },
  async register() {
    $('#brand').innerHTML = brandHtml();
    this.token = this.q.get('token'); this.assignment = this.q.get('assignment') || this.q.get('assignmentId') || '';
    if (!this.token) return this.fail('Scan the QR code in your vehicle again to open the registration form.');
    $('#main').innerHTML = '<div class="page-loading"><div class="spinner"></div></div>';
    try { this.render(await API.get('resolveQr', { token: this.token, assignmentId: this.assignment })); }
    catch (e) { this.fail(errMsg(e), 'We couldn’t open the form'); }
  },
  render(r) {
    if (r.needsCompanySelection) {
      $('#main').innerHTML = `<div class="ctitle"><h1>Which company?</h1><p>${esc(r.driver.fullName)} drives for more than one company.</p></div><div class="pickco">${r.assignments.map(a => `<button data-a="${esc(a.assignmentId)}">${esc(a.companyName)}</button>`).join('')}</div>`;
      $$('.pickco button').forEach(b => b.onclick = () => { this.assignment = b.dataset.a; const u = new URL(location.href); u.searchParams.set('assignment', this.assignment); history.replaceState(null, '', u); this.register(); });
      return;
    }
    const d = r.driver, a = r.assignment, hasV = !!String(d.vehicleNumber || '').trim();
    this.d = d; this.a = a; this.hasV = hasV; this.assignment = a.assignmentId;
    $('#main').innerHTML = `<div class="ctitle"><h1>Employee Travel Registration</h1><p>Transportation arranged by Khushi Travel.</p></div>
      <div class="card" style="margin-bottom:16px"><div class="dsum"><div><span>Driver</span><b>${esc(d.fullName)}</b></div><div><span>Company</span><b>${esc(a.companyName)}</b></div><div><span>Vehicle</span><b>${hasV ? esc(d.vehicleNumber) : 'Not entered yet'}</b></div></div></div>
      <form class="card" id="rf" novalidate>
        ${hasV ? `<div class="field"><label for="v4">Confirm the vehicle: last 4 characters of the registration number</label><input class="last4" id="v4" name="vehicleLast4" maxlength="4" autocomplete="off" autocapitalize="characters" inputmode="text" placeholder="••••"></div>`
               : `<div class="field"><label for="vn">Vehicle registration number</label><input id="vn" type="text" name="vehicleNumber" autocomplete="off" autocapitalize="characters" style="text-transform:uppercase" placeholder="e.g. KA01AB1234"><span class="hint">The driver hasn’t added this yet. Our team will verify it.</span></div>`}
        <div class="divider"></div>
        <div class="field"><label for="pn">Full name</label><input id="pn" type="text" name="passengerName" autocomplete="name"></div>
        <div class="field"><label for="pc">Contact number</label><input id="pc" type="tel" name="contactNumber" autocomplete="tel" inputmode="tel"></div>
        <div class="field"><label for="ei">Employee ID <span class="opt">(optional)</span></label><input id="ei" type="text" name="employeeId" autocomplete="off"></div>
        <div class="field"><label for="dp">Department <span class="opt">(optional)</span></label><input id="dp" type="text" name="department" autocomplete="off"></div>
        <div class="field"><label for="tp">Travel purpose <span class="opt">(optional)</span></label><input id="tp" type="text" name="travelPurpose" autocomplete="off"></div>
        <div class="field"><label for="nt">Additional notes <span class="opt">(optional)</span></label><textarea id="nt" name="notes"></textarea></div>
        <div id="formAlert"></div><button class="btn btn-block" type="submit" style="min-height:48px;font-size:16px">Submit registration</button></form>
      <p class="foot">Your details are shared only with Khushi Travel and your company’s transport team.</p>`;
    const v4 = $('#v4'); if (v4) v4.oninput = () => { v4.value = v4.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
    $('#rf').onsubmit = e => { e.preventDefault(); this.submit(e.target); };
  },
  async submit(f) {
    if (this.busy) return;
    const rules = {
      passengerName: [Form.required('Your name'), Form.minLen(2, 'Name')], contactNumber: [Form.required('Contact number'), Form.phone]
    };
    if (this.hasV) rules.vehicleLast4 = [Form.required('The last 4 characters'), v => v.length === 4 ? '' : 'Enter exactly 4 characters.'];
    else rules.vehicleNumber = [Form.required('Vehicle registration number'), Form.minLen(4, 'Vehicle number')];
    if (!Form.validate(f, rules)) return;
    const v = Form.values(f), sig = [this.token, this.assignment, v.passengerName.toLowerCase(), v.contactNumber].join('|');
    try { const last = JSON.parse(sessionStorage.getItem('kt_last_reg') || 'null'); if (last && last.sig === sig && Date.now() - last.at < 120000) { location.replace('success.html'); return; } } catch (e) {}
    this.busy = true; const btn = $('button[type=submit]', f); setBusy(btn, true, 'Submitting…'); $('#formAlert').innerHTML = '';
    try {
      const payload = Object.assign({}, v, { qrToken: this.token, assignmentId: this.assignment });
      if (v.vehicleNumber) payload.vehicleNumber = v.vehicleNumber.toUpperCase();
      const r = await API.post('registerPassenger', payload);
      sessionStorage.setItem('kt_last_reg', JSON.stringify({ sig, at: Date.now(), passengerId: r.passengerId, passengerName: v.passengerName, companyName: this.a.companyName, driverName: this.d.fullName, vehicleNumber: this.hasV ? this.d.vehicleNumber : (v.vehicleNumber || '').toUpperCase() }));
      location.replace('success.html');
    } catch (e) {
      $('#formAlert').innerHTML = `<div class="alert alert-error">${esc(errMsg(e))}</div>`; this.busy = false; setBusy(btn, false);
    }
  },
  success() {
    $('#brand').innerHTML = brandHtml();
    let r = null; try { r = JSON.parse(sessionStorage.getItem('kt_last_reg') || 'null'); } catch (e) {}
    if (!r) { location.replace('index.html'); return; }
    $('#main').innerHTML = `<div class="card center"><div class="ok-icon">${Icon('check', 44)}</div><h1>Registration Successful!</h1><p class="muted" style="margin:6px 0 20px">Your travel details have been recorded successfully.</p>
      <div class="dsum" style="text-align:left"><div><span>Passenger</span><b>${esc(r.passengerName)}</b></div><div><span>Company</span><b>${esc(r.companyName)}</b></div><div><span>Driver</span><b>${esc(r.driverName)}</b></div>
      <div><span>Vehicle</span><b>${esc(r.vehicleNumber)}</b></div><div><span>Registration ID</span><b class="mono">${esc(r.passengerId)}</b></div></div></div><p class="foot">You can close this page.</p>`;
  }
};
(function () { const p = document.body.dataset.page; if (p === 'register') Customer.register(); if (p === 'success') Customer.success(); })();
