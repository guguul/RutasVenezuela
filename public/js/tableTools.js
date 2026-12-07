/**
 * HEREDERO UNIVERSAL DE TABLAS (Búsqueda + Ordenamiento por Columnas + Paginado)
 * Cumple automáticamente con el requisito académico en TODAS las tablas Web
 * que no poseen paginado servidor propio (reportes, catálogos, anclajes,
 * horarios, eventos, vías, paradas, experiencias, evaluaciones y mockups en vivo).
 * Respeta las tablas con `.pagination` servidor ya implementada (CRUD-01/03/05/06/08).
 */
window.TableTools = {
  injectStyles() {
    if (document.getElementById('rv-table-tools-css')) return;
    const st = document.createElement('style');
    st.id = 'rv-table-tools-css';
    st.textContent = `
      .rv-tt-bar {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        margin: 8px 0 6px;
        padding: 8px 12px;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        font-size: 12px;
      }
      .rv-tt-search {
        min-width: 220px;
        max-width: 340px;
        flex: 1;
        padding: 6px 10px !important;
        border: 1px solid #cbd5e1 !important;
        border-radius: 6px !important;
        font-size: 12px !important;
        background: #fff !important;
        color: #1e293b !important;
      }
      .rv-tt-meta {
        display: flex;
        align-items: center;
        gap: 8px;
        color: #475569;
        font-weight: 600;
      }
      .rv-tt-size {
        width: auto !important;
        padding: 4px 8px !important;
        border: 1px solid #cbd5e1 !important;
        border-radius: 6px !important;
        font-size: 12px !important;
        background: #fff !important;
        color: #1e293b !important;
      }
      .rv-tt-pag {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        margin: 6px 0 12px;
        font-size: 12px;
        color: #475569;
      }
      .rv-tt-pag button {
        padding: 4px 10px;
        border: 1px solid #cbd5e1;
        background: #fff;
        color: #0f4c81;
        border-radius: 6px;
        font-weight: 700;
        font-size: 12px;
        cursor: pointer;
      }
      .rv-tt-pag button:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }
      th.rv-tt-sortable {
        cursor: pointer !important;
        user-select: none;
      }
      th.rv-tt-sortable:hover {
        background: #e2e8f0 !important;
      }
      @media print {
        .rv-tt-bar, .rv-tt-pag { display: none !important; }
      }
    `;
    document.head.appendChild(st);
  },

  parseValue(txt) {
    const clean = String(txt || '').trim();
    if (!clean) return { type: 'str', val: '' };
    const numStr = clean.replace(/^(Bs\.?\s*|#\s*)/i, '').replace(/\s*(m\.s\.n\.m\.|m|km\/h|km|MB|%|★)$/i, '').replace(/,/g, '.');
    if (/^-?\d+(\.\d+)?$/.test(numStr)) {
      return { type: 'num', val: parseFloat(numStr) };
    }
    return { type: 'str', val: clean.toLowerCase() };
  },

  isSingleAlertRow(rows) {
    return rows.length === 1 && rows[0].cells.length === 1 && Number(rows[0].cells[0].colSpan || 1) > 1;
  },

  shouldSkip(table) {
    if (!table || !table.tHead || !table.tBodies || !table.tBodies.length) return true;
    if (table.dataset.serverTable === '1') return true;
    if (table.nextElementSibling && table.nextElementSibling.classList.contains('pagination')) return true;
    if (table.closest('#abTerritorioSummary')) {
      // Allow territory summary tables to enhance cleanly
    }
    const rows = Array.from(table.tBodies[0].rows);
    if (!rows.length || this.isSingleAlertRow(rows)) return true;
    return false;
  },

  detachExisting(table) {
    if (table._rvBar && table._rvBar.parentNode) table._rvBar.parentNode.removeChild(table._rvBar);
    if (table._rvPag && table._rvPag.parentNode) table._rvPag.parentNode.removeChild(table._rvPag);
    table._rvBar = null;
    table._rvPag = null;
    delete table.dataset.rvEnhanced;
  },

  enhanceTable(table) {
    const tbody = table.tBodies[0];
    const currentRows = Array.from(tbody.rows);
    const sig = currentRows.map((r) => r.textContent.trim()).join('\n');

    if (table.dataset.rvEnhanced === '1') {
      // Si se reescribió tbody por AJAX sin reemplazar el elemento <table>
      if (table._rvSelfUpdate) return;
      if (table._rvOrigSig !== sig) {
        this.detachExisting(table);
      } else {
        return;
      }
    }

    if (this.shouldSkip(table)) return;

    this.injectStyles();
    table.dataset.rvEnhanced = '1';
    table._rvOrigSig = sig;

    const origRows = currentRows.slice();
    const state = { q: '', sortCol: -1, sortDir: 'ASC', page: 1, limit: origRows.length > 8 ? 6 : 10 };

    const bar = document.createElement('div');
    bar.className = 'rv-tt-bar';
    bar.innerHTML = `
      <label style="font-size:11px;font-weight:700;color:#475569;display:inline-flex;align-items:center;gap:6px;flex:1;">
        Buscar:
        <input type="text" class="rv-tt-search" placeholder="Filtrar filas por cualquier columna..." aria-label="Buscar en tabla" />
      </label>
      <div class="rv-tt-meta">
        <span class="rv-tt-count"></span>
        <label style="font-size:11px;font-weight:700;display:inline-flex;align-items:center;gap:4px;">
          Filas:
          <select class="rv-tt-size">
            <option value="5">5</option>
            <option value="6">6</option>
            <option value="10">10</option>
            <option value="25">25</option>
          </select>
        </label>
      </div>
    `;

    const pag = document.createElement('div');
    pag.className = 'rv-tt-pag';
    pag.innerHTML = `
      <span class="rv-tt-page-info"></span>
      <div style="display:flex;gap:6px;">
        <button type="button" class="rv-tt-prev">Anterior</button>
        <button type="button" class="rv-tt-next">Siguiente</button>
      </div>
    `;

    table.parentNode.insertBefore(bar, table);
    table.parentNode.insertBefore(pag, table.nextSibling);
    table._rvBar = bar;
    table._rvPag = pag;

    const searchInput = bar.querySelector('.rv-tt-search');
    const sizeSel = bar.querySelector('.rv-tt-size');
    const countSpan = bar.querySelector('.rv-tt-count');
    const pageInfo = pag.querySelector('.rv-tt-page-info');
    const prevBtn = pag.querySelector('.rv-tt-prev');
    const nextBtn = pag.querySelector('.rv-tt-next');
    sizeSel.value = String(state.limit);

    const ths = Array.from(table.tHead.rows[table.tHead.rows.length - 1]?.cells || []);
    ths.forEach((th, idx) => {
      if (!th.dataset.baseLabel) th.dataset.baseLabel = th.textContent.replace(/[▲▼]/g, '').trim();
      const lower = th.dataset.baseLabel.toLowerCase();
      if (lower.startsWith('acción') || lower.startsWith('acciones')) return;
      th.classList.add('rv-tt-sortable');
      th.onclick = () => {
        if (state.sortCol === idx) {
          state.sortDir = state.sortDir === 'ASC' ? 'DESC' : 'ASC';
        } else {
          state.sortCol = idx;
          state.sortDir = 'ASC';
        }
        state.page = 1;
        render();
      };
    });

    const render = () => {
      const q = state.q.trim().toLowerCase();
      let filtered = q ? origRows.filter((tr) => tr.textContent.toLowerCase().includes(q)) : origRows.slice();

      if (state.sortCol >= 0) {
        filtered.sort((a, b) => {
          const va = this.parseValue(a.cells[state.sortCol]?.textContent || '');
          const vb = this.parseValue(b.cells[state.sortCol]?.textContent || '');
          let cmp = 0;
          if (va.type === 'num' && vb.type === 'num') {
            cmp = va.val - vb.val;
          } else {
            cmp = String(va.val).localeCompare(String(vb.val), 'es', { numeric: true });
          }
          return state.sortDir === 'ASC' ? cmp : -cmp;
        });
      }

      ths.forEach((th, idx) => {
        if (!th.classList.contains('rv-tt-sortable')) return;
        const base = th.dataset.baseLabel;
        th.textContent = idx === state.sortCol ? `${base} ${state.sortDir === 'ASC' ? '▲' : '▼'}` : base;
      });

      const total = filtered.length;
      const totalPages = Math.max(1, Math.ceil(total / state.limit));
      if (state.page > totalPages) state.page = totalPages;
      const start = (state.page - 1) * state.limit;
      const visible = filtered.slice(start, start + state.limit);

      table._rvSelfUpdate = true;
      try {
        while (tbody.firstChild) tbody.removeChild(tbody.firstChild);
        if (visible.length) {
          visible.forEach((tr) => tbody.appendChild(tr));
        } else {
          const emptyTr = document.createElement('tr');
          const emptyTd = document.createElement('td');
          emptyTd.colSpan = Math.max(1, ths.length);
          emptyTd.textContent = 'Sin coincidencias para esta búsqueda.';
          emptyTd.style.color = '#64748b';
          emptyTr.appendChild(emptyTd);
          tbody.appendChild(emptyTr);
        }
        table._rvOrigSig = Array.from(tbody.rows).map((r) => r.textContent.trim()).join('\n');
      } finally {
        table._rvSelfUpdate = false;
      }

      countSpan.textContent = `${total} fila(s)`;
      pageInfo.textContent = `Página ${state.page} de ${totalPages} (${total} registros)`;
      prevBtn.disabled = state.page <= 1;
      nextBtn.disabled = state.page >= totalPages;
    };

    searchInput.oninput = () => {
      state.q = searchInput.value;
      state.page = 1;
      render();
    };
    sizeSel.onchange = () => {
      state.limit = Number(sizeSel.value) || 6;
      state.page = 1;
      render();
    };
    prevBtn.onclick = () => {
      if (state.page > 1) { state.page--; render(); }
    };
    nextBtn.onclick = () => {
      state.page++;
      render();
    };

    render();
  },

  scan(root = document) {
    const tables = root.querySelectorAll('table');
    tables.forEach((t) => this.enhanceTable(t));
  },

  observe() {
    if (this._observer) return;
    let scheduled = false;
    this._observer = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        this.scan(document);
      });
    });
    this._observer.observe(document.body, { childList: true, subtree: true });
    this.scan(document);
  }
};

window.addEventListener('DOMContentLoaded', () => {
  window.TableTools.observe();
});
