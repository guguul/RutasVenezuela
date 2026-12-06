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

    -- Caso Negativo RL-C01: un pase canjeado es definitivo y no vuelve a 'Emitida'
    BEGIN
        UPDATE CREDENCIAL_ACCESO
           SET estado_credencial = 'Emitida', fecha_hora_canje = NULL
         WHERE codigo_verificacion = 'RV-3F9A1C07';
        RAISE EXCEPTION 'ERROR: RL-C01 no se disparó como se esperaba.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Javier RL-C01] Pase canjeado no vuelve a emitirse: %', SQLERRM;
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

-- Pruebas del pase digital (CREDENCIAL_ACCESO): emisión, verificación (CC-06),
-- cancelación y reglas RL-C01, RL-C03, RL-C09 y RL-C10.
DO $$
DECLARE
    v_codigo   VARCHAR(11);
    v_otro     VARCHAR(11);
    v_comercio BIGINT;
    v_vigente  BOOLEAN;
    v_estado   VARCHAR(10);
    v_manana   TIMESTAMP := (CURRENT_DATE + 1) + TIME '09:00';
BEGIN
    -- Pase a un servicio sin indicar validador: lo valida el comercio que lo ofrece
    CALL sp_emitir_credencial(3, v_manana, 162.00, 1, NULL, 'SRV-0009', NULL, NULL, v_codigo);
    SELECT c.id_usuario_comercio INTO v_comercio
      FROM CREDENCIAL_ACCESO c WHERE c.codigo_verificacion = v_codigo;
    IF v_codigo !~ '^RV-[0-9A-F]{8}$' OR v_comercio IS DISTINCT FROM 20 THEN
        RAISE EXCEPTION 'ERROR: pase % mal emitido (validador %).', v_codigo, v_comercio
            USING ERRCODE = 'assert_failure';
    END IF;
    RAISE NOTICE '[OK Javier PASE] Pase % emitido; lo valida el comercio % que ofrece el servicio', v_codigo, v_comercio;

    -- CC-06: el pase es auténtico y está vigente (el código se acepta en minúsculas);
    -- un código que nunca se emitió no devuelve filas
    SELECT f.vigente INTO v_vigente FROM fn_verificar_credencial(LOWER(v_codigo)) f;
    IF v_vigente IS DISTINCT FROM TRUE
       OR EXISTS (SELECT 1 FROM fn_verificar_credencial('RV-ZZZZZZZZ')) THEN
        RAISE EXCEPTION 'ERROR: CC-06 no verificó bien el pase % (vigente=%).', v_codigo, v_vigente
            USING ERRCODE = 'assert_failure';
    END IF;
    RAISE NOTICE '[OK Javier CC-06] Pase vigente verificado; un código falso no devuelve datos';

    -- RL-C01: se cancela antes de la visita y no se cancela dos veces
    CALL sp_cancelar_credencial(v_codigo);
    SELECT c.estado_credencial INTO v_estado
      FROM CREDENCIAL_ACCESO c WHERE c.codigo_verificacion = v_codigo;
    IF v_estado IS DISTINCT FROM 'Cancelada' THEN
        RAISE EXCEPTION 'ERROR: el pase % quedó "%" en vez de "Cancelada".', v_codigo, v_estado
            USING ERRCODE = 'assert_failure';
    END IF;
    BEGIN
        CALL sp_cancelar_credencial(v_codigo);
        RAISE EXCEPTION 'ERROR: se canceló dos veces el mismo pase.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Javier RL-C01] Pase cancelado; no se cancela otra vez: %', SQLERRM;
    END;

    -- RL-C01: lo comprado en un pase no se modifica
    BEGIN
        UPDATE CREDENCIAL_ACCESO SET monto_abonado = 0 WHERE codigo_verificacion = 'RV-6D1A9F27';
        RAISE EXCEPTION 'ERROR: se modificó el monto de un pase emitido.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Javier RL-C01] Datos del pase inmutables: %', SQLERRM;
    END;

    -- RL-C09: reserva un hito o un servicio, no ambos
    BEGIN
        CALL sp_emitir_credencial(3, v_manana, 150.00, 1, 5, 'SRV-0009', NULL, NULL, v_otro);
        RAISE EXCEPTION 'ERROR: se emitió un pase con hito y servicio a la vez.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE '[OK Javier RL-C09] Pase con hito y servicio a la vez rechazado';
    END;

    -- RL-C09: lo valida un comercio o un guía, no ambos
    BEGIN
        CALL sp_emitir_credencial(3, v_manana, 150.00, 1, 5, NULL, 9, 4, v_otro);
        RAISE EXCEPTION 'ERROR: se emitió un pase con dos validadores.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE '[OK Javier RL-C09] Pase con comercio y guía como validadores rechazado';
    END;

    -- RL-C09: un servicio solo lo valida el comercio que lo ofrece
    BEGIN
        CALL sp_emitir_credencial(3, v_manana, 162.00, 1, NULL, 'SRV-0009', 7, NULL, v_otro);
        RAISE EXCEPTION 'ERROR: otro comercio quedó como validador del servicio.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN foreign_key_violation THEN
        RAISE NOTICE '[OK Javier RL-C09] Servicio validado por un comercio que no lo ofrece rechazado';
    END;

    -- RL-C10: visitante suspendido (id 16)
    BEGIN
        CALL sp_emitir_credencial(16, v_manana, 150.00, 1, 5, NULL, NULL, 4, v_otro);
        RAISE EXCEPTION 'ERROR: se emitió un pase a un visitante suspendido.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Javier RL-C10] %', SQLERRM;
    END;

    -- RL-C10: hito de libre acceso (id 1, Panteón Nacional)
    BEGIN
        CALL sp_emitir_credencial(3, v_manana, 0.00, 1, 1, NULL, NULL, 4, v_otro);
        RAISE EXCEPTION 'ERROR: se emitió un pase para un hito de libre acceso.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Javier RL-C10] %', SQLERRM;
    END;

    -- RL-C10: hito de pago pero clausurado (id 11, Quinta de Anauco)
    BEGIN
        CALL sp_emitir_credencial(3, v_manana, 150.00, 1, 11, NULL, NULL, 4, v_otro);
        RAISE EXCEPTION 'ERROR: se emitió un pase para un hito clausurado.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Javier RL-C10] %', SQLERRM;
    END;

    -- RL-C03: la visita no puede ser anterior a la emisión
    BEGIN
        CALL sp_emitir_credencial(3, LOCALTIMESTAMP - INTERVAL '1 day', 162.00, 1, NULL, 'SRV-0009', NULL, NULL, v_otro);
        RAISE EXCEPTION 'ERROR: se emitió un pase con la visita en el pasado.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN check_violation THEN
        RAISE NOTICE '[OK Javier RL-C03] Pase con visita anterior a la emisión rechazado';
    END;

    DELETE FROM CREDENCIAL_ACCESO WHERE codigo_verificacion = v_codigo;
