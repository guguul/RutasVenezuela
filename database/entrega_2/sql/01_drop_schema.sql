-- ============================================================================
-- PROYECTO: RutasVenezuela (INFO-02012 — UCAB)
-- ARCHIVO: 01_drop_schema.sql
-- DESCRIPCIÓN: Sentencias DROP ordenadas de vistas, tablas, triggers,
--              funciones, procedimientos y roles para reinicio limpio.
-- AUTORÍA DE LIMPIEZA POR MÓDULO:
--   * Módulo D     : Marian Reverol
--   * Módulo C     : Javier Bonilla
--   * Módulos A y B: Gabriel
-- ============================================================================

-- 1. Eliminación de vistas de reportes (Módulos A, B, C, D)
DROP VIEW IF EXISTS vw_rep05_monitoreo_comercios_y_servicios CASCADE;
DROP VIEW IF EXISTS vw_rep04_semaforo_incidencias CASCADE;
DROP VIEW IF EXISTS vw_rep03_rendimiento_experiencias CASCADE;
DROP VIEW IF EXISTS vw_rep02_redencion_credenciales CASCADE;
DROP VIEW IF EXISTS vw_rep02_detalle_credenciales CASCADE;
DROP VIEW IF EXISTS vw_rep01_matriz_intermodalidad CASCADE;

-- 2. Eliminación de tablas del Módulo D (Marian Reverol)
DROP TABLE IF EXISTS EVALUACION CASCADE;
DROP TABLE IF EXISTS PRORROGA CASCADE;
DROP TABLE IF EXISTS INCIDENCIA CASCADE;
DROP TABLE IF EXISTS EXPERIENCIA_PROMOCIONAL CASCADE;

-- 3. Eliminación de tablas del Módulo C (Javier Bonilla)
DROP TABLE IF EXISTS SERVICIO_DISPONIBLE_EN_RUTA CASCADE;
DROP TABLE IF EXISTS GUIA_ACOMPANA_RUTA CASCADE;
DROP TABLE IF EXISTS SERVICIO_COMERCIAL CASCADE;
DROP TABLE IF EXISTS CREDENCIAL_ACCESO CASCADE;
DROP TABLE IF EXISTS INSTITUCION CASCADE;
DROP TABLE IF EXISTS COMERCIO_ALIADO CASCADE;
DROP TABLE IF EXISTS GUIA_ESPECIALIDAD CASCADE;
DROP TABLE IF EXISTS GUIA_IDIOMA CASCADE;
DROP TABLE IF EXISTS GUIA CASCADE;
DROP TABLE IF EXISTS VISITANTE CASCADE;
DROP TABLE IF EXISTS USUARIO CASCADE;
DROP SEQUENCE IF EXISTS seq_cod_servicio CASCADE;

-- 4. Eliminación de tablas del Módulo B (Gabriel)
DROP TABLE IF EXISTS SECUENCIA_RUTA CASCADE;
DROP TABLE IF EXISTS HITO_PARADA_INMEDIATA CASCADE;
DROP TABLE IF EXISTS PARADA_TRANSPORTE CASCADE;
DROP TABLE IF EXISTS VIA_MODOS_PERMITIDOS CASCADE;
DROP TABLE IF EXISTS VIA_CONECTA_VIA CASCADE;
DROP TABLE IF EXISTS VIA CASCADE;
DROP TABLE IF EXISTS RUTA_DINAMICA CASCADE;
DROP TABLE IF EXISTS RUTA_FIJA CASCADE;
DROP TABLE IF EXISTS RUTA CASCADE;

-- 5. Eliminación de tablas del Módulo A (Gabriel)
DROP TABLE IF EXISTS HITO_HORARIOS_VISITA CASCADE;
DROP TABLE IF EXISTS PUNTO_ANCLAJE_RA CASCADE;
DROP TABLE IF EXISTS RECURSO_3D CASCADE;
DROP TABLE IF EXISTS EVENTO_CULTURAL CASCADE;
DROP TABLE IF EXISTS HITO_CLASIFICADO_CATEGORIA CASCADE;
DROP TABLE IF EXISTS CATEGORIA_HITO CASCADE;
DROP TABLE IF EXISTS HITO CASCADE;
DROP TABLE IF EXISTS PARROQUIA CASCADE;
DROP TABLE IF EXISTS MUNICIPIO CASCADE;
DROP TABLE IF EXISTS ESTADO CASCADE;

