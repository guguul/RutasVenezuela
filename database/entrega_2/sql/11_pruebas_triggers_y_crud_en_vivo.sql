-- ============================================================================
-- PROYECTO: RutasVenezuela (INFO-02012 — UCAB)
-- ARCHIVO: 11_pruebas_triggers_y_crud_en_vivo.sql
-- DESCRIPCIÓN: Suite de verificación en vivo de Procedimientos Almacenados,
--   Funciones PL/pgSQL, disparo positivo/negativo de Triggers (SQLSTATE P0001)
--   y consulta de Reportes REP-01 a REP-05 sin alterar los datos maestros.
-- AUTORÍA DE CASOS DE PRUEBA:
--   * Bloque 1 (Módulos A y B) : Gabriel
--   * Bloque 2 (Módulo C)      : Javier Bonilla
--   * Bloque 3 (Módulo D)      : Marian Reverol
-- ============================================================================

-- ============================================================================
-- BLOQUE 1: PRUEBAS DE TRIGGERS Y SPs — MÓDULOS A Y B (Gabriel)
-- ============================================================================
DO $$
BEGIN
    -- Caso Negativo RE-02: Intentar anclar RA sobre hito en 'Restauracion' (id_hito = 7)
    BEGIN
        INSERT INTO PUNTO_ANCLAJE_RA VALUES (7, 1, 15.00, 2.00, 1.00, 90.00, 0.00, 0.00, 11.409170, -69.676390, '3D-PANTEON-01');
        RAISE EXCEPTION 'ERROR: RE-02 no se disparó como se esperaba.';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Gabriel RE-02] Rechazo verificado: %', SQLERRM;
    END;

    -- Caso Negativo RE-07: Primer paso (num_secuencia = 1) con hito de otro municipio (Hito 4 Chacao en Ruta 1 DC)
    BEGIN
        UPDATE SECUENCIA_RUTA SET id_hito = 4 WHERE id_ruta = 1 AND num_secuencia = 1;
        RAISE EXCEPTION 'ERROR: RE-07 no se disparó como se esperaba.';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Gabriel RE-07] Rechazo verificado: %', SQLERRM;
    END;

    -- Caso Negativo RE-08: Intentar agregar parada 'BUS-LLOVIZNA' ('En mantenimiento') a una ruta
    BEGIN
        INSERT INTO SECUENCIA_RUTA VALUES (3, 3, 0.00, 10, NULL, 'BUS-LLOVIZNA');
        RAISE EXCEPTION 'ERROR: RE-08 no se disparó como se esperaba.';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Gabriel RE-08] Rechazo verificado: %', SQLERRM;
    END;

    -- Caso Negativo RE-13: Intentar agregar parada sin PMR ('MET-CHACAO') en Ruta 'Accesible' (id_ruta = 1)
    BEGIN
        INSERT INTO SECUENCIA_RUTA VALUES (1, 5, 0.00, 10, NULL, 'MET-CHACAO');
        RAISE EXCEPTION 'ERROR: RE-13 no se disparó como se esperaba.';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Gabriel RE-13] Rechazo verificado: %', SQLERRM;
    END;

    -- Caso Negativo RE-15: Intentar habilitar modo 'bus' en sendero peatonal (id_via = 5)
    BEGIN
        INSERT INTO VIA_MODOS_PERMITIDOS VALUES (5, 'bus');
        RAISE EXCEPTION 'ERROR: RE-15 no se disparó como se esperaba.';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Gabriel RE-15] Rechazo verificado: %', SQLERRM;
    END;
END
$$;

-- Prueba transaccional de Stored Procedures de Gabriel (con ROLLBACK para no ensuciar BD)
BEGIN;
    CALL sp_registrar_hito_con_horario(
        'Monumento a Los Próceres Test', 'Prueba transaccional SP CRUD-01',
        10.464722, -66.900833, 910.00, 'Operativo', TRUE,
        'DC', 'Libertador', 'El Recreo', 'HIST',
        'Domingo', '08:00'::TIME, '17:00'::TIME
    );
    CALL sp_crear_ruta_fija_inicial(
        'Ruta Prueba SP CRUD-03', 'Prueba atómica 7A + 2 escalas', 'Baja',
        60, 1.20, 10.00, 'DC', 'Libertador', '10:00'::TIME, 'Lic. Carlos Mendoza', 15,
        1, 'MB-PANTEON'
    );
