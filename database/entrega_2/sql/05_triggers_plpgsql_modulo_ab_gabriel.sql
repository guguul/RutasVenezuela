-- ============================================================================
-- PROYECTO: RutasVenezuela (INFO-02012 — UCAB)
-- ARCHIVO: 05_triggers_plpgsql_modulo_ab_gabriel.sql
-- RESPONSABLE / AUTOR: Gabriel (Módulos A y B)
-- DESCRIPCIÓN:
--   1. Funciones de negocio y cálculo espacial 3D puro (sin PostGIS):
--      * fn_calcular_distancia_3d_m
--      * fn_recomendar_rutas_accesibles (soporta CC-02)
--   2. Procedimientos Almacenados transaccionales (CRUD-01 y CRUD-03):
--      * sp_registrar_hito_con_horario
--      * sp_crear_ruta_fija_inicial
--   3. Triggers PL/pgSQL para RE-02, RE-04, RE-07, RE-08, RE-10, RE-11,
--      RE-12, RE-13 y RE-15.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- FUNCIÓN UTILITARIA 3D: fn_calcular_distancia_3d_m (Sin PostGIS)
-- Calcula distancia euclidiana tridimensional en metros sobre tipos NUMERIC.
-- Autor: Gabriel (Módulo A)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_calcular_distancia_3d_m(
    p_lat1 NUMERIC, p_lon1 NUMERIC, p_alt1 NUMERIC,
    p_lat2 NUMERIC, p_lon2 NUMERIC, p_alt2 NUMERIC
)
RETURNS NUMERIC
LANGUAGE sql
IMMUTABLE
AS $$
    SELECT ROUND(
        SQRT(
            POWER((p_lat1 - p_lat2) * 111320.0, 2) +
            POWER((p_lon1 - p_lon2) * 110574.0, 2) +
            POWER((p_alt1 - p_alt2), 2)
        ), 2
    );
$$;

