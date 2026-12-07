-- ============================================================================
-- PROYECTO: RutasVenezuela (INFO-02012 — UCAB)
-- ARCHIVO: 10_consultas_complejas_y_reportes.sql
-- DESCRIPCIÓN: Implementación SQL de las Consultas Complejas (CC-01 a CC-08)
--   y Vistas de Reportes Estratégicos (REP-01 a REP-05).
-- MECANISMO DE REPORTES: Vistas materializables / lógicas en PostgreSQL
--   consumidas por la capa Controlador MVC para renderizado Web HTML/PDF y CSV.
-- AUTORÍA POR MÓDULO:
--   * CC-01, CC-02, CC-03, CC-04 y REP-01 : Gabriel (Módulos A y B)
--   * CC-05, CC-06, CC-09, REP-02 y REP-05: Javier Bonilla (Módulo C)
--   * CC-07, CC-08, REP-03 y REP-04       : Marian Reverol (Módulo D)
-- ============================================================================

-- ============================================================================
-- 1. VISTAS DE REPORTES ESTRATÉGICOS (REP-01 a REP-05)
-- ============================================================================

-- REP-01 (Gabriel — Módulo B): Matriz de Intermodalidad y Estado Físico de Paradas
CREATE OR REPLACE VIEW vw_rep01_matriz_intermodalidad AS
SELECT
    p.cod_terminal,
    p.nombre_parada,
    p.modalidad,
    p.estado_operativo,
    p.accesibilidad AS pmr_certificada,
    p.tarifa_bs,
    v.nombre_via,
    v.tipo_infraestructura,
    v.tipo_condicion AS condicion_via,
    COUNT(DISTINCT hpi.id_hito) AS hitos_cercanos_500m,
    COUNT(DISTINCT sr.id_ruta)  AS rutas_que_transbordan
FROM PARADA_TRANSPORTE p
JOIN VIA v ON v.id_via = p.id_via
LEFT JOIN HITO_PARADA_INMEDIATA hpi ON hpi.cod_terminal = p.cod_terminal
LEFT JOIN SECUENCIA_RUTA sr ON sr.cod_terminal = p.cod_terminal
GROUP BY p.cod_terminal, p.nombre_parada, p.modalidad, p.estado_operativo,
         p.accesibilidad, p.tarifa_bs, v.nombre_via, v.tipo_infraestructura, v.tipo_condicion
ORDER BY rutas_que_transbordan DESC, hitos_cercanos_500m DESC;

-- REP-02 (Javier Bonilla — Módulo C): Facturación, emisión y tasa de redención
-- de pases digitales por hito amparado o por comercio (pases de sus servicios),
-- con subtotal por tipo de reserva y total general (GROUP BY ROLLUP). Rol interesado: institución
-- (operaciones y taquillas), para saber cuánto se vende y cuánto se usa.
--   * vigentes: pases "Emitida" cuya visita es hoy o después.
--   * personas_atendidas: beneficiarios de los pases canjeados.
--   * monto_facturado_bs: lo abonado en pases que no se cancelaron.
--   * tasa_redencion_pct: canjeadas / (canjeadas + vencidas); de los pases
--     cuya visita ya pasó, qué porcentaje se usó. NULL si todavía no hay.
CREATE OR REPLACE VIEW vw_rep02_redencion_credenciales AS
WITH pase AS (
    SELECT CASE WHEN c.id_hito IS NOT NULL THEN 'Hito' ELSE 'Comercio' END AS tipo_reserva,
           COALESCE(h.nombre, 'Servicios de ' || ca.razon_social) AS reserva,
           c.estado_credencial,
           c.fecha_hora_visita,
           c.cant_beneficiarios,
           c.monto_abonado
      FROM CREDENCIAL_ACCESO c
      LEFT JOIN HITO h             ON h.id_hito = c.id_hito
      LEFT JOIN COMERCIO_ALIADO ca ON ca.id_usuario = c.id_usuario_comercio
)
SELECT
    CASE WHEN GROUPING(p.tipo_reserva) = 1 THEN 'TOTAL' ELSE p.tipo_reserva END AS tipo_reserva,
    CASE WHEN GROUPING(p.tipo_reserva) = 1 THEN 'Todas las reservas'
         WHEN GROUPING(p.reserva) = 1      THEN 'Subtotal ' || p.tipo_reserva
         ELSE p.reserva
    END AS reserva,
    COUNT(*) AS total_emitidas,
    SUM(CASE WHEN p.estado_credencial = 'Emitida'
              AND p.fecha_hora_visita >= CURRENT_DATE::TIMESTAMP THEN 1 ELSE 0 END) AS vigentes,
    SUM(CASE WHEN p.estado_credencial = 'Canjeada'  THEN 1 ELSE 0 END) AS canjeadas,
    SUM(CASE WHEN p.estado_credencial = 'Cancelada' THEN 1 ELSE 0 END) AS canceladas,
    SUM(CASE WHEN p.estado_credencial = 'Vencida'   THEN 1 ELSE 0 END) AS vencidas,
    SUM(CASE WHEN p.estado_credencial = 'Canjeada'   THEN p.cant_beneficiarios ELSE 0 END) AS personas_atendidas,
    SUM(CASE WHEN p.estado_credencial <> 'Cancelada' THEN p.monto_abonado     ELSE 0 END) AS monto_facturado_bs,
    ROUND(100.0 * SUM(CASE WHEN p.estado_credencial = 'Canjeada' THEN 1 ELSE 0 END)
          / NULLIF(SUM(CASE WHEN p.estado_credencial IN ('Canjeada', 'Vencida') THEN 1 ELSE 0 END), 0), 2) AS tasa_redencion_pct