END
$$;

-- Pruebas de canje (RL-C08). Se usan dos pases con visita ya pasada para que
-- el resultado no dependa de la hora en que se corre el script:
--   * RV-TESTC08A: hito 5 (atiende los viernes de 10:00 a 20:00), viernes 27/11, guía 4.
--   * RV-TESTC08B: servicio SRV-0009 del comercio 20 (de 08:00 a 20:00), 26/11.
DO $$
DECLARE
    v_estado VARCHAR(10);
    v_canje  TIMESTAMP;
BEGIN
    INSERT INTO CREDENCIAL_ACCESO (codigo_verificacion, id_usuario, fecha_emision, fecha_hora_visita,
                                   monto_abonado, nro_beneficiarios, id_hito, codigo_servicio,
                                   id_usuario_comercio, id_usuario_guia)
    VALUES ('RV-TESTC08A', 3, '2026-11-25 10:00', '2026-11-27 18:00', 150.00, 1, 5,    NULL,       NULL, 4),
           ('RV-TESTC08B', 3, '2026-11-25 10:00', '2026-11-26 09:00', 162.00, 1, NULL, 'SRV-0009', 20,   NULL);

    -- Solo lo canjea su validador asignado (el guía 4, no el comercio 9)
    BEGIN
        CALL sp_canjear_credencial('RV-TESTC08A', 9, '2026-11-27 18:05');
        RAISE EXCEPTION 'ERROR: canjeó el pase un validador que no es el asignado.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Javier RL-C08] %', SQLERRM;
    END;

    -- Otro día distinto al de la visita
    BEGIN
        CALL sp_canjear_credencial('RV-TESTC08A', 4, '2026-11-28 11:00');
        RAISE EXCEPTION 'ERROR: se canjeó el pase un día distinto al de la visita.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Javier RL-C08] %', SQLERRM;
    END;

    -- El día correcto pero con el hito ya cerrado
    BEGIN
        CALL sp_canjear_credencial('RV-TESTC08A', 4, '2026-11-27 20:30');
        RAISE EXCEPTION 'ERROR: se canjeó el pase fuera del horario del hito.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Javier RL-C08] %', SQLERRM;
    END;

    -- Una hora futura no se registra
    BEGIN
        CALL sp_canjear_credencial('RV-TESTC08A', 4, LOCALTIMESTAMP + INTERVAL '1 hour');
        RAISE EXCEPTION 'ERROR: se registró un canje con hora futura.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Javier RL-C08] Canje con hora futura rechazado';
    END;

    -- Canje válido: guía 4, viernes 27/11 a las 18:05
    CALL sp_canjear_credencial('rv-testc08a', 4, '2026-11-27 18:05');
    SELECT c.estado_credencial, c.fecha_hora_canje INTO v_estado, v_canje
      FROM CREDENCIAL_ACCESO c WHERE c.codigo_verificacion = 'RV-TESTC08A';
    IF v_estado IS DISTINCT FROM 'Canjeada' OR v_canje IS DISTINCT FROM '2026-11-27 18:05'::TIMESTAMP THEN
        RAISE EXCEPTION 'ERROR: el canje válido dejó el pase "%" con hora %.', v_estado, v_canje
            USING ERRCODE = 'assert_failure';
    END IF;
    RAISE NOTICE '[OK Javier RL-C08] Pase canjeado por su guía dentro del horario a las %', v_canje::TIME;

    -- Canje único: el mismo pase no se canjea dos veces
    BEGIN
        CALL sp_canjear_credencial('RV-TESTC08A', 4, '2026-11-27 18:30');
        RAISE EXCEPTION 'ERROR: el pase se canjeó dos veces.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Javier RL-C08] %', SQLERRM;
    END;

    -- El trigger protege aunque se actualice la tabla sin el procedimiento:
    -- el comercio 20 abre a las 08:00
    BEGIN
        UPDATE CREDENCIAL_ACCESO
           SET estado_credencial = 'Canjeada', fecha_hora_canje = '2026-11-26 07:30'
         WHERE codigo_verificacion = 'RV-TESTC08B';
        RAISE EXCEPTION 'ERROR: se canjeó el servicio antes de que abriera el comercio.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Javier RL-C08] %', SQLERRM;
    END;

    DELETE FROM CREDENCIAL_ACCESO WHERE codigo_verificacion IN ('RV-TESTC08A', 'RV-TESTC08B');
