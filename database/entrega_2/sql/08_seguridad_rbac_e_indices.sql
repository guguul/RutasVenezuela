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
-- 1. ROLES DE NEGOCIO Y CUENTAS DE USUARIO (LOGIN) — Javier Bonilla
-- ----------------------------------------------------------------------------
DO $$
DECLARE
    v_db TEXT := current_database();
BEGIN
    -- Roles de negocio (NOLOGIN)
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_admin_bd') THEN
        CREATE ROLE rol_admin_bd NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_institucion') THEN
        CREATE ROLE rol_institucion NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_guia') THEN
        CREATE ROLE rol_guia NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_comercio') THEN
        CREATE ROLE rol_comercio NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rol_visitante') THEN
        CREATE ROLE rol_visitante NOLOGIN;
    END IF;

    -- Cuentas operativas (LOGIN) asociadas a cada rol de negocio
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'usr_admin_rv') THEN
        CREATE USER usr_admin_rv WITH PASSWORD 'RvAdmin#2026!' IN ROLE rol_admin_bd;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'usr_ipc_patrimonio') THEN
        CREATE USER usr_ipc_patrimonio WITH PASSWORD 'RvInst#2026!' IN ROLE rol_institucion;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'usr_guia_carlos') THEN
        CREATE USER usr_guia_carlos WITH PASSWORD 'RvGuia#2026!' IN ROLE rol_guia;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'usr_comercio_cacao') THEN
        CREATE USER usr_comercio_cacao WITH PASSWORD 'RvCom#2026!' IN ROLE rol_comercio;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'usr_visitante_portal') THEN
        CREATE USER usr_visitante_portal WITH PASSWORD 'RvVis#2026!' IN ROLE rol_visitante;
    END IF;

    -- Privilegios de sistema sobre la base de datos actual
    EXECUTE format('REVOKE ALL ON DATABASE %I FROM PUBLIC', v_db);
    EXECUTE format('GRANT CONNECT, TEMP ON DATABASE %I TO rol_admin_bd, rol_institucion, rol_guia, rol_comercio, rol_visitante', v_db);
END
$$;

-- ----------------------------------------------------------------------------
-- 2. PRIVILEGIOS DE SISTEMA (ESQUEMA) Y PRINCIPIO DE MÍNIMO PRIVILEGIO
-- ----------------------------------------------------------------------------
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL PROCEDURES IN SCHEMA public FROM PUBLIC;

GRANT USAGE ON SCHEMA public TO rol_admin_bd, rol_institucion, rol_guia, rol_comercio, rol_visitante;
GRANT CREATE ON SCHEMA public TO rol_admin_bd;

-- ----------------------------------------------------------------------------
-- 3. PRIVILEGIOS SOBRE OBJETOS (TABLAS, SECUENCIAS, FUNCIONES Y PROCEDIMIENTOS)
-- ----------------------------------------------------------------------------

-- A. rol_admin_bd: Administración integral del núcleo OLTP
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO rol_admin_bd;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO rol_admin_bd;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO rol_admin_bd;
GRANT EXECUTE ON ALL PROCEDURES IN SCHEMA public TO rol_admin_bd;
-- Permite que el pool transaccional usr_admin_rv cambie de contexto RBAC vía SET LOCAL ROLE
GRANT rol_institucion, rol_guia, rol_comercio, rol_visitante TO usr_admin_rv;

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