FROM pase p
GROUP BY ROLLUP (p.tipo_reserva, p.reserva)
ORDER BY GROUPING(p.tipo_reserva), p.tipo_reserva, GROUPING(p.reserva), monto_facturado_bs DESC, p.reserva;

-- Detalle de REP-02: un renglón por pase (código, hito o comercio, titular, validador,
-- visita, beneficiarios, monto, estado y hora de canje), como en el mockup.
CREATE OR REPLACE VIEW vw_rep02_detalle_credenciales AS
SELECT c.cod_verificacion,
       CASE WHEN c.id_hito IS NOT NULL THEN 'Hito' ELSE 'Comercio' END AS tipo_reserva,
       COALESCE(h.nombre, 'Servicios de ' || ca.razon_social)                               AS reserva,
       v.nombres || ' ' || v.apellidos || ' (' || v.tipo_doc || ' ' || v.num_doc || ')' AS visitante_titular,
       COALESCE(ca.razon_social, 'Guía ' || g.nro_rtn)                                     AS validador,
       c.fecha_hora_visita,
       c.cant_beneficiarios,
       c.monto_abonado,
       c.estado_credencial,
       c.fecha_hora_canje
  FROM CREDENCIAL_ACCESO c
  JOIN VISITANTE v             ON v.id_usuario = c.id_usuario
  LEFT JOIN HITO h             ON h.id_hito = c.id_hito
  LEFT JOIN COMERCIO_ALIADO ca ON ca.id_usuario = c.id_usuario_comercio
  LEFT JOIN GUIA g             ON g.id_usuario = c.id_usuario_guia
 ORDER BY c.fecha_hora_visita DESC;

GRANT SELECT ON vw_rep02_detalle_credenciales TO rol_admin_bd, rol_institucion;

-- REP-03 (Marian Reverol — Módulo D): Rendimiento Comercial y Vigencia de Experiencias
CREATE OR REPLACE VIEW vw_rep03_rendimiento_experiencias AS
SELECT
    ep.titulo_exp,
    ep.fecha_activacion,
    ep.codigo_promocional,
    ca.razon_social AS comercio_promotor,
    r.nombre_ruta,
    ep.precio_consolidado_bs,
    ep.porcentaje_descuento,
    ep.cupo_maximo,
    ep.fecha_vencimiento,
    CASE
        WHEN CURRENT_DATE BETWEEN ep.fecha_activacion AND ep.fecha_vencimiento THEN 'Vigente'
        WHEN CURRENT_DATE < ep.fecha_activacion THEN 'Programada'
        ELSE 'Vencida'
    END AS estatus_vigencia
