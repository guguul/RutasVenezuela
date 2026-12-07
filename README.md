# RutasVenezuela — Plataforma Turística, Patrimonial y Multimodal (UCAB INFO-02012)

Repositorio oficial del proyecto **RutasVenezuela** (*Cátedra de Sistemas de Bases de Datos — Dra. Marlene Goncalves*), integrando los artefactos de la **Entrega 1** (Modelado ERE, LPO, Modelo Relacional y Mockups) y la **Entrega 2** (Normalización Formal 1FN–BCNF, DDL/PL-pgSQL en PostgreSQL 16, Seguridad Total RBAC, Datos Semánticos y Aplicación Web OLTP bajo arquitectura MVC).

---

## Ambiente de Desarrollo Único y SGBD

| Componente | Tecnología Oficial del Equipo |
| :--- | :--- |
| **Sistema Gestor de BD Relacional (SGBD)** | **PostgreSQL 16** (PL/pgSQL nativo + extensión `pgcrypto`, sin PostGIS ni extensiones espaciales propietarias) |
| **Backend Web (MVC)** | **Node.js v20 LTS+** (`v24.13.0` verificada) + **Express 4** + driver **`pg`** |
| **Frontend Web (MVC + Mockups en Vivo)** | **HTML5, CSS3, JavaScript Vanilla**, **Leaflet 1.9.4** (alojado localmente en `/vendor/leaflet`), Motor **AR 3D WebRTC** + herramienta transversal de tablas (`paginado, búsqueda y ordenamiento por columnas`) |
| **Motor de Reportes** | **Reportes Nativos Integrados en la Aplicación Web** sobre vistas SQL (`vw_rep01` a `vw_rep05` + detalle) con exportación **CSV** y **PDF** |

---

## Equipo y Responsabilidad Modular (BD + Backend + Frontend MVC)

* **Gabriel** *(Líder Técnico — Módulos A y B)*:
  * **BD (`02`, `05`, `09`, `10`, `11`):** `19 tablas` (`ESTADO`, `MUNICIPIO`, `PARROQUIA`, `HITO`, `CATEGORIA_HITO`, `HITO_CLASIFICADO_CATEGORIA`, `HITO_HORARIOS_VISITA`, `EVENTO_CULTURAL`, `RECURSO_3D`, `PUNTO_ANCLAJE_RA`, `RUTA`, `RUTA_FIJA`, `RUTA_DINAMICA`, `VIA`, `VIA_CONECTA_VIA`, `VIA_MODOS_PERMITIDOS`, `PARADA_TRANSPORTE`, `HITO_PARADA_INMEDIATA`, `SECUENCIA_RUTA`), `RE-01`..`RE-15`, `16 triggers` (`11` trigger functions, incl. `DEFERRABLE`), `3 SPs`, `2 funciones de negocio`, `CC-01`..`CC-04` y `REP-01` (`vw_rep01_matriz_intermodalidad`).
  * **MVC:** [moduloAB.gabriel.model.js](src/models/moduloAB.gabriel.model.js) → [moduloAB.gabriel.controller.js](src/controllers/moduloAB.gabriel.controller.js) → [moduloAB.routes.js](src/routes/moduloAB.routes.js) → [moduloAB.gabriel.view.js](public/js/views/moduloAB.gabriel.view.js) + [mockups_live_db.js](mockups_entrega_1/mockups_live_db.js) + [mapVenezuela.js](public/js/views/mapVenezuela.js) + [arViewer.js](public/js/views/arViewer.js).
* **Javier Bonilla** *(Módulo C y Seguridad Total RBAC)*:
  * **BD (`03`, `06`, `08`, `09`, `10`, `11`):** `11 tablas` (`USUARIO`, `VISITANTE`, `GUIA`, `COMERCIO_ALIADO`, `INSTITUCION`, `GUIA_IDIOMA`, `GUIA_ESPECIALIDAD`, `SERVICIO_COMERCIAL`, `SERVICIO_DISPONIBLE_EN_RUTA`, `GUIA_ACOMPANA_RUTA`, `CREDENCIAL_ACCESO`), `RL-C01`..`RL-C10`, `14 triggers`, `10 SPs`, `4 funciones de negocio` (incl. `pgcrypto` bcrypt), **Seguridad Total** (`6 roles NOLOGIN`, `5 cuentas LOGIN`, privilegios por tabla/columna/rutina), `CC-05`, `CC-06`, `CC-09`, `REP-02` (`vw_rep02_redencion_credenciales` + `vw_rep02_detalle_credenciales`) y `REP-05` (`vw_rep05_monitoreo_comercios_y_servicios`).
  * **MVC:** [moduloC.javier.model.js](src/models/moduloC.javier.model.js) → [moduloC.javier.controller.js](src/controllers/moduloC.javier.controller.js) → [moduloC.routes.js](src/routes/moduloC.routes.js) → [moduloC.javier.view.js](public/js/views/moduloC.javier.view.js).
  * **ERE y Documentación del Módulo C:** ERE de la Entrega 1 [modelo_ere_modulo_c.png](database/entrega_1/modelo_ere_modulo_c.png) (también `.pdf` y `.xml`) y [Documentacion_Tecnica_Modulo_C_Javier_Bonilla.md](docs/entrega_2/Documentacion_Tecnica_Modulo_C_Javier_Bonilla.md).