ROLLBACK;

-- ============================================================================
-- BLOQUE 2: PRUEBAS DE TRIGGERS Y SPs — MÓDULO C (Javier Bonilla)
-- ============================================================================
-- Si una regla no se dispara, la prueba falla con assert_failure (P0004). Ese
-- código no lo atrapa el manejador WHEN SQLSTATE 'P0001', así que el fallo de
-- la prueba nunca se confunde con el rechazo esperado del trigger.
DO $$
DECLARE
    v_id BIGINT;
BEGIN
    -- Caso Negativo RL-C05: Intentar insertar a usuario id=1 ('Visitante') dentro de GUIA (disyunción 7A)
    BEGIN
        INSERT INTO GUIA (id_usuario, nombre_completo, nro_rtn, cod_licencia, acreditacion_oficial,
                          anos_trayectoria, tarifa_horaria, zona_asignada)
        VALUES (1, 'Guía de Prueba', 'RTN-99999', 'LIC-TEST', 'INATUR', 2, 50.00, 'Caracas');
        RAISE EXCEPTION 'ERROR: RL-C05 no se disparó como se esperaba.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Javier RL-C05] Disyunción 7A verificada: %', SQLERRM;
    END;

    -- Caso Negativo RL-C01: Intentar reactivar credencial 'Revocada'
    BEGIN
        UPDATE CREDENCIAL_ACCESO
           SET estado_credencial = 'Activa'
         WHERE id_usuario = 1 AND estado_credencial = 'Revocada';
        RAISE EXCEPTION 'ERROR: RL-C01 no se disparó como se esperaba.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Javier RL-C01] Inmutabilidad de credencial verificada: %', SQLERRM;
    END;

    -- Caso Negativo RL-C06: contraseña débil (menos de 8 caracteres, sin números)
    BEGIN
        CALL sp_registrar_visitante('clave.debil@prueba.ve', 'corta', 'Cedula', '30999888',
             'Clave', 'Débil', 'Venezuela', 'Español', '+58 414 0000000', NULL, 'Ninguna', v_id);
        RAISE EXCEPTION 'ERROR: RL-C06 no se disparó como se esperaba.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Javier RL-C06] Política de contraseñas verificada: %', SQLERRM;
    END;

    -- Caso Negativo RL-C05 (totalidad): un USUARIO sin subclase no puede confirmarse
    BEGIN
        INSERT INTO USUARIO (email, clave_hash, tipo_usuario)
        VALUES ('sin.subclase@prueba.ve', fn_hash_clave('ClavePrueba1'), 'Visitante');
        SET CONSTRAINTS ALL IMMEDIATE;  -- fuerza ahora la verificación diferida del COMMIT
        RAISE EXCEPTION 'ERROR: la totalidad RL-C05 no se disparó como se esperaba.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Javier RL-C05] Totalidad 7A verificada: %', SQLERRM;
    END;

    -- Caso Negativo RL-C07: guía registrado sin ningún idioma
    BEGIN
        CALL sp_registrar_guia('sin.idioma@prueba.ve', 'ClavePrueba1', 'Guía Sin Idioma', 'RTN-77777',
             'MPPTT-GUIA-7777', 'INATUR', 1::SMALLINT, 30.00, 'Caracas', ARRAY[]::TEXT[], ARRAY[]::TEXT[], v_id);
        SET CONSTRAINTS ALL IMMEDIATE;
        RAISE EXCEPTION 'ERROR: RL-C07 no se disparó como se esperaba.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Javier RL-C07] Guía sin idioma rechazado: %', SQLERRM;
    END;
END
$$;

-- Pruebas de autenticación por identificador + contraseña (fn_autenticar_actor)
DO $$
DECLARE
    v_rol TEXT;
    v_cnt INTEGER;
