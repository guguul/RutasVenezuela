/**
 * ORQUESTADOR FRONTEND (MVC) + CENTRO INTEGRADO DE REPORTES (REP-01 a REP-05)
 */
const ReportesView = {
  async mount(container) {
    container.innerHTML = `
      <div class="card">
        <h2>Centro Integrado de Reportes Estratégicos (Vistas PostgreSQL + Exportación CSV / PDF)</h2>
        <div class="toolbar">
          <button class="btn-primary" onclick="ReportesView.load('/api/modulo-ab/reportes/rep01', 'REP-01: Matriz de Intermodalidad (Gabriel)')">REP-01 (Gabriel)</button>
          <button class="btn-primary" onclick="ReportesView.load('/api/modulo-c/reportes/rep02', 'REP-02: Redención de Credenciales (Javier)')">REP-02 (Javier)</button>
          <button class="btn-primary" onclick="ReportesView.load('/api/modulo-d/reportes/rep03', 'REP-03: Rendimiento Experiencias (Marian)')">REP-03 (Marian)</button>
          <button class="btn-primary" onclick="ReportesView.load('/api/modulo-d/reportes/rep04', 'REP-04: Semáforo de Incidencias (Marian)')">REP-04 (Marian)</button>
          <button class="btn-primary" onclick="ReportesView.load('/api/modulo-c/reportes/rep05', 'REP-05: Monitoreo de Comercios (Javier)')">REP-05 (Javier)</button>
          <button class="btn-outline" onclick="window.print()">Imprimir / Exportar PDF</button>
        </div>
        <div id="repHeader" style="font-weight:700;margin-bottom:8px;"></div>
        <div id="repTable"></div>
      </div>
    `;
    await this.load('/api/modulo-ab/reportes/rep01', 'REP-01: Matriz de Intermodalidad (Gabriel)');
  },

  async load(endpoint, title) {
    const hdr = document.getElementById('repHeader');
    const wrap = document.getElementById('repTable');
    hdr.innerHTML = `${title} — <a href="${endpoint}?format=csv" class="btn-outline" style="padding:3px 8px;font-size:0.78rem;">Descargar CSV</a>`;
    try {
      const res = await ApiClient.request(endpoint);
      const rows = res.data || [];
      if (!rows.length) {
        wrap.innerHTML = '<p>Sin registros para este reporte.</p>';
        return;
      }
      const cols = Object.keys(rows[0]);
      wrap.innerHTML = `
        <table>
          <thead><tr>${cols.map((c) => `<th>${c}</th>`).join('')}</tr></thead>
          <tbody>
            ${rows.map((r) => `<tr>${cols.map((c) => `<td>${r[c] ?? '-'}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      `;
    } catch (err) {
      wrap.innerHTML = `<p style="color:#b91c1c;">${err.message}</p>`;
    }
  }
};
window.ReportesView = ReportesView;

document.addEventListener('DOMContentLoaded', async () => {
  const statusEl = document.getElementById('dbStatus');
  try {
    const health = await ApiClient.request('/api/health');
    statusEl.textContent = `PostgreSQL OK (${health.postgresql.db})`;
    statusEl.classList.add('ok');
  } catch {
    statusEl.textContent = 'PostgreSQL desconectado';
    statusEl.classList.add('err');
  }

  const tabs = document.querySelectorAll('#mainTabs .tab');
  const panels = document.querySelectorAll('.tab-panel');
  const mountMap = {
    'mod-ab': () => window.ModuloABView.mount(document.getElementById('tab-mod-ab')),
    'mod-c': () => window.ModuloCView.mount(document.getElementById('tab-mod-c')),
    'mod-d': () => window.ModuloDView.mount(document.getElementById('tab-mod-d')),
    reportes: () => ReportesView.mount(document.getElementById('tab-reportes'))
  };

  tabs.forEach((btn) => {
    btn.onclick = () => {
      tabs.forEach((b) => b.classList.remove('active'));
      panels.forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
      mountMap[btn.dataset.tab]();
    };
  });

  mountMap['mod-ab']();
});
