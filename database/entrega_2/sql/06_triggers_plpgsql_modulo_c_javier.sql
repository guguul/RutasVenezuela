-- ============================================================================
-- PROYECTO: RutasVenezuela (INFO-02012 — UCAB)
-- ARCHIVO: 06_triggers_plpgsql_modulo_c_javier.sql
-- RESPONSABLE / AUTOR: Javier Bonilla (Módulo C)
-- DESCRIPCIÓN:
--   1. Funciones de negocio:
--      * fn_verificar_credencial_vigente (soporta CC-06)
--   2. Procedimientos Almacenados transaccionales (CRUD-05 y CRUD-06):
--      * sp_registrar_visitante (alta atómica Opción 7A)
--      * sp_emitir_credencial (emisión única RL-C01)
--      * sp_revocar_credencial (revocación segura)
--   3. Triggers PL/pgSQL:
--      * RL-C05 / RE-20 (disyunción y totalidad 7A en USUARIO)
--      * RL-C01 / RE-16 (inmutabilidad y transición de credenciales)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- FUNCIÓN DE NEGOCIO (CC-06): fn_verificar_credencial_vigente
-- Valida en tiempo real la autenticidad de un token SHA-256.
-- Autor: Javier Bonilla (Módulo C)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_verificar_credencial_vigente(
    p_token_sha256 VARCHAR(64)
)
RETURNS TABLE (
    id_credencial    BIGINT,
    id_usuario       BIGINT,
    email            VARCHAR(120),
    tipo_usuario     VARCHAR(20),
    es_valida        BOOLEAN,
    estado_actual    VARCHAR(20),
    fecha_expiracion TIMESTAMP
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    RETURN QUERY
    SELECT c.id_credencial,
           u.id_usuario,
           u.email,
           u.tipo_usuario,
           (c.estado_credencial = 'Activa' AND c.fecha_expiracion > CURRENT_TIMESTAMP) AS es_valida,
           c.estado_credencial,
           c.fecha_expiracion
      FROM CREDENCIAL_ACCESO c
      JOIN USUARIO u ON u.id_usuario = c.id_usuario
     WHERE c.token_hash_sha256 = p_token_sha256;
END;
$$;

-- ----------------------------------------------------------------------------
-- PROCEDIMIENTO ALMACENADO (CRUD-05): sp_registrar_visitante
-- Registra atómicamente un USUARIO y su subtipo VISITANTE (Opción 7A Navathe).
-- Autor: Javier Bonilla (Módulo C)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_registrar_visitante(
    p_email                VARCHAR(120),
    p_telefono             VARCHAR(25),
    p_cedula_pasaporte     VARCHAR(30),
    p_nombre_completo      VARCHAR(120),
    p_pais_origen          VARCHAR(60),
    p_idioma_principal     VARCHAR(40),
    p_grupo_sanguineo      VARCHAR(8),
    p_accesibilidad_motriz VARCHAR(40)
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_usuario BIGINT;
BEGIN
    INSERT INTO USUARIO (email, telefono, fecha_registro, tipo_usuario)
    VALUES (p_email, p_telefono, CURRENT_DATE, 'Visitante')
    RETURNING id_usuario INTO v_id_usuario;

    INSERT INTO VISITANTE (
        id_usuario, cedula_pasaporte, nombre_completo, pais_origen,
        idioma_principal, grupo_sanguineo, accesibilidad_motriz
    ) VALUES (
        v_id_usuario, p_cedula_pasaporte, p_nombre_completo, p_pais_origen,
        p_idioma_principal, p_grupo_sanguineo, COALESCE(p_accesibilidad_motriz, 'Ninguna')
    );
END;
$$;

-- ----------------------------------------------------------------------------
-- PROCEDIMIENTOS ALMACENADOS (CRUD-05): Alta Atómica de Guía, Comercio e Institución
-- Completan las 4 subclases disyuntas y totales de USUARIO (Opción 7A).
-- Autor: Javier Bonilla (Módulo C)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_registrar_guia(
    p_email             VARCHAR(120),
    p_telefono          VARCHAR(25),
    p_nro_rtn           VARCHAR(30),
    p_codigo_licencia   VARCHAR(40),
    p_anos_experiencia  SMALLINT,
    p_tarifa_horaria_bs NUMERIC(10,2),
    p_zona_asignada     VARCHAR(100)
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_usuario BIGINT;
BEGIN
    INSERT INTO USUARIO (email, telefono, fecha_registro, tipo_usuario)
    VALUES (p_email, p_telefono, CURRENT_DATE, 'Guia')
    RETURNING id_usuario INTO v_id_usuario;

    INSERT INTO GUIA (
        id_usuario, nro_rtn, codigo_licencia, anos_experiencia,
        tarifa_horaria_bs, zona_asignada
    ) VALUES (
        v_id_usuario, p_nro_rtn, p_codigo_licencia, p_anos_experiencia,
        p_tarifa_horaria_bs, p_zona_asignada
    );
END;
$$;

CREATE OR REPLACE PROCEDURE sp_registrar_comercio(
    p_email               VARCHAR(120),
    p_telefono            VARCHAR(25),
    p_rif_comercio        VARCHAR(20),
    p_razon_social        VARCHAR(150),
    p_categoria_comercial VARCHAR(60),
    p_aforo_maximo        INTEGER,
    p_permiso_sanitario   VARCHAR(50),
    p_horario_operativo   VARCHAR(80),
    p_cuenta_bancaria     VARCHAR(24)
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_usuario BIGINT;
BEGIN
    INSERT INTO USUARIO (email, telefono, fecha_registro, tipo_usuario)
    VALUES (p_email, p_telefono, CURRENT_DATE, 'Comercio')
    RETURNING id_usuario INTO v_id_usuario;

    INSERT INTO COMERCIO_ALIADO (
        id_usuario, rif_comercio, razon_social, categoria_comercial,
        aforo_maximo, permiso_sanitario, horario_operativo, cuenta_bancaria
    ) VALUES (
        v_id_usuario, p_rif_comercio, p_razon_social, p_categoria_comercial,
        p_aforo_maximo, p_permiso_sanitario, p_horario_operativo, p_cuenta_bancaria
    );
END;
$$;

CREATE OR REPLACE PROCEDURE sp_registrar_institucion(
    p_email               VARCHAR(120),
    p_telefono            VARCHAR(25),
    p_rif_institucional   VARCHAR(20),
    p_denominacion_ente   VARCHAR(150),
    p_nivel_territorial   VARCHAR(40),
    p_funcionario_enlace  VARCHAR(120),
    p_cargo_funcionario   VARCHAR(80),
    p_gaceta_decreto      VARCHAR(80)
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_usuario BIGINT;
BEGIN
    INSERT INTO USUARIO (email, telefono, fecha_registro, tipo_usuario)
    VALUES (p_email, p_telefono, CURRENT_DATE, 'Institucion')
    RETURNING id_usuario INTO v_id_usuario;

    INSERT INTO INSTITUCION (
        id_usuario, rif_institucional, denominacion_ente, nivel_territorial,
        funcionario_enlace, cargo_funcionario, gaceta_decreto
    ) VALUES (
        v_id_usuario, p_rif_institucional, p_denominacion_ente, p_nivel_territorial,
        p_funcionario_enlace, p_cargo_funcionario, p_gaceta_decreto
    );
END;
$$;

-- ----------------------------------------------------------------------------
-- RL-C05 / RE-20: Disyunción y Cobertura Total de USUARIO (Opción 7A Navathe)
-- Autor: Javier Bonilla (Módulo C)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_jerarquia_usuario_7a()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_usuario BIGINT;
    v_tipo       VARCHAR(20);
    v_cnt_vis    INTEGER;
    v_cnt_guia   INTEGER;
    v_cnt_com    INTEGER;
    v_cnt_inst   INTEGER;
    v_total      INTEGER;
BEGIN
    IF TG_TABLE_NAME IN ('visitante', 'guia', 'comercio_aliado', 'institucion')
       AND TG_OP IN ('INSERT', 'UPDATE') THEN

        SELECT tipo_usuario INTO v_tipo FROM USUARIO WHERE id_usuario = NEW.id_usuario;

        IF (TG_TABLE_NAME = 'visitante'       AND v_tipo <> 'Visitante')
        OR (TG_TABLE_NAME = 'guia'            AND v_tipo <> 'Guia')
        OR (TG_TABLE_NAME = 'comercio_aliado' AND v_tipo <> 'Comercio')
        OR (TG_TABLE_NAME = 'institucion'     AND v_tipo <> 'Institucion') THEN
            RAISE EXCEPTION 'RL-C05: El usuario id=% posee tipo_usuario="%" incompatible con la tabla "%".',
                NEW.id_usuario, v_tipo, TG_TABLE_NAME
                USING ERRCODE = 'P0001';
        END IF;

        SELECT (SELECT COUNT(*) FROM VISITANTE       WHERE id_usuario = NEW.id_usuario AND TG_TABLE_NAME <> 'visitante')
             + (SELECT COUNT(*) FROM GUIA            WHERE id_usuario = NEW.id_usuario AND TG_TABLE_NAME <> 'guia')
             + (SELECT COUNT(*) FROM COMERCIO_ALIADO WHERE id_usuario = NEW.id_usuario AND TG_TABLE_NAME <> 'comercio_aliado')
             + (SELECT COUNT(*) FROM INSTITUCION     WHERE id_usuario = NEW.id_usuario AND TG_TABLE_NAME <> 'institucion')
          INTO v_total;

        IF v_total > 0 THEN
            RAISE EXCEPTION 'RL-C05: Violación de disyunción EER; el usuario id=% ya existe en otra subclase.',
                NEW.id_usuario
                USING ERRCODE = 'P0001';
        END IF;
        RETURN NEW;
    END IF;

    v_id_usuario := CASE WHEN TG_OP = 'DELETE' THEN OLD.id_usuario ELSE NEW.id_usuario END;
    SELECT tipo_usuario INTO v_tipo FROM USUARIO WHERE id_usuario = v_id_usuario;
    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    SELECT (SELECT COUNT(*) FROM VISITANTE       WHERE id_usuario = v_id_usuario),
           (SELECT COUNT(*) FROM GUIA            WHERE id_usuario = v_id_usuario),
           (SELECT COUNT(*) FROM COMERCIO_ALIADO WHERE id_usuario = v_id_usuario),
           (SELECT COUNT(*) FROM INSTITUCION     WHERE id_usuario = v_id_usuario)
      INTO v_cnt_vis, v_cnt_guia, v_cnt_com, v_cnt_inst;

    v_total := v_cnt_vis + v_cnt_guia + v_cnt_com + v_cnt_inst;

    IF v_total <> 1 THEN
        RAISE EXCEPTION 'RL-C05: Totalidad/Disyunción EER violada para usuario id=% (subclases encontradas=%).',
            v_id_usuario, v_total
            USING ERRCODE = 'P0001';
    END IF;

    IF (v_tipo = 'Visitante'   AND v_cnt_vis  <> 1)
    OR (v_tipo = 'Guia'        AND v_cnt_guia <> 1)
    OR (v_tipo = 'Comercio'    AND v_cnt_com  <> 1)
    OR (v_tipo = 'Institucion' AND v_cnt_inst <> 1) THEN
        RAISE EXCEPTION 'RL-C05: Discordancia entre tipo_usuario="%" y la subclase registrada para usuario id=%.',
            v_tipo, v_id_usuario
            USING ERRCODE = 'P0001';
    END IF;

    RETURN NULL;
END;
$$;

CREATE TRIGGER trg_rlc05_disyuncion_visitante
    BEFORE INSERT OR UPDATE ON VISITANTE
    FOR EACH ROW EXECUTE FUNCTION fn_validar_jerarquia_usuario_7a();

CREATE TRIGGER trg_rlc05_disyuncion_guia
    BEFORE INSERT OR UPDATE ON GUIA
    FOR EACH ROW EXECUTE FUNCTION fn_validar_jerarquia_usuario_7a();

CREATE TRIGGER trg_rlc05_disyuncion_comercio
    BEFORE INSERT OR UPDATE ON COMERCIO_ALIADO
    FOR EACH ROW EXECUTE FUNCTION fn_validar_jerarquia_usuario_7a();

CREATE TRIGGER trg_rlc05_disyuncion_institucion
    BEFORE INSERT OR UPDATE ON INSTITUCION
    FOR EACH ROW EXECUTE FUNCTION fn_validar_jerarquia_usuario_7a();

CREATE CONSTRAINT TRIGGER trg_rlc05_totalidad_usuario
    AFTER INSERT OR UPDATE OF tipo_usuario ON USUARIO
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION fn_validar_jerarquia_usuario_7a();

CREATE CONSTRAINT TRIGGER trg_rlc05_totalidad_vis_del
    AFTER DELETE ON VISITANTE DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION fn_validar_jerarquia_usuario_7a();

CREATE CONSTRAINT TRIGGER trg_rlc05_totalidad_guia_del
    AFTER DELETE ON GUIA DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION fn_validar_jerarquia_usuario_7a();

CREATE CONSTRAINT TRIGGER trg_rlc05_totalidad_com_del
    AFTER DELETE ON COMERCIO_ALIADO DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION fn_validar_jerarquia_usuario_7a();

CREATE CONSTRAINT TRIGGER trg_rlc05_totalidad_inst_del
    AFTER DELETE ON INSTITUCION DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION fn_validar_jerarquia_usuario_7a();

-- ----------------------------------------------------------------------------
-- RL-C01 / RE-16 & Seguridad de Credenciales: Transición irreversible
-- Autor: Javier Bonilla (Módulo C)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_transicion_credencial()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF OLD.estado_credencial IN ('Revocada', 'Vencida')
           AND NEW.estado_credencial = 'Activa' THEN
            RAISE EXCEPTION 'RL-C01: Una credencial en estado "%" no puede reactivarse; emita un nuevo token SHA-256.',
                OLD.estado_credencial
                USING ERRCODE = 'P0001';
        END IF;

        IF OLD.token_hash_sha256 <> NEW.token_hash_sha256 THEN
            RAISE EXCEPTION 'Seguridad Criptográfica: El hash SHA-256 de una credencial emitida es inmutable.'
                USING ERRCODE = 'P0001';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_rlc01_transicion_credencial
    BEFORE UPDATE ON CREDENCIAL_ACCESO
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_transicion_credencial();

-- ----------------------------------------------------------------------------
-- PROCEDIMIENTOS ALMACENADOS DE CREDENCIALES (CRUD-06):
--   * sp_emitir_credencial
--   * sp_revocar_credencial
-- Autor: Javier Bonilla (Módulo C)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_emitir_credencial(
    p_id_usuario      BIGINT,
    p_token_sha256    VARCHAR(64),
    p_fecha_emision   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    p_fecha_expira    TIMESTAMP DEFAULT (CURRENT_TIMESTAMP + INTERVAL '30 days')
)
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE CREDENCIAL_ACCESO
       SET estado_credencial = 'Revocada'
     WHERE id_usuario = p_id_usuario
       AND estado_credencial = 'Activa';

    INSERT INTO CREDENCIAL_ACCESO (
        id_usuario, token_hash_sha256, fecha_emision, fecha_expiracion, estado_credencial
    ) VALUES (
        p_id_usuario, p_token_sha256, p_fecha_emision, p_fecha_expira, 'Activa'
    );
END;
$$;

CREATE OR REPLACE PROCEDURE sp_revocar_credencial(
    p_id_credencial BIGINT
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_estado VARCHAR(20);
BEGIN
    SELECT estado_credencial INTO v_estado
      FROM CREDENCIAL_ACCESO
     WHERE id_credencial = p_id_credencial
       FOR UPDATE;

    IF v_estado IS NULL THEN
        RAISE EXCEPTION 'Credencial id=% no encontrada.', p_id_credencial
            USING ERRCODE = 'P0001';
    END IF;

    IF v_estado <> 'Activa' THEN
        RAISE EXCEPTION 'Solo puede revocarse una credencial "Activa" (estado actual="%").', v_estado
            USING ERRCODE = 'P0001';
    END IF;

    UPDATE CREDENCIAL_ACCESO
       SET estado_credencial = 'Revocada'
     WHERE id_credencial = p_id_credencial;
END;
$$;