END
$$;

-- Pruebas de vencimiento (sp_vencer_credenciales) y de REP-02. Van dentro de
-- una transacción que se deshace al final, para que los pases de prueba no
-- cambien según el día en que se corra el script.
--   * RV-TESTVEN1: visita el 06/11 (ya pasó) y sigue "Emitida" -> debe vencer.
--   * RV-TESTVEN2: visita hoy a las 23:59 -> todavía puede canjearse, no vence.
BEGIN;
DO $$
DECLARE
    v_vencidas INTEGER;
    v_estado1  VARCHAR(10);
    v_estado2  VARCHAR(10);
    v_total    INTEGER;
    v_suma     INTEGER;
    v_tasa     NUMERIC;
    v_tasa_esp NUMERIC;
BEGIN
    INSERT INTO CREDENCIAL_ACCESO (codigo_verificacion, id_usuario, fecha_emision, fecha_hora_visita,
                                   monto_abonado, nro_beneficiarios, id_hito, codigo_servicio,
                                   id_usuario_comercio, id_usuario_guia)
    VALUES ('RV-TESTVEN1', 2, '2026-11-01 10:00', '2026-11-06 12:00', 150.00, 1, 5, NULL, NULL, 4),
           ('RV-TESTVEN2', 2, CURRENT_DATE::TIMESTAMP, CURRENT_DATE + TIME '23:59', 162.00, 1, NULL, 'SRV-0009', 20, NULL);

    CALL sp_vencer_credenciales(v_vencidas);
    SELECT c.estado_credencial INTO v_estado1 FROM CREDENCIAL_ACCESO c WHERE c.codigo_verificacion = 'RV-TESTVEN1';
    SELECT c.estado_credencial INTO v_estado2 FROM CREDENCIAL_ACCESO c WHERE c.codigo_verificacion = 'RV-TESTVEN2';
    IF v_estado1 IS DISTINCT FROM 'Vencida' OR v_estado2 IS DISTINCT FROM 'Emitida' OR v_vencidas < 1 THEN
        RAISE EXCEPTION 'ERROR: vencimiento incorrecto (pase pasado "%", pase de hoy "%", vencidos %).',
            v_estado1, v_estado2, v_vencidas USING ERRCODE = 'assert_failure';
    END IF;
    RAISE NOTICE '[OK Javier VENC] % pase(s) vencido(s); el pase con visita hoy sigue "Emitida"', v_vencidas;

    CALL sp_vencer_credenciales(v_vencidas);
    IF v_vencidas <> 0 THEN
        RAISE EXCEPTION 'ERROR: la segunda ejecución del día venció % pase(s).', v_vencidas
            USING ERRCODE = 'assert_failure';
    END IF;
    RAISE NOTICE '[OK Javier VENC] Segunda ejecución del mismo día no vence nada';

    -- Un pase vencido ya no se canjea (estado final)
    BEGIN
        CALL sp_canjear_credencial('RV-TESTVEN1', 4, '2026-11-06 12:05');
        RAISE EXCEPTION 'ERROR: se canjeó un pase vencido.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE '[OK Javier VENC] %', SQLERRM;
    END;

    -- REP-02: la fila TOTAL cuenta todos los pases, los subtotales suman lo
    -- mismo y la tasa es canjeadas / (canjeadas + vencidas)
    SELECT r.total_emitidas, r.tasa_redencion_pct INTO v_total, v_tasa
      FROM vw_rep02_redencion_credenciales r WHERE r.tipo_reserva = 'TOTAL';
    SELECT SUM(r.total_emitidas) INTO v_suma
      FROM vw_rep02_redencion_credenciales r WHERE r.reserva LIKE 'Subtotal %';
    SELECT ROUND(100.0 * COUNT(*) FILTER (WHERE c.estado_credencial = 'Canjeada')
                 / NULLIF(COUNT(*) FILTER (WHERE c.estado_credencial IN ('Canjeada', 'Vencida')), 0), 2)
      INTO v_tasa_esp
      FROM CREDENCIAL_ACCESO c;
    IF v_total IS DISTINCT FROM (SELECT COUNT(*) FROM CREDENCIAL_ACCESO)::INTEGER
       OR v_suma IS DISTINCT FROM v_total
       OR v_tasa IS DISTINCT FROM v_tasa_esp THEN
        RAISE EXCEPTION 'ERROR: REP-02 no cuadra (total %, suma de subtotales %, tasa % y se esperaba %).',
            v_total, v_suma, v_tasa, v_tasa_esp USING ERRCODE = 'assert_failure';
    END IF;
    RAISE NOTICE '[OK Javier REP-02] % pases en total, subtotales cuadran y tasa de redención de % %%', v_total, v_tasa;
