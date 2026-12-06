-- ============================================================================
-- PROYECTO: RutasVenezuela (INFO-02012 — UCAB)
-- ARCHIVO: 08_seguridad_rbac_e_indices.sql
-- RESPONSABLES / AUTORES:
--   * Seguridad Lógica Total (Roles, Cuentas, Privilegios de Sistema y Objeto):
--     Javier Bonilla (Módulo C)
--   * Índices B+ de Alto Rendimiento: Gabriel (Módulos A/B) & Marian (Mód. D)
-- DESCRIPCIÓN: Implementa el modelo completo de seguridad lógica RBAC en
--   PostgreSQL (roles de negocio, cuentas LOGIN asignadas, privilegios de
--   sistema/BD/esquema, privilegios sobre tablas/secuencias/vistas/SPs/funciones)
--   y la estrategia de indexación B+ para las consultas CC-01 a CC-08.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. ROLES DE NEGOCIO (NOLOGIN) — Javier Bonilla
-- Un rol por cada actor del enunciado y dos de servicio:
--   * rol_visitante, rol_guia, rol_comercio y rol_institucion: los cuatro
--     actores. fn_autenticar_actor devuelve cuál usar después del login.
--   * rol_anonimo: lo único que se puede hacer antes de iniciar sesión
--     (autenticarse).
--   * rol_admin_bd: administración de la base de datos.
-- Los roles agrupan privilegios y no inician sesión (NOLOGIN). Los roles son
-- del servidor y no se borran con la base: se crean si no existen y luego
-- ALTER ROLE fija sus atributos en cada ejecución.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
    v_rol TEXT;
BEGIN
    FOREACH v_rol IN ARRAY ARRAY['rol_admin_bd', 'rol_institucion', 'rol_guia',
                                 'rol_comercio', 'rol_visitante', 'rol_anonimo'] LOOP
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = v_rol) THEN
            EXECUTE format('CREATE ROLE %I NOLOGIN', v_rol);
        END IF;
        -- Privilegios de sistema: ninguno es superusuario ni puede crear bases
        -- de datos, crear roles, replicar o saltarse la seguridad por filas.
        EXECUTE format('ALTER ROLE %I NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE '
                       'NOREPLICATION NOBYPASSRLS INHERIT', v_rol);
    END LOOP;
END
$$;

-- ----------------------------------------------------------------------------
-- 2. CUENTAS (LOGIN) Y PRIVILEGIOS DE SISTEMA — Javier Bonilla
--   Cuenta                Rol              Conexiones  Vigencia     Uso
--   usr_admin_rv          rol_admin_bd     20          sin límite   servidor web (pool de 15) y DBA
--   usr_ipc_patrimonio    rol_institucion   3          2027-03-31   funcionario del IPC (institución 10)
--   usr_guia_carlos       rol_guia          3          2027-03-31   guía Carlos Mendoza (id 4)
--   usr_comercio_cacao    rol_comercio      3          2027-03-31   Chocolatería Cacao del Centro (id 7)
--   usr_visitante_portal  rol_visitante     3          2027-03-31   cuenta de demostración de visitante
-- Las contraseñas se guardan cifradas con SCRAM-SHA-256 (password_encryption
-- del servidor) y solo se asignan al crear la cuenta. Como límite de recursos,
-- las cuentas personales cortan consultas de más de 30 s y transacciones
-- abiertas sin actividad por más de 2 min.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT * FROM (VALUES
            ('usr_admin_rv',         'RvAdmin#2026!', 'rol_admin_bd',    20, 'infinity'),
            ('usr_ipc_patrimonio',   'RvInst#2026!',  'rol_institucion',  3, '2027-03-31'),
            ('usr_guia_carlos',      'RvGuia#2026!',  'rol_guia',         3, '2027-03-31'),
            ('usr_comercio_cacao',   'RvCom#2026!',   'rol_comercio',     3, '2027-03-31'),
            ('usr_visitante_portal', 'RvVis#2026!',   'rol_visitante',    3, '2027-03-31')
        ) AS c(cuenta, clave, rol, limite, vigencia)
    LOOP
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r.cuenta) THEN
            EXECUTE format('CREATE ROLE %I LOGIN PASSWORD %L', r.cuenta, r.clave);
        END IF;
        EXECUTE format('ALTER ROLE %I LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION '
                       'NOBYPASSRLS INHERIT CONNECTION LIMIT %s VALID UNTIL %L',
                       r.cuenta, r.limite, r.vigencia);
        IF NOT pg_has_role(r.cuenta, r.rol, 'MEMBER') THEN
            EXECUTE format('GRANT %I TO %I', r.rol, r.cuenta);
        END IF;
        IF r.cuenta <> 'usr_admin_rv' THEN
            EXECUTE format('ALTER ROLE %I SET statement_timeout = %L', r.cuenta, '30s');
        END IF;
        EXECUTE format('ALTER ROLE %I SET idle_in_transaction_session_timeout = %L', r.cuenta, '2min');
    END LOOP;
