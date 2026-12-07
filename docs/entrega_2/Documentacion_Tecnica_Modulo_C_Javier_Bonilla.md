# RutasVenezuela — Documentación Técnica del Módulo C y de la Seguridad Total

| | |
|---|---|
| **Asignatura** | Sistemas de Bases de Datos (INFO-02012) — UCAB |
| **Entrega** | 2 (implementación en PostgreSQL 16 y aplicación web MVC) |
| **Autor** | Javier Bonilla |
| **Responsabilidad** | Módulo C (actores, servicios comerciales y pases digitales) y Seguridad Total (roles, cuentas y privilegios) |
| **Fecha** | 7 de diciembre de 2026 |

Este documento describe solo el trabajo del Módulo C y de la seguridad. Los módulos A y B (Gabriel) y D (Marian Reverol) tienen su propia documentación.

## 1. Archivos del Módulo C

| Capa | Archivo | Contenido |
|---|---|---|
| Modelo conceptual | `database/entrega_1/modelo_ere_modulo_c.png` (también `.pdf` y `.xml`) | ERE del Módulo C de la Entrega 1 |
| Tablas | `database/entrega_2/sql/03_ddl_tablas_modulo_c_javier.sql` | 11 tablas con sus claves, claves alternas, claves foráneas y CHECK |
| Rutinas | `database/entrega_2/sql/06_triggers_plpgsql_modulo_c_javier.sql` | 10 procedimientos, 4 funciones y los triggers de las reglas RL-C |
| Seguridad | `database/entrega_2/sql/08_seguridad_rbac_e_indices.sql` (secciones 1, 2, 3 y 3.G) | Roles, cuentas, privilegios de sistema y de objeto, índices del Módulo C |
| Datos | `database/entrega_2/sql/09_datos_prueba_venezuela.sql` | Actores, servicios, rutas de servicios y guías, y pases de prueba |
| Consultas y reportes | `database/entrega_2/sql/10_consultas_complejas_y_reportes.sql` | CC-05, CC-06, CC-09, REP-02 y REP-05 |
| Pruebas | `database/entrega_2/sql/11_pruebas_triggers_y_crud_en_vivo.sql` | Casos que violan y que cumplen cada regla |
| Modelo (MVC) | `src/models/moduloC.javier.model.js` | Consultas parametrizadas, siempre con el rol de PostgreSQL del usuario |
| Controlador (MVC) | `src/controllers/moduloC.javier.controller.js` | Sesiones, validación de permisos y respuestas JSON/CSV |
| Rutas (MVC) | `src/routes/moduloC.routes.js` | Endpoints `/api/modulo-c/...` |
| Vista (MVC) | `public/js/views/moduloC.javier.view.js` | Pestaña «Módulo C — Javier Bonilla» |

## 2. Modelo Entidad-Relación Extendido

Las tablas traducen el ERE del Módulo C de la Entrega 1, sin cambiarlo.

![ERE del Módulo C (Entrega 1)](../../database/entrega_1/modelo_ere_modulo_c.png)

### 2.1. Del ERE a las tablas

| Elemento del ERE | Tabla o columna | Cómo se tradujo |
|---|---|---|
| USUARIO y sus 4 subclases (d, total) | `USUARIO`, `VISITANTE`, `GUIA`, `COMERCIO_ALIADO`, `INSTITUCION` | Opción 7A de Navathe: una tabla por clase; la subclase usa `id_usuario` como clave primaria y foránea |
| `{idiomas_dominados}`, `{especialidades_tematicas}` de GUIA | `GUIA_IDIOMA`, `GUIA_ESPECIALIDAD` | Paso 6: tabla propia con clave `(id_usuario, valor)` |
| SERVICIO | `SERVICIO_COMERCIAL` | Paso 1: clave `cod_servicio` |
| `ofrece` (SERVICIO 1,1 — COMERCIO 1,n) | `SERVICIO_COMERCIAL.id_usuario_comercio` | Paso 4: clave foránea NOT NULL hacia el comercio |
| `disponible_en` (SERVICIO 0,n — RUTA 0,n) | `SERVICIO_DISPONIBLE_EN_RUTA (cod_servicio, id_ruta)` | Paso 5: tabla propia; la clave primaria son las dos claves foráneas |
| `acompana` (GUIA 0,n — RUTA 0,n) | `GUIA_ACOMPANA_RUTA (id_usuario_guia, id_ruta)` | Paso 5: tabla propia; la clave primaria son las dos claves foráneas |
| CREDENCIAL_ACCESO | `CREDENCIAL_ACCESO` | Paso 1: clave `cod_verificacion` |
| `adquiere` (VISITANTE 0,n — CREDENCIAL 1,1) | `CREDENCIAL_ACCESO.id_usuario` | Paso 4: clave foránea NOT NULL hacia VISITANTE |
| `ampara_hito` (CREDENCIAL 0,1 — HITO 0,n) | `CREDENCIAL_ACCESO.id_hito` | Paso 4: clave foránea opcional hacia HITO (Módulo A) |
| `valida_canje`, ternaria (CREDENCIAL 0,1 — GUIA 0,n — COMERCIO 0,n) | `CREDENCIAL_ACCESO.id_usuario_guia`, `CREDENCIAL_ACCESO.id_usuario_comercio` | Como la credencial participa a lo sumo una vez, las claves del guía y del comercio quedan en su tabla; un CHECK exige exactamente una de las dos |