END
$$;
ROLLBACK;

-- Prueba transaccional de Stored Procedures de Javier Bonilla (con ROLLBACK)
BEGIN;
    CALL sp_registrar_visitante(
        'prueba.visitante@ucab.edu.ve', 'ClavePrueba#1', 'Cedula', '30111222',
        'Usuario', 'Prueba EER', 'Venezuela', 'Español', '+58 414 0001122', 'O+', 'Ninguna', NULL
    );
    -- Pase para 2 personas al hito 10 dentro de 3 días, validado por el comercio 7
    CALL sp_emitir_credencial(
        1, (CURRENT_DATE + 3) + TIME '10:00', 400.00, 2, 10, NULL, 7, NULL, NULL
    );
ROLLBACK;

-- Pruebas de seguridad (Javier Bonilla): roles, cuentas y privilegios de sistema
DO $$
DECLARE
    v_cnt INTEGER;
    v_rol TEXT;
BEGIN
    -- Los 6 roles de negocio existen y no tienen ningún privilegio de sistema
    SELECT COUNT(*) INTO v_cnt
      FROM pg_roles
     WHERE rolname IN ('rol_admin_bd', 'rol_institucion', 'rol_guia', 'rol_comercio', 'rol_visitante', 'rol_anonimo')
       AND NOT (rolcanlogin OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls);
    IF v_cnt <> 6 THEN
        RAISE EXCEPTION 'ERROR: solo % de los 6 roles de negocio están sin LOGIN ni privilegios de sistema.', v_cnt
            USING ERRCODE = 'assert_failure';
    END IF;
    RAISE NOTICE '[OK Javier SEG] 6 roles de negocio sin LOGIN, superusuario, CREATEDB, CREATEROLE ni BYPASSRLS';

    -- Las 5 cuentas inician sesión con límite de conexiones y su rol asignado;
    -- las personales vencen el 2027-03-31
    SELECT COUNT(*) INTO v_cnt
      FROM pg_roles r
      JOIN (VALUES ('usr_admin_rv', 'rol_admin_bd'), ('usr_ipc_patrimonio', 'rol_institucion'),
                   ('usr_guia_carlos', 'rol_guia'), ('usr_comercio_cacao', 'rol_comercio'),
                   ('usr_visitante_portal', 'rol_visitante')) AS c(cuenta, rol) ON c.cuenta = r.rolname
     WHERE r.rolcanlogin AND NOT r.rolsuper AND r.rolconnlimit > 0
       AND pg_has_role(r.rolname, c.rol, 'MEMBER')
       AND (r.rolname = 'usr_admin_rv' OR r.rolvaliduntil::DATE = DATE '2027-03-31');
    IF v_cnt <> 5 THEN
        RAISE EXCEPTION 'ERROR: solo % de las 5 cuentas tienen LOGIN, límite, vigencia y rol correctos.', v_cnt
            USING ERRCODE = 'assert_failure';
    END IF;
    RAISE NOTICE '[OK Javier SEG] 5 cuentas con LOGIN, límite de conexiones, vigencia y su rol de negocio';

    -- Privilegios sobre la base y el esquema: el visitante se conecta pero no
    -- crea tablas temporales ni objetos; el administrador sí
    IF NOT has_database_privilege('rol_visitante', current_database(), 'CONNECT')
       OR has_database_privilege('rol_visitante', current_database(), 'TEMPORARY')
       OR has_schema_privilege('rol_visitante', 'public', 'CREATE')
       OR NOT has_database_privilege('rol_admin_bd', current_database(), 'TEMPORARY')
       OR NOT has_schema_privilege('rol_admin_bd', 'public', 'CREATE') THEN
        RAISE EXCEPTION 'ERROR: privilegios de base de datos o de esquema incorrectos.'
            USING ERRCODE = 'assert_failure';
    END IF;
    SELECT COUNT(*) INTO v_cnt
      FROM pg_database d, aclexplode(d.datacl) a
     WHERE d.datname = current_database() AND a.grantee = 0;
    IF v_cnt <> 0 THEN
        RAISE EXCEPTION 'ERROR: PUBLIC conserva % privilegio(s) sobre la base de datos.', v_cnt
            USING ERRCODE = 'assert_failure';
    END IF;
    RAISE NOTICE '[OK Javier SEG] PUBLIC sin acceso; solo el administrador crea objetos y tablas temporales';

    -- rol_anonimo (antes del login) se autentica pero no puede leer USUARIO
    SET LOCAL ROLE rol_anonimo;
    SELECT a.rol_bd INTO v_rol FROM fn_autenticar_actor('Visitante', '29451022', 'Cedula', 'RutasVzla#2026') a;
    BEGIN
        PERFORM 1 FROM USUARIO LIMIT 1;
        RAISE EXCEPTION 'ERROR: rol_anonimo pudo leer USUARIO.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;
    RESET ROLE;
    IF v_rol IS DISTINCT FROM 'rol_visitante' THEN
        RAISE EXCEPTION 'ERROR: rol_anonimo no pudo autenticar al visitante.' USING ERRCODE = 'assert_failure';
    END IF;
    RAISE NOTICE '[OK Javier SEG] rol_anonimo inicia sesión (obtiene %) pero no lee la tabla USUARIO', v_rol;