FROM EXPERIENCIA_PROMOCIONAL ep
JOIN COMERCIO_ALIADO ca ON ca.id_usuario = ep.id_usuario_comercio
JOIN RUTA r ON r.id_ruta = ep.id_ruta
ORDER BY ep.fecha_vencimiento ASC;

-- REP-04 (Marian Reverol — Módulo D): Semáforo de Obstáculos Viales Críticos y Prórrogas
CREATE OR REPLACE VIEW vw_rep04_semaforo_incidencias AS
SELECT
    i.num_reporte,
    i.nivel_severidad,
    i.estado_incidencia,
    COALESCE(v.nombre_via, h.nombre) AS elemento_afectado,
    CASE WHEN i.id_via IS NOT NULL THEN 'Vía' ELSE 'Hito' END AS tipo_elemento,
    u.tipo_usuario AS rol_reportante,
    i.fecha_deteccion,
    i.fecha_est_resolucion,
    COUNT(pr.num_prorroga) AS cantidad_prorrogas,
    MAX(pr.nueva_fecha_resol) AS ultima_fecha_prorrogada
FROM INCIDENCIA i
JOIN USUARIO u ON u.id_usuario = i.id_usuario_reportante
LEFT JOIN VIA v ON v.id_via = i.id_via
LEFT JOIN HITO h ON h.id_hito = i.id_hito
LEFT JOIN PRORROGA pr ON pr.num_reporte = i.num_reporte
GROUP BY i.num_reporte, i.nivel_severidad, i.estado_incidencia,
         v.nombre_via, h.nombre, i.id_via, u.tipo_usuario,
         i.fecha_deteccion, i.fecha_est_resolucion
ORDER BY
    CASE i.nivel_severidad
        WHEN 'Critica' THEN 1
        WHEN 'Alta'    THEN 2
        WHEN 'Media'   THEN 3
        ELSE 4
    END,
    i.fecha_est_resolucion ASC;

-- REP-05 (Javier Bonilla — Módulo C): Monitoreo de Comercios Aliados y Servicios Ofertados
CREATE OR REPLACE VIEW vw_rep05_monitoreo_comercios_y_servicios AS
SELECT
    ca.id_usuario,
    ca.rif_comercio,
    ca.razon_social,
    ca.categoria_comercial,
    ca.aforo_max,
    ca.num_permiso_sanitario,
    TO_CHAR(ca.hora_apertura, 'HH24:MI') || ' - ' || TO_CHAR(ca.hora_cierre, 'HH24:MI') AS horario_atencion,
    COUNT(DISTINCT sc.cod_servicio) AS total_servicios_ofertados,
    COALESCE(STRING_AGG(DISTINCT sc.tipologia_servicio, ', ' ORDER BY sc.tipologia_servicio),
             'Sin servicios') AS tipologias_ofertadas,
    COALESCE(ROUND(AVG(sc.precio_servicio), 2), 0.00) AS tarifa_promedio_bs,
    COUNT(DISTINCT CASE WHEN CURRENT_DATE BETWEEN ep.fecha_activacion AND ep.fecha_vencimiento
                        THEN ep.codigo_promocional END) AS experiencias_promocionales_activas
FROM COMERCIO_ALIADO ca
LEFT JOIN SERVICIO_COMERCIAL sc ON sc.id_usuario_comercio = ca.id_usuario
LEFT JOIN EXPERIENCIA_PROMOCIONAL ep ON ep.id_usuario_comercio = ca.id_usuario
GROUP BY ca.id_usuario
ORDER BY total_servicios_ofertados DESC, ca.razon_social ASC;

-- ============================================================================
-- 2. CONSULTAS COMPLEJAS (CC-01 a CC-08)
-- ============================================================================

-- CC-01 (Gabriel — Módulo A/B): Ficha integral de hito, categorías y rutas asociadas
SELECT
    h.id_hito,
    h.nombre AS nombre_hito,
    e.nombre AS estado,
    h.nombre_mun,
    h.nombre_par,
    h.estado_op,
    STRING_AGG(DISTINCT ch.nombre_cat, ', ') AS categorias,
    STRING_AGG(DISTINCT r.nombre_ruta || ' (' || r.tipo_ruta || ')', '; ') AS rutas_asociadas
