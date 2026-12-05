# Guía Paso a Paso: Instalación, Navegación Modular y Preparación de Defensa — RutasVenezuela (Entrega 2)

> **Propósito de este documento:** Servir como manual práctico de arranque en cualquier computador (empezando por la verificación local de Gabriel y luego en las máquinas de Javier, Marian o la evaluación final) y como guía de estudio para asociar cada acción visible en la página web con su flujo MVC, tablas, restricciones, triggers, procedimientos almacenados y documentos teóricos.

---

## PARTE 1. REQUISITOS Y PUESTA EN MARCHA EN MÁQUINA LOCAL

### 1.1. Requisitos de Software (para cualquier computador)
1. **Git** (`git --version`) — Para clonar el repositorio `https://github.com/guguul/RutasVenezuela.git` y bajar cambios (`git pull`).
2. **PostgreSQL 16** (incluye `psql`, `createdb` y `pgAdmin 4`) — Motor relacional OLTP oficial del proyecto.
   * *En Windows con instalador oficial:* al instalar PostgreSQL, anota la contraseña que fijes para el superusuario `postgres` y asegúrate de incluir `C:\Program Files\PostgreSQL\16\bin` en la variable de entorno `PATH`.
3. **Node.js (v20 LTS o superior, probado en v24.13.0)** y **npm** (`node -v`, `npm -v`) — Para ejecutar el backend y servidor web MVC.
4. **Navegador Web moderno** (Google Chrome, Edge o Firefox).

---

### 1.2. Opción A — Arranque Inmediato en ESTA Máquina (Gabriel, prueba rápida)
En este equipo ya se instaló PostgreSQL 16.6 portable en `C:\Users\Personal\pgsql_dist` y el clúster inicializado en `C:\Users\Personal\pgdata_rutas` con la base de datos `rutas_venezuela` cargada.

1. **Encender PostgreSQL (deja esta ventana abierta o ejecútala en segundo plano):**
   ```powershell
   & "C:\Users\Personal\pgsql_dist\pgsql\bin\pg_ctl.exe" -D "C:\Users\Personal\pgdata_rutas" -l "C:\Users\Personal\pg_rutas.log" start
   ```
2. *(Opcional, si deseas reiniciar y recargar los 12 scripts SQL desde cero):*
   ```powershell
   cd "C:\Users\Personal\Documents\.UCAB\5to SEMESTRE\ProyectoBD\RutasVenezuela\database\entrega_2\sql"
   & "C:\Users\Personal\pgsql_dist\pgsql\bin\psql.exe" -U postgres -d rutas_venezuela -f 00_master_rutas_venezuela.sql
   ```
3. **Iniciar la aplicación Web MVC:**
   ```powershell
   cd "C:\Users\Personal\Documents\.UCAB\5to SEMESTRE\ProyectoBD\RutasVenezuela"
   npm start
   ```
4. **Abrir el navegador en:** `http://localhost:3000`
   * Verifica en la barra superior derecha que la píldora muestre **`PostgreSQL OK (rutas_venezuela)`** en color verde.
5. **Al terminar de probar, apagar PostgreSQL limpiamente:**
   ```powershell
   & "C:\Users\Personal\pgsql_dist\pgsql\bin\pg_ctl.exe" -D "C:\Users\Personal\pgdata_rutas" stop -m fast
   ```

---

### 1.3. Opción B — Instalación desde Cero en Otra Máquina (`git clone` / `git pull`)
Esto es exactamente lo que debe ejecutarse en una máquina limpia (computadora de Javier, Marian o equipo de corrección):

1. **Clonar el repositorio e instalar dependencias Node.js:**
   ```powershell
   git clone https://github.com/guguul/RutasVenezuela.git
   cd RutasVenezuela
   npm install
   ```
   *(Si ya estaba clonado, solo ejecuta `git pull origin main` y `npm install`).*
2. **Crear archivo de variables de entorno `.env`:**
   ```powershell
   copy .env.example .env
   ```
   El contenido por defecto ya apunta a la cuenta operativa creada por el script de seguridad:
   * `PGHOST=localhost`, `PGPORT=5432`, `PGDATABASE=rutas_venezuela`
   * `PGUSER=usr_admin_rv`, `PGPASSWORD=RvAdmin#2026!`
