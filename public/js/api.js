/**
 * CLIENTE API REST (Frontend MVC) — RutasVenezuela
 */
const ApiClient = {
  getRole() {
    const sel = document.getElementById('roleSelect');
    return sel ? sel.value : 'rol_admin_bd';
  },

  async request(url, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      'x-pg-role': this.getRole(),
      ...(options.headers || {})
    };
    const res = await fetch(url, { ...options, headers });
    const body = await res.json();
    if (!res.ok || body.ok === false) {
      const err = body.error || { message: 'Error de comunicación' };
      const msg = err.type ? `[${err.code} — ${err.type}] ${err.message}` : err.message;
      throw new Error(msg);
    }
    return body;
  },

  showAlert(message, isError = false) {
    const box = document.getElementById('alertBox');
    box.textContent = message;
    box.className = `alert ${isError ? 'err' : 'ok'}`;
    setTimeout(() => {
      box.className = 'alert hidden';
    }, 7000);
  }
};