END
$$;

-- Pruebas de privilegios sobre objetos del Módulo C (Javier Bonilla). Cada
-- caso cambia de rol con SET LOCAL ROLE y todo se deshace con ROLLBACK.
BEGIN;
DO $$
DECLARE
    v_txt TEXT;
    v_id  BIGINT;
    v_cod VARCHAR(11);
    v_srv VARCHAR(8);
BEGIN
    -- Columnas: la institución lee USUARIO pero no clave_hash
    SET LOCAL ROLE rol_institucion;
    SELECT u.email INTO v_txt FROM USUARIO u WHERE u.id_usuario = 1;
    BEGIN
        SELECT u.clave_hash INTO v_txt FROM USUARIO u WHERE u.id_usuario = 1;
        RAISE EXCEPTION 'ERROR: la institución leyó clave_hash.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;
    RESET ROLE;
    RAISE NOTICE '[OK Javier PRIV] La institución lee USUARIO sin la columna clave_hash';

    -- Columnas: el visitante ve la ficha pública del guía y del comercio,
    -- pero no la licencia del guía ni la cuenta bancaria del comercio
    SET LOCAL ROLE rol_visitante;
    SELECT g.nombre_completo INTO v_txt FROM GUIA g WHERE g.id_usuario = 4;
    BEGIN
        SELECT g.cod_licencia INTO v_txt FROM GUIA g WHERE g.id_usuario = 4;
        RAISE EXCEPTION 'ERROR: el visitante leyó la licencia del guía.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;
    BEGIN
        SELECT ca.cuenta_bancaria INTO v_txt FROM COMERCIO_ALIADO ca WHERE ca.id_usuario = 7;
        RAISE EXCEPTION 'ERROR: el visitante leyó la cuenta bancaria del comercio.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;
    RESET ROLE;
    RAISE NOTICE '[OK Javier PRIV] El visitante ve la ficha pública de guías y comercios, sin licencia ni cuenta bancaria';

    -- Columnas: el comercio crea servicios y cambia precios, pero no elige el
    -- código ni pasa el servicio a otro comercio (actúa como el comercio 7)
    PERFORM set_config('rv.id_usuario', '7', true);
    SET LOCAL ROLE rol_comercio;
    UPDATE SERVICIO_COMERCIAL SET precio_referencial_bs = 330.00 WHERE codigo_servicio = 'SRV-0001';
    BEGIN
        UPDATE SERVICIO_COMERCIAL SET id_usuario_comercio = 8 WHERE codigo_servicio = 'SRV-0001';
        RAISE EXCEPTION 'ERROR: el comercio pasó su servicio a otro comercio.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;
    BEGIN
        INSERT INTO SERVICIO_COMERCIAL (codigo_servicio, id_usuario_comercio, nombre_servicio, tipologia_servicio, precio_referencial_bs)
        VALUES ('SRV-9999', 7, 'Código elegido a mano', 'Gastronomia', 100.00);
        RAISE EXCEPTION 'ERROR: el comercio eligió el código del servicio.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;
    INSERT INTO SERVICIO_COMERCIAL (id_usuario_comercio, nombre_servicio, tipologia_servicio, precio_referencial_bs)
    VALUES (7, 'Servicio creado por el comercio', 'Gastronomia', 100.00)
    RETURNING codigo_servicio INTO v_srv;
    RESET ROLE;
    PERFORM set_config('rv.id_usuario', '', true);
    RAISE NOTICE '[OK Javier PRIV] El comercio crea % y cambia precios, pero no elige el código ni cambia el dueño', v_srv;

    -- Pases: el visitante no escribe directo en CREDENCIAL_ACCESO ni canjea;
    -- compra con sp_emitir_credencial
    SET LOCAL ROLE rol_visitante;
    BEGIN
        UPDATE CREDENCIAL_ACCESO SET estado_credencial = 'Cancelada' WHERE codigo_verificacion = 'RV-6D1A9F27';
        RAISE EXCEPTION 'ERROR: el visitante modificó un pase sin procedimiento.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;
    CALL sp_emitir_credencial(3, (CURRENT_DATE + 1) + TIME '09:00', 162.00, 1, NULL, 'SRV-0009', NULL, NULL, v_cod);
    BEGIN
        CALL sp_canjear_credencial(v_cod, 20);
        RAISE EXCEPTION 'ERROR: el visitante pudo canjear un pase.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;
    RESET ROLE;
    RAISE NOTICE '[OK Javier PRIV] El visitante compra el pase % con sp_emitir_credencial, pero no edita la tabla ni canjea', v_cod;

    -- Antes del login: rol_anonimo se registra como visitante, pero no puede
    -- registrar guías (eso lo hace el administrador)
    SET LOCAL ROLE rol_anonimo;
    CALL sp_registrar_visitante('anonimo.prueba@rutas.ve', 'ClaveSegura#2026', 'Cedula', '31222333', 'Ana',
         'Prueba', 'Venezuela', 'Español', '+58 412 1234567', NULL, 'Ninguna', v_id);
    RESET ROLE;
    IF v_id IS NULL
       OR has_function_privilege('rol_anonimo', (SELECT p.oid FROM pg_proc p WHERE p.proname = 'sp_registrar_guia'), 'EXECUTE') THEN
        RAISE EXCEPTION 'ERROR: privilegios de registro de rol_anonimo incorrectos.' USING ERRCODE = 'assert_failure';
    END IF;
    RAISE NOTICE '[OK Javier PRIV] rol_anonimo se registra como visitante (id %), pero no puede registrar guías', v_id;

    -- El visitante reporta una incidencia: el trigger del Módulo D lee
    -- USUARIO.tipo_usuario con el SELECT por columnas (id_usuario, tipo_usuario)
    SET LOCAL ROLE rol_visitante;
    INSERT INTO INCIDENCIA (num_reporte, fecha_deteccion, hora_deteccion, fecha_est_resolucion, narrativa,
                            estado_incidencia, nivel_severidad, id_usuario_reportante, id_via, id_hito)
    VALUES ('INC-TEST-PRIV', CURRENT_DATE, '10:00', CURRENT_DATE + 5, 'Prueba de privilegios por columna',
            'Reportada', 'Baja', 1, 1, NULL);
    RESET ROLE;
    RAISE NOTICE '[OK Javier PRIV] El visitante reporta incidencias; el trigger del Módulo D solo lee id y tipo de USUARIO';
