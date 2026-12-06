-- ============================================================================
-- PROYECTO: RutasVenezuela (INFO-02012 — UCAB)
-- ARCHIVO: 06_triggers_plpgsql_modulo_c_javier.sql
-- RESPONSABLE / AUTOR: Javier Bonilla (Módulo C)
-- DESCRIPCIÓN:
--   1. Funciones de negocio:
--      * fn_hash_clave (RL-C06 política de contraseñas, hash bcrypt)
--      * fn_autenticar_actor (inicio de sesión por identificador + contraseña)
--      * fn_servicios_en_ruta (CC-09, servicios a lo largo de una ruta)
--      * fn_verificar_credencial (CC-06, autenticidad de un pase digital)
--      * fn_actor_actual y fn_servidor_sin_actor (actor de la sesión para RLS)
--   2. Procedimientos Almacenados transaccionales (CRUD-05 y CRUD-06):
--      * sp_registrar_visitante / guia / comercio / institucion (alta atómica 7A)
--      * sp_cambiar_clave y sp_cambiar_estado_cuenta (gestión de cuentas)
--      * sp_emitir_credencial (emite el pase y genera su código)
--      * sp_cancelar_credencial (cancela un pase antes de la visita)
--      * sp_canjear_credencial (canje único por el validador asignado)
--      * sp_vencer_credenciales (vence los pases no canjeados el día de la visita)
--   3. Triggers PL/pgSQL:
--      * RL-C05 / RE-20 (disyunción y totalidad 7A en USUARIO)
--      * RL-C07 (todo guía domina al menos un idioma, verificación diferida)
--      * RL-C10 (condiciones para emitir un pase)
--      * RL-C01 (ciclo de vida del pase y datos inmutables)
--      * RL-C08 (canje el día de la visita y dentro del horario de atención)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- PROCEDIMIENTOS DE ALTA ATÓMICA DE ACTORES (CRUD-05) — Opción 7A de Navathe
-- Cada procedimiento inserta la superclase USUARIO y su subclase en la misma
-- transacción (la totalidad 7A se verifica al COMMIT con un trigger diferido),
-- guarda la contraseña como hash bcrypt y devuelve el id creado en el
-- parámetro INOUT p_id_usuario.
-- sp_registrar_visitante es SECURITY DEFINER porque el visitante se registra
-- solo, antes de iniciar sesión (rol_anonimo), sin permisos sobre USUARIO.
-- Guías, comercios e instituciones los registra el administrador.
-- Autor: Javier Bonilla (Módulo C)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_registrar_visitante(
    p_email                   VARCHAR(120),
    p_clave                   TEXT,
    p_tipo_doc                VARCHAR(10),
    p_num_doc                 VARCHAR(20),
    p_nombres                 VARCHAR(60),
    p_apellidos               VARCHAR(60),
    p_pais_origen             VARCHAR(60),
    p_idioma_nativo           VARCHAR(40),
    p_telefono_emergencia     VARCHAR(20),
    p_grupo_sanguineo         VARCHAR(3)  DEFAULT NULL,
    p_necesidad_accesibilidad VARCHAR(80) DEFAULT 'Ninguna',
    INOUT p_id_usuario        BIGINT      DEFAULT NULL
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    INSERT INTO USUARIO (email, clave_hash, tipo_usuario)
    VALUES (LOWER(TRIM(p_email)), fn_hash_clave(p_clave), 'Visitante')
    RETURNING id_usuario INTO p_id_usuario;

    INSERT INTO VISITANTE (
        id_usuario, tipo_doc, num_doc, nombres, apellidos, pais_origen,
        idioma_nativo, telefono_emergencia, grupo_sanguineo, necesidad_accesibilidad
    ) VALUES (
        p_id_usuario, p_tipo_doc, UPPER(TRIM(p_num_doc)), TRIM(p_nombres), TRIM(p_apellidos), p_pais_origen,
        p_idioma_nativo, p_telefono_emergencia, p_grupo_sanguineo,
        COALESCE(NULLIF(TRIM(p_necesidad_accesibilidad), ''), 'Ninguna')
    );
END;
$$;

CREATE OR REPLACE PROCEDURE sp_registrar_guia(
    p_email                VARCHAR(120),
    p_clave                TEXT,
    p_nombre_completo      VARCHAR(120),
    p_nro_rtn              VARCHAR(15),
    p_cod_licencia         VARCHAR(25),
    p_acreditacion_oficial VARCHAR(80),
    p_anos_trayectoria     SMALLINT,
    p_tarifa_horaria       NUMERIC(10,2),
    p_zona_asignada        VARCHAR(100),
    p_idiomas              TEXT[],
    p_especialidades       TEXT[]  DEFAULT '{}',
    INOUT p_id_usuario     BIGINT  DEFAULT NULL
)
LANGUAGE plpgsql
AS $$
BEGIN
    INSERT INTO USUARIO (email, clave_hash, tipo_usuario)
    VALUES (LOWER(TRIM(p_email)), fn_hash_clave(p_clave), 'Guia')
    RETURNING id_usuario INTO p_id_usuario;

    INSERT INTO GUIA (
        id_usuario, nombre_completo, nro_rtn, cod_licencia, acreditacion_oficial,
        anos_trayectoria, tarifa_horaria, zona_asignada
    ) VALUES (
        p_id_usuario, TRIM(p_nombre_completo), UPPER(TRIM(p_nro_rtn)), UPPER(TRIM(p_cod_licencia)),
        p_acreditacion_oficial, p_anos_trayectoria, p_tarifa_horaria, p_zona_asignada
    );

    -- Atributos multivaluados (Paso 6): una fila por idioma y por especialidad
    INSERT INTO GUIA_IDIOMA (id_usuario, idioma)
    SELECT DISTINCT p_id_usuario, TRIM(x)
      FROM UNNEST(COALESCE(p_idiomas, '{}')) AS x
     WHERE TRIM(x) <> '';

    INSERT INTO GUIA_ESPECIALIDAD (id_usuario, especialidad)
    SELECT DISTINCT p_id_usuario, TRIM(x)
      FROM UNNEST(COALESCE(p_especialidades, '{}')) AS x
     WHERE TRIM(x) <> '';
END;
$$;

CREATE OR REPLACE PROCEDURE sp_registrar_comercio(
    p_email                 VARCHAR(120),
    p_clave                 TEXT,
    p_rif_comercio          VARCHAR(12),
    p_razon_social          VARCHAR(150),
    p_categoria_comercial   VARCHAR(30),
    p_aforo_max             INTEGER,
    p_num_permiso_sanitario VARCHAR(30),
    p_hora_apertura         TIME,
    p_hora_cierre           TIME,
    p_cod_estado            VARCHAR(4),
    p_nombre_mun            VARCHAR(80),
    p_nombre_par            VARCHAR(80),
    p_cuenta_bancaria       VARCHAR(20) DEFAULT NULL,
    INOUT p_id_usuario      BIGINT      DEFAULT NULL
)
LANGUAGE plpgsql
AS $$
BEGIN
    INSERT INTO USUARIO (email, clave_hash, tipo_usuario)
    VALUES (LOWER(TRIM(p_email)), fn_hash_clave(p_clave), 'Comercio')
    RETURNING id_usuario INTO p_id_usuario;

    INSERT INTO COMERCIO_ALIADO (
        id_usuario, rif_comercio, razon_social, categoria_comercial, aforo_max,
        num_permiso_sanitario, hora_apertura, hora_cierre, cuenta_bancaria,
        cod_estado, nombre_mun, nombre_par
    ) VALUES (
        p_id_usuario, UPPER(TRIM(p_rif_comercio)), TRIM(p_razon_social), p_categoria_comercial, p_aforo_max,
        p_num_permiso_sanitario, p_hora_apertura, p_hora_cierre, NULLIF(TRIM(p_cuenta_bancaria), ''),
        p_cod_estado, p_nombre_mun, p_nombre_par
    );
END;
$$;

CREATE OR REPLACE PROCEDURE sp_registrar_institucion(
    p_email                VARCHAR(120),
    p_clave                TEXT,
    p_rif_institucion      VARCHAR(12),
    p_denominacion_oficial VARCHAR(150),
    p_nivel_competencia    VARCHAR(12),
    p_funcionario_enlace   VARCHAR(120),
    p_decreto_adscripcion  VARCHAR(80),
    INOUT p_id_usuario     BIGINT DEFAULT NULL
)
LANGUAGE plpgsql
AS $$
BEGIN
    INSERT INTO USUARIO (email, clave_hash, tipo_usuario)
    VALUES (LOWER(TRIM(p_email)), fn_hash_clave(p_clave), 'Institucion')
    RETURNING id_usuario INTO p_id_usuario;

    INSERT INTO INSTITUCION (
        id_usuario, rif_institucion, denominacion_oficial, nivel_competencia,
        funcionario_enlace, decreto_adscripcion
    ) VALUES (
        p_id_usuario, UPPER(TRIM(p_rif_institucion)), TRIM(p_denominacion_oficial), p_nivel_competencia,
        p_funcionario_enlace, p_decreto_adscripcion
    );
END;
$$;

-- ----------------------------------------------------------------------------
-- AUTENTICACIÓN DE ACTORES (enunciado: "cada actor del sistema se autenticará
-- mediante la combinación de su identificador y una contraseña")
-- Autor: Javier Bonilla (Módulo C)
-- ----------------------------------------------------------------------------

-- RL-C06: Política de contraseñas. Exige al menos 8 caracteres con letras y
-- números y devuelve el hash bcrypt que se guarda en USUARIO.clave_hash.
CREATE OR REPLACE FUNCTION fn_hash_clave(p_clave TEXT)
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
AS $$
BEGIN
    IF p_clave IS NULL OR LENGTH(p_clave) < 8
       OR p_clave !~ '[A-Za-z]' OR p_clave !~ '[0-9]' THEN
        RAISE EXCEPTION 'RL-C06: La contraseña debe tener al menos 8 caracteres e incluir letras y números.'
            USING ERRCODE = 'P0001';
    END IF;
    RETURN crypt(p_clave, gen_salt('bf', 8));
END;
$$;

-- Verifica identificador + contraseña según el tipo de actor y devuelve el rol
-- de base de datos con el que la aplicación debe operar (SET LOCAL ROLE).
--   * Visitante  : p_identificador = número de documento, p_identificador2 = tipo (Cedula/Pasaporte)
--   * Guia       : p_identificador = RTN, p_identificador2 = código de licencia
--   * Comercio   : p_identificador = RIF jurídico
--   * Institucion: p_identificador = RIF gubernamental
-- SECURITY DEFINER: se ejecuta con los privilegios del dueño, así ningún rol de
-- negocio necesita leer clave_hash. Si los datos no coinciden o la cuenta no
-- está activa, no devuelve filas (no revela cuál dato falló).
CREATE OR REPLACE FUNCTION fn_autenticar_actor(
    p_tipo_actor     VARCHAR(12),
    p_identificador  VARCHAR(25),
    p_identificador2 VARCHAR(25),
    p_clave          TEXT
)
RETURNS TABLE (
    id_usuario     BIGINT,
    tipo_usuario   VARCHAR(12),
    nombre_mostrar VARCHAR(150),
    email          VARCHAR(120),
    rol_bd         TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_ident  VARCHAR(25) := UPPER(TRIM(COALESCE(p_identificador, '')));
    v_ident2 VARCHAR(25) := UPPER(TRIM(COALESCE(p_identificador2, '')));
BEGIN
    RETURN QUERY
    SELECT u.id_usuario,
           u.tipo_usuario,
           COALESCE(v.nombre_completo, g.nombre_completo, ca.razon_social, i.denominacion_oficial)::VARCHAR(150),
           u.email,
           CASE u.tipo_usuario
               WHEN 'Visitante'   THEN 'rol_visitante'
               WHEN 'Guia'        THEN 'rol_guia'
               WHEN 'Comercio'    THEN 'rol_comercio'
               ELSE 'rol_institucion'
           END
      FROM USUARIO u
      LEFT JOIN VISITANTE v        ON v.id_usuario = u.id_usuario
      LEFT JOIN GUIA g             ON g.id_usuario = u.id_usuario
      LEFT JOIN COMERCIO_ALIADO ca ON ca.id_usuario = u.id_usuario
      LEFT JOIN INSTITUCION i      ON i.id_usuario = u.id_usuario
     WHERE u.tipo_usuario = p_tipo_actor
       AND u.estado_cuenta = 'Activa'
       AND u.clave_hash = crypt(p_clave, u.clave_hash)
       AND CASE p_tipo_actor
               WHEN 'Visitante'   THEN v.num_doc = v_ident AND UPPER(v.tipo_doc) = COALESCE(NULLIF(v_ident2, ''), 'CEDULA')
               WHEN 'Guia'        THEN g.nro_rtn = v_ident AND g.cod_licencia = v_ident2
               WHEN 'Comercio'    THEN ca.rif_comercio = v_ident
               WHEN 'Institucion' THEN i.rif_institucion = v_ident
               ELSE FALSE
           END;
END;
$$;

-- Cambio de contraseña por el propio actor: verifica la clave actual antes de
-- guardar el nuevo hash (también SECURITY DEFINER por la misma razón).
CREATE OR REPLACE PROCEDURE sp_cambiar_clave(
    p_id_usuario   BIGINT,
    p_clave_actual TEXT,
    p_clave_nueva  TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF fn_actor_actual() IS NOT NULL AND p_id_usuario IS DISTINCT FROM fn_actor_actual() THEN
        RAISE EXCEPTION 'Seguridad: el actor id=% solo puede cambiar su propia contraseña.', fn_actor_actual()
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM USUARIO
         WHERE id_usuario = p_id_usuario
           AND clave_hash = crypt(p_clave_actual, clave_hash)
    ) THEN
        RAISE EXCEPTION 'RL-C06: La contraseña actual no es correcta.'
            USING ERRCODE = 'P0001';
    END IF;

    UPDATE USUARIO
       SET clave_hash = fn_hash_clave(p_clave_nueva)
     WHERE id_usuario = p_id_usuario;
END;
$$;

-- ----------------------------------------------------------------------------
-- IDENTIDAD DEL ACTOR EN LA SESIÓN (seguridad por filas, sección H de 08)
-- Autor: Javier Bonilla (Seguridad)
-- fn_actor_actual devuelve el id del actor que opera en la sesión:
--   * Cuenta personal (usr_guia_carlos, usr_visitante_portal, ...): el actor
--     que le asigna CUENTA_ACTOR. No se puede cambiar desde la sesión.
--   * Servidor web: el actor que inició sesión en la aplicación, que el
--     servidor fija en cada transacción con set_config('rv.id_usuario', id, true).
--   * NULL si no hay un actor identificado.
-- SECURITY DEFINER porque ningún rol de negocio lee CUENTA_ACTOR.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_actor_actual()
RETURNS BIGINT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT CASE
               WHEN EXISTS (SELECT 1 FROM CUENTA_ACTOR ca WHERE ca.nombre_cuenta = session_user)
                   THEN (SELECT ca.id_usuario FROM CUENTA_ACTOR ca WHERE ca.nombre_cuenta = session_user)
               ELSE NULLIF(current_setting('rv.id_usuario', true), '')::BIGINT
           END;
$$;

-- TRUE cuando la sesión es el servidor web (usr_admin_rv) usando el selector
-- de rol sin un actor identificado. El servidor ya tiene rol_admin_bd y puede
-- leer todo sin cambiar de rol, así que no gana acceso nuevo; solo evita que
-- las pantallas que todavía no identifican al actor dejen de funcionar (por
-- ejemplo, la reseña verificada del Módulo D revisa si el visitante tiene
-- pase). Las cuentas personales nunca cumplen esta condición.
CREATE OR REPLACE FUNCTION fn_servidor_sin_actor()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
    SELECT session_user = 'usr_admin_rv' AND fn_actor_actual() IS NULL;
$$;

-- Baja lógica o suspensión de una cuenta (no borra historial de credenciales).
CREATE OR REPLACE PROCEDURE sp_cambiar_estado_cuenta(
    p_id_usuario BIGINT,
    p_estado     VARCHAR(12)
)
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE USUARIO
       SET estado_cuenta = p_estado
     WHERE id_usuario = p_id_usuario;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'No existe el usuario id=%.', p_id_usuario
            USING ERRCODE = 'P0001';
    END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- RL-C05 / RE-20: Disyunción y Cobertura Total de USUARIO (Opción 7A Navathe)
-- Autor: Javier Bonilla (Módulo C)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_jerarquia_usuario_7a()
RETURNS TRIGGER
LANGUAGE plpgsql
-- SECURITY DEFINER: la validación debe ver todas las subclases aunque quien
-- actualiza (por ejemplo, un visitante con su perfil) solo vea sus filas (RLS).
SECURITY DEFINER
SET search_path = public, pg_temp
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
-- RL-C07: Todo guía domina al menos un idioma (participación total del
-- atributo multivaluado idiomas_dominados). Se verifica al COMMIT con
-- CONSTRAINT TRIGGER diferido, para permitir insertar el guía y luego sus
-- idiomas dentro de la misma transacción.
-- Autor: Javier Bonilla (Módulo C)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_guia_con_idioma()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_usuario BIGINT;
BEGIN
    v_id_usuario := CASE WHEN TG_TABLE_NAME = 'guia' THEN NEW.id_usuario ELSE OLD.id_usuario END;

    -- Si el guía fue eliminado por completo no queda nada que validar
    IF NOT EXISTS (SELECT 1 FROM GUIA WHERE id_usuario = v_id_usuario) THEN
        RETURN NULL;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM GUIA_IDIOMA WHERE id_usuario = v_id_usuario) THEN
        RAISE EXCEPTION 'RL-C07: El guía id=% debe dominar al menos un idioma (GUIA_IDIOMA).', v_id_usuario
            USING ERRCODE = 'P0001';
    END IF;
    RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER trg_rlc07_guia_idioma_alta
    AFTER INSERT ON GUIA
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION fn_validar_guia_con_idioma();

CREATE CONSTRAINT TRIGGER trg_rlc07_guia_idioma_baja
    AFTER DELETE OR UPDATE OF id_usuario ON GUIA_IDIOMA
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION fn_validar_guia_con_idioma();

-- ----------------------------------------------------------------------------
-- CC-09: Servicios de una tipología disponibles a lo largo de una ruta
-- (consulta 3 del enunciado). Un servicio está "en la ruta" cuando su comercio
-- se localiza (SE_LOCALIZA_EN) en la parroquia de un hito de la secuencia.
-- El tiempo estimado de llegada a una escala es la suma de tiempo_escala de
-- las escalas anteriores; desde la posición actual se resta lo ya recorrido.
-- SECURITY DEFINER: los roles de negocio no leen USUARIO, y solo se muestran
-- comercios con cuenta activa.
-- Autor: Javier Bonilla (Módulo C)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_servicios_en_ruta(
    p_id_ruta         BIGINT,
    p_tipologia       VARCHAR DEFAULT NULL,
    p_desde_secuencia INTEGER DEFAULT 1
)
RETURNS TABLE (
    codigo_servicio        VARCHAR,
    nombre_servicio        VARCHAR,
    tipologia_servicio     VARCHAR,
    razon_social           VARCHAR,
    parroquia              TEXT,
    num_secuencia          INTEGER,
    hito_cercano           VARCHAR,
    minutos_desde_inicio   INTEGER,
    minutos_desde_posicion INTEGER,
    horario_atencion       TEXT,
    precio_referencial_bs  NUMERIC
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_minutos_posicion INTEGER;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM RUTA r WHERE r.id_ruta = p_id_ruta) THEN
        RAISE EXCEPTION 'CC-09: La ruta id=% no existe.', p_id_ruta
            USING ERRCODE = 'P0001';
    END IF;
    IF p_desde_secuencia IS NULL OR p_desde_secuencia < 1 THEN
        RAISE EXCEPTION 'CC-09: La posición actual debe ser una escala de la ruta (1 o más).'
            USING ERRCODE = 'P0001';
    END IF;

    SELECT COALESCE(SUM(sr.tiempo_escala), 0)::INTEGER
      INTO v_minutos_posicion
      FROM SECUENCIA_RUTA sr
     WHERE sr.id_ruta = p_id_ruta
       AND sr.num_secuencia < p_desde_secuencia;

    RETURN QUERY
    WITH escalas AS (
        SELECT sr.num_secuencia AS escala,
               sr.id_hito,
               (COALESCE(SUM(sr.tiempo_escala) OVER (
                    ORDER BY sr.num_secuencia
                    ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0))::INTEGER AS min_acumulados
          FROM SECUENCIA_RUTA sr
         WHERE sr.id_ruta = p_id_ruta
    ),
    primera_escala AS (
        -- Si el comercio coincide con varias escalas, cuenta la primera.
        SELECT DISTINCT ON (sc.codigo_servicio)
               sc.codigo_servicio AS codigo, sc.nombre_servicio AS nombre, sc.tipologia_servicio AS tipologia,
               ca.razon_social AS comercio,
               ca.nombre_par || ' (' || ca.nombre_mun || ', ' || ca.cod_estado || ')' AS ubicacion,
               e.escala, h.nombre AS hito, e.min_acumulados,
               TO_CHAR(ca.hora_apertura, 'HH24:MI') || ' - ' || TO_CHAR(ca.hora_cierre, 'HH24:MI') AS horario,
               sc.precio_referencial_bs AS precio
          FROM escalas e
          JOIN HITO h ON h.id_hito = e.id_hito
          JOIN COMERCIO_ALIADO ca
            ON (ca.cod_estado, ca.nombre_mun, ca.nombre_par) = (h.cod_estado, h.nombre_mun, h.nombre_par)
          JOIN USUARIO u ON u.id_usuario = ca.id_usuario AND u.estado_cuenta = 'Activa'
          JOIN SERVICIO_COMERCIAL sc ON sc.id_usuario_comercio = ca.id_usuario
         WHERE e.escala >= p_desde_secuencia
           AND (p_tipologia IS NULL OR sc.tipologia_servicio = p_tipologia)
         ORDER BY sc.codigo_servicio, e.escala
    )
    SELECT pe.codigo, pe.nombre, pe.tipologia, pe.comercio, pe.ubicacion, pe.escala, pe.hito,
           pe.min_acumulados, pe.min_acumulados - v_minutos_posicion, pe.horario, pe.precio
      FROM primera_escala pe
     ORDER BY pe.min_acumulados, pe.precio;
END;
$$;

-- ----------------------------------------------------------------------------
-- CREDENCIAL DE ACCESO: pase digital (CRUD-06 y consulta 7 del enunciado)
-- Autor: Javier Bonilla (Módulo C)
-- ----------------------------------------------------------------------------

-- RL-C10: Solo se emite un pase a un visitante con la cuenta activa, para un
-- hito de pago que esté operativo, y con un validador (comercio o guía) activo.
-- Los hitos de libre acceso no necesitan pase.
CREATE OR REPLACE FUNCTION fn_validar_emision_credencial()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_libre_acceso BOOLEAN;
    v_estado_op    VARCHAR(25);
    v_validador    BIGINT := COALESCE(NEW.id_usuario_comercio, NEW.id_usuario_guia);
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM USUARIO
         WHERE id_usuario = NEW.id_usuario AND estado_cuenta = 'Activa'
    ) THEN
        RAISE EXCEPTION 'RL-C10: El visitante id=% no existe o no tiene la cuenta activa.', NEW.id_usuario
            USING ERRCODE = 'P0001';
    END IF;

    IF NEW.id_hito IS NOT NULL THEN
        SELECT es_libre_acceso, estado_op INTO v_libre_acceso, v_estado_op
          FROM HITO
         WHERE id_hito = NEW.id_hito;

        IF v_libre_acceso THEN
            RAISE EXCEPTION 'RL-C10: El hito id=% es de libre acceso y no requiere pase.', NEW.id_hito
                USING ERRCODE = 'P0001';
        END IF;

        IF v_estado_op <> 'Operativo' THEN
            RAISE EXCEPTION 'RL-C10: El hito id=% no está operativo (estado "%").', NEW.id_hito, v_estado_op
                USING ERRCODE = 'P0001';
        END IF;
    END IF;

    -- Si falta el validador, lo rechaza el CHECK de RL-C09.
    IF v_validador IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM USUARIO
         WHERE id_usuario = v_validador AND estado_cuenta = 'Activa'
    ) THEN
        RAISE EXCEPTION 'RL-C10: El validador id=% no existe o no tiene la cuenta activa.', v_validador
            USING ERRCODE = 'P0001';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_rlc10_emision_credencial
    BEFORE INSERT ON CREDENCIAL_ACCESO
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_emision_credencial();

-- RL-C01: Ciclo de vida del pase. Nace "Emitida" y pasa una sola vez a
-- "Canjeada", "Cancelada" o "Vencida", que son estados finales. Lo que se
-- compró (visitante, reserva, validador, visita, monto y beneficiarios) no se
-- modifica: si cambia algo, se cancela y se emite otro pase.
CREATE OR REPLACE FUNCTION fn_validar_transicion_credencial()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF (NEW.codigo_verificacion, NEW.id_usuario, NEW.fecha_emision, NEW.fecha_hora_visita,
        NEW.monto_abonado, NEW.nro_beneficiarios, NEW.id_hito, NEW.codigo_servicio,
        NEW.id_usuario_comercio, NEW.id_usuario_guia)
       IS DISTINCT FROM
       (OLD.codigo_verificacion, OLD.id_usuario, OLD.fecha_emision, OLD.fecha_hora_visita,
        OLD.monto_abonado, OLD.nro_beneficiarios, OLD.id_hito, OLD.codigo_servicio,
        OLD.id_usuario_comercio, OLD.id_usuario_guia) THEN
        RAISE EXCEPTION 'RL-C01: Los datos de un pase emitido no se modifican; cancélelo y emita uno nuevo.'
            USING ERRCODE = 'P0001';
    END IF;

    IF NEW.estado_credencial <> OLD.estado_credencial
       AND OLD.estado_credencial <> 'Emitida' THEN
        RAISE EXCEPTION 'RL-C01: El pase % está "%" (estado final) y no puede pasar a "%".',
            OLD.codigo_verificacion, OLD.estado_credencial, NEW.estado_credencial
            USING ERRCODE = 'P0001';
    END IF;

    IF NEW.fecha_hora_canje IS DISTINCT FROM OLD.fecha_hora_canje
       AND NOT (OLD.estado_credencial = 'Emitida' AND NEW.estado_credencial = 'Canjeada') THEN
        RAISE EXCEPTION 'RL-C01: La fecha de canje solo se registra al canjear el pase.'
            USING ERRCODE = 'P0001';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_rlc01_transicion_credencial
    BEFORE UPDATE ON CREDENCIAL_ACCESO
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_transicion_credencial();

-- RL-C08: Un pase se canjea el mismo día de la visita y dentro del horario de
-- atención: el de HITO_HORARIOS_VISITA para ese día de la semana si reserva un
-- hito, o el del comercio que ofrece el servicio. Se revisa en cada fila que
-- queda "Canjeada", también si alguien la actualiza sin sp_canjear_credencial.
CREATE OR REPLACE FUNCTION fn_validar_canje_credencial()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_dia  VARCHAR(10);
    v_hora TIME;
BEGIN
    -- Sin fecha de canje lo rechaza el CHECK chk_credencial_canje.
    IF NEW.fecha_hora_canje IS NULL THEN
        RETURN NEW;
    END IF;

    v_hora := NEW.fecha_hora_canje::TIME;

    IF NEW.fecha_hora_canje::DATE <> NEW.fecha_hora_visita::DATE THEN
        RAISE EXCEPTION 'RL-C08: El pase % es para el %; no se canjea el %.',
            NEW.codigo_verificacion, NEW.fecha_hora_visita::DATE, NEW.fecha_hora_canje::DATE
            USING ERRCODE = 'P0001';
    END IF;

    IF NEW.id_hito IS NOT NULL THEN
        -- ISODOW: 1 = lunes ... 7 = domingo (no depende del idioma del servidor).
        v_dia := (ARRAY['Lunes', 'Martes', 'Miercoles', 'Jueves', 'Viernes', 'Sabado', 'Domingo'])
                 [EXTRACT(ISODOW FROM NEW.fecha_hora_canje)::INTEGER];

        IF NOT EXISTS (
            SELECT 1 FROM HITO_HORARIOS_VISITA hv
             WHERE hv.id_hito = NEW.id_hito
               AND hv.dia_semana = v_dia
               AND v_hora BETWEEN hv.hora_apertura AND hv.hora_cierre
        ) THEN
            RAISE EXCEPTION 'RL-C08: El hito id=% no atiende el % a las %.', NEW.id_hito, v_dia, v_hora
                USING ERRCODE = 'P0001';
        END IF;
    ELSIF NOT EXISTS (
        SELECT 1 FROM COMERCIO_ALIADO ca
         WHERE ca.id_usuario = NEW.id_usuario_comercio
           AND v_hora BETWEEN ca.hora_apertura AND ca.hora_cierre
    ) THEN
        RAISE EXCEPTION 'RL-C08: El comercio id=% no atiende a las %.', NEW.id_usuario_comercio, v_hora
            USING ERRCODE = 'P0001';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_rlc08_canje_en_horario
    BEFORE INSERT OR UPDATE OF estado_credencial, fecha_hora_canje ON CREDENCIAL_ACCESO
    FOR EACH ROW
    WHEN (NEW.estado_credencial = 'Canjeada')
    EXECUTE FUNCTION fn_validar_canje_credencial();

-- Emite un pase y devuelve su código de verificación en p_codigo.
-- Reserva un hito (p_id_hito) o un servicio (p_codigo_servicio). Si es un
-- servicio y no se indica validador, lo valida el comercio que lo ofrece.
-- El código es 'RV-' más 8 caracteres hexadecimales aleatorios (pgcrypto).
-- Los pases solo se escriben con estos procedimientos SECURITY DEFINER: ningún
-- rol de negocio tiene INSERT ni UPDATE directo sobre CREDENCIAL_ACCESO.
CREATE OR REPLACE PROCEDURE sp_emitir_credencial(
    p_id_visitante          BIGINT,
    p_fecha_hora_visita     TIMESTAMP,
    p_monto_abonado         NUMERIC(12,2),
    p_nro_beneficiarios     INTEGER     DEFAULT 1,
    p_id_hito               BIGINT      DEFAULT NULL,
    p_codigo_servicio       VARCHAR(8)  DEFAULT NULL,
    p_id_comercio_validador BIGINT      DEFAULT NULL,
    p_id_guia_validador     BIGINT      DEFAULT NULL,
    INOUT p_codigo          VARCHAR(11) DEFAULT NULL
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_servicio VARCHAR(8) := UPPER(TRIM(p_codigo_servicio));
    v_comercio BIGINT     := p_id_comercio_validador;
BEGIN
    -- Con un actor identificado en la sesión, solo compra a su propio nombre.
    IF fn_actor_actual() IS NOT NULL AND p_id_visitante IS DISTINCT FROM fn_actor_actual() THEN
        RAISE EXCEPTION 'Seguridad: el visitante id=% solo puede comprar pases a su nombre.', fn_actor_actual()
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    IF v_servicio IS NOT NULL AND v_comercio IS NULL AND p_id_guia_validador IS NULL THEN
        SELECT sc.id_usuario_comercio INTO v_comercio
          FROM SERVICIO_COMERCIAL sc
         WHERE sc.codigo_servicio = v_servicio;
    END IF;

    LOOP
        p_codigo := 'RV-' || UPPER(encode(gen_random_bytes(4), 'hex'));
        EXIT WHEN NOT EXISTS (
            SELECT 1 FROM CREDENCIAL_ACCESO c WHERE c.codigo_verificacion = p_codigo
        );
    END LOOP;

    INSERT INTO CREDENCIAL_ACCESO (
        codigo_verificacion, id_usuario, fecha_hora_visita, monto_abonado, nro_beneficiarios,
        estado_credencial, id_hito, codigo_servicio, id_usuario_comercio, id_usuario_guia
    ) VALUES (
        p_codigo, p_id_visitante, p_fecha_hora_visita, p_monto_abonado, p_nro_beneficiarios,
        'Emitida', p_id_hito, v_servicio, v_comercio, p_id_guia_validador
    );
END;
$$;

-- Cancela un pase que sigue "Emitida" antes de su hora de visita (RL-C01).
CREATE OR REPLACE PROCEDURE sp_cancelar_credencial(
    p_codigo VARCHAR(11)
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_codigo    VARCHAR(11) := UPPER(TRIM(p_codigo));
    v_estado    VARCHAR(10);
    v_visita    TIMESTAMP;
    v_visitante BIGINT;
BEGIN
    SELECT c.estado_credencial, c.fecha_hora_visita, c.id_usuario INTO v_estado, v_visita, v_visitante
      FROM CREDENCIAL_ACCESO c
     WHERE c.codigo_verificacion = v_codigo
       FOR UPDATE;

    -- Con un actor identificado, un pase ajeno se trata como inexistente.
    IF NOT FOUND OR (fn_actor_actual() IS NOT NULL AND v_visitante IS DISTINCT FROM fn_actor_actual()) THEN
        RAISE EXCEPTION 'No existe el pase %.', v_codigo
            USING ERRCODE = 'P0001';
    END IF;

    IF v_estado <> 'Emitida' THEN
        RAISE EXCEPTION 'RL-C01: Solo se cancela un pase "Emitida" (el pase % está "%").', v_codigo, v_estado
            USING ERRCODE = 'P0001';
    END IF;

    IF v_visita <= LOCALTIMESTAMP THEN
        RAISE EXCEPTION 'RL-C01: El pase % ya llegó a su hora de visita y no puede cancelarse.', v_codigo
            USING ERRCODE = 'P0001';
    END IF;

    UPDATE CREDENCIAL_ACCESO
       SET estado_credencial = 'Cancelada'
     WHERE codigo_verificacion = v_codigo;
END;
$$;

-- Canjea un pase en el punto de acceso (RL-C08): solo si sigue "Emitida" (canje
-- único) y solo lo hace su validador asignado. p_fecha_hora_canje permite
-- registrar la hora real del canje si el validador lo sincroniza más tarde,
-- pero nunca una hora futura. El día y el horario los valida el trigger RL-C08.
-- FOR UPDATE bloquea la fila: si dos validadores canjean a la vez, el segundo
-- espera y luego ve el pase "Canjeada".
CREATE OR REPLACE PROCEDURE sp_canjear_credencial(
    p_codigo           VARCHAR(11),
    p_id_validador     BIGINT,
    p_fecha_hora_canje TIMESTAMP DEFAULT LOCALTIMESTAMP
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_codigo    VARCHAR(11) := UPPER(TRIM(p_codigo));
    v_estado    VARCHAR(10);
    v_validador BIGINT;
BEGIN
    SELECT c.estado_credencial, COALESCE(c.id_usuario_comercio, c.id_usuario_guia)
      INTO v_estado, v_validador
      FROM CREDENCIAL_ACCESO c
     WHERE c.codigo_verificacion = v_codigo
       FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'No existe el pase %.', v_codigo
            USING ERRCODE = 'P0001';
    END IF;

    IF v_estado <> 'Emitida' THEN
        RAISE EXCEPTION 'RL-C08: El pase % no puede canjearse porque está "%".', v_codigo, v_estado
            USING ERRCODE = 'P0001';
    END IF;

    -- Con un actor identificado, solo canjea en su propio nombre.
    IF fn_actor_actual() IS NOT NULL AND p_id_validador IS DISTINCT FROM fn_actor_actual() THEN
        RAISE EXCEPTION 'Seguridad: el validador id=% solo puede canjear en su propio nombre.', fn_actor_actual()
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    IF p_id_validador IS DISTINCT FROM v_validador THEN
        RAISE EXCEPTION 'RL-C08: El pase % solo lo canjea el comercio o guía asignado.', v_codigo
            USING ERRCODE = 'P0001';
    END IF;

    IF p_fecha_hora_canje > LOCALTIMESTAMP THEN
        RAISE EXCEPTION 'RL-C08: No se registra un canje con hora futura (%).', p_fecha_hora_canje
            USING ERRCODE = 'P0001';
    END IF;

    UPDATE CREDENCIAL_ACCESO
       SET estado_credencial = 'Canjeada',
           fecha_hora_canje  = p_fecha_hora_canje
     WHERE codigo_verificacion = v_codigo;
END;
$$;

-- Consulta 7 del enunciado (CC-06): verifica en tiempo real la autenticidad
-- de un pase a partir de su código. Devuelve el titular, lo reservado y quién
-- lo valida; "vigente" indica si todavía puede usarse. Un código inexistente
-- no devuelve filas. SECURITY DEFINER: el comercio o el guía que valida ve el
-- nombre y el documento del titular sin tener acceso a la tabla VISITANTE.
CREATE OR REPLACE FUNCTION fn_verificar_credencial(
    p_codigo VARCHAR
)
RETURNS TABLE (
    codigo_verificacion VARCHAR(11),
    visitante           VARCHAR(121),
    documento           TEXT,
    tipo_reserva        TEXT,
    reserva             VARCHAR(120),
    validador           VARCHAR(150),
    fecha_hora_visita   TIMESTAMP,
    nro_beneficiarios   SMALLINT,
    monto_abonado       NUMERIC(12,2),
    estado_credencial   VARCHAR(10),
    vigente             BOOLEAN
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    RETURN QUERY
    SELECT c.codigo_verificacion,
           v.nombre_completo,
           v.tipo_doc || ' ' || v.num_doc,
           CASE WHEN c.id_hito IS NOT NULL THEN 'Hito' ELSE 'Servicio' END,
           COALESCE(h.nombre, sc.nombre_servicio)::VARCHAR(120),
           COALESCE(ca.razon_social, g.nombre_completo)::VARCHAR(150),
           c.fecha_hora_visita,
           c.nro_beneficiarios,
           c.monto_abonado,
           c.estado_credencial,
           (c.estado_credencial = 'Emitida' AND c.fecha_hora_visita::DATE >= CURRENT_DATE)
      FROM CREDENCIAL_ACCESO c
      JOIN VISITANTE v                ON v.id_usuario = c.id_usuario
      LEFT JOIN HITO h                ON h.id_hito = c.id_hito
      LEFT JOIN SERVICIO_COMERCIAL sc ON sc.codigo_servicio = c.codigo_servicio
      LEFT JOIN COMERCIO_ALIADO ca    ON ca.id_usuario = c.id_usuario_comercio
      LEFT JOIN GUIA g                ON g.id_usuario = c.id_usuario_guia
     WHERE c.codigo_verificacion = UPPER(TRIM(p_codigo));
END;
$$;

-- Vencimiento de pases (RL-C01): un pase que sigue "Emitida" cuando ya terminó
-- el día de su visita pasa a "Vencida", porque RL-C08 solo permite canjearlo
-- ese día. Devuelve en p_vencidas cuántos pases venció. Es idempotente: si se
-- corre dos veces el mismo día, la segunda no vence nada. Se ejecuta una vez
-- al día desde la aplicación (este servidor no tiene pg_cron).
-- La condición compara con la medianoche de hoy para aprovechar el índice
-- idx_credencial_visita (estado_credencial, fecha_hora_visita).
CREATE OR REPLACE PROCEDURE sp_vencer_credenciales(
    INOUT p_vencidas INTEGER DEFAULT NULL
)
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE CREDENCIAL_ACCESO
       SET estado_credencial = 'Vencida'
     WHERE estado_credencial = 'Emitida'
       AND fecha_hora_visita < CURRENT_DATE::TIMESTAMP;

    GET DIAGNOSTICS p_vencidas = ROW_COUNT;
END;
$$;
