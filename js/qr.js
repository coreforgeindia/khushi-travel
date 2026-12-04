/* Khushi Travel – QR helpers (QRCode.js). The QR only holds a link with the driver's random token. */
const QRKit = {
  customerUrl(token, assignmentId) {
    const base = CONFIG.SITE_URL ? CONFIG.SITE_URL.replace(/\/$/, '') + '/customer/register.html' : new URL('../customer/register.html', location.href).href;
    const u = new URL(base); u.searchParams.set('token', token); u.searchParams.set('assignment', assignmentId);
    return u.toString();
  },
  render(container, url, size = 240) {
    container.innerHTML = '';
    if (!window.QRCode) { container.innerHTML = '<div class="muted small" style="line-height:1.4;padding:20px">The QR library did not load. Check your internet connection.</div>'; return false; }
    new QRCode(container, { text: url, width: size, height: size, colorDark: '#102B50', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
    return true;
  },
  download(container, filename, caption = '') {
    const src = container.querySelector('canvas'); if (!src) { Toast.error('The QR code is not ready yet.'); return; }
    const pad = 32, extra = caption ? 44 : 0, c = document.createElement('canvas');
    c.width = src.width + pad * 2; c.height = src.height + pad * 2 + extra;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, pad, pad);
    if (caption) { x.fillStyle = '#102B50'; x.font = '600 18px Inter, Arial, sans-serif'; x.textAlign = 'center'; x.fillText(caption.slice(0, 38), c.width / 2, src.height + pad + 36); }
    c.toBlob(b => Export.save(b, filename + '.png'), 'image/png');
  },
  fullscreen(url, title, sub) {
    const ov = document.createElement('div'); ov.className = 'qr-full';
    const size = Math.min(Math.floor(Math.min(innerWidth, innerHeight) * 0.78), 520);
    ov.innerHTML = `<button class="icon-btn x" aria-label="Close">${Icon('x', 24)}</button><div class="qr-box" id="fsQr"></div><div><h2>${esc(title)}</h2><p class="muted">${esc(sub)}</p></div>`;
    document.body.appendChild(ov); this.render($('#fsQr', ov), url, size);
    const close = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); ov.remove(); document.removeEventListener('keydown', k); };
    const k = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', k); $('.x', ov).onclick = close;
    if (ov.requestFullscreen) ov.requestFullscreen().catch(() => {});
    ov.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) ov.remove(); });
  },
  async copy(text) {
    try { await navigator.clipboard.writeText(text); Toast.success('Link copied.'); } catch (e) { Toast.error('Could not copy. Select the link and copy it manually.'); }
  }
};