FROM HITO h
JOIN ESTADO e ON e.cod_estado = h.cod_estado
LEFT JOIN HITO_CLASIFICADO_CATEGORIA hcc ON hcc.id_hito = h.id_hito
LEFT JOIN CATEGORIA_HITO ch ON ch.cod_cat = hcc.cod_cat
LEFT JOIN SECUENCIA_RUTA sr ON sr.id_hito = h.id_hito
LEFT JOIN RUTA r ON r.id_ruta = sr.id_ruta
WHERE h.id_hito = 1
GROUP BY h.id_hito, h.nombre, e.nombre, h.nombre_mun, h.nombre_par, h.estado_op;

-- CC-02 (Gabriel — Módulo B): Motor de recomendación de rutas PMR vía Función PL/pgSQL
SELECT * FROM fn_recomendar_rutas_accesibles('DC', 'Libertador', 150);

-- CC-03 (Gabriel — Módulo A): Proyección espacial RA con distancia euclidiana 3D
-- invocando la función pura fn_calcular_distancia_3d_m() sin PostGIS.
WITH posicion_turista AS (
    SELECT 10.511300::NUMERIC AS lat_u,
          -66.912200::NUMERIC AS lon_u,
            1.70::NUMERIC     AS alt_u
)
SELECT
    h.nombre AS hito,
    pa.num_anclaje,
    r3d.cod_recurso,
    r3d.formato,
    r3d.url_recurso,
    pa.azimut,
    pa.inclinacion,
    pa.rotacion,
    pa.escala_vis,
    fn_calcular_distancia_3d_m(pa.latitud_anc, pa.longitud_anc, pa.altitud_suelo,
                               pt.lat_u, pt.lon_u, pt.alt_u) AS distancia_euclidiana_3d_m
FROM PUNTO_ANCLAJE_RA pa
JOIN HITO h ON h.id_hito = pa.id_hito
JOIN RECURSO_3D r3d ON r3d.cod_recurso = pa.cod_recurso
CROSS JOIN posicion_turista pt
WHERE h.estado_op = 'Operativo'
  AND fn_calcular_distancia_3d_m(pa.latitud_anc, pa.longitud_anc, pa.altitud_suelo,
                                 pt.lat_u, pt.lon_u, pt.alt_u) <= pa.radio_act
ORDER BY distancia_euclidiana_3d_m ASC;

-- CC-04 (Gabriel — Módulo B): Paradas intermodales operativas sin incidencias activas en su vía
SELECT
    sr.num_secuencia,
    pt.cod_terminal,
    pt.nombre_parada,
    pt.modalidad,
    pt.accesibilidad,
    v.nombre_via,
    v.tipo_condicion
FROM SECUENCIA_RUTA sr
JOIN PARADA_TRANSPORTE pt ON pt.cod_terminal = sr.cod_terminal
JOIN VIA v ON v.id_via = pt.id_via
WHERE sr.id_ruta = 1
  AND pt.estado_operativo = 'Activa'
  AND v.tipo_condicion <> 'Clausurada'
  AND NOT EXISTS (
      SELECT 1
      FROM INCIDENCIA inc
      WHERE inc.id_via = v.id_via
        AND inc.estado_incidencia IN ('Reportada', 'En Verificacion', 'En Reparacion')
  )
ORDER BY sr.num_secuencia ASC;

-- CC-05 (Javier Bonilla — Módulo C): Directorio de guías activos con idiomas, rutas que
-- acompañan (acompana) y ranking
SELECT
    g.id_usuario,
    g.nro_rtn,
    g.cod_licencia,
    g.zona_asignada,
    g.anos_trayectoria,
    g.tarifa_horaria,
    STRING_AGG(DISTINCT gi.idioma, ', ' ORDER BY gi.idioma) AS idiomas,
    (SELECT STRING_AGG(r.nombre_ruta, ', ' ORDER BY r.nombre_ruta)
       FROM GUIA_ACOMPANA_RUTA ga
       JOIN RUTA r ON r.id_ruta = ga.id_ruta
      WHERE ga.id_usuario_guia = g.id_usuario) AS rutas_acompana,
    u.correo,
    DENSE_RANK() OVER (ORDER BY g.anos_trayectoria DESC, g.tarifa_horaria ASC) AS ranking_guia