### 2.2. Columnas y reglas que no están dibujadas en el ERE

- **`USUARIO.tipo_usuario`:** guarda la subclase del actor. Lo pide la regla RL-C05 de la Entrega 1 (especialización disjunta y total) y lo usan los triggers de esa regla.
- **`SERVICIO_COMERCIAL.descuento_pct_con_pase`:** viene del modelo relacional de la Entrega 1 y lo consulta el Módulo D (CC-07). La tabla conserva el nombre `SERVICIO_COMERCIAL` del mismo documento.
- **Pase sin hito:** el enunciado dice que un pase reserva un hito o un servicio. En el ERE, el pase se relaciona con el hito (`ampara_hito`) y con quien lo valida (`valida_canje`), no con el servicio. Por eso un pase sin hito es un pase para los servicios del comercio que lo valida: el CHECK `chk_credencial_hito_o_comercio` exige que tenga hito o comercio validador.
- **RL-C03 (la visita es posterior a la emisión):** el ERE no tiene fecha de emisión, así que la regla se revisa al emitir el pase, en `sp_emitir_credencial`.
- **`valida_canje`:** en la Entrega 2 se fijó que cada pase tiene un solo validador, un guía o un comercio (RL-C09). Por eso basta guardar una de las dos claves en el pase, y el CHECK `chk_credencial_validador` impide que estén las dos o ninguna.
- **`ofrece` (1,n) del lado del comercio:** una clave foránea no puede obligar a que cada comercio tenga al menos un servicio. Todos los comercios de los datos de prueba tienen servicios; un comercio nuevo publica el suyo después de registrarse.

### 2.3. Normalización

Todas las tablas del módulo están en BCNF: en cada una, los únicos determinantes son la clave primaria y las claves alternas (`correo`, `(tipo_doc, num_doc)`, `nro_rtn`, `rif_comercio`, `razon_social`, `rif_institucion`, `denominacion_oficial` y `(id_usuario_comercio, nombre_servicio)`). Las tablas de los pasos 5 y 6 solo tienen su clave.

## 3. Reglas de negocio del Módulo C

| Regla | Enunciado | Implementación |
|---|---|---|
| RL-C01 | Un pase nace «Emitida» y pasa una sola vez a «Canjeada», «Cancelada» o «Vencida». Sus datos no se modifican después de emitido. Solo se cancela antes de la visita. | Trigger `trg_rlc01_transicion_credencial`; `sp_cancelar_credencial`; CHECK `chk_credencial_estado` y `chk_credencial_canje` |
| RL-C02 | Todo guía tiene RTN (`RTN-00000`) y licencia, años de trayectoria ≥ 0 y tarifa > 0. | NOT NULL y CHECK `chk_guia_rtn`, `chk_guia_trayectoria`, `chk_guia_tarifa` |
| RL-C03 | La visita es posterior al momento en que se emite el pase. | `sp_emitir_credencial` (error `P0001`) |
| RL-C04 | Todo comercio tiene aforo > 0, permiso sanitario y horario válido (apertura < cierre). | NOT NULL y CHECK `chk_comercio_aforo`, `chk_comercio_horario` |
| RL-C05 | Cada usuario pertenece a exactamente una subclase, la que indica `tipo_usuario` (disjunta y total). | Triggers `trg_rlc05_disyuncion_*` y triggers de restricción diferidos `trg_rlc05_totalidad_*` |
| RL-C06 | La contraseña tiene al menos 8 caracteres con letras y números, y se guarda como hash bcrypt. Para cambiarla hay que dar la actual. | `fn_hash_clave` (pgcrypto), `sp_cambiar_clave` |
| RL-C07 | Todo guía domina al menos un idioma. | Triggers de restricción diferidos `trg_rlc07_guia_idioma_alta` y `trg_rlc07_guia_idioma_baja` |
| RL-C08 | El pase se canjea el día de la visita, dentro del horario del hito o del comercio, y solo lo canjea su validador. | CHECK `chk_credencial_canje_fecha`; trigger `trg_rlc08_canje_en_horario`; `sp_canjear_credencial` |
| RL-C09 | El pase tiene exactamente un validador (guía o comercio). Si no reserva un hito, es para los servicios del comercio que lo valida. | CHECK `chk_credencial_validador` y `chk_credencial_hito_o_comercio` |
| RL-C10 | Solo se emite un pase a un visitante activo, para un hito que exige pase y está operativo, con un validador activo. | Trigger `trg_rlc10_emision_credencial` |

