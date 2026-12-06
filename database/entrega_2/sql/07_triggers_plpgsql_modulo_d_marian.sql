-- ============================================================================
-- PROYECTO: RutasVenezuela (INFO-02012 — UCAB)
-- ARCHIVO: 07_triggers_plpgsql_modulo_d_marian.sql
-- RESPONSABLE / AUTOR: Marian Reverol (Módulo D)
-- DESCRIPCIÓN:
--   1. Función de negocio:
--      * fn_resumen_reputacion_destino (soporta CC-08 / CRUD-09)
--   2. Procedimientos Almacenados transaccionales (CRUD-08):
--      * sp_solicitar_prorroga_incidencia
--      * sp_cerrar_incidencia_institucional
--   3. Triggers PL/pgSQL:
--      * RL-D02 / RE-22 (secuencialidad y plazo progresivo en PRORROGA)
--      * Flujo institucional de estados en INCIDENCIA
--      * RL-D05 / RE-25 (verificación antifraude en EVALUACION)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- FUNCIÓN DE NEGOCIO (CC-08): fn_resumen_reputacion_destino
-- Calcula métricas agregadas verificadas para una Ruta o un Hito específico.
-- Autor: Marian Reverol (Módulo D)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_resumen_reputacion_destino(
    p_tipo_objeto VARCHAR(10),
    p_id_objeto   BIGINT
)
RETURNS TABLE (
    tipo_objeto          VARCHAR(10),
    id_objeto            BIGINT,
    total_verificadas    BIGINT,
    promedio_estrellas   NUMERIC(4,2),
    promedio_seguridad   NUMERIC(4,2)
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    IF UPPER(p_tipo_objeto) = 'RUTA' THEN
        RETURN QUERY
        SELECT 'RUTA'::VARCHAR(10), p_id_objeto,
               COUNT(*)::BIGINT,
               COALESCE(ROUND(AVG(ev.calificacion), 2), 0.00),
               COALESCE(ROUND(AVG(ev.seguridad_percibida), 2), 0.00)
          FROM EVALUACION ev
         WHERE ev.id_ruta = p_id_objeto AND ev.marca_verificada = TRUE;
    ELSIF UPPER(p_tipo_objeto) = 'HITO' THEN
        RETURN QUERY
        SELECT 'HITO'::VARCHAR(10), p_id_objeto,
               COUNT(*)::BIGINT,
               COALESCE(ROUND(AVG(ev.calificacion), 2), 0.00),
               COALESCE(ROUND(AVG(ev.seguridad_percibida), 2), 0.00)
          FROM EVALUACION ev
         WHERE ev.id_hito = p_id_objeto AND ev.marca_verificada = TRUE;
    ELSE
        RAISE EXCEPTION 'Tipo de objeto "%" inválido. Use "RUTA" o "HITO".', p_tipo_objeto
            USING ERRCODE = 'P0001';
    END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- PROCEDIMIENTO ALMACENADO (CRUD-08): sp_solicitar_prorroga_incidencia
-- Calcula automáticamente el correlativo ordinal de la entidad débil PRORROGA.
-- Autor: Marian Reverol (Módulo D)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_solicitar_prorroga_incidencia(
    p_num_reporte       VARCHAR(30),
    p_nueva_fecha_resol DATE,
    p_justificacion     TEXT,
    p_fecha_solicitud   DATE DEFAULT CURRENT_DATE
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_siguiente SMALLINT;
BEGIN
    SELECT COALESCE(MAX(num_prorroga), 0) + 1
      INTO v_siguiente
      FROM PRORROGA
     WHERE num_reporte = p_num_reporte;

    INSERT INTO PRORROGA (
        num_reporte, num_prorroga, nueva_fecha_resol, justificacion, fecha_solicitud
    ) VALUES (
        p_num_reporte, v_siguiente, p_nueva_fecha_resol, p_justificacion, p_fecha_solicitud
    );
END;
$$;

-- ----------------------------------------------------------------------------
-- PROCEDIMIENTO ALMACENADO (CRUD-08): sp_cerrar_incidencia_institucional
-- Valida que el cierre definitivo sea ejecutado únicamente por una INSTITUCION.
-- Autor: Marian Reverol (Módulo D)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_cerrar_incidencia_institucional(
    p_num_reporte     VARCHAR(30),
    p_id_usuario_ente BIGINT
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_es_ente BOOLEAN;
BEGIN
    SELECT EXISTS(SELECT 1 FROM INSTITUCION WHERE id_usuario = p_id_usuario_ente)
      INTO v_es_ente;

    IF NOT v_es_ente THEN
        RAISE EXCEPTION 'Autorización denegada: Solo una Institución Pública puede cerrar formalmente la incidencia "%".',
            p_num_reporte
            USING ERRCODE = 'P0001';
    END IF;

    UPDATE INCIDENCIA
       SET estado_incidencia = 'Cerrada'
     WHERE num_reporte = p_num_reporte;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'La incidencia "%" no existe.', p_num_reporte
            USING ERRCODE = 'P0001';
    END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- RL-D02 / RE-22: Secuencialidad y Plazo Progresivo en la Entidad Débil PRORROGA
-- Autor: Marian Reverol (Módulo D)
-- ----------------------------------------------------------------------------
-- Revisa que cada prorroga sea consecutiva y extienda la fecha estimada
CREATE OR REPLACE FUNCTION fn_validar_prorroga_progresiva()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_estado_inc      VARCHAR(25);
    v_fecha_est       DATE;
    v_max_num         SMALLINT;
    v_ultima_prorroga DATE;
BEGIN
    SELECT estado_incidencia, fecha_est_resolucion
      INTO v_estado_inc, v_fecha_est
      FROM INCIDENCIA
     WHERE num_reporte = NEW.num_reporte
       FOR UPDATE;

    IF v_estado_inc IS NULL THEN
        RAISE EXCEPTION 'RL-D02: La incidencia "%" no existe.', NEW.num_reporte
            USING ERRCODE = 'P0001';
    END IF;

    IF v_estado_inc IN ('Resuelta', 'Cerrada') THEN
        RAISE EXCEPTION 'RL-D02: No pueden solicitarse prórrogas sobre la incidencia "%" en estado "%".',
            NEW.num_reporte, v_estado_inc
            USING ERRCODE = 'P0001';
    END IF;

    IF NEW.nueva_fecha_resol <= v_fecha_est THEN
        RAISE EXCEPTION 'RL-D02: La nueva fecha (%) debe ser estrictamente posterior a la fecha estimada actual (%) de la incidencia "%".',
            NEW.nueva_fecha_resol, v_fecha_est, NEW.num_reporte
            USING ERRCODE = 'P0001';
    END IF;

    IF TG_OP = 'INSERT' THEN
        SELECT COALESCE(MAX(num_prorroga), 0), MAX(nueva_fecha_resol)
          INTO v_max_num, v_ultima_prorroga
          FROM PRORROGA
         WHERE num_reporte = NEW.num_reporte;

        IF NEW.num_prorroga <> (v_max_num + 1) THEN
            RAISE EXCEPTION 'RL-D02: El número de prórroga debe ser consecutivo (% esperado, % recibido) para "%".',
                v_max_num + 1, NEW.num_prorroga, NEW.num_reporte
                USING ERRCODE = 'P0001';
        END IF;

        IF v_ultima_prorroga IS NOT NULL AND NEW.nueva_fecha_resol <= v_ultima_prorroga THEN
            RAISE EXCEPTION 'RL-D02: La nueva fecha (%) debe superar la prórroga anterior (%).',
                NEW.nueva_fecha_resol, v_ultima_prorroga
                USING ERRCODE = 'P0001';
        END IF;
    END IF;

    UPDATE INCIDENCIA
       SET fecha_est_resolucion = NEW.nueva_fecha_resol
     WHERE num_reporte = NEW.num_reporte;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_rld02_prorroga_progresiva
    BEFORE INSERT OR UPDATE ON PRORROGA
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_prorroga_progresiva();

-- ----------------------------------------------------------------------------
-- Flujo de Validación de Incidencias (Estado preliminar e inmutabilidad cierre)
-- Autor: Marian Reverol (Módulo D)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_flujo_incidencia()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_tipo_rep VARCHAR(20);
BEGIN
    IF TG_OP = 'INSERT' THEN
        SELECT tipo_usuario INTO v_tipo_rep
          FROM USUARIO WHERE id_usuario = NEW.id_usuario_reportante;

        IF v_tipo_rep IN ('Visitante', 'Guia') AND NEW.estado_incidencia <> 'Reportada' THEN
            RAISE EXCEPTION 'Flujo Incidencia: Un reporte generado por un "%" debe iniciar en estado preliminar "Reportada".',
                v_tipo_rep
                USING ERRCODE = 'P0001';
        END IF;
    ELSIF TG_OP = 'UPDATE' THEN
        IF OLD.estado_incidencia = 'Cerrada' AND NEW.estado_incidencia <> 'Cerrada' THEN
            RAISE EXCEPTION 'Flujo Incidencia: El reporte "%" ya fue cerrado formalmente y no admite reapertura.',
                OLD.num_reporte
                USING ERRCODE = 'P0001';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_flujo_incidencia
    BEFORE INSERT OR UPDATE ON INCIDENCIA
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_flujo_incidencia();

-- ----------------------------------------------------------------------------
-- RL-D05 / RE-25: Integridad Antifraude en Evaluaciones Turísticas
-- Autor: Marian Reverol (Módulo D)
-- ----------------------------------------------------------------------------
-- Exige credencial del visitante para evaluaciones verificadas y bloquea hitos cerrados
CREATE OR REPLACE FUNCTION fn_validar_evaluacion_verificada()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_tiene_credencial BOOLEAN;
    v_estado_hito      VARCHAR(25);
BEGIN
    IF NEW.marca_verificada = TRUE THEN
        SELECT EXISTS (
            SELECT 1 FROM CREDENCIAL_ACCESO
             WHERE id_usuario = NEW.id_usuario_visitante
        ) INTO v_tiene_credencial;

        IF NOT v_tiene_credencial THEN
            RAISE EXCEPTION 'RL-D05: No puede certificarse marca_verificada=TRUE para el visitante id=% sin credencial de acceso registrada.',
                NEW.id_usuario_visitante
                USING ERRCODE = 'P0001';
        END IF;
    END IF;

    IF NEW.id_hito IS NOT NULL THEN
        SELECT estado_op INTO v_estado_hito FROM HITO WHERE id_hito = NEW.id_hito;
        IF v_estado_hito = 'Cerrado permanente' THEN
            RAISE EXCEPTION 'RL-D05: No se admiten nuevas evaluaciones para un hito en estado "Cerrado permanente" (id=%).',
                NEW.id_hito
                USING ERRCODE = 'P0001';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_rld05_evaluacion_verificada
    BEFORE INSERT OR UPDATE ON EVALUACION
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_evaluacion_verificada();