END
$$;

-- Privilegios sobre la base de datos: nadie entra por defecto (PUBLIC); se
-- conectan las cuentas de los roles de negocio y solo el administrador puede
-- crear tablas temporales. Se revoca todo primero porque los permisos de la
-- base se conservan entre una ejecución y otra de este script.
DO $$
DECLARE
    v_db TEXT := current_database();
BEGIN
    EXECUTE format('REVOKE ALL ON DATABASE %I FROM PUBLIC, rol_admin_bd, rol_institucion, '
                   'rol_guia, rol_comercio, rol_visitante, rol_anonimo', v_db);
    EXECUTE format('GRANT CONNECT ON DATABASE %I TO rol_admin_bd, rol_institucion, '
                   'rol_guia, rol_comercio, rol_visitante', v_db);
    EXECUTE format('GRANT TEMPORARY ON DATABASE %I TO rol_admin_bd', v_db);
END
$$;

-- Privilegios sobre el esquema: todos los roles lo usan, solo el administrador
-- crea objetos (DDL). Nada queda abierto a PUBLIC, tampoco las funciones que
-- se creen más adelante (ALTER DEFAULT PRIVILEGES).
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL PROCEDURES IN SCHEMA public FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

GRANT USAGE ON SCHEMA public TO rol_admin_bd, rol_institucion, rol_guia, rol_comercio, rol_visitante, rol_anonimo;
GRANT CREATE ON SCHEMA public TO rol_admin_bd;

-- ----------------------------------------------------------------------------
-- 3. PRIVILEGIOS SOBRE OBJETOS (TABLAS, SECUENCIAS, FUNCIONES Y PROCEDIMIENTOS)
-- ----------------------------------------------------------------------------

-- A. rol_admin_bd: Administración integral del núcleo OLTP
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO rol_admin_bd;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO rol_admin_bd;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO rol_admin_bd;
GRANT EXECUTE ON ALL PROCEDURES IN SCHEMA public TO rol_admin_bd;
-- usr_admin_rv es la cuenta del servidor web: con SET LOCAL ROLE opera con el
-- rol del actor que inició sesión, o con rol_anonimo antes del login.
DO $$
DECLARE
    v_rol TEXT;
BEGIN
    FOREACH v_rol IN ARRAY ARRAY['rol_institucion', 'rol_guia', 'rol_comercio',
                                 'rol_visitante', 'rol_anonimo'] LOOP
        IF NOT pg_has_role('usr_admin_rv', v_rol, 'MEMBER') THEN
            EXECUTE format('GRANT %I TO usr_admin_rv', v_rol);
        END IF;
    END LOOP;
END
$$;

-- B. rol_institucion: Gestión territorial, patrimonio, vías, RA e incidencias
GRANT SELECT, INSERT, UPDATE ON
    ESTADO, MUNICIPIO, PARROQUIA, HITO, CATEGORIA_HITO,
    HITO_CLASIFICADO_CATEGORIA, EVENTO_CULTURAL, RECURSO_3D,
    PUNTO_ANCLAJE_RA, HITO_HORARIOS_VISITA, VIA, VIA_CONECTA_VIA,
    VIA_MODOS_PERMITIDOS, PARADA_TRANSPORTE, HITO_PARADA_INMEDIATA,
    INCIDENCIA, PRORROGA
TO rol_institucion;
GRANT SELECT ON
    RUTA, RUTA_FIJA, RUTA_DINAMICA, SECUENCIA_RUTA,
    USUARIO, VISITANTE, GUIA, COMERCIO_ALIADO, INSTITUCION,
    CREDENCIAL_ACCESO, SERVICIO_COMERCIAL, EXPERIENCIA_PROMOCIONAL, EVALUACION
