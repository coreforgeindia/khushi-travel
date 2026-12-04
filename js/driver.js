/* Khushi Travel – driver portal (mobile-first) */
const Driver = {
  p: null,
  nav: [['dashboard', 'Home', 'home'], ['qr', 'My QR', 'qr'], ['passengers', 'Passengers', 'users'], ['profile', 'Profile', 'user']],
  async boot(page, title) {
    if (!Auth.require('driver')) return null;
    document.body.classList.add('driver');
    $('#app').innerHTML = `<div class="phone"><div class="app-top">${brandHtml()}<button class="icon-btn" id="out" aria-label="Sign out">${Icon('logout', 20)}</button></div><main id="main"><div class="page-loading"><div class="spinner"></div></div></main></div>
      <nav class="bottom-nav" aria-label="Main"><div class="in">${this.nav.map(([k, l, i]) => `<a href="${k}.html" class="${k === page ? 'active' : ''}">${Icon(i, 22)}<span>${l}</span></a>`).join('')}</div></nav>`;
    $('#out').onclick = async () => { if (await Modal.confirm('Sign out of your driver account?', { okText: 'Sign out' })) Auth.logout('driver'); };
    const main = $('#main');
    try {
      this.p = await API.driver('driverProfile');
      if (!isTrue(this.p.driver.profileCompleted) && page !== 'profile') { location.replace('profile.html'); return null; }
      return main;
    } catch (e) { if (e.code !== 'AUTH') { main.innerHTML = `<div class="card empty"><strong>We couldn't load your account</strong>${esc(errMsg(e))}<br><button class="btn" onclick="location.reload()">Try again</button></div>`; } return null; }
  },
  async loadPassengers() {
    const r = await API.driver('driverPassengers'), cm = Data.map(this.p.assignments, 'companyId', 'companyName');
    return Data.sortRecent(Data.passengers(r.passengers)).map(x => Object.assign(x, { companyName: cm[x.companyId] || x.companyId }));
  },
  item(p) {
    return `<div class="pitem"><div><div class="nm">${esc(p.passengerName)}</div><div class="sub">${esc(p.companyName)} · <a href="tel:${esc(p.contactNumber)}">${esc(p.contactNumber)}</a></div></div><div class="when">${esc(Fmt.pretty(p.registrationDate))}<br>${esc(Fmt.clock(p.registrationTime))}</div></div>`;
  },

  pages: {
    index() { location.replace(Auth.has('driver') ? 'dashboard.html' : 'login.html'); },

    login() {
      if (Auth.has('driver')) { location.replace('dashboard.html'); return; }
      $('#brand').innerHTML = brandHtml();
      const flash = Auth.flash(); if (flash) $('#loginAlert').innerHTML = `<div class="alert alert-info">${esc(flash)}</div>`;
      $('#loginForm').addEventListener('submit', async e => {
        e.preventDefault(); const f = e.target, btn = $('button[type=submit]', f);
        if (!Form.validate(f, { username: [Form.required('Username')], password: [Form.required('Password')] })) return;
        setBusy(btn, true, 'Signing in…');
        try {
          const r = await API.post('driverLogin', Form.values(f)); Auth.login('driver', r.token);
          location.replace(r.profileCompleted ? 'dashboard.html' : 'profile.html');
        } catch (err) { $('#loginAlert').innerHTML = `<div class="alert alert-error">${esc(errMsg(err))}</div>`; setBusy(btn, false); }
      });
    },

    async profile() {
      const main = await Driver.boot('profile', 'Profile'); if (!main) return;
      const d = Driver.p.driver, done = isTrue(d.profileCompleted);
      main.innerHTML = `<h1 style="margin-bottom:6px">${done ? 'Your profile' : 'Complete your profile'}</h1>
        <p class="muted" style="margin-bottom:18px">${done ? 'Your name and number are locked. Contact the admin to change them.' : 'Enter your details to activate your QR code. Your name and contact number can only be changed by the admin afterwards.'}</p>
        <div class="card"><form id="pf" novalidate>
          <div class="field"><label>Full name ${done ? Icon('lock', 14) : ''}</label><input type="text" name="fullName" value="${esc(d.fullName)}" ${done ? 'readonly' : ''} autocomplete="name"></div>
          <div class="field"><label>Contact number ${done ? Icon('lock', 14) : ''}</label><input type="tel" name="contactNumber" value="${esc(d.contactNumber)}" ${done ? 'readonly' : ''} autocomplete="tel"></div>
          <div class="field"><label>Vehicle registration number <span class="opt">(optional)</span></label><input type="text" name="vehicleNumber" value="${esc(d.vehicleNumber)}" style="text-transform:uppercase" autocapitalize="characters" placeholder="e.g. KA01AB1234"><span class="hint">Passengers confirm the last 4 characters when they register. You can change this anytime.</span></div>
          <button class="btn btn-block" type="submit">${done ? 'Save vehicle number' : 'Save and continue'}</button></form></div>`;
      $('#pf').onsubmit = async e => {
        e.preventDefault(); const f = e.target, btn = $('button[type=submit]', f);
        const rules = done ? {} : { fullName: [Form.required('Full name'), Form.minLen(2, 'Name')], contactNumber: [Form.required('Contact number'), Form.phone] };
        if (!Form.validate(f, rules)) return;
        const v = Form.values(f); v.vehicleNumber = (v.vehicleNumber || '').toUpperCase();
        if (!done && !await Modal.confirm('Your name and contact number will be locked after this. Only the admin can change them. Continue?', { okText: 'Save and lock' })) return;
        setBusy(btn, true, 'Saving…');
        try {
          if (done) { await API.driver('updateVehicle', { vehicleNumber: v.vehicleNumber }); Toast.success('Vehicle number saved.'); setBusy(btn, false); }
          else { await API.driver('completeDriverProfile', v); Toast.success('Profile saved.'); setTimeout(() => location.replace('dashboard.html'), 600); }
        } catch (err) { Toast.error(errMsg(err)); setBusy(btn, false); }
      };
    },

    async dashboard() {
      const main = await Driver.boot('dashboard', 'Home'); if (!main) return;
      const d = Driver.p.driver, asg = Driver.p.assignments;
      main.innerHTML = `<div class="hero"><small>Welcome back</small><h1>${esc(d.fullName)}</h1><div class="meta">
        ${asg.map(a => `<span class="chip">${esc(a.companyName)}</span>`).join('') || '<span class="chip">No company assigned</span>'}<span class="chip">${esc(d.vehicleNumber) || 'No vehicle number'}</span></div></div>
        <a class="qr-btn" href="qr.html">${Icon('qr', 34)} SHOW MY QR CODE</a>
        <div class="tiles"><div class="tile"><b id="tn">–</b><span>Today</span></div><div class="tile"><b id="tt">–</b><span>Total passengers</span></div></div>
        <div class="section-title"><h2>Recent registrations</h2><a href="passengers.html" class="small">See all</a></div><div class="plist" id="rec"><div class="page-loading"><div class="spinner"></div></div></div>`;
      try {
        const rows = await Driver.loadPassengers();
        $('#tn').textContent = rows.filter(r => r.registrationDate === today()).length; $('#tt').textContent = rows.length;
        $('#rec').innerHTML = rows.slice(0, 5).map(Driver.item).join('') || '<div class="empty"><strong>No passengers yet</strong>Show your QR code to passengers to get started.</div>';
      } catch (e) { $('#rec').innerHTML = `<div class="alert alert-error">${esc(errMsg(e))}</div>`; }
    },

    async passengers() {
      const main = await Driver.boot('passengers', 'Passengers'); if (!main) return;
      main.innerHTML = `<h1 style="margin-bottom:14px">My passengers</h1><div class="filters"><div class="field full"><input type="search" id="q" placeholder="Search name or number" aria-label="Search"></div>
        <div class="field"><label class="small muted">From</label><input type="date" id="df"></div><div class="field"><label class="small muted">To</label><input type="date" id="dt"></div></div>
        <p class="muted small" id="cnt" style="margin:10px 0"></p><div class="plist" id="lst"><div class="page-loading"><div class="spinner"></div></div></div>`;
      try {
        const rows = await Driver.loadPassengers();
        const draw = () => {
          const q = $('#q').value.trim().toLowerCase(), a = $('#df').value, b = $('#dt').value;
          const out = rows.filter(r => (!q || r.passengerName.toLowerCase().includes(q) || r.contactNumber.includes(q)) && (!a || r.registrationDate >= a) && (!b || r.registrationDate <= b));
          $('#cnt').textContent = `${out.length} of ${rows.length} passengers`;
          $('#lst').innerHTML = out.map(Driver.item).join('') || `<div class="empty"><strong>${rows.length ? 'No matches' : 'No passengers yet'}</strong>${rows.length ? 'Try a different search or dates.' : 'Registrations from your QR code will appear here.'}</div>`;
        };
        ['q', 'df', 'dt'].forEach(id => $('#' + id).addEventListener('input', debounce(draw, 150))); draw();
      } catch (e) { $('#lst').innerHTML = `<div class="alert alert-error">${esc(errMsg(e))}</div>`; }
    },

    async qr() {
      const main = await Driver.boot('qr', 'My QR'); if (!main) return;
      const asg = Driver.p.assignments, d = Driver.p.driver, token = Driver.p.qrToken;
      if (!asg.length) { main.innerHTML = '<div class="card empty"><strong>No company assigned</strong>Ask Khushi Travel to assign you to a company, then come back here.</div>'; return; }
      main.innerHTML = `<h1 style="margin-bottom:14px">My QR code</h1><div id="pick"></div><div id="show"></div>`;
      const show = a => {
        const url = QRKit.customerUrl(token, a.assignmentId);
        $('#show').innerHTML = `<div class="qr-card"><div class="cell-main" style="font-size:17px">${esc(a.companyName)}</div><div class="muted small">${esc(d.fullName)} · ${esc(d.vehicleNumber) || 'No vehicle number'}</div><div class="qr-box" id="qb"></div>
          <p class="muted small">Passengers scan this with their phone camera.</p><div class="qr-actions"><button class="btn" id="fs">${Icon('expand', 16)} Full screen</button><button class="btn btn-secondary" id="dl">${Icon('download', 16)} Download PNG</button></div></div>`;
        QRKit.render($('#qb'), url, Math.min(260, innerWidth - 110));
        $('#fs').onclick = () => QRKit.fullscreen(url, a.companyName, `${d.fullName} · ${d.vehicleNumber || ''}`);
        $('#dl').onclick = () => QRKit.download($('#qb'), `khushi-travel-qr-${a.companyName.replace(/\W+/g, '-')}`, a.companyName);
      };
      if (asg.length === 1) { show(asg[0]); return; }
      $('#pick').innerHTML = `<p class="muted" style="margin-bottom:10px">You work for more than one company. Choose which one this QR is for.</p><div class="pick">${asg.map(a => `<button data-a="${esc(a.assignmentId)}">${esc(a.companyName)}${Icon('check', 18)}</button>`).join('')}</div>`;
      $$('#pick button').forEach(b => b.onclick = () => { $$('#pick button').forEach(x => x.classList.toggle('on', x === b)); show(asg.find(a => a.assignmentId === b.dataset.a)); });
    }
  }
};
(function () { const p = document.body.dataset.page; if (Driver.pages[p]) Driver.pages[p](); })();