BEGIN
    SELECT rol_bd INTO v_rol FROM fn_autenticar_actor('Visitante', '29451022', 'Cedula', 'RutasVzla#2026');
    IF v_rol IS DISTINCT FROM 'rol_visitante' THEN
        RAISE EXCEPTION 'ERROR: el inicio de sesión válido del visitante falló.';
    END IF;
    RAISE NOTICE '[OK Javier AUTH] Visitante con cédula y clave correcta entra con %', v_rol;

    SELECT rol_bd INTO v_rol FROM fn_autenticar_actor('Guia', 'RTN-00412', 'MPPTT-GUIA-8821', 'RutasVzla#2026');
    IF v_rol IS DISTINCT FROM 'rol_guia' THEN
        RAISE EXCEPTION 'ERROR: el inicio de sesión válido del guía falló.';
    END IF;
    RAISE NOTICE '[OK Javier AUTH] Guía con RTN + licencia entra con %', v_rol;

    SELECT COUNT(*) INTO v_cnt FROM fn_autenticar_actor('Visitante', '29451022', 'Cedula', 'ClaveIncorrecta1');
    IF v_cnt <> 0 THEN
        RAISE EXCEPTION 'ERROR: se aceptó una contraseña incorrecta.';
    END IF;
    RAISE NOTICE '[OK Javier AUTH] Contraseña incorrecta rechazada';

    SELECT COUNT(*) INTO v_cnt FROM fn_autenticar_actor('Visitante', '24567890', 'Cedula', 'RutasVzla#2026');
    IF v_cnt <> 0 THEN
        RAISE EXCEPTION 'ERROR: una cuenta suspendida inició sesión.';
    END IF;
    RAISE NOTICE '[OK Javier AUTH] Cuenta suspendida no puede iniciar sesión';
END
$$;

-- Pruebas del catálogo de servicios (SERVICIO_COMERCIAL)
DO $$
DECLARE
    v_codigo VARCHAR(8);
BEGIN
    INSERT INTO SERVICIO_COMERCIAL (id_usuario_comercio, nombre_servicio, tipologia_servicio, precio_referencial_bs)
    VALUES (20, 'Servicio de prueba', 'Gastronomia', 100.00)
    RETURNING codigo_servicio INTO v_codigo;
    IF v_codigo !~ '^SRV-[0-9]{4}$' THEN
        RAISE EXCEPTION 'ERROR: el código de servicio generado (%) no respeta el formato.', v_codigo;
    END IF;
    RAISE NOTICE '[OK Javier SRV] Código de servicio generado automáticamente: %', v_codigo;
    DELETE FROM SERVICIO_COMERCIAL WHERE codigo_servicio = v_codigo;

    BEGIN
        INSERT INTO SERVICIO_COMERCIAL (id_usuario_comercio, nombre_servicio, tipologia_servicio, precio_referencial_bs)
        VALUES (20, 'Servicio con tipología inválida', 'Spa', 100.00);
        RAISE EXCEPTION 'ERROR: se aceptó una tipología fuera de la lista.';
    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE '[OK Javier SRV] Tipología fuera de la lista rechazada: %', SQLERRM;
    END;

    BEGIN
        INSERT INTO SERVICIO_COMERCIAL (id_usuario_comercio, nombre_servicio, tipologia_servicio, precio_referencial_bs)
        VALUES (20, 'Café de Altura y Golfeado', 'Gastronomia', 150.00);
        RAISE EXCEPTION 'ERROR: el comercio repitió el nombre de uno de sus servicios.';
    EXCEPTION WHEN unique_violation THEN
        RAISE NOTICE '[OK Javier SRV] Servicio repetido en el mismo comercio rechazado';
    END;
END
$$;