-- ----------------------------------------------------------------------------
-- FUNCIÓN DE NEGOCIO (CC-02): fn_recomendar_rutas_accesibles
-- Retorna rutas operativas acordes a municipio, tiempo máximo y perfil PMR.
-- Autor: Gabriel (Módulo B)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_recomendar_rutas_accesibles(
    p_cod_estado   VARCHAR(4),
    p_nombre_mun   VARCHAR(80),
    p_duracion_max INTEGER
)
RETURNS TABLE (
    id_ruta            BIGINT,
    nombre_ruta        VARCHAR(120),
    tipo_ruta          VARCHAR(15),
    dificultad         VARCHAR(20),
    duracion_est_min   INTEGER,
    distancia_total_km NUMERIC(6,2),
    costo_est          NUMERIC(8,2)
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    RETURN QUERY
    SELECT r.id_ruta, r.nombre_ruta, r.tipo_ruta, r.dificultad,
           r.duracion_est_min, r.distancia_total_km, r.costo_est
      FROM RUTA r
     WHERE r.cod_estado_inicio = p_cod_estado
       AND r.nombre_mun_inicio = p_nombre_mun
       AND r.duracion_est_min <= p_duracion_max
       AND r.dificultad = 'Accesible'
       AND NOT EXISTS (
           SELECT 1
             FROM SECUENCIA_RUTA sr
             JOIN PARADA_TRANSPORTE pt ON pt.cod_terminal = sr.cod_terminal
            WHERE sr.id_ruta = r.id_ruta
              AND pt.accesibilidad = FALSE
       )
     ORDER BY r.duracion_est_min ASC;
END;
$$;

-- ----------------------------------------------------------------------------
-- PROCEDIMIENTO ALMACENADO (CRUD-01): sp_registrar_hito_con_horario
-- Inserta atómicamente un hito, su categoría inicial y su franja horaria.
-- Autor: Gabriel (Módulo A)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_registrar_hito_con_horario(
    p_nombre          VARCHAR(120),
    p_descripcion     TEXT,
    p_latitud         NUMERIC(9,6),
    p_longitud        NUMERIC(9,6),
    p_elevacion       NUMERIC(6,2),
    p_estado_op       VARCHAR(25),
    p_es_libre_acceso BOOLEAN,
    p_cod_estado      VARCHAR(4),
    p_nombre_mun      VARCHAR(80),
    p_nombre_par      VARCHAR(80),
    p_cod_cat         VARCHAR(10),
    p_dia_semana      VARCHAR(10),
    p_hora_apertura   TIME,
    p_hora_cierre     TIME
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_hito BIGINT;
BEGIN
    INSERT INTO HITO (
        nombre, descripcion, latitud, longitud, elevacion,
        estado_op, es_libre_acceso, cod_estado, nombre_mun, nombre_par
    ) VALUES (
        p_nombre, p_descripcion, p_latitud, p_longitud, p_elevacion,
        p_estado_op, p_es_libre_acceso, p_cod_estado, p_nombre_mun, p_nombre_par
    )
    RETURNING id_hito INTO v_id_hito;

    INSERT INTO HITO_CLASIFICADO_CATEGORIA (id_hito, cod_cat)
    VALUES (v_id_hito, p_cod_cat);

    IF p_dia_semana IS NOT NULL THEN
        INSERT INTO HITO_HORARIOS_VISITA (id_hito, dia_semana, hora_apertura, hora_cierre)
        VALUES (v_id_hito, p_dia_semana, p_hora_apertura, p_hora_cierre);
    END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- PROCEDIMIENTO ALMACENADO (CRUD-03): sp_crear_ruta_fija_inicial
-- Crea atómicamente RUTA + RUTA_FIJA (Opción 7A) + 2 escalas iniciales (RE-10).
-- Autor: Gabriel (Módulo B)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_crear_ruta_fija_inicial(
    p_nombre_ruta        VARCHAR(120),
    p_descripcion        TEXT,
    p_dificultad         VARCHAR(20),
    p_duracion_est_min   INTEGER,
    p_distancia_total_km NUMERIC(6,2),
    p_costo_est          NUMERIC(8,2),
    p_cod_estado_inicio  VARCHAR(4),
    p_nombre_mun_inicio  VARCHAR(80),
    p_horario_salida     TIME,
    p_guia_curador       VARCHAR(100),
    p_cupo_maximo        INTEGER,
    p_id_hito_origen     BIGINT,
    p_cod_terminal_escala VARCHAR(15)
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_ruta BIGINT;
BEGIN
    INSERT INTO RUTA (
        nombre_ruta, descripcion, dificultad, duracion_est_min,
        distancia_total_km, costo_est, tipo_ruta,
        cod_estado_inicio, nombre_mun_inicio
    ) VALUES (
        p_nombre_ruta, p_descripcion, p_dificultad, p_duracion_est_min,
        p_distancia_total_km, p_costo_est, 'Fija',
        p_cod_estado_inicio, p_nombre_mun_inicio
    )
    RETURNING id_ruta INTO v_id_ruta;

    INSERT INTO RUTA_FIJA (id_ruta, horario_salida, guia_curador, cupo_maximo)
    VALUES (v_id_ruta, p_horario_salida, p_guia_curador, p_cupo_maximo);

    INSERT INTO SECUENCIA_RUTA (id_ruta, num_secuencia, desnivel_acum, tiempo_escala, id_hito, cod_terminal)
    VALUES
        (v_id_ruta, 1, 0.00, 30, p_id_hito_origen, NULL),
        (v_id_ruta, 2, 0.00, 15, NULL, p_cod_terminal_escala);
END;
$$;

-- ----------------------------------------------------------------------------
-- PROCEDIMIENTO ALMACENADO (CRUD-03): sp_crear_ruta_dinamica_inicial
-- Crea atómicamente RUTA + RUTA_DINAMICA (Opción 7A) + 2 escalas iniciales.
-- Autor: Gabriel (Módulo B)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_crear_ruta_dinamica_inicial(
    p_nombre_ruta            VARCHAR(120),
    p_descripcion            TEXT,
    p_dificultad             VARCHAR(20),
    p_duracion_est_min       INTEGER,
    p_distancia_total_km     NUMERIC(6,2),
    p_costo_est              NUMERIC(8,2),
    p_cod_estado_inicio      VARCHAR(4),
    p_nombre_mun_inicio      VARCHAR(80),
    p_preferencia_transporte VARCHAR(50),
    p_ritmo_caminata         VARCHAR(20),
    p_id_hito_origen         BIGINT,
    p_cod_terminal_escala    VARCHAR(15)
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_ruta BIGINT;
BEGIN
    INSERT INTO RUTA (
        nombre_ruta, descripcion, dificultad, duracion_est_min,
        distancia_total_km, costo_est, tipo_ruta,
        cod_estado_inicio, nombre_mun_inicio
    ) VALUES (
        p_nombre_ruta, p_descripcion, p_dificultad, p_duracion_est_min,
        p_distancia_total_km, p_costo_est, 'Dinamica',
        p_cod_estado_inicio, p_nombre_mun_inicio
    )
    RETURNING id_ruta INTO v_id_ruta;

    INSERT INTO RUTA_DINAMICA (id_ruta, preferencia_transporte, ritmo_caminata)
    VALUES (v_id_ruta, p_preferencia_transporte, p_ritmo_caminata);

    INSERT INTO SECUENCIA_RUTA (id_ruta, num_secuencia, desnivel_acum, tiempo_escala, id_hito, cod_terminal)
    VALUES
        (v_id_ruta, 1, 0.00, 30, p_id_hito_origen, NULL),
        (v_id_ruta, 2, 0.00, 15, NULL, p_cod_terminal_escala);
END;
$$;

-- ----------------------------------------------------------------------------
-- RE-02: Disponibilidad Operativa de Hitos para Anclajes de Realidad Aumentada
-- Autor: Gabriel (Módulo A)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_hito_operativo_ra()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_estado_op VARCHAR(25);
BEGIN
    SELECT estado_op INTO v_estado_op FROM HITO WHERE id_hito = NEW.id_hito;

    IF v_estado_op IS NULL THEN
        RAISE EXCEPTION 'RE-02: El hito id=% no existe.', NEW.id_hito
            USING ERRCODE = 'P0001';
    END IF;

    IF v_estado_op <> 'Operativo' THEN
        RAISE EXCEPTION 'RE-02: No se permiten anclajes RA en el hito id=% porque su estado es "%". Debe ser "Operativo".',
            NEW.id_hito, v_estado_op
            USING ERRCODE = 'P0001';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_re02_hito_operativo_ra
    BEFORE INSERT OR UPDATE OF id_hito ON PUNTO_ANCLAJE_RA
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_hito_operativo_ra();

-- ----------------------------------------------------------------------------
-- RE-04: Cota Máxima de 10 Puntos de Anclaje de RA por Hito
-- Autor: Gabriel (Módulo A)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_limite_anclajes_ra()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_total INTEGER;
BEGIN
    PERFORM 1 FROM HITO WHERE id_hito = NEW.id_hito FOR UPDATE;

    SELECT COUNT(*) INTO v_total
      FROM PUNTO_ANCLAJE_RA
     WHERE id_hito = NEW.id_hito;

    IF (TG_OP = 'INSERT' AND v_total >= 10)
    OR (TG_OP = 'UPDATE' AND NEW.id_hito <> OLD.id_hito AND v_total >= 10) THEN
        RAISE EXCEPTION 'RE-04: El hito id=% ya alcanzó el límite máximo de 10 puntos de anclaje RA.',
            NEW.id_hito
            USING ERRCODE = 'P0001';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_re04_limite_anclajes_ra
    BEFORE INSERT OR UPDATE OF id_hito ON PUNTO_ANCLAJE_RA
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_limite_anclajes_ra();

-- ----------------------------------------------------------------------------
-- RE-07: Consistencia Territorial del Origen de la Ruta con su Primer Paso
-- Autor: Gabriel (Módulo B)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_inicio_ruta_municipio()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_estado_ruta VARCHAR(4);
    v_mun_ruta    VARCHAR(80);
    v_estado_hito VARCHAR(4);
    v_mun_hito    VARCHAR(80);
BEGIN
    IF NEW.num_secuencia = 1 AND NEW.id_hito IS NOT NULL THEN
        SELECT cod_estado_inicio, nombre_mun_inicio
          INTO v_estado_ruta, v_mun_ruta
          FROM RUTA WHERE id_ruta = NEW.id_ruta;

        SELECT cod_estado, nombre_mun
          INTO v_estado_hito, v_mun_hito
          FROM HITO WHERE id_hito = NEW.id_hito;

        IF (v_estado_hito <> v_estado_ruta) OR (v_mun_hito <> v_mun_ruta) THEN
            RAISE EXCEPTION 'RE-07: El hito inicial (id=%, municipio=%/%) no coincide con el municipio de origen de la ruta (%/%).',
                NEW.id_hito, v_estado_hito, v_mun_hito, v_estado_ruta, v_mun_ruta
                USING ERRCODE = 'P0001';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_re07_inicio_ruta_municipio
    BEFORE INSERT OR UPDATE OF num_secuencia, id_hito, id_ruta ON SECUENCIA_RUTA
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_inicio_ruta_municipio();

-- ----------------------------------------------------------------------------
-- RE-08: Integridad Operativa de Paradas de Transporte en Rutas y Vías Activas
-- Autor: Gabriel (Módulo B)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_parada_operativa_ruta()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_estado_parada VARCHAR(25);
    v_condicion_via VARCHAR(25);
BEGIN
    IF NEW.cod_terminal IS NOT NULL THEN
        SELECT p.estado_operativo, v.tipo_condicion
          INTO v_estado_parada, v_condicion_via
          FROM PARADA_TRANSPORTE p
          JOIN VIA v ON v.id_via = p.id_via
         WHERE p.cod_terminal = NEW.cod_terminal;

        IF v_estado_parada <> 'Activa' THEN
            RAISE EXCEPTION 'RE-08: La parada "%" no puede incluirse en la ruta porque su estado es "%".',
                NEW.cod_terminal, v_estado_parada
                USING ERRCODE = 'P0001';
        END IF;

        IF v_condicion_via = 'Clausurada' THEN
            RAISE EXCEPTION 'RE-08: La parada "%" está asociada a una vía clausurada y no es operable.',
                NEW.cod_terminal
                USING ERRCODE = 'P0001';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_re08_parada_operativa_ruta
    BEFORE INSERT OR UPDATE OF cod_terminal ON SECUENCIA_RUTA
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_parada_operativa_ruta();

-- ----------------------------------------------------------------------------
-- RE-10: Coherencia Ordinal Continua (1..N) y Mínimo de 2 Escalas por Ruta
-- Autor: Gabriel (Módulo B)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_secuencia_continua_ruta()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_ruta   BIGINT;
    v_existe    BOOLEAN;
    v_total     INTEGER;
    v_min_seq   INTEGER;
    v_max_seq   INTEGER;
BEGIN
    IF TG_TABLE_NAME = 'ruta' THEN
        v_id_ruta := NEW.id_ruta;
    ELSIF TG_OP = 'DELETE' THEN
        v_id_ruta := OLD.id_ruta;
    ELSE
        v_id_ruta := NEW.id_ruta;
    END IF;

    SELECT EXISTS(SELECT 1 FROM RUTA WHERE id_ruta = v_id_ruta) INTO v_existe;
    IF NOT v_existe THEN
        RETURN NULL;
    END IF;

    SELECT COUNT(*), COALESCE(MIN(num_secuencia), 0), COALESCE(MAX(num_secuencia), 0)
      INTO v_total, v_min_seq, v_max_seq
      FROM SECUENCIA_RUTA
     WHERE id_ruta = v_id_ruta;

    IF v_total < 2 THEN
        RAISE EXCEPTION 'RE-10: La ruta id=% debe poseer al menos 2 escalas en SECUENCIA_RUTA (actual=%).',
            v_id_ruta, v_total
            USING ERRCODE = 'P0001';
    END IF;

    IF v_min_seq <> 1 OR v_max_seq <> v_total THEN
        RAISE EXCEPTION 'RE-10: La ruta id=% presenta saltos ordinales en SECUENCIA_RUTA (min=%, max=%, total=%). Debe ser continua 1..N.',
            v_id_ruta, v_min_seq, v_max_seq, v_total
            USING ERRCODE = 'P0001';
    END IF;

    RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER trg_re10_secuencia_ruta_check
    AFTER INSERT OR UPDATE OR DELETE ON SECUENCIA_RUTA
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_secuencia_continua_ruta();

CREATE CONSTRAINT TRIGGER trg_re10_ruta_min_escalas
    AFTER INSERT ON RUTA
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_secuencia_continua_ruta();

-- ----------------------------------------------------------------------------
-- RE-11: Consistencia Espacial de Paradas Inmediatas a Hitos
-- Reutiliza fn_calcular_distancia_3d_m() sobre coordenadas planimétricas.
-- Autor: Gabriel (Módulo B)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_proximidad_parada_hito()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_lat_h   NUMERIC(9,6);
    v_lon_h   NUMERIC(9,6);
    v_lat_p   NUMERIC(9,6);
    v_lon_p   NUMERIC(9,6);
    v_est_p   VARCHAR(25);
    v_dist_m  NUMERIC;
BEGIN
    SELECT latitud, longitud INTO v_lat_h, v_lon_h
      FROM HITO WHERE id_hito = NEW.id_hito;

    SELECT latitud_parada, longitud_parada, estado_operativo
      INTO v_lat_p, v_lon_p, v_est_p
      FROM PARADA_TRANSPORTE WHERE cod_terminal = NEW.cod_terminal;

    IF v_est_p <> 'Activa' THEN
        RAISE EXCEPTION 'RE-11: La parada "%" no está activa para asociarse como inmediata a un hito.',
            NEW.cod_terminal
            USING ERRCODE = 'P0001';
    END IF;

    v_dist_m := fn_calcular_distancia_3d_m(v_lat_h, v_lon_h, 0, v_lat_p, v_lon_p, 0);

    IF v_dist_m > 1000.0 THEN
        RAISE EXCEPTION 'RE-11: Inconsistencia espacial; el hito id=% y la parada "%" distan % m geodésicos (excede proximidad inmediata).',
            NEW.id_hito, NEW.cod_terminal, v_dist_m
            USING ERRCODE = 'P0001';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_re11_proximidad_parada_hito
    BEFORE INSERT OR UPDATE ON HITO_PARADA_INMEDIATA
    FOR EACH ROW
    EXECUTE FUNCTION fn_validar_proximidad_parada_hito();

-- ----------------------------------------------------------------------------
-- RE-12: Integridad de Jerarquía EER de RUTA (Disyunción y Totalidad — Opción 7A)
-- Autor: Gabriel (Módulo B)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_jerarquia_ruta_7a()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_id_ruta   BIGINT;
    v_tipo_ruta VARCHAR(15);
    v_en_fija   BOOLEAN;
    v_en_din    BOOLEAN;
BEGIN
    IF TG_TABLE_NAME = 'ruta_fija' AND TG_OP IN ('INSERT', 'UPDATE') THEN
        SELECT tipo_ruta INTO v_tipo_ruta FROM RUTA WHERE id_ruta = NEW.id_ruta;
        IF v_tipo_ruta <> 'Fija' THEN
            RAISE EXCEPTION 'RE-12: La ruta id=% tiene tipo_ruta="%" y no puede insertarse en RUTA_FIJA.',
                NEW.id_ruta, v_tipo_ruta USING ERRCODE = 'P0001';
        END IF;
        IF EXISTS (SELECT 1 FROM RUTA_DINAMICA WHERE id_ruta = NEW.id_ruta) THEN
            RAISE EXCEPTION 'RE-12: Violación de disyunción; la ruta id=% ya pertenece a RUTA_DINAMICA.',
                NEW.id_ruta USING ERRCODE = 'P0001';
        END IF;
        RETURN NEW;

    ELSIF TG_TABLE_NAME = 'ruta_dinamica' AND TG_OP IN ('INSERT', 'UPDATE') THEN
        SELECT tipo_ruta INTO v_tipo_ruta FROM RUTA WHERE id_ruta = NEW.id_ruta;
        IF v_tipo_ruta <> 'Dinamica' THEN
            RAISE EXCEPTION 'RE-12: La ruta id=% tiene tipo_ruta="%" y no puede insertarse en RUTA_DINAMICA.',
                NEW.id_ruta, v_tipo_ruta USING ERRCODE = 'P0001';
        END IF;
        IF EXISTS (SELECT 1 FROM RUTA_FIJA WHERE id_ruta = NEW.id_ruta) THEN
            RAISE EXCEPTION 'RE-12: Violación de disyunción; la ruta id=% ya pertenece a RUTA_FIJA.',
                NEW.id_ruta USING ERRCODE = 'P0001';
        END IF;
        RETURN NEW;
    END IF;

    v_id_ruta := CASE WHEN TG_OP = 'DELETE' THEN OLD.id_ruta ELSE NEW.id_ruta END;
    SELECT tipo_ruta INTO v_tipo_ruta FROM RUTA WHERE id_ruta = v_id_ruta;
    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    SELECT EXISTS(SELECT 1 FROM RUTA_FIJA WHERE id_ruta = v_id_ruta) INTO v_en_fija;
    SELECT EXISTS(SELECT 1 FROM RUTA_DINAMICA WHERE id_ruta = v_id_ruta) INTO v_en_din;

    IF v_tipo_ruta = 'Fija' AND NOT (v_en_fija AND NOT v_en_din) THEN
        RAISE EXCEPTION 'RE-12: Totalidad EER violada; la ruta id=% (Fija) debe existir exclusivamente en RUTA_FIJA.',
            v_id_ruta USING ERRCODE = 'P0001';
    ELSIF v_tipo_ruta = 'Dinamica' AND NOT (v_en_din AND NOT v_en_fija) THEN
        RAISE EXCEPTION 'RE-12: Totalidad EER violada; la ruta id=% (Dinamica) debe existir exclusivamente en RUTA_DINAMICA.',
            v_id_ruta USING ERRCODE = 'P0001';
    END IF;

    RETURN NULL;
END;
$$;

CREATE TRIGGER trg_re12_disyuncion_ruta_fija
    BEFORE INSERT OR UPDATE ON RUTA_FIJA
    FOR EACH ROW EXECUTE FUNCTION fn_validar_jerarquia_ruta_7a();

CREATE TRIGGER trg_re12_disyuncion_ruta_dinamica
    BEFORE INSERT OR UPDATE ON RUTA_DINAMICA
    FOR EACH ROW EXECUTE FUNCTION fn_validar_jerarquia_ruta_7a();

CREATE CONSTRAINT TRIGGER trg_re12_totalidad_ruta
    AFTER INSERT OR UPDATE OF tipo_ruta ON RUTA
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION fn_validar_jerarquia_ruta_7a();

CREATE CONSTRAINT TRIGGER trg_re12_totalidad_ruta_fija_del
    AFTER DELETE ON RUTA_FIJA
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION fn_validar_jerarquia_ruta_7a();

CREATE CONSTRAINT TRIGGER trg_re12_totalidad_ruta_din_del
    AFTER DELETE ON RUTA_DINAMICA
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION fn_validar_jerarquia_ruta_7a();

-- ----------------------------------------------------------------------------
-- RE-13: Accesibilidad Universal Plena en Rutas con Dificultad 'Accesible' (CC-02)
-- Autor: Gabriel (Módulo B)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_accesibilidad_ruta()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_dificultad   VARCHAR(20);
    v_accesible    BOOLEAN;
    v_estado_hito  VARCHAR(25);
BEGIN
    IF TG_TABLE_NAME = 'secuencia_ruta' THEN
        SELECT dificultad INTO v_dificultad FROM RUTA WHERE id_ruta = NEW.id_ruta;
        IF v_dificultad = 'Accesible' THEN
            IF NEW.cod_terminal IS NOT NULL THEN
                SELECT accesibilidad INTO v_accesible
                  FROM PARADA_TRANSPORTE WHERE cod_terminal = NEW.cod_terminal;
                IF NOT v_accesible THEN
                    RAISE EXCEPTION 'RE-13: La ruta id=% es "Accesible", pero la parada "%" no posee accesibilidad PMR certificada.',
                        NEW.id_ruta, NEW.cod_terminal USING ERRCODE = 'P0001';
                END IF;
            ELSIF NEW.id_hito IS NOT NULL THEN
                SELECT estado_op INTO v_estado_hito
                  FROM HITO WHERE id_hito = NEW.id_hito;
                IF v_estado_hito <> 'Operativo' THEN
                    RAISE EXCEPTION 'RE-13: La ruta id=% es "Accesible", pero el hito id=% no está Operativo.',
                        NEW.id_ruta, NEW.id_hito USING ERRCODE = 'P0001';
                END IF;
            END IF;
        END IF;
        RETURN NEW;

    ELSIF TG_TABLE_NAME = 'ruta' AND NEW.dificultad = 'Accesible' THEN
        IF EXISTS (
            SELECT 1
              FROM SECUENCIA_RUTA sr
              JOIN PARADA_TRANSPORTE pt ON pt.cod_terminal = sr.cod_terminal
             WHERE sr.id_ruta = NEW.id_ruta AND pt.accesibilidad = FALSE
        ) THEN
            RAISE EXCEPTION 'RE-13: No se puede cambiar la ruta id=% a "Accesible" porque incluye paradas sin adecuación PMR.',
                NEW.id_ruta USING ERRCODE = 'P0001';
        END IF;
        RETURN NEW;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_re13_accesibilidad_secuencia
    BEFORE INSERT OR UPDATE ON SECUENCIA_RUTA
    FOR EACH ROW EXECUTE FUNCTION fn_validar_accesibilidad_ruta();

CREATE TRIGGER trg_re13_accesibilidad_ruta
    BEFORE UPDATE OF dificultad ON RUTA
    FOR EACH ROW EXECUTE FUNCTION fn_validar_accesibilidad_ruta();

-- ----------------------------------------------------------------------------
-- RE-15: Coherencia de Infraestructura Vial y Modos de Transporte Permitidos
-- Autor: Gabriel (Módulo B)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_modo_infraestructura_via()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_infra VARCHAR(30);
BEGIN
    IF TG_TABLE_NAME = 'via_modos_permitidos' THEN
        SELECT tipo_infraestructura INTO v_infra FROM VIA WHERE id_via = NEW.id_via;
        IF v_infra IN ('sendero_peatonal', 'ciclovia')
           AND NEW.modo_transporte IN ('bus', 'metrobus') THEN
            RAISE EXCEPTION 'RE-15: Una vía de tipo "%" no admite el modo pesado "%".',
                v_infra, NEW.modo_transporte USING ERRCODE = 'P0001';
        END IF;
        RETURN NEW;

    ELSIF TG_TABLE_NAME = 'via' THEN
        IF NEW.tipo_infraestructura IN ('sendero_peatonal', 'ciclovia') AND EXISTS (
            SELECT 1 FROM VIA_MODOS_PERMITIDOS
             WHERE id_via = NEW.id_via AND modo_transporte IN ('bus', 'metrobus')
        ) THEN
            RAISE EXCEPTION 'RE-15: La vía id=% tiene modos "bus"/"metrobus" asociados y no puede convertirse en "%".',
                NEW.id_via, NEW.tipo_infraestructura USING ERRCODE = 'P0001';
        END IF;
        RETURN NEW;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_re15_modo_infra_insert
    BEFORE INSERT OR UPDATE ON VIA_MODOS_PERMITIDOS
    FOR EACH ROW EXECUTE FUNCTION fn_validar_modo_infraestructura_via();

CREATE TRIGGER trg_re15_modo_infra_via_upd
    BEFORE UPDATE OF tipo_infraestructura ON VIA
    FOR EACH ROW EXECUTE FUNCTION fn_validar_modo_infraestructura_via();