-- 6. Eliminación de funciones trigger, funciones de negocio y procedimientos
-- Módulos A y B (Gabriel)
DROP FUNCTION IF EXISTS fn_validar_hito_operativo_ra() CASCADE;
DROP FUNCTION IF EXISTS fn_validar_limite_anclajes_ra() CASCADE;
DROP FUNCTION IF EXISTS fn_validar_inicio_ruta_municipio() CASCADE;
DROP FUNCTION IF EXISTS fn_validar_parada_operativa_ruta() CASCADE;
DROP FUNCTION IF EXISTS fn_validar_secuencia_continua_ruta() CASCADE;
DROP FUNCTION IF EXISTS fn_validar_proximidad_parada_hito() CASCADE;
DROP FUNCTION IF EXISTS fn_validar_jerarquia_ruta_7a() CASCADE;
DROP FUNCTION IF EXISTS fn_validar_accesibilidad_ruta() CASCADE;
DROP FUNCTION IF EXISTS fn_validar_modo_infraestructura_via() CASCADE;
DROP FUNCTION IF EXISTS fn_calcular_distancia_3d_m(NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC, NUMERIC) CASCADE;
DROP FUNCTION IF EXISTS fn_recomendar_rutas_accesibles(VARCHAR, VARCHAR, INTEGER) CASCADE;
DROP PROCEDURE IF EXISTS sp_registrar_hito_con_horario(VARCHAR, TEXT, NUMERIC, NUMERIC, NUMERIC, VARCHAR, BOOLEAN, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, TIME, TIME) CASCADE;
DROP PROCEDURE IF EXISTS sp_crear_ruta_fija_inicial(VARCHAR, TEXT, VARCHAR, INTEGER, NUMERIC, NUMERIC, VARCHAR, VARCHAR, TIME, VARCHAR, INTEGER, BIGINT, VARCHAR) CASCADE;
DROP PROCEDURE IF EXISTS sp_crear_ruta_dinamica_inicial(VARCHAR, TEXT, VARCHAR, INTEGER, NUMERIC, NUMERIC, VARCHAR, VARCHAR, VARCHAR, VARCHAR, BIGINT, VARCHAR) CASCADE;

-- Módulo C (Javier Bonilla): se eliminan por nombre todas las versiones
-- (cualquier lista de parámetros) de las funciones y procedimientos del módulo.
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS firma
          FROM pg_proc p
          JOIN pg_namespace n ON n.oid = p.pronamespace
         WHERE n.nspname = 'public'
           AND p.proname IN (
               'fn_validar_jerarquia_usuario_7a', 'fn_validar_transicion_credencial',
               'fn_verificar_credencial_vigente', 'sp_registrar_visitante', 'sp_registrar_guia',
               'sp_registrar_comercio', 'sp_registrar_institucion', 'sp_emitir_credencial',
               'sp_revocar_credencial', 'fn_hash_clave', 'fn_autenticar_actor', 'sp_cambiar_clave',
               'sp_cambiar_estado_cuenta', 'fn_validar_guia_con_idioma', 'fn_servicios_en_ruta',
               'fn_validar_emision_credencial', 'sp_cancelar_credencial', 'fn_verificar_credencial',
               'fn_validar_canje_credencial', 'sp_canjear_credencial', 'sp_vencer_credenciales'
           )
    LOOP
        EXECUTE format('DROP ROUTINE IF EXISTS %s CASCADE', r.firma);
    END LOOP;
END
$$;

-- Módulo D (Marian Reverol)
DROP FUNCTION IF EXISTS fn_validar_prorroga_progresiva() CASCADE;
DROP FUNCTION IF EXISTS fn_validar_flujo_incidencia() CASCADE;
DROP FUNCTION IF EXISTS fn_validar_evaluacion_verificada() CASCADE;
DROP FUNCTION IF EXISTS fn_resumen_reputacion_destino(VARCHAR, BIGINT) CASCADE;
DROP PROCEDURE IF EXISTS sp_solicitar_prorroga_incidencia(VARCHAR, DATE, TEXT, DATE) CASCADE;
DROP PROCEDURE IF EXISTS sp_cerrar_incidencia_institucional(VARCHAR, BIGINT) CASCADE;
