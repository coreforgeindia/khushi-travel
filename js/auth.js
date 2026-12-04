/* Khushi Travel – session handling (tokens live in sessionStorage only) */
const LOGIN_PAGE = { admin: 'index.html', driver: 'login.html' };
const Auth = {
  login(role, token) { sessionStorage.setItem(SESSION_KEYS[role], token); },
  has(role) { return !!sessionStorage.getItem(SESSION_KEYS[role]); },
  require(role) {
    if (!this.has(role)) { location.replace(LOGIN_PAGE[role]); return false; }
    return true;
  },
  expire(role) {
    sessionStorage.removeItem(SESSION_KEYS[role]);
    sessionStorage.setItem('kt_flash', 'Your session has expired. Please sign in again.');
    location.replace(LOGIN_PAGE[role]);
  },
  logout(role) { sessionStorage.removeItem(SESSION_KEYS[role]); location.replace(LOGIN_PAGE[role]); },
  flash() { const m = sessionStorage.getItem('kt_flash'); sessionStorage.removeItem('kt_flash'); return m; }
};