3. **Crear la base de datos y ejecutar el script maestro PostgreSQL:**
   ```powershell
   createdb -U postgres rutas_venezuela
   cd database\entrega_2\sql
   psql -U postgres -d rutas_venezuela -f 00_master_rutas_venezuela.sql
   ```
   *(Te pedirá la contraseña de `postgres` de esa máquina una sola vez si `pg_hba.conf` usa `scram-sha-256`).*
   **Salida esperada sin errores:**
   * Creación de **30 tablas** (`02`, `03`, `04`).
   * Instalación de **18 funciones**, **11 Stored Procedures** y Triggers (`05`, `06`, `07`).
   * Creación de **5 roles** (`rol_admin_bd`, `rol_institucion`, `rol_guia`, `rol_comercio`, `rol_visitante`), **5 cuentas LOGIN** (`usr_admin_rv`, `usr_ipc_patrimonio`, `usr_guia_carlos`, `usr_comercio_cacao`, `usr_visitante_portal`) y **14 índices B+** (`08`).
   * Carga de datos semilla en **30/30 tablas** (`09`).
   * Creación de **5 vistas de reportes** (`vw_rep01` a `vw_rep05`) y ejecución de **CC-01 a CC-08** (`10`).
   * Mensajes `NOTICE: [OK ...]` de rechazo controlado `SQLSTATE P0001` para todos los triggers (`11`), cerrando con **`>>> INSTALACIÓN Y VERIFICACIÓN COMPLETADAS EXITOSAMENTE.`**
4. **Volver a la raíz, arrancar el servidor y probar:**
   ```powershell
   cd ..\..\..
   npm start
   ```
   Abrir `http://localhost:3000`.