## 4. Rutinas PL/pgSQL

### 4.1. Procedimientos

| Procedimiento | Qué hace | Quién lo ejecuta |
|---|---|---|
| `sp_registrar_visitante` | Alta de USUARIO y VISITANTE en una transacción (registro público). SECURITY DEFINER. | `rol_anonimo`, `rol_admin_bd` |
| `sp_registrar_guia` | Alta de USUARIO, GUIA, idiomas y especialidades. | `rol_admin_bd` |
| `sp_registrar_comercio` | Alta de USUARIO y COMERCIO_ALIADO. | `rol_admin_bd` |
| `sp_registrar_institucion` | Alta de USUARIO e INSTITUCION. | `rol_admin_bd` |
| `sp_cambiar_clave` | Cambia la contraseña verificando la actual (RL-C06). SECURITY DEFINER. | Los cuatro actores |
| `sp_cambiar_estado_cuenta` | Activa, suspende o da de baja una cuenta. | `rol_admin_bd` |
| `sp_emitir_credencial` | Emite un pase, revisa RL-C03 y genera su código `RV-` aleatorio. SECURITY DEFINER. | `rol_visitante` |
| `sp_cancelar_credencial` | Cancela un pase «Emitida» antes de la visita (RL-C01). SECURITY DEFINER. | `rol_visitante` |
| `sp_canjear_credencial` | Canjea un pase; solo su validador (RL-C08). SECURITY DEFINER. | `rol_guia`, `rol_comercio` |
| `sp_vencer_credenciales` | Pasa a «Vencida» los pases no canjeados cuya visita ya pasó. | `rol_admin_bd` |

### 4.2. Funciones

| Función | Qué devuelve |
|---|---|
| `fn_hash_clave(clave)` | Hash bcrypt de una contraseña que cumple RL-C06 |
| `fn_autenticar_actor(tipo, identificador, identificador2, clave)` | El actor y su rol de PostgreSQL si los datos son correctos y la cuenta está activa (inicio de sesión) |
| `fn_verificar_credencial(codigo)` | CC-06: datos del pase y si está vigente |
| `fn_servicios_en_ruta(id_ruta, tipologia, desde_secuencia)` | CC-09: servicios disponibles en una ruta (`disponible_en`) con los minutos que faltan para terminarla |

## 5. Seguridad Total

### 5.1. Roles y cuentas

Hay un rol de grupo (NOLOGIN) por actor y cada cuenta LOGIN recibe el rol de su actor. Ningún rol es superusuario, crea bases de datos ni crea roles.

| Rol | Para quién | Cuenta LOGIN | Conexiones | Vence |
|---|---|---|---|---|
| `rol_admin_bd` | Administración de la base de datos | `usr_admin_rv` (también la usa el servidor web) | 20 | — |
| `rol_institucion` | Entes públicos (IPC, alcaldías) | `usr_ipc_patrimonio` | 3 | 2027-03-31 |
| `rol_guia` | Guías y baquianos | `usr_guia_carlos` | 3 | 2027-03-31 |
| `rol_comercio` | Comercios aliados | `usr_comercio_cacao` | 3 | 2027-03-31 |
| `rol_visitante` | Turistas | `usr_visitante_portal` | 3 | 2027-03-31 |
| `rol_anonimo` | Antes de iniciar sesión | (lo usa el servidor web) | — | — |

### 5.2. Privilegios sobre la base de datos y el esquema