TO rol_institucion;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO rol_institucion;
GRANT EXECUTE ON PROCEDURE
    sp_registrar_hito_con_horario(VARCHAR, TEXT, NUMERIC, NUMERIC, NUMERIC, VARCHAR, BOOLEAN, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, TIME, TIME),
    sp_solicitar_prorroga_incidencia(VARCHAR, DATE, TEXT, DATE),
    sp_cerrar_incidencia_institucional(VARCHAR, BIGINT)
TO rol_institucion;
GRANT EXECUTE ON FUNCTION
    fn_calcular_distancia_3d_m(NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC),
    fn_recomendar_rutas_accesibles(VARCHAR, VARCHAR, INTEGER),
    fn_verificar_credencial(VARCHAR),
    fn_resumen_reputacion_destino(VARCHAR, BIGINT),
    fn_servicios_en_ruta(BIGINT, VARCHAR, INTEGER)
TO rol_institucion;

-- C. rol_guia: Curaduría de rutas, consulta patrimonial y reporte de incidencias
GRANT SELECT ON
    ESTADO, MUNICIPIO, PARROQUIA, HITO, CATEGORIA_HITO, HITO_CLASIFICADO_CATEGORIA,
    EVENTO_CULTURAL, RECURSO_3D, PUNTO_ANCLAJE_RA, HITO_HORARIOS_VISITA,
    VIA, VIA_CONECTA_VIA, VIA_MODOS_PERMITIDOS, PARADA_TRANSPORTE,
    HITO_PARADA_INMEDIATA, SERVICIO_COMERCIAL, EXPERIENCIA_PROMOCIONAL, EVALUACION
TO rol_guia;
GRANT SELECT, INSERT, UPDATE ON RUTA, RUTA_FIJA, RUTA_DINAMICA, SECUENCIA_RUTA TO rol_guia;
GRANT SELECT, INSERT ON INCIDENCIA TO rol_guia;
GRANT USAGE, SELECT ON SEQUENCE ruta_id_ruta_seq TO rol_guia;
GRANT EXECUTE ON PROCEDURE
    sp_crear_ruta_fija_inicial(VARCHAR, TEXT, VARCHAR, INTEGER, NUMERIC, NUMERIC, VARCHAR, VARCHAR, TIME, VARCHAR, INTEGER, BIGINT, VARCHAR),
    sp_crear_ruta_dinamica_inicial(VARCHAR, TEXT, VARCHAR, INTEGER, NUMERIC, NUMERIC, VARCHAR, VARCHAR, VARCHAR, VARCHAR, BIGINT, VARCHAR)
TO rol_guia;
GRANT EXECUTE ON FUNCTION
    fn_calcular_distancia_3d_m(NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC),
    fn_recomendar_rutas_accesibles(VARCHAR, VARCHAR, INTEGER),
    fn_verificar_credencial(VARCHAR),
    fn_resumen_reputacion_destino(VARCHAR, BIGINT),
    fn_servicios_en_ruta(BIGINT, VARCHAR, INTEGER)
TO rol_guia;

-- D. rol_comercio: Catálogo de servicios comerciales y experiencias promocionales
GRANT SELECT ON
    HITO, RUTA, RUTA_FIJA, RUTA_DINAMICA, SECUENCIA_RUTA, PARADA_TRANSPORTE
TO rol_comercio;
GRANT SELECT, INSERT, UPDATE, DELETE ON SERVICIO_COMERCIAL, EXPERIENCIA_PROMOCIONAL TO rol_comercio;
GRANT USAGE, SELECT ON SEQUENCE
    seq_codigo_servicio
TO rol_comercio;
GRANT EXECUTE ON FUNCTION
    fn_verificar_credencial(VARCHAR),
    fn_resumen_reputacion_destino(VARCHAR, BIGINT),
    fn_servicios_en_ruta(BIGINT, VARCHAR, INTEGER)
TO rol_comercio;

-- E. rol_visitante: Exploración turística, rutas dinámicas, incidencias y reseñas
GRANT SELECT ON
    ESTADO, MUNICIPIO, PARROQUIA, HITO, CATEGORIA_HITO, HITO_CLASIFICADO_CATEGORIA,
    EVENTO_CULTURAL, RECURSO_3D, PUNTO_ANCLAJE_RA, HITO_HORARIOS_VISITA,
    RUTA, RUTA_FIJA, RUTA_DINAMICA, SECUENCIA_RUTA, PARADA_TRANSPORTE,
    HITO_PARADA_INMEDIATA, VIA, VIA_MODOS_PERMITIDOS, GUIA, COMERCIO_ALIADO,
    SERVICIO_COMERCIAL, EXPERIENCIA_PROMOCIONAL, CREDENCIAL_ACCESO, EVALUACION