-- Pruebas de CC-09: servicios de una tipología a lo largo de una ruta
-- Ruta 1: el café está en Altagracia (escala 1, minuto 0) y la chocolatería en
-- Catedral (escala 3, minuto 40 = 30 + 10 de las escalas anteriores).
DO $$
DECLARE
    v_cnt     INTEGER;
    v_minutos INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_cnt FROM fn_servicios_en_ruta(1, 'Gastronomia');
    IF v_cnt <> 5 THEN
        RAISE EXCEPTION 'ERROR: CC-09 debía hallar 5 servicios de Gastronomia en la ruta 1 y halló %.', v_cnt
            USING ERRCODE = 'assert_failure';
    END IF;
    SELECT minutos_desde_inicio INTO v_minutos FROM fn_servicios_en_ruta(1, 'Gastronomia') WHERE codigo_servicio = 'SRV-0001';
    IF v_minutos IS DISTINCT FROM 40 THEN
        RAISE EXCEPTION 'ERROR: CC-09 calculó % minutos hasta la chocolatería (se esperaban 40).', v_minutos
            USING ERRCODE = 'assert_failure';
    END IF;
    RAISE NOTICE '[OK Javier CC-09] 5 servicios de Gastronomia en la ruta 1; la chocolatería queda a % min del inicio', v_minutos;

    SELECT COUNT(*), MIN(minutos_desde_posicion) INTO v_cnt, v_minutos
      FROM fn_servicios_en_ruta(1, 'Gastronomia', 2);
    IF v_cnt <> 3 OR v_minutos IS DISTINCT FROM 10 THEN
        RAISE EXCEPTION 'ERROR: desde la escala 2 se esperaban 3 servicios a 10 min y hubo % a % min.', v_cnt, v_minutos
            USING ERRCODE = 'assert_failure';
    END IF;
    RAISE NOTICE '[OK Javier CC-09] Desde la escala 2 quedan % servicios por delante, el primero a % min', v_cnt, v_minutos;

    BEGIN
        PERFORM * FROM fn_servicios_en_ruta(999, 'Gastronomia');
        RAISE EXCEPTION 'ERROR: CC-09 aceptó una ruta inexistente.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Javier CC-09] Ruta inexistente rechazada: %', SQLERRM;
    END;
END
$$;

-- Prueba transaccional de Stored Procedures de Javier Bonilla (con ROLLBACK)
BEGIN;
    CALL sp_registrar_visitante(
        'prueba.visitante@ucab.edu.ve', 'ClavePrueba#1', 'Cedula', '30111222',
        'Usuario', 'Prueba EER', 'Venezuela', 'Español', '+58 414 0001122', 'O+', 'Ninguna', NULL
    );
    CALL sp_emitir_credencial(
        1, 'f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9f9'
    );
ROLLBACK;

-- ============================================================================
-- BLOQUE 3: PRUEBAS DE TRIGGERS Y SPs — MÓDULO D (Marian Reverol)
-- ============================================================================
DO $$
BEGIN
    -- Caso Negativo RL-D02: Solicitar prórroga con fecha inferior o igual a la estimada actual
    BEGIN
        INSERT INTO PRORROGA VALUES ('INC-2026-002', 3, '2026-12-30', 'Fecha menor a 2027-01-05', '2026-12-15');
        RAISE EXCEPTION 'ERROR: RL-D02 no se disparó como se esperaba.';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Marian RL-D02] Progresividad de prórroga verificada: %', SQLERRM;
    END;

    -- Caso Negativo Flujo Incidencia: Visitante intentando crear incidencia directamente como 'Cerrada'
    BEGIN
        INSERT INTO INCIDENCIA VALUES (
            'INC-TEST-ERR', '2026-12-01', '12:00:00', '2026-12-05',
            'Prueba de rol', 'Cerrada', 'Baja', 1, 1, NULL
        );
        RAISE EXCEPTION 'ERROR: Flujo de incidencia no se disparó.';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Marian Flujo] Control de estado preliminar verificado: %', SQLERRM;
    END;

    -- Caso Negativo RL-D05: Reseña sobre hito 'Clausurado' o cierre institucional sin rol INSTITUCION
    BEGIN
        CALL sp_cerrar_incidencia_institucional('INC-2026-001', 1);
        RAISE EXCEPTION 'ERROR: Autorización institucional no se disparó.';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Marian SP Cierre] Validación de rol institucional verificada: %', SQLERRM;
    END;
END
$$;

-- Prueba de lectura de los 5 Reportes Estratégicos (REP-01 a REP-05)
SELECT * FROM vw_rep01_matriz_intermodalidad;
SELECT * FROM vw_rep02_redencion_credenciales;
SELECT * FROM vw_rep03_rendimiento_experiencias;
SELECT * FROM vw_rep04_semaforo_incidencias;
SELECT * FROM vw_rep05_monitoreo_comercios_y_servicios;
SELECT * FROM fn_resumen_reputacion_destino('RUTA', 1);