* **Marian Reverol** *(Módulo D)*:
  * **BD (`04`, `07`, `09`, `10`, `11`):** `4 tablas` (`EXPERIENCIA_PROMOCIONAL` con PK compuesta `{titulo_exp, fecha_activacion}`, `INCIDENCIA` XOR, entidad débil `PRORROGA`, `EVALUACION`), `RL-D01`..`RL-D05`, `3 triggers`, `2 SPs`, `1 función de negocio`, `CC-07`, `CC-08`, `REP-03` (`vw_rep03_rendimiento_experiencias`) y `REP-04` (`vw_rep04_semaforo_incidencias`).
  * **MVC:** [moduloD.marian.model.js](src/models/moduloD.marian.model.js) → [moduloD.marian.controller.js](src/controllers/moduloD.marian.controller.js) → [moduloD.routes.js](src/routes/moduloD.routes.js) → [moduloD.marian.view.js](public/js/views/moduloD.marian.view.js).

---

## Estructura del Repositorio

```text
RutasVenezuela/
├── database/
│   ├── entrega_1/               # ERE XML/Draw.io/PDF/PNG base y corregidos
│   └── entrega_2/
│       ├── ere/                 # ERE corregidos en PDF (Módulos A/B y D)
│       └── sql/                 # Scripts maestros 00 a 11 (DROP, DDL, PL/pgSQL, RBAC, Datos, Vistas, Pruebas)
├── docs/
│   ├── entrega_1/               # Documentación consolidada Entrega 1
│   └── entrega_2/               # Planificación, Normalización 1FN–BCNF y Documentación DDL/Triggers
├── mockups_entrega_1/           # Interfaz Visual Airbnb + Mapa Real VE + Visor RA 3D en vivo (PostgreSQL 16)
├── src/
│   ├── config/db.js             # Pool pg + transacciones con SET LOCAL ROLE y mapeo SQLSTATE (P0001, 23505, 23514, 42501)
│   ├── models/                  # Capa Modelo MVC (Gabriel, Javier, Marian)
│   ├── controllers/             # Capa Controlador MVC (controllerUtils.js: JSON, HTTP status, CSV)
│   ├── routes/                  # Enrutadores Express (/api/modulo-ab, /api/modulo-c, /api/modulo-d)
│   ├── views/index.html         # Consola Tabular SQL / RBAC (/)
│   └── app.js                   # Configuración Express y archivos estáticos
├── public/                      # Frontend MVC (styles.css, api.js, tableTools.js, rbacBanner.js, vistas por integrante)
├── .env.example                 # Variables de entorno plantilla para conexión a PostgreSQL
├── server.js                    # Punto de entrada Node.js (puerto 3000)
└── package.json
```

---

## Despliegue Paso a Paso desde Cero

### Paso 1. Prerrequisitos
* **PostgreSQL 16** instalado y en ejecución (`psql` y `createdb` disponibles).
* **Node.js v20 LTS+** y **npm**.
* **Git**.

### Paso 2. Clonar el Repositorio e Instalar Dependencias Web
```bash
git clone https://github.com/guguul/RutasVenezuela.git
cd RutasVenezuela
npm install
```

### Paso 3. Configurar Variables de Entorno (`.env`)
Copia `.env.example` a `.env`:
```bash
# En Linux / macOS:
cp .env.example .env

# En Windows PowerShell:
copy .env.example .env
```
El archivo `.env.example` ya viene preconfigurado con la cuenta operativa `usr_admin_rv` que crea el script `08_seguridad_rbac_e_indices.sql`:
```env
PORT=3000
PGHOST=localhost
PGPORT=5432
PGDATABASE=rutas_venezuela
PGUSER=usr_admin_rv
PGPASSWORD=RvAdmin#2026!
```
*(Si prefieres conectar el pool directamente con tu superusuario `postgres`, ajusta `PGUSER` y `PGPASSWORD`, aunque el servidor aplica en cada transacción `SET LOCAL ROLE <rol>` conforme al selector RBAC o actor autenticado).*