- Se revoca todo a `PUBLIC`. Solo los roles de negocio se conectan (`CONNECT`) y solo `rol_admin_bd` crea tablas temporales.
- Todos los roles usan el esquema (`USAGE`); solo `rol_admin_bd` crea objetos (`CREATE`).

### 5.3. Privilegios sobre los objetos del Módulo C

S = SELECT, I = INSERT, U = UPDATE, D = DELETE; entre paréntesis, solo esas columnas. `rol_admin_bd` tiene todos los privilegios.

| Tabla | institución | guía | comercio | visitante |
|---|---|---|---|---|
| USUARIO | S (sin `clave_hash`) | S (id, tipo, estado) | S (id, tipo, estado) | S (id, tipo, estado) |
| VISITANTE | S | — | — | — |
| GUIA | S | S (datos públicos) | S (datos públicos) | S (datos públicos) |
| GUIA_IDIOMA y GUIA_ESPECIALIDAD | S | S | S | S |
| COMERCIO_ALIADO | S | S (sin cuenta bancaria) | S (sin cuenta bancaria) | S (sin cuenta bancaria) |
| INSTITUCION | S | — | — | — |
| SERVICIO_COMERCIAL | S | S | S, I y U (columnas), D | S |
| SERVICIO_DISPONIBLE_EN_RUTA y GUIA_ACOMPANA_RUTA | S | S | S | S |
| CREDENCIAL_ACCESO | S | — | — | S |

- Nadie lee `clave_hash`: la contraseña se comprueba con `fn_autenticar_actor`.
- Del guía no se publica `cod_licencia` (junto con el RTN, sirve para iniciar sesión); el RTN sí es público porque identifica al guía en los directorios. Del comercio no se publica la cuenta bancaria.
- Nadie escribe directo en USUARIO ni en CREDENCIAL_ACCESO: se hace con los procedimientos de la sección 4.1, que validan las reglas.
- El comercio no elige el código del servicio (lo da la secuencia `seq_cod_servicio`) ni puede pasar un servicio a otro comercio (no tiene UPDATE sobre `id_usuario_comercio`).
- Vistas: `vw_rep02_*` las leen `rol_admin_bd` y `rol_institucion`; `vw_rep05_*` además `rol_comercio`.

### 5.4. Cómo aplica la aplicación web estos permisos

1. El servidor se conecta con `usr_admin_rv`, que es miembro de los roles de negocio.
2. Cada consulta corre en una transacción que empieza con `SET LOCAL ROLE <rol>` (`queryWithRole` en `src/config/db.js`), así que PostgreSQL revisa los privilegios del rol y no los de la cuenta del servidor.
3. El rol sale de la sesión del actor (Módulo C) o, si no hay sesión, del selector «Rol Activo RBAC».
4. Si el rol no tiene permiso, PostgreSQL responde `42501` y la API devuelve HTTP 403.

**Inicio de sesión:** `fn_autenticar_actor` compara la contraseña con el hash bcrypt. El servidor entrega un token aleatorio que el navegador envía en `Authorization: Bearer`; la sesión dura 8 horas y se cierra si la cuenta se suspende.

## 6. Consultas complejas y reportes

| Código | Qué responde | Objeto |
|---|---|---|
| CC-05 | Directorio de guías activos con sus idiomas, las rutas que acompañan y su ranking (`DENSE_RANK`: más años de trayectoria y, a igualdad, menor tarifa), con búsqueda por RTN o zona, filtro por idioma y tarifa máxima, orden y paginado | Consulta en `directorioGuias` (modelo) y en el script 10 |
| CC-06 | Verificación de un pase por su código: autenticidad, datos y vigencia | `fn_verificar_credencial` |
| CC-09 | Servicios de una tipología disponibles en una ruta, con los minutos que faltan para terminarla desde el inicio y desde la escala en la que va el visitante | `fn_servicios_en_ruta` |
| REP-02 | Pases emitidos, vigentes, canjeados, cancelados y vencidos por hito o por comercio, con personas atendidas, monto facturado y tasa de redención; subtotales y total con `GROUP BY ROLLUP` | `vw_rep02_redencion_credenciales` y detalle `vw_rep02_detalle_credenciales` |
| REP-05 | Por comercio: datos de operación, servicios, tipologías, tarifa promedio y experiencias activas | `vw_rep05_monitoreo_comercios_y_servicios` |

Los reportes se descargan en CSV (`?format=csv`) y se imprimen o guardan como PDF desde el navegador; la hoja de estilos de impresión oculta los menús y botones.

## 7. Aplicación web (MVC)

