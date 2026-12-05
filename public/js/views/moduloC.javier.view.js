/**
 * CAPA VISTA (MVC) — Módulo C: Actores, Credenciales y Servicios
 * Responsable / Autor: Javier Bonilla (INFO-02012 — UCAB)
 *
 * Aviso temporal mientras se reconstruye el Módulo C (versión 2): la base de
 * datos ya usa el nuevo esquema de actores y las pantallas nuevas llegan en
 * los siguientes commits.
 */
const ModuloCView = {
  mount(container) {
    container.innerHTML = `
      <div class="card">
        <h2>Módulo C — Javier Bonilla (versión 2 en construcción)</h2>
        <p>
          Esta pestaña se está reconstruyendo según el ERE del Módulo C: actores con
          contraseña cifrada, credenciales como pases digitales y seguridad por roles.
        </p>
        <p>
          Mientras tanto, los reportes <strong>REP-02</strong> y <strong>REP-05</strong>
          siguen disponibles en el Centro de Reportes.
        </p>
      </div>
    `;
  }
};

window.ModuloCView = ModuloCView;