### Paso 4. Crear la Base de Datos y Ejecutar el Script Maestro SQL
Desde una terminal con acceso a `psql`:
```bash
createdb -U postgres rutas_venezuela
cd database/entrega_2/sql
psql -U postgres -d rutas_venezuela -f 00_master_rutas_venezuela.sql
```
El script maestro **`00_master_rutas_venezuela.sql`** ejecuta en orden estricto (`ON_ERROR_STOP on`, codificación `UTF8`):
1. `01_drop_schema.sql`: Limpieza idempotente de tablas, secuencias, vistas, funciones, procedimientos y roles.
2. `02_ddl_tablas_modulo_ab_gabriel.sql`, `03_ddl_tablas_modulo_c_javier.sql`, `04_ddl_tablas_modulo_d_marian.sql`: Creación de las **34 tablas**, claves primarias simples/compuestas, foráneas, `UNIQUE` y `CHECK`.
3. `05_triggers_plpgsql_modulo_ab_gabriel.sql`, `06_triggers_plpgsql_modulo_c_javier.sql`, `07_triggers_plpgsql_modulo_d_marian.sql`: Instalación de **24 funciones**, **15 Stored Procedures** y **33 Triggers PL/pgSQL** (incluyendo `CONSTRAINT TRIGGER DEFERRABLE`).
4. `08_seguridad_rbac_e_indices.sql`: Revocación a `PUBLIC`, **6 roles de negocio** (`rol_admin_bd`, `rol_institucion`, `rol_guia`, `rol_comercio`, `rol_visitante`, `rol_anonimo`), **5 cuentas `LOGIN`**, privilegios granulares por tabla/columna/rutina y **16 índices B+**.
5. `09_datos_prueba_venezuela.sql`: Carga de datos realistas venezolanos en **las 34 tablas** (ninguna entidad queda vacía).
6. `10_consultas_complejas_y_reportes.sql`: Creación de las **6 vistas SQL de reportes** (`REP-01` a `REP-05` + detalle) y ejecución de **CC-01** a **CC-09**.
7. `11_pruebas_triggers_y_crud_en_vivo.sql`: Batería automatizada que provoca rechazos controlados (`P0001`, `23505`, `23514`, `42501`) y flujos exitosos de extremo a extremo.

La salida final debe mostrar **`>>> INSTALACIÓN Y VERIFICACIÓN COMPLETADAS EXITOSAMENTE.`** sin errores.

### Paso 5. Iniciar la Aplicación Web MVC
Vuelve a la raíz del proyecto e inicia el servidor:
```bash
cd ../../..
npm start
```
Verás en consola: `RutasVenezuela MVC activo en http://localhost:3000`.

### Paso 6. Uso de Ambas Interfaces Web y Credenciales de Prueba
* **`http://localhost:3000/` — Consola Tabular OLTP y Seguridad RBAC:**
  * Pestañas modulares (**Módulos A y B — Gabriel**, **Módulo C — Javier**, **Módulo D — Marian** y **Centro Integrado de Reportes REP-01 a REP-05**).
  * Todas las tablas cuentan con **búsqueda, ordenamiento dinámico por columnas y paginado** (`LIMIT/OFFSET` con whitelist en backend y `tableTools.js` en vistas secundarias).
  * Cambia el selector **`Rol Activo RBAC`** arriba a la derecha para comprobar en vivo permisos `200 OK` vs bloqueos reales de PostgreSQL `403 [42501]`.
  * En **Centro Integrado de Reportes**, descarga cada reporte en **CSV** o imprímelo/expórtalo en **PDF**.
* **`http://localhost:3000/mockups/rutas_venezuela_mockups.html` — Interfaz Visual En Vivo:**
  * Conectada en tiempo real a las mismas APIs PostgreSQL: **Mapa Real de Venezuela (Leaflet + respaldo geodésico offline)** con los 11+ hitos reales, clic en cualquier hito abre su **Ficha Integral `CC-01`**, **Visor RA 3D WebRTC (`CC-03`)** en el smartphone y las 11 vistas actualizadas en vivo.
* **Credenciales semilla de prueba** (contraseña común: `RutasVzla#2026`):
  * **Visitante:** Cédula `29451022` (Valeria Rojas)
  * **Guía:** `RTN-48912` / Licencia `MPPTT-GUIA-4891` (Pedro Lander) o `RTN-00412` / `MPPTT-GUIA-8821` (Carlos Mendoza)
  * **Comercio Aliado:** `J-40819283-1` o `J-40912834-1`
  * **Ente Público / Institución:** `G-20004512-9` (IPC)

---

## Fuentes de Reportes del Sistema
Todos los reportes son **nativos en la aplicación Web MVC** generados desde vistas PostgreSQL:
* **SQL (Vistas):** [database/entrega_2/sql/10_consultas_complejas_y_reportes.sql](database/entrega_2/sql/10_consultas_complejas_y_reportes.sql) (`vw_rep01_matriz_intermodalidad`, `vw_rep02_redencion_credenciales`, `vw_rep02_detalle_credenciales`, `vw_rep03_rendimiento_experiencias`, `vw_rep04_semaforo_incidencias`, `vw_rep05_monitoreo_comercios_y_servicios`).
* **Backend (JSON + exportación CSV):** `src/controllers/moduloAB.gabriel.controller.js` (`REP-01`), `src/controllers/moduloC.javier.controller.js` (`REP-02`, `REP-05`) y `src/controllers/moduloD.marian.controller.js` (`REP-03`, `REP-04`).
* **Frontend (Tabla interactiva + PDF vía `window.print()`):** [public/js/app.js](public/js/app.js) (`ReportesView`), [public/js/views/moduloC.javier.view.js](public/js/views/moduloC.javier.view.js) y [mockups_entrega_1/rutas_venezuela_mockups.html](mockups_entrega_1/rutas_venezuela_mockups.html).