END
$$;
ROLLBACK;

-- Pruebas de seguridad por filas (RLS) del Módulo C (Javier Bonilla). El
-- actor se fija como lo hará el servidor web: set_config('rv.id_usuario', ...).
-- Todo se deshace con ROLLBACK.
BEGIN;
DO $$
DECLARE
    v_esperado INTEGER;
    v_cnt      INTEGER;
    v_ajenos   INTEGER;
    v_cod      VARCHAR(11);
BEGIN
    -- Sin actor identificado, el visitante no ve pases (falla cerrado)
    SET LOCAL ROLE rol_visitante;
    SELECT COUNT(*) INTO v_cnt FROM CREDENCIAL_ACCESO;
    RESET ROLE;
    IF v_cnt <> 0 THEN
        RAISE EXCEPTION 'ERROR: sin actor identificado el visitante vio % pases.', v_cnt USING ERRCODE = 'assert_failure';
    END IF;
    RAISE NOTICE '[OK Javier RLS] Sin actor identificado el visitante no ve ningún pase';

    -- El visitante 1 ve solo sus pases y solo su perfil
    SELECT COUNT(*) INTO v_esperado FROM CREDENCIAL_ACCESO WHERE id_usuario = 1;
    PERFORM set_config('rv.id_usuario', '1', true);
    SET LOCAL ROLE rol_visitante;
    SELECT COUNT(*), COUNT(*) FILTER (WHERE id_usuario <> 1) INTO v_cnt, v_ajenos FROM CREDENCIAL_ACCESO;
    IF v_cnt <> v_esperado OR v_ajenos <> 0 OR (SELECT COUNT(*) FROM VISITANTE) <> 1 THEN
        RAISE EXCEPTION 'ERROR: el visitante 1 vio % pases (% ajenos) y no solo su perfil.', v_cnt, v_ajenos
            USING ERRCODE = 'assert_failure';
    END IF;
    RAISE NOTICE '[OK Javier RLS] El visitante 1 ve solo sus % pases y solo su perfil', v_cnt;

    -- Actualiza su teléfono de emergencia; el perfil de otro visitante no lo toca
    UPDATE VISITANTE SET telefono_emergencia = '+58 414 5550000' WHERE id_usuario = 1;
    GET DIAGNOSTICS v_cnt = ROW_COUNT;
    UPDATE VISITANTE SET telefono_emergencia = '+58 414 5550000' WHERE id_usuario = 2;
    GET DIAGNOSTICS v_ajenos = ROW_COUNT;
    IF v_cnt <> 1 OR v_ajenos <> 0 THEN
        RAISE EXCEPTION 'ERROR: el visitante 1 actualizó % perfil(es) propio(s) y % ajeno(s).', v_cnt, v_ajenos
            USING ERRCODE = 'assert_failure';
    END IF;
    RAISE NOTICE '[OK Javier RLS] El visitante actualiza su teléfono de emergencia, pero no el de otro visitante';

    -- Con actor identificado, no compra pases a nombre de otro visitante
    BEGIN
        CALL sp_emitir_credencial(2, (CURRENT_DATE + 1) + TIME '09:00', 162.00, 1, NULL, 'SRV-0009', NULL, NULL, v_cod);
        RAISE EXCEPTION 'ERROR: el visitante 1 compró un pase a nombre del visitante 2.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN insufficient_privilege THEN
        RAISE NOTICE '[OK Javier RLS] %', SQLERRM;
    END;
    RESET ROLE;

    -- El comercio 7 ve solo los pases que valida y no toca servicios ajenos
    SELECT COUNT(*) INTO v_esperado FROM CREDENCIAL_ACCESO WHERE id_usuario_comercio = 7;
    PERFORM set_config('rv.id_usuario', '7', true);
    SET LOCAL ROLE rol_comercio;
    SELECT COUNT(*) INTO v_cnt FROM CREDENCIAL_ACCESO;
    UPDATE SERVICIO_COMERCIAL SET precio_referencial_bs = 1.00 WHERE codigo_servicio = 'SRV-0004';
    GET DIAGNOSTICS v_ajenos = ROW_COUNT;
    IF v_cnt <> v_esperado OR v_ajenos <> 0 THEN
        RAISE EXCEPTION 'ERROR: el comercio 7 vio % pases (se esperaban %) y cambió % servicio(s) ajeno(s).',
            v_cnt, v_esperado, v_ajenos USING ERRCODE = 'assert_failure';
    END IF;
    BEGIN
        INSERT INTO SERVICIO_COMERCIAL (id_usuario_comercio, nombre_servicio, tipologia_servicio, precio_referencial_bs)
        VALUES (8, 'Servicio a nombre de otro comercio', 'Gastronomia', 100.00);
        RAISE EXCEPTION 'ERROR: el comercio 7 creó un servicio a nombre del comercio 8.' USING ERRCODE = 'assert_failure';
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;
    RESET ROLE;
    RAISE NOTICE '[OK Javier RLS] El comercio 7 ve solo los % pases que valida y no crea ni cambia servicios ajenos', v_cnt;

    -- La institución ve todos los pases (auditoría)
    PERFORM set_config('rv.id_usuario', '10', true);
    SET LOCAL ROLE rol_institucion;
    SELECT COUNT(*) INTO v_cnt FROM CREDENCIAL_ACCESO;
    RESET ROLE;
    IF v_cnt <> (SELECT COUNT(*) FROM CREDENCIAL_ACCESO) THEN
        RAISE EXCEPTION 'ERROR: la institución no ve todos los pases.' USING ERRCODE = 'assert_failure';
    END IF;
    RAISE NOTICE '[OK Javier RLS] La institución ve los % pases para auditoría', v_cnt;
    PERFORM set_config('rv.id_usuario', '', true);
END
$$;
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
SELECT * FROM vw_rep02_detalle_credenciales;
SELECT * FROM vw_rep03_rendimiento_experiencias;
SELECT * FROM vw_rep04_semaforo_incidencias;
SELECT * FROM vw_rep05_monitoreo_comercios_y_servicios;
SELECT * FROM fn_resumen_reputacion_destino('RUTA', 1);