TO rol_visitante;
GRANT SELECT, INSERT, UPDATE ON RUTA, RUTA_DINAMICA, SECUENCIA_RUTA TO rol_visitante;
GRANT SELECT, INSERT ON INCIDENCIA, EVALUACION TO rol_visitante;
GRANT USAGE, SELECT ON SEQUENCE
    ruta_id_ruta_seq, evaluacion_codigo_resena_seq
TO rol_visitante;
GRANT EXECUTE ON FUNCTION
    fn_calcular_distancia_3d_m(NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC),
    fn_recomendar_rutas_accesibles(VARCHAR, VARCHAR, INTEGER),
    fn_verificar_credencial(VARCHAR),
    fn_resumen_reputacion_destino(VARCHAR, BIGINT),
    fn_servicios_en_ruta(BIGINT, VARCHAR, INTEGER)
TO rol_visitante;

-- F. rol_anonimo: antes de iniciar sesión solo puede autenticarse.
-- fn_autenticar_actor es SECURITY DEFINER, así que no necesita leer USUARIO.
GRANT EXECUTE ON FUNCTION fn_autenticar_actor(VARCHAR, VARCHAR, VARCHAR, TEXT) TO rol_anonimo;

-- ----------------------------------------------------------------------------
-- 4. ÍNDICES B+ ESTRATÉGICOS PARA CONSULTAS COMPLEJAS (CC-01 a CC-08)
-- ----------------------------------------------------------------------------
-- Módulos A y B (Gabriel)
CREATE INDEX idx_hito_territorio ON HITO (cod_estado, nombre_mun, nombre_par, estado_op);
CREATE INDEX idx_hito_geodesia ON HITO (latitud, longitud, elevacion);
CREATE INDEX idx_anclaje_geodesia ON PUNTO_ANCLAJE_RA (latitud_anc, longitud_anc, altitud_suelo);
CREATE INDEX idx_ruta_filtro ON RUTA (cod_estado_inicio, nombre_mun_inicio, dificultad, tipo_ruta);
CREATE INDEX idx_secuencia_hito ON SECUENCIA_RUTA (id_hito) WHERE id_hito IS NOT NULL;
CREATE INDEX idx_secuencia_terminal ON SECUENCIA_RUTA (cod_terminal) WHERE cod_terminal IS NOT NULL;
CREATE INDEX idx_parada_via_estado ON PARADA_TRANSPORTE (id_via, estado_operativo, accesibilidad);

-- Módulo C (Javier Bonilla)
CREATE INDEX idx_guia_zona_tarifa ON GUIA (zona_asignada, tarifa_horaria);
-- Pases de un visitante y pases pendientes por fecha de visita (vencimiento y REP-02).
CREATE INDEX idx_credencial_visitante ON CREDENCIAL_ACCESO (id_usuario, estado_credencial);
CREATE INDEX idx_credencial_visita ON CREDENCIAL_ACCESO (estado_credencial, fecha_hora_visita);
-- Los servicios de un comercio ya usan el índice de uq_servicio_nombre_por_comercio.
CREATE INDEX idx_servicio_tipologia ON SERVICIO_COMERCIAL (tipologia_servicio, precio_referencial_bs);
CREATE INDEX idx_comercio_parroquia ON COMERCIO_ALIADO (cod_estado, nombre_mun, nombre_par);

-- Módulo D (Marian Reverol)
CREATE INDEX idx_exp_vigencia_ruta ON EXPERIENCIA_PROMOCIONAL (id_ruta, fecha_activacion, fecha_vencimiento);
CREATE INDEX idx_incidencia_estado_sev ON INCIDENCIA (estado_incidencia, nivel_severidad, fecha_est_resolucion);
CREATE INDEX idx_evaluacion_ruta ON EVALUACION (id_ruta, marca_verificada) WHERE id_ruta IS NOT NULL;
CREATE INDEX idx_evaluacion_hito ON EVALUACION (id_hito, marca_verificada) WHERE id_hito IS NOT NULL;