### 1.4. Solución Rápida de Problemas Comunes
| Síntoma | Causa Probable | Solución |
| :--- | :--- | :--- |
| Píldora roja `PostgreSQL desconectado` | El servicio de PostgreSQL está apagado o la clave/puerto en `.env` no coincide. | Iniciar servicio PostgreSQL (`pg_ctl start` o `services.msc` → `postgresql-x64-16`) y verificar `PORT=5432` y `PGPASSWORD` en `.env`. |
| `psql` no se reconoce en terminal | `bin\` de PostgreSQL no está en el `PATH`. | Usar ruta completa `"C:\Program Files\PostgreSQL\16\bin\psql.exe"` (o abrir *SQL Shell (psql)*). |
| Error `403 Permiso Denegado por Seguridad RBAC` | El selector superior `Rol Activo RBAC` tiene un rol sin permiso para esa operación o reporte (ej. `rol_visitante` intentando abrir `REP-02` o crear un Hito). | Cambiar el selector superior a `rol_admin_bd` o al rol autorizado según la matriz RBAC. |
| Error `relation ... does not exist` | No se ejecutó `00_master_rutas_venezuela.sql` sobre la BD `rutas_venezuela`. | Ejecutar `psql -U postgres -d rutas_venezuela -f 00_master_rutas_venezuela.sql`. |

---

## PARTE 2. GUÍA DE NAVEGACIÓN POR INTEGRANTE (DOCUMENTACIÓN ↔ WEB ↔ BASE DE DATOS)

### 2.1. Gabriel — Módulos A y B (Territorio, Hitos, RA, Rutas, Paradas y Vías)

#### A. Dónde encontrar tu trabajo en los documentos
* `docs/entrega_2/Planificacion_Entrega_2.docx`: Secciones 2, 3, 4.1, 5 y 6 (`RE-01` a `RE-15`).
* `docs/entrega_2/Normalizacion_Formal_Entrega_2.docx`: Sección 2 (depuración 1FN de `HITO` y `estado_operativo` en `PARADA_TRANSPORTE`) y Sección 3 (tablas `3.1 ESTADO` a `3.19 VIA_MODOS_PERMITIDOS`).
* `docs/entrega_2/Documentacion_Tecnica_DDL_Triggers_Entrega_2.docx`: Sección 3.1 (9 Triggers, 3 SPs y 2 Funciones) y Sección 6 (`CC-01`..`CC-04`, `REP-01`).
* `database/entrega_1/modelo_ere_modulo_ab.xml` y `modelo_ere_integrado_completo.xml`.

#### B. Trazabilidad de archivos en código (`RutasVenezuela/`)
* **Base de Datos:** `02_ddl_tablas_modulo_ab_gabriel.sql` (19 tablas), `05_triggers_plpgsql_modulo_ab_gabriel.sql`, `09_datos_prueba_venezuela.sql` (Bloques 1 y 2), `10_consultas_complejas_y_reportes.sql` (`vw_rep01_matriz_intermodalidad`, `CC-01`..`CC-04`).
* **Backend MVC:** `src/models/moduloAB.gabriel.model.js` → `src/controllers/moduloAB.gabriel.controller.js` → `src/routes/moduloAB.routes.js`.
* **Frontend MVC:** `public/js/views/moduloAB.gabriel.view.js` (pestaña **`Módulos A y B — Gabriel (Hitos, RA y Rutas)`**).

#### C. Recorrido práctico paso a paso (Qué mostrar y qué ocurre en la BD)
1. **`CRUD-01: Hitos y Ficha CC-01`:**
   * Prueba buscar `"Panteón"`, ordenar haciendo clic en `Elevación` y usar `Anterior / Siguiente` → ejecuta `listarHitos()` con `COUNT(*) OVER()` y `ORDER BY` seguro por whitelist sobre `HITO` + `ESTADO`.
   * Clic en **`Ficha CC-01`** → ejecuta `GET /api/modulo-ab/hitos/1/ficha-cc01` (`JOIN` de `HITO`, `ESTADO`, `HITO_CLASIFICADO_CATEGORIA`, `CATEGORIA_HITO`, `SECUENCIA_RUTA`, `RUTA` con `STRING_AGG`).
   * Crea un hito en `Registrar Hito (SP)` → llama a `CALL sp_registrar_hito_con_horario(...)` insertando atómicamente en `HITO`, `HITO_CLASIFICADO_CATEGORIA` y `HITO_HORARIOS_VISITA`.
   * Prueba `Borrado Lógico` → ejecuta `DELETE /api/modulo-ab/hitos/:id`, que NO hace `DELETE` físico, sino `UPDATE HITO SET estado_op = 'Cerrado permanente'` preservando la integridad referencial histórica.
2. **`CRUD-02: Anclajes RA y Proyección CC-03`:**
   * Intenta registrar un anclaje con `id_hito = 7` (Catedral de Coro, en estado `'Restauracion'`) → se dispara `trg_re02_hito_operativo_ra` (`fn_validar_hito_operativo_ra`) y la página muestra el rechazo `422 [P0001] RE-02`.
   * Clic en **`Calcular Modelos en Radio`** → ejecuta `CC-03` llamando a `fn_calcular_distancia_3d_m()` sobre `NUMERIC` (aritmética euclidiana 3D pura sin PostGIS).
3. **`CRUD-03: Rutas 7A, Secuencia XOR y CC-02`:**
   * Prueba filtros, ordenamiento y paginado sobre `RUTA` + `LEFT JOIN RUTA_FIJA` / `RUTA_DINAMICA`.
   * Clic en **`Ver Secuencia XOR`** → muestra `SECUENCIA_RUTA` donde cada fila tiene `id_hito` o `cod_terminal`, nunca ambos (`chk_secuencia_xor`, `RE-06`).
   * Crea una ruta `Fija` o `Dinámica` con `id_hito_origen = 4` (Chacao) dejando `cod_estado_inicio = 'DC'` y `nombre_mun_inicio = 'Libertador'` → se dispara `trg_re07_inicio_ruta_municipio` (`RE-07`) rechazando la inconsistencia territorial. Luego corrige `id_hito_origen = 1` y verifica que `sp_crear_ruta_fija_inicial` / `sp_crear_ruta_dinamica_inicial` insertan en `RUTA`, en la subclase 7A y en las 2 escalas iniciales pasando los `CONSTRAINT TRIGGER DEFERRABLE` (`RE-10` y `RE-12`) al ejecutar `COMMIT`.
4. **`CRUD-04: Red Vial, Modos y Paradas CC-04` + `REP-01`:**
   * En el formulario `Agregar Modo a Vía`, deja `id_via = 5` (*Sendero Parque del Este*, `sendero_peatonal`) y selecciona `bus` → se dispara `trg_re15_modo_infra_insert` (`RE-15`) mostrando rechazo `422 [P0001]`.
   * Ve a **`Centro de Reportes` → `REP-01 (Gabriel)`** → consulta `vw_rep01_matriz_intermodalidad` y prueba `Descargar CSV`.

---

### 2.2. Javier Bonilla — Módulo C (Actores 7A, Credenciales, Servicios y Seguridad Total)

#### A. Dónde encontrar tu trabajo en los documentos
* `docs/entrega_2/Planificacion_Entrega_2.docx`: Secciones 2, 4.2 y 6 (`RL-C01` a `RL-C05`).
* `docs/entrega_2/Normalizacion_Formal_Entrega_2.docx`: Sección 2.3 (claves alternas `UNIQUE`) y Sección 4 (tablas `4.1 USUARIO` a `4.7 SERVICIO_COMERCIAL`).
* `docs/entrega_2/Documentacion_Tecnica_DDL_Triggers_Entrega_2.docx`: Sección 3.2 (Triggers, 6 SPs, 1 Función) y Sección 4 (**Seguridad Lógica Total**: 5 Roles, 5 Cuentas LOGIN, Privilegios de Sistema y de Objeto).
* `database/entrega_1/modelo_ere_modulo_c.xml` y `modelo_ere_integrado_completo.xml`.

#### B. Trazabilidad de archivos en código (`RutasVenezuela/`)
* **Base de Datos:** `03_ddl_tablas_modulo_c_javier.sql` (7 tablas + índice único parcial `uq_credencial_activa_por_usuario`), `06_triggers_plpgsql_modulo_c_javier.sql`, `08_seguridad_rbac_e_indices.sql` (Roles, Cuentas y Privilegios), `10_consultas_complejas_y_reportes.sql` (`vw_rep02_redencion_credenciales`, `vw_rep05_monitoreo_comercios_y_servicios`, `CC-05`, `CC-06`).
* **Backend MVC:** `src/models/moduloC.javier.model.js` → `src/controllers/moduloC.javier.controller.js` → `src/routes/moduloC.routes.js` (+ `src/config/db.js` para `SET LOCAL ROLE`).
* **Frontend MVC:** `public/js/views/moduloC.javier.view.js` (pestaña **`Módulo C — Javier Bonilla (Actores y Credenciales)`**).

#### C. Recorrido práctico paso a paso (Qué mostrar y qué ocurre en la BD)
1. **`CRUD-05: Padrón Unificado de Actores (Opción 7A Navathe)`:**
   * Filtra por `Visitante`, `Guia`, `Comercio` o `Institucion`, ordena por columna y navega páginas.
   * Clic en **`Directorio Ranking Guías (CC-05)`** → ejecuta consulta con `DENSE_RANK() OVER (ORDER BY g.anos_experiencia DESC, g.tarifa_horaria_bs ASC)` sobre `GUIA JOIN USUARIO`.
   * Prueba el formulario dinámico **`Alta Atómica de Subclases 7A`**: cambia el selector entre las 4 subclases y registra un nuevo actor (llama a `sp_registrar_visitante`, `sp_registrar_guia`, `sp_registrar_comercio` o `sp_registrar_institucion`, cumpliendo `RL-C05` al insertar superclase + subclase dentro de la misma transacción antes del `COMMIT` diferido).
2. **`CRUD-06 / CC-06: Credenciales Digitales SHA-256`:**
   * Emite una nueva credencial para `id_usuario = 1` ingresando un hash único de 64 caracteres → `sp_emitir_credencial` revoca la credencial `'Activa'` previa e inserta la nueva cumpliendo el índice único parcial `uq_credencial_activa_por_usuario` (`RL-C01`).
   * Copia el token activo de Valeria (`d9e8f7a654b3c210e9f8d7c6b5a4938271605f4e3d2c1b0a9f8e7d6c5b4a3f2e`), pégalo en el buscador y pulsa **`Validar Token (CC-06)`** → ejecuta `fn_verificar_credencial_vigente()`.
   * Prueba **`Revocar (SP)`** sobre una fila activa → llama a `sp_revocar_credencial`.
3. **Servicios Comerciales y Reportes `REP-02` / `REP-05`:**
   * Crea y elimina un servicio en `SERVICIO_COMERCIAL` (con `rol_comercio` o `rol_admin_bd`).
   * Ve a **`Centro de Reportes`** → abre `REP-02 (Javier)` (`vw_rep02_redencion_credenciales`) y `REP-05 (Javier)` (`vw_rep05_monitoreo_comercios_y_servicios`).
4. **Demostración de Seguridad Total RBAC (Clave en tu defensa):**
   * En la barra superior cambia **`Rol Activo RBAC`** a `rol_visitante`, luego ve a `Centro de Reportes` e intenta abrir **`REP-02 (Javier)`** → PostgreSQL devuelve `HTTP 403 [42501] permission denied for view vw_rep02_redencion_credenciales`.
   * Cambia a `rol_comercio` e intenta abrir **`REP-05 (Javier)`** → `200 OK`, pero si intentas abrir `REP-01` → `403`. Así demuestras en vivo que el control de acceso vive en PostgreSQL (`SET LOCAL ROLE`), no solo en JavaScript.

---

### 2.3. Marian Reverol — Módulo D (Experiencias, Incidencias XOR, Prórrogas y Evaluaciones)

#### A. Dónde encontrar tu trabajo en los documentos
* `docs/entrega_2/Planificacion_Entrega_2.docx`: Secciones 2, 4.3 y 6 (`RL-D01` a `RL-D05`).
* `docs/entrega_2/Normalizacion_Formal_Entrega_2.docx`: Sección 2.4 (`EVALUACION` XOR), Sección 2.5 (**corrección ERE de clave primaria compuesta `{titulo_exp, fecha_activacion}` en `EXPERIENCIA_PROMOCIONAL`**) y Sección 5 (tablas `5.1` a `5.4`).
* `docs/entrega_2/Documentacion_Tecnica_DDL_Triggers_Entrega_2.docx`: Sección 3.3 (3 Triggers, 2 SPs y 1 Función) y Sección 6 (`CC-07`, `CC-08`, `REP-03`, `REP-04`).
* `database/entrega_1/modelo_ere_modulo_d.xml` y `modelo_ere_integrado_completo.xml` (con `titulo_exp` y `fecha_activacion` subrayados como clave compuesta).

#### B. Trazabilidad de archivos en código (`RutasVenezuela/`)
* **Base de Datos:** `04_ddl_tablas_modulo_d_marian.sql` (4 tablas), `07_triggers_plpgsql_modulo_d_marian.sql`, `09_datos_prueba_venezuela.sql` (Bloque 4), `10_consultas_complejas_y_reportes.sql` (`vw_rep03_rendimiento_experiencias`, `vw_rep04_semaforo_incidencias`, `CC-07`, `CC-08`).
* **Backend MVC:** `src/models/moduloD.marian.model.js` → `src/controllers/moduloD.marian.controller.js` → `src/routes/moduloD.routes.js`.
* **Frontend MVC:** `public/js/views/moduloD.marian.view.js` (pestaña **`Módulo D — Marian Reverol (Incidencias y Experiencias)`**).

#### C. Recorrido práctico paso a paso (Qué mostrar y qué ocurre en la BD)
1. **`CRUD-08: Monitor de Incidencias XOR y Entidad Débil PRÓRROGA`:**
   * Filtra por severidad/estado, ordena por columnas y usa paginación.
   * Reporta una nueva incidencia seleccionando `Afecta Vía (XOR)` o `Afecta Hito (XOR)` → `chk_incidencia_xor` (`RL-D01`) garantiza exclusión mutua estricta; además, como `id_usuario_reportante = 1` es Visitante, `trg_flujo_incidencia` obliga a que nazca en `'Reportada'`.
   * Clic en **`Prórrogas (2)`** en `INC-2026-002` → muestra las prórrogas `1` y `2` (entidad débil con PK `{num_reporte, num_prorroga}`).
   * En el formulario `Solicitar Prórroga Progresiva`, prueba primero poner una fecha **anterior o igual** a `2027-01-05` (ej. `2026-12-30`) → se dispara `trg_rld02_prorroga_progresiva` (`RL-D02`) mostrando rechazo `422 [P0001]`. Luego pon `2027-01-20` → `sp_solicitar_prorroga_incidencia` asigna automáticamente `num_prorroga = 3` y actualiza `INCIDENCIA.fecha_est_resolucion`.
   * Clic en **`Cerrar (IPC)`** → ejecuta `sp_cerrar_incidencia_institucional`, verificando que el usuario `10` pertenezca a `INSTITUCION`.
2. **`CRUD-07: Experiencias Promocionales (Clave Compuesta {titulo_exp, fecha_activacion})`:**
   * Crea una experiencia ingresando `titulo_exp` + `fecha_activacion` (clave primaria compuesta) y `codigo_promocional` (clave alterna `UNIQUE`). Si intentas duplicar exactamente el mismo título en la misma fecha de activación, PostgreSQL rechaza con `409 [23505] pk_experiencia_promocional`. Si cambias la `fecha_activacion` a otro mes con el mismo título, sí lo permite!
   * Clic en **`Consultar Experiencias Vigentes (CC-07)`** → calcula `precio_final_pase_bs` cruzando con `COMERCIO_ALIADO` y `SERVICIO_COMERCIAL`.
3. **`CRUD-09 / CC-08: Evaluaciones Antifraude` + `REP-03` y `REP-04`:**
   * Publica una evaluación eligiendo `Evalúa Ruta` o `Evalúa Hito` (`chk_eval_objeto_xor`), calificación `1..5` (`RL-D04`) y marca verificada (`trg_rld05_evaluacion_verificada` verifica que el visitante posea credencial en `CREDENCIAL_ACCESO`).
   * Clic en **`Consultar Reputación Antifraude (CC-08)`** → filtra `WHERE marca_verificada = TRUE`.
   * En **`Centro de Reportes`** abre `REP-03 (Marian)` y `REP-04 (Marian)`.

---

## PARTE 3. BANCO DE PREGUNTAS DE DEFENSA (TRAZABILIDAD PÁGINA WEB ↔ BASE DE DATOS)

La profesora evalúa que cada integrante sepa **asociar lo que hace la interfaz web con su implementación real en PostgreSQL** y justificar sus decisiones de diseño:

1. **P: ¿Si hago clic en "Registrar Hito (SP)" en la pantalla de Gabriel, qué tablas se modifican y en qué archivo está el código?**
   * **R:** El frontend (`moduloAB.gabriel.view.js`) envía un `POST /api/modulo-ab/hitos` al controlador (`moduloAB.gabriel.controller.js`), el modelo (`moduloAB.gabriel.model.js`) abre una transacción `BEGIN ... COMMIT` con `SET LOCAL ROLE` y llama a `CALL sp_registrar_hito_con_horario(...)` (definido en `05_triggers_plpgsql_modulo_ab_gabriel.sql`). Ese SP inserta en `HITO`, captura `RETURNING id_hito`, inserta en `HITO_CLASIFICADO_CATEGORIA` y en `HITO_HORARIOS_VISITA`.

2. **P: ¿Por qué en `HITO` no aparecen las horas de apertura y cierre si un museo tiene horario distinto los domingos?**
   * **R:** Porque en 1FN no se permiten grupos repetitivos ni atributos multivaluados. Por el Paso 6 de Navathe se extrajeron hacia la tabla satélite `HITO_HORARIOS_VISITA(id_hito, dia_semana, hora_apertura, hora_cierre)`, dejando `HITO` en 1FN, 2FN, 3FN y BCNF.

3. **P: ¿Por qué usaron `NUMERIC(9,6)` en lugar de PostGIS (`POINT` / `GEOMETRY`) para calcular distancias en el visor RA (`CC-03`)?**
   * **R:** Por restricción explícita del enunciado: modelar datos espaciales con tipos primitivos del modelo relacional sin extensiones propietarias. En PostgreSQL creamos la función `IMMUTABLE` `fn_calcular_distancia_3d_m()` (`05_triggers...sql`) que aplica distancia euclidiana 3D algebraica pura sobre `NUMERIC`.

4. **P: ¿Cómo garantizan en BD que `SECUENCIA_RUTA` tenga al menos 2 escalas continuas `1..N` si las filas se insertan una por una?**
   * **R:** Mediante un `CONSTRAINT TRIGGER ... DEFERRABLE INITIALLY DEFERRED` (`trg_re10_secuencia_ruta_check` y `trg_re10_ruta_min_escalas` en `05_triggers...sql`). No valida fila por fila a mitad de inserción, sino al ejecutar `COMMIT` al final de la transacción, comprobando `COUNT(*) >= 2`, `MIN(num_secuencia) = 1` y `MAX(num_secuencia) = COUNT(*)`.

5. **P: ¿Por qué usaron la misma técnica `DEFERRABLE` en las jerarquías de `RUTA` (`RE-12`) y `USUARIO` (`RL-C05`)?**
   * **R:** Porque ambas jerarquías se tradujeron con **Opción 7A de Navathe** (superclase + tablas de subclases). Al insertar primero en `USUARIO` (o `RUTA`) y luego en `GUIA` (o `RUTA_FIJA`) dentro de un mismo `BEGIN ... COMMIT`, un trigger inmediato fallaría antes del segundo `INSERT`. Por eso usamos triggers `BEFORE` en las subclases para **disyunción** inmediata y `CONSTRAINT TRIGGER DEFERRABLE` al `COMMIT` para **totalidad**.

6. **P: ¿Cuál es la diferencia entre restricción implícita, restricción de traducción y restricción explícita en su proyecto?**
   * **R:**
     * *Implícita:* inherente al modelo relacional (`PRIMARY KEY`, `NOT NULL`, `FOREIGN KEY`).
     * *De traducción:* surge al mapear estructuras ERE a tablas (claves compuestas de entidades débiles Paso 2, arcos XOR traducidos a `CHECK` en `SECUENCIA_RUTA` e `INCIDENCIA`, y jerarquías 7A).
     * *Explícita:* regla de negocio pura no expresable con estructuras ERE básicas (`RE-01` unicidad por parroquia, `RE-04` máx 10 anclajes RA, `RE-15` modos incompatibles con senderos, `RL-D02` prórroga posterior).

7. **P (Javier): ¿Cómo aseguran en BD que un usuario no tenga dos credenciales `'Activa'` al mismo tiempo, sin bloquear toda la tabla?**
   * **R:** Con un **índice único parcial** en `03_ddl_tablas_modulo_c_javier.sql`: `CREATE UNIQUE INDEX uq_credencial_activa_por_usuario ON CREDENCIAL_ACCESO (id_usuario) WHERE (estado_credencial = 'Activa');`. Permite tener muchas credenciales `'Revocada'` o `'Vencida'` en el historial, pero máximo una `'Activa'`. Además, `sp_emitir_credencial` revoca la activa previa antes de insertar la nueva, y `trg_rlc01_transicion_credencial` impide reactivar tokens viejos o alterar su hash SHA-256.

8. **P (Javier): Cuando cambio el combo "Rol Activo RBAC" arriba en la página, ¿es solo visual o realmente lo valida PostgreSQL?**
   * **R:** Lo valida directamente PostgreSQL. El frontend envía el header `x-pg-role`, y en `src/config/db.js` (`withTransaction` y `queryWithRole`) el backend ejecuta `SET LOCAL ROLE <rol>` dentro de la transacción. Si `rol_visitante` intenta insertar en `PUNTO_ANCLAJE_RA` o consultar `vw_rep02_redencion_credenciales`, PostgreSQL lanza `SQLSTATE 42501` (`permission denied`) y el backend responde `HTTP 403`.

9. **P (Marian): ¿Cómo quedó corregida `EXPERIENCIA_PROMOCIONAL` y por qué sigue estando en BCNF?**
   * **R:** Se eliminó `id_experiencia` y se definió la clave primaria compuesta `{titulo_exp, fecha_activacion}` (tanto en `modelo_ere_modulo_d.xml` como en `04_ddl_tablas_modulo_d_marian.sql`), conservando `codigo_promocional` como clave alterna `UNIQUE`. Como un mismo título puede lanzarse en fechas distintas con distinto precio/cupo, todos los atributos no primos dependen totalmente de la clave completa `{titulo_exp, fecha_activacion}` (`2FN`), sin transitividades (`3FN`), y ambos determinantes en `F` son superclaves (`BCNF`).

10. **P (Marian): En la tabla `INCIDENCIA`, ¿qué pasa si intento guardar una incidencia vinculada a una vía Y a un hito a la vez, o sin ninguno?**
    * **R:** Falla a nivel de motor por el `CHECK chk_incidencia_xor` (`(id_via IS NOT NULL AND id_hito IS NULL) OR (id_via IS NULL AND id_hito IS NOT NULL)`), devolviendo `SQLSTATE 23514`. Y en la web, el selector XOR solo permite elegir uno de los dos.

11. **P (Marian): ¿Cómo funciona el botón "Prórrogas" y qué hace la BD al solicitar una prórroga?**
    * **R:** `PRORROGA` es una **entidad débil** de `INCIDENCIA` con `PK = {num_reporte, num_prorroga}` (`ON DELETE CASCADE`). Al llamar a `sp_solicitar_prorroga_incidencia`, se calcula el siguiente correlativo y se dispara `trg_rld02_prorroga_progresiva`, que bloquea la incidencia padre (`FOR UPDATE`), verifica que no esté `'Resuelta'`/`'Cerrada'`, valida que `nueva_fecha_resol` sea estrictamente mayor a `fecha_est_resolucion` y actualiza automáticamente `INCIDENCIA.fecha_est_resolucion`.

12. **P (Transversal): ¿Cómo implementaron el paginado, ordenamiento dinámico y búsqueda en las tablas de la web?**
    * **R:** En el backend (`src/models/*.js`), las consultas `listarHitos`, `listarRutas`, `listarUsuarios` y `listarIncidencias` reciben `q`, filtros, `sortBy`, `sortDir`, `page` y `limit`. Para evitar inyección SQL en `ORDER BY`, `sortBy` se valida contra una lista blanca (*whitelist*) de columnas y `sortDir` solo acepta `ASC`/`DESC`; la paginación usa `LIMIT`/`OFFSET` junto con la función de ventana `COUNT(*) OVER()` para traer el total exacto de registros en una sola consulta.

---

## PARTE 4. CHECKLIST DE PRUEBA FINAL ANTES DE CONFIRMAR ENTREGA
- [ ] PostgreSQL 16 corriendo y `00_master_rutas_venezuela.sql` ejecutado con exit code `0`.
- [ ] `npm start` activo y píldora verde **`PostgreSQL OK (rutas_venezuela)`** visible en `http://localhost:3000`.
- [ ] Gabriel probó `CRUD-01` (paginado/sort/búsqueda + `Ficha CC-01` + crear SP + borrado lógico), `CRUD-02` (rechazo `RE-02` + `CC-03`), `CRUD-03` (paginado/sort/filtros + `Secuencia XOR` + crear Ruta 7A + `CC-02`), `CRUD-04` (rechazo `RE-15` + `CC-04`) y `REP-01` + CSV.
- [ ] Javier probó `CRUD-05` (paginado/sort/filtros + alta de Visitante/Guía/Comercio/Institución + `CC-05`), `CRUD-06` (emitir, revocar y validar `CC-06`), Servicios Comerciales, `REP-02`/`REP-05` y prueba negativa RBAC cambiando el rol a `rol_visitante` (`403`).
- [ ] Marian probó `CRUD-08` (paginado/sort/filtros + crear Incidencia XOR + rechazo `RL-D02` en prórroga + crear prórroga válida + cerrar como IPC), `CRUD-07` (crear Experiencia con PK compuesta), `CRUD-09` (`CC-08`) y `REP-03`/`REP-04`.
- [ ] Exportación CSV e `Imprimir / Exportar PDF` probados en el Centro de Reportes.