FROM GUIA g
JOIN USUARIO u ON u.id_usuario = g.id_usuario
LEFT JOIN GUIA_IDIOMA gi ON gi.id_usuario = g.id_usuario
WHERE u.estado_cuenta = 'Activa'
GROUP BY g.id_usuario, u.correo
ORDER BY ranking_guia, g.nro_rtn;

-- CC-09 (Javier Bonilla — Módulo C): Servicios de una tipología disponibles a lo largo de una
-- ruta (disponible_en), con los minutos que faltan para terminarla desde el inicio y desde la
-- escala en la que va el visitante (fn_servicios_en_ruta)
SELECT * FROM fn_servicios_en_ruta(1, 'Gastronomia');
SELECT * FROM fn_servicios_en_ruta(2, NULL, 2);

-- CC-06 (Javier Bonilla — Módulo C): Verificación en tiempo real de la autenticidad de
-- un pase digital a partir de su código de verificación (fn_verificar_credencial)
SELECT * FROM fn_verificar_credencial('RV-6D1A9F27');

-- CC-07 (Marian Reverol — Módulo D): Catálogo de servicios elegibles en experiencias activas
SELECT
    ep.codigo_promocional,
    ep.titulo_exp,
    ca.razon_social,
    sc.nombre_servicio,
    sc.precio_servicio,
    sc.descuento_pct_con_pase,
    ROUND(sc.precio_servicio * (1 - sc.descuento_pct_con_pase / 100.0), 2) AS precio_final_pase_bs
FROM EXPERIENCIA_PROMOCIONAL ep
JOIN COMERCIO_ALIADO ca ON ca.id_usuario = ep.id_usuario_comercio
JOIN SERVICIO_COMERCIAL sc ON sc.id_usuario_comercio = ca.id_usuario
WHERE CURRENT_DATE BETWEEN ep.fecha_activacion AND ep.fecha_vencimiento
ORDER BY ep.codigo_promocional, precio_final_pase_bs ASC;

-- CC-08 (Marian Reverol — Módulo D): Reputación verificada por destino (antifraude)
SELECT
    COALESCE('Ruta: ' || r.nombre_ruta, 'Hito: ' || h.nombre) AS destino_evaluado,
    COUNT(*) AS total_resenas_verificadas,
    ROUND(AVG(ev.calificacion), 2) AS promedio_estrellas,
    ROUND(AVG(ev.seguridad_percibida), 2) AS promedio_seguridad
FROM EVALUACION ev
LEFT JOIN RUTA r ON r.id_ruta = ev.id_ruta
LEFT JOIN HITO h ON h.id_hito = ev.id_hito
WHERE ev.marca_verificada = TRUE
GROUP BY COALESCE('Ruta: ' || r.nombre_ruta, 'Hito: ' || h.nombre)
HAVING COUNT(*) >= 1
ORDER BY promedio_estrellas DESC, promedio_seguridad DESC;

-- Permisos RBAC de lectura sobre las 5 Vistas de Reportes
GRANT SELECT ON
    vw_rep01_matriz_intermodalidad,
    vw_rep02_redencion_credenciales,
    vw_rep03_rendimiento_experiencias,
    vw_rep04_semaforo_incidencias,
    vw_rep05_monitoreo_comercios_y_servicios
TO rol_admin_bd, rol_institucion;
GRANT SELECT ON vw_rep01_matriz_intermodalidad, vw_rep03_rendimiento_experiencias, vw_rep04_semaforo_incidencias TO rol_guia, rol_visitante;
GRANT SELECT ON vw_rep03_rendimiento_experiencias, vw_rep05_monitoreo_comercios_y_servicios TO rol_comercio;