### 7.1. Endpoints (`/api/modulo-c`)

| Método y ruta | Uso |
|---|---|
| `POST /sesion`, `GET /sesion`, `DELETE /sesion` | Iniciar, consultar y cerrar sesión |
| `GET /usuarios`, `GET /usuarios/:id` | CRUD-05: padrón con búsqueda, filtro por tipo y estado, orden y paginado; ficha |
| `POST /visitantes`, `/guias`, `/comercios`, `/instituciones` | CRUD-05: altas |
| `PUT /usuarios/:id`, `PATCH /usuarios/:id/estado`, `PATCH /usuarios/:id/clave`, `DELETE /usuarios/:id` | CRUD-05: edición, suspensión, cambio de contraseña y baja |
| `GET /guias/directorio`, `GET /comercios/directorio` | CC-05 y directorio de comercios |
| `GET/POST /servicios`, `PUT/DELETE /servicios/:codigo` | Catálogo de servicios |
| `GET /rutas/:id_ruta/servicios` | CC-09 |
| `GET/POST /credenciales`, `GET /hitos/con-pase` | CRUD-06: pases y compra |
| `GET /credenciales/:codigo/verificar` | CC-06 |
| `POST /credenciales/:codigo/cancelar`, `/canjear`, `POST /credenciales/vencer` | Ciclo de vida del pase |
| `GET /reportes/rep02`, `/reportes/rep02/detalle`, `/reportes/rep05` | Reportes (JSON o CSV) |

Las listas aceptan `page`, `limit`, `sortBy`, `sortDir` y `q`. `sortBy` se compara con una lista de columnas permitidas y `sortDir` solo acepta `ASC` o `DESC`, así el `ORDER BY` no admite inyección SQL; los demás valores van como parámetros (`$1`, `$2`, …).

### 7.2. Pantallas de la pestaña «Módulo C — Javier Bonilla»

1. **Inicio de Sesión y Mi Cuenta:** inicio de sesión por tipo de actor (cédula o pasaporte, RTN y licencia, o RIF), registro de visitantes, datos de la cuenta y cambio de contraseña.
2. **CRUD-05: Actores y Directorios (CC-05):** directorio de guías con ranking y rutas que acompañan, directorio de comercios y padrón de actores con ficha, edición, suspensión, baja y altas.
3. **Servicios Comerciales y CC-09:** catálogo con las rutas en las que está disponible cada servicio; el comercio publica, edita y elimina sus servicios; consulta de servicios a lo largo de una ruta.
4. **CRUD-06: Pases Digitales (CC-06):** el visitante compra pases para un hito o para los servicios de un comercio y cancela los suyos; guías y comercios verifican y canjean; administración e institución ven todos los pases.
5. **Reportes REP-02 y REP-05:** tablas con subtotales, descarga CSV e impresión a PDF.

## 8. Cómo probarlo

```bash
cd database/entrega_2/sql
psql -U postgres -d rutas_venezuela -f 00_master_rutas_venezuela.sql
cd ../../..
npm start
```

Se abre `http://localhost:3000` y la pestaña del Módulo C. Cuentas de prueba (contraseña `RutasVzla#2026`):

| Actor | Identificador |
|---|---|
| Visitante (Valeria Rojas) | Cédula `29451022` |
| Guía | RTN `RTN-00412`, licencia `MPPTT-GUIA-8821` |
| Comercio (Chocolatería Cacao del Centro) | RIF `J-40912834-1` |
| Institución (IPC) | RIF `G-20004512-9` |

Pruebas sugeridas:

- **RL-C10:** como visitante, comprar un pase para un hito; luego intentar uno con fecha pasada (rechazo `P0001`, RL-C03).
- **RL-C08:** como comercio, canjear un pase de otro validador (rechazo `P0001`).
- **RBAC:** sin sesión, cambiar «Rol Activo RBAC» a `rol_visitante` y abrir REP-02 (403); con `rol_comercio`, REP-05 responde 200.

## 9. Autoría

El Módulo C y la Seguridad Total, descritos en este documento, son trabajo de **Javier Bonilla**: la traducción al relacional del ERE del Módulo C, los scripts 03 y 06, las secciones de seguridad del script 08, los datos del Módulo C en el script 09, CC-05, CC-06, CC-09, REP-02 y REP-05 en el script 10 y los archivos `moduloC` del modelo, el controlador, las rutas y la vista. La conexión compartida (`src/config/db.js`) y el marco de la interfaz web son de Gabriel.
