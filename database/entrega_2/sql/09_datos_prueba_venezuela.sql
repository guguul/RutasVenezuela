-- ============================================================================
-- PROYECTO: RutasVenezuela (INFO-02012 — UCAB)
-- ARCHIVO: 09_datos_prueba_venezuela.sql
-- DESCRIPCIÓN: Carga integral y coherente de datos de prueba en las 30 tablas
--   sobre el territorio venezolano (DC, MI, FA, ME, BO, SU).
--   Cubre el 100% de requisitos, casos límite, estados operativos y reportes.
-- AUTORÍA DE DATOS POR MÓDULO:
--   * Módulos A y B : Gabriel
--   * Módulo C      : Javier Bonilla
--   * Módulo D      : Marian Reverol
-- ============================================================================

BEGIN;

-- ============================================================================
-- BLOQUE 1: MÓDULO A — TERRITORIO, HITOS Y REALIDAD AUMENTADA (Gabriel)
-- ============================================================================

INSERT INTO ESTADO (cod_estado, nombre) VALUES
('DC', 'Distrito Capital'),
('MI', 'Miranda'),
('FA', 'Falcón'),
('ME', 'Mérida'),
('BO', 'Bolívar'),
('SU', 'Sucre');

INSERT INTO MUNICIPIO (cod_estado, nombre_mun) VALUES
('DC', 'Libertador'),
('MI', 'Chacao'),
('MI', 'Sucre'),
('FA', 'Miranda'),
('ME', 'Libertador'),
('BO', 'Caroní'),
('SU', 'Bermúdez');

INSERT INTO PARROQUIA (cod_estado, nombre_mun, nombre_par) VALUES
('DC', 'Libertador', 'Altagracia'),
('DC', 'Libertador', 'Catedral'),
('DC', 'Libertador', 'El Recreo'),
('MI', 'Chacao', 'Chacao'),
('MI', 'Sucre', 'Petare'),
('FA', 'Miranda', 'Santa Ana'),
('ME', 'Libertador', 'Milla'),
('BO', 'Caroní', 'Universidad'),
('SU', 'Bermúdez', 'Santa Catalina');

INSERT INTO CATEGORIA_HITO (cod_cat, nombre_cat, descripcion) VALUES
('HIST', 'Histórico y Patrimonial', 'Monumentos, casas natales y sitios de memoria republicana.'),
('ARQ',  'Arquitectónico y Urbano', 'Edificaciones coloniales, catedrales y plazas emblemáticas.'),
('NAT',  'Natural y Ecológico', 'Parques nacionales, médanos, saltos de agua y teleféricos de montaña.'),
('CULT', 'Cultural y Museos', 'Museos de arte contemporáneo, teatros y centros culturales.'),
('GAST', 'Gastronómico y Tradicional', 'Mercados populares, haciendas cacaoteras y rutas culinarias.');

INSERT INTO HITO (id_hito, nombre, descripcion, latitud, longitud, elevacion, estado_op, es_libre_acceso, cod_estado, nombre_mun, nombre_par) VALUES
(1,  'Panteón Nacional de Venezuela', 'Santuario histórico donde reposan los restos del Libertador Simón Bolívar.', 10.511389, -66.912222, 920.00, 'Operativo', TRUE, 'DC', 'Libertador', 'Altagracia'),
(2,  'Casa Natal del Libertador', 'Casona colonial del siglo XVIII donde nació Simón Bolívar en 1783.', 10.505000, -66.914444, 905.00, 'Operativo', TRUE, 'DC', 'Libertador', 'Catedral'),
(3,  'Plaza Bolívar de Caracas', 'Centro fundacional de Caracas rodeado por la Catedral y la Casa Amarilla.', 10.506111, -66.914722, 904.00, 'Operativo', TRUE, 'DC', 'Libertador', 'Catedral'),
(4,  'Plaza Francia de Altamira', 'Ícono arquitectónico moderno con obelisco y espejo de agua en Chacao.', 10.496389, -66.849167, 890.00, 'Operativo', TRUE, 'MI', 'Chacao', 'Chacao'),
(5,  'Centro Cultural Chacao', 'Espacio escénico y galería urbana del municipio Chacao.', 10.492200, -66.854800, 882.00, 'Operativo', FALSE, 'MI', 'Chacao', 'Chacao'),
(6,  'Médanos de Coro — Duna Central', 'Paisaje desértico protegido con dunas móviles declaradas Parque Nacional.', 11.435000, -69.671000, 22.00, 'Operativo', TRUE, 'FA', 'Miranda', 'Santa Ana'),
(7,  'Catedral de Santa Ana de Coro', 'Templo colonial de 1583, Patrimonio Cultural de la Humanidad UNESCO.', 11.409167, -69.676389, 18.00, 'Restauracion', TRUE, 'FA', 'Miranda', 'Santa Ana'),
(8,  'Estación Barinitas — Teleférico Mukumbarí', 'Estación base del sistema teleférico más alto y largo del mundo.', 8.596111, -71.139444, 1577.00, 'Operativo', FALSE, 'ME', 'Libertador', 'Milla'),
(9,  'Parque La Llovizna', 'Reserva natural de islas y cascadas sobre el río Caroní.', 8.311944, -62.669722, 48.00, 'Operativo', TRUE, 'BO', 'Caroní', 'Universidad'),
(10, 'Hacienda Cacaotera San José', 'Finca tradicional de cultivo de cacao criollo y degustación en Carúpano.', 10.667222, -63.258333, 35.00, 'Operativo', FALSE, 'SU', 'Bermúdez', 'Santa Catalina'),
(11, 'Museo de Arte Colonial Quinta de Anauco', 'Casona del siglo XVIII en San Bernardino dedicada al arte colonial.', 10.514167, -66.898611, 955.00, 'Clausurado', FALSE, 'DC', 'Libertador', 'El Recreo');

SELECT setval(pg_get_serial_sequence('hito', 'id_hito'), 11, true);

INSERT INTO HITO_CLASIFICADO_CATEGORIA (id_hito, cod_cat) VALUES
(1, 'HIST'), (1, 'ARQ'),
(2, 'HIST'), (2, 'CULT'),
(3, 'HIST'), (3, 'ARQ'),
(4, 'ARQ'),
(5, 'CULT'),
(6, 'NAT'),
(7, 'HIST'), (7, 'ARQ'),
(8, 'NAT'),  (8, 'ARQ'),
(9, 'NAT'),
(10, 'GAST'), (10, 'CULT'),
(11, 'HIST'), (11, 'CULT');

INSERT INTO HITO_HORARIOS_VISITA (id_hito, dia_semana, hora_apertura, hora_cierre) VALUES
(1,  'Martes',    '09:00', '16:30'),
(1,  'Miercoles', '09:00', '16:30'),
(1,  'Sabado',    '09:30', '16:00'),
(2,  'Martes',    '09:00', '16:00'),
(2,  'Domingo',   '10:00', '15:00'),
(5,  'Viernes',   '10:00', '20:00'),
(8,  'Miercoles', '08:00', '16:00'),
(8,  'Sabado',    '08:00', '17:00'),
(9,  'Domingo',   '06:00', '17:30'),
(10, 'Sabado',    '09:00', '17:00');

INSERT INTO EVENTO_CULTURAL (nom_evento, fecha_inicio, fecha_fin, descripcion, id_hito) VALUES
('Recorrido Nocturno Iluminado del Casco Histórico', '2026-12-05', '2026-12-20', 'Visitas guiadas dramatizadas por el centro fundacional.', 2),
('Festival de Escultura en Arena Médanos', '2026-12-12', '2026-12-14', 'Exhibición artística comunitaria en las dunas de Coro.', 6),
('Concierto Sinfónico de Navidad en Chacao', '2026-12-18', '2026-12-19', 'Presentación orquestal abierta al público.', 5),
('Feria del Cacao Oriental y Chocolatería', '2027-01-10', '2027-01-12', 'Encuentro de productores artesanales del Estado Sucre.', 10);

INSERT INTO RECURSO_3D (cod_recurso, formato, peso_mb, url_recurso) VALUES
('3D-PANTEON-01', '.glb',  14.80, 'https://cdn.rutasvenezuela.ve/3d/panteon_fachada.glb'),
('3D-BOLIVAR-02', '.usdz', 18.45, 'https://cdn.rutasvenezuela.ve/3d/estatua_libertador.usdz'),
('3D-CASANAT-03', '.glb',  11.20, 'https://cdn.rutasvenezuela.ve/3d/casa_natal_patio.glb'),
('3D-ALTAMIR-04', '.glb',   9.50, 'https://cdn.rutasvenezuela.ve/3d/obelisco_altamira.glb'),
('3D-MUKUMBA-05', '.usdz', 21.10, 'https://cdn.rutasvenezuela.ve/3d/cabina_mukumbari.usdz'),
('3D-LLOVIZN-06', '.glb',  16.30, 'https://cdn.rutasvenezuela.ve/3d/salto_llovizna_hud.glb');

INSERT INTO PUNTO_ANCLAJE_RA (id_hito, num_anclaje, radio_act, altitud_suelo, escala_vis, azimut, inclinacion, rotacion, latitud_anc, longitud_anc, cod_recurso) VALUES
(1, 1, 20.00, 2.50, 1.25, 180.00,  5.00,  0.00, 10.511395, -66.912215, '3D-PANTEON-01'),
(1, 2, 12.00, 1.80, 1.00,  90.00,  0.00, 45.00, 10.511380, -66.912230, '3D-BOLIVAR-02'),
(2, 1, 15.00, 1.60, 1.10, 270.00, -2.50, 15.00, 10.505005, -66.914440, '3D-CASANAT-03'),
(4, 1, 25.00, 3.00, 1.50,  45.00, 10.00,  0.00, 10.496390, -66.849170, '3D-ALTAMIR-04'),
(8, 1, 18.00, 2.20, 1.00, 120.00,  8.00, 30.00,  8.596115, -71.139440, '3D-MUKUMBA-05'),
(9, 1, 30.00, 2.00, 1.40, 210.00, -5.00,  0.00,  8.311950, -62.669720, '3D-LLOVIZN-06');

-- ============================================================================
-- BLOQUE 2: MÓDULO B — RED VIAL, PARADAS Y RUTAS 7A (Gabriel)
-- ============================================================================

INSERT INTO VIA (id_via, nombre_via, tipo_condicion, tipo_infraestructura, velocidad_max_kmh) VALUES
(1, 'Avenida Panteón',                  'Optima',      'avenida',          60),
(2, 'Bulevar Panteón (Peatonal)',       'Optima',      'bulevar',          15),
(3, 'Avenida Universidad',              'Regular',     'avenida',          50),
(4, 'Avenida Francisco de Miranda',     'Optima',      'avenida',          60),
(5, 'Sendero Parque del Este',          'Optima',      'sendero_peatonal', 10),
(6, 'Avenida Los Médanos',              'Optima',      'avenida',          70),
(7, 'Paseo La Feria — Milla',           'Optima',      'calle',            30),
(8, 'Avenida Leopoldo Sucre Figarella', 'Deteriorada', 'avenida',          60),
(9, 'Ciclovía de Chacao',               'Optima',      'ciclovia',         25);

SELECT setval(pg_get_serial_sequence('via', 'id_via'), 9, true);

INSERT INTO VIA_CONECTA_VIA (id_via_origen, id_via_destino) VALUES
(1, 2), (2, 1), (2, 3), (3, 2), (4, 5), (5, 4), (4, 9), (9, 4);

INSERT INTO VIA_MODOS_PERMITIDOS (id_via, modo_transporte) VALUES
(1, 'peatonal'), (1, 'bus'), (1, 'automovil'),
(2, 'peatonal'), (2, 'bicicleta'),
(3, 'peatonal'), (3, 'bus'), (3, 'metrobus'),
(4, 'peatonal'), (4, 'bus'), (4, 'metrobus'), (4, 'automovil'),
(5, 'peatonal'),
(6, 'automovil'), (6, 'bus'),
(7, 'peatonal'), (7, 'automovil'),
(8, 'automovil'), (8, 'bus'),
(9, 'bicicleta'), (9, 'peatonal');

INSERT INTO PARADA_TRANSPORTE (cod_terminal, nombre_parada, modalidad, estado_operativo, tarifa_bs, equipamiento, accesibilidad, latitud_parada, longitud_parada, elevacion_parada, id_via) VALUES
('MET-CAPITOLIO', 'Estación Metro Capitolio',     'Metro',     'Activa',           10.00, 'Techado, Iluminación, Ascensor PMR, Torniquete', TRUE,  10.506500, -66.916100,  902.00, 3),
('MB-PANTEON',    'Parada Metrobús Panteón',      'Bus',       'Activa',           10.00, 'Marquesina, Iluminación, Rampa PMR',             TRUE,  10.510900, -66.912500,  918.00, 1),
('MET-ALTAMIRA',  'Estación Metro Altamira',      'Metro',     'Activa',           10.00, 'Techado, Ascensor PMR, Seguridad',               TRUE,  10.496100, -66.849500,  888.00, 4),
('MET-CHACAO',    'Estación Metro Chacao',        'Metro',     'Activa',           10.00, 'Techado, Iluminación, Torniquete',               FALSE, 10.491800, -66.854200,  880.00, 4),
('BUS-MEDANOS',   'Parador Turístico Médanos',    'Bus',       'Activa',           15.00, 'Techado, Taquilla, Estacionamiento',             TRUE,  11.434200, -69.671400,   21.00, 6),
('TEL-BARINITAS', 'Terminal Teleférico Mukumbarí','Cabletren', 'Activa',           40.00, 'Techado, Rampa PMR, Ascensor, Taquilla',         TRUE,   8.596000, -71.139500, 1577.00, 7),
('BUS-LLOVIZNA',  'Parada Parque La Llovizna',    'Bus',       'En mantenimiento', 12.00, 'Marquesina parcial, Estacionamiento',            FALSE,  8.312500, -62.670100,   49.00, 8);

INSERT INTO HITO_PARADA_INMEDIATA (id_hito, cod_terminal, distancia_metros) VALUES
(1, 'MB-PANTEON',    65.00),
(2, 'MET-CAPITOLIO', 220.00),
(3, 'MET-CAPITOLIO', 160.00),
(4, 'MET-ALTAMIRA',  55.00),
(5, 'MET-CHACAO',    80.00),
(6, 'BUS-MEDANOS',   110.00),
(8, 'TEL-BARINITAS', 25.00);

INSERT INTO RUTA (id_ruta, nombre_ruta, descripcion, dificultad, duracion_est_min, distancia_total_km, costo_est, tipo_ruta, cod_estado_inicio, nombre_mun_inicio) VALUES
(1, 'Circuito Libertador Accesible',   'Recorrido patrimonial sin barreras arquitectónicas desde el Panteón hasta Capitolio.', 'Accesible', 120, 2.40, 20.00, 'Fija',     'DC', 'Libertador'),
(2, 'Chacao Moderno y Cultural',       'Itinerario autoguiado entre la Plaza Francia y el Centro Cultural Chacao.',            'Baja',       90, 1.80, 15.00, 'Dinamica', 'MI', 'Chacao'),
(3, 'Ruta de las Dunas de Coro',       'Recorrido ecológico por el Parque Nacional Médanos de Coro.',                         'Media',     150, 4.20, 30.00, 'Fija',     'FA', 'Miranda'),
(4, 'Ascenso Patrimonial Mukumbarí',   'Ruta dinámica de altura desde la Estación Barinitas con vistas 3D.',                  'Accesible', 110, 1.50, 40.00, 'Dinamica', 'ME', 'Libertador');

SELECT setval(pg_get_serial_sequence('ruta', 'id_ruta'), 4, true);

INSERT INTO RUTA_FIJA (id_ruta, horario_salida, guia_curador, cupo_maximo) VALUES
(1, '09:00', 'Lic. Carlos Mendoza (RTN-00412)', 20),
(3, '16:30', 'Baquiana Rosa Guanipa (RTN-01890)', 15);

INSERT INTO RUTA_DINAMICA (id_ruta, preferencia_transporte, ritmo_caminata) VALUES
(2, 'Metro',    'Normal'),
(4, 'Peatonal', 'Pausado');

INSERT INTO SECUENCIA_RUTA (id_ruta, num_secuencia, desnivel_acum, tiempo_escala, id_hito, cod_terminal) VALUES
-- Ruta 1 (Fija Accesible — DC/Libertador)
(1, 1,  0.00, 30, 1, NULL),
(1, 2, -2.00, 10, NULL, 'MB-PANTEON'),
(1, 3,-15.00, 40, 2, NULL),
(1, 4, -3.00, 10, NULL, 'MET-CAPITOLIO'),
-- Ruta 2 (Dinámica — MI/Chacao)
(2, 1,  0.00, 25, 4, NULL),
(2, 2, -2.00, 10, NULL, 'MET-ALTAMIRA'),
(2, 3, -6.00, 45, 5, NULL),
-- Ruta 3 (Fija — FA/Miranda)
(3, 1,  0.00, 90, 6, NULL),
(3, 2, -1.00, 15, NULL, 'BUS-MEDANOS'),
-- Ruta 4 (Dinámica Accesible — ME/Libertador)
(4, 1,  0.00, 40, 8, NULL),
(4, 2,  0.00, 20, NULL, 'TEL-BARINITAS');

-- ============================================================================
-- BLOQUE 3: MÓDULO C — ACTORES 7A, CREDENCIALES Y SERVICIOS (Javier Bonilla)
-- ============================================================================

INSERT INTO USUARIO (id_usuario, email, telefono, fecha_registro, tipo_usuario) VALUES
(1,  'valeria.rojas@ucab.edu.ve',     '+58-414-2201100', '2026-10-10', 'Visitante'),
(2,  'mateo.silva@correo.ve',         '+58-412-8803344', '2026-10-12', 'Visitante'),
(3,  'andrea.molina@viajeros.ve',     '+58-424-3305511', '2026-10-18', 'Visitante'),
(4,  'carlos.mendoza@guiasve.org',    '+58-424-1156677', '2026-10-05', 'Guia'),
(5,  'rosa.guanipa@corotours.ve',     '+58-416-7709988', '2026-10-06', 'Guia'),
(6,  'miguel.andrade@sierranevada.ve','+58-414-7412233', '2026-10-07', 'Guia'),
(7,  'contacto@cacaodelcentro.ve',    '+58-212-5614422', '2026-10-08', 'Comercio'),
(8,  'posada@medanosdorados.ve',      '+58-268-2513300', '2026-10-09', 'Comercio'),
(9,  'artesania@chacaocreativo.ve',   '+58-212-2639900', '2026-10-11', 'Comercio'),
(10, 'enlace.patrimonio@ipc.gob.ve',  '+58-212-4821000', '2026-10-01', 'Institucion'),
(11, 'operaciones@inparques.gob.ve',  '+58-212-2732800', '2026-10-02', 'Institucion');

SELECT setval(pg_get_serial_sequence('usuario', 'id_usuario'), 11, true);

INSERT INTO VISITANTE (id_usuario, cedula_pasaporte, nombre_completo, pais_origen, idioma_principal, grupo_sanguineo, accesibilidad_motriz) VALUES
(1, 'V-29451022', 'Valeria Valentina Rojas Pérez', 'Venezuela', 'Español', 'O+', 'Ninguna'),
(2, 'P-ES883920', 'Mateo Silva Navarro',           'España',    'Español', 'A+', 'Silla de ruedas'),
(3, 'V-27890123', 'Andrea Carolina Molina Díaz',   'Venezuela', 'Español', 'B+', 'Ninguna');

INSERT INTO GUIA (id_usuario, nro_rtn, codigo_licencia, anos_experiencia, tarifa_horaria_bs, zona_asignada) VALUES
(4, 'RTN-00412', 'MPPTT-GUIA-8821',  8, 450.00, 'Casco Histórico de Caracas y Chacao'),
(5, 'RTN-01890', 'MPPTT-GUIA-9104',  5, 380.00, 'Coro y Parque Nacional Médanos'),
(6, 'RTN-02215', 'MPPTT-GUIA-9450', 11, 520.00, 'Mérida y Sistema Teleférico Mukumbarí');

INSERT INTO COMERCIO_ALIADO (id_usuario, rif_comercio, razon_social, categoria_comercial, aforo_maximo, permiso_sanitario, horario_operativo, cuenta_bancaria) VALUES
(7, 'J-40912834-1', 'Chocolatería Artesanal Cacao del Centro C.A.', 'Gastronomia', 45, 'MSDS-CCS-2026-441', 'Mar-Dom 08:30-19:00', '01020111220000123456'),
(8, 'J-31554902-7', 'Posada y Operadora Médanos Dorados S.R.L.',    'Hospedaje',   60, 'MSDS-FAL-2026-119', 'Lun-Dom 07:00-22:00', '01340222110000654321'),
(9, 'J-50112233-4', 'Taller y Galería Chacao Creativo C.A.',        'Artesania',   30, 'MSDS-MIR-2026-308', 'Mie-Dom 10:00-18:00', '01050333440000998877');

INSERT INTO INSTITUCION (id_usuario, rif_institucional, denominacion_ente, nivel_territorial, funcionario_enlace, cargo_funcionario, gaceta_decreto) VALUES
(10, 'G-20004512-9', 'Instituto del Patrimonio Cultural (IPC)',   'Nacional', 'Dra. Elena Márquez', 'Directora de Conservación', 'G.O. N° 35.299'),
(11, 'G-20001890-4', 'Instituto Nacional de Parques (INPARQUES)', 'Nacional', 'Ing. Luis Delgado',  'Coordinador Regional',      'G.O. N° 2.290');

INSERT INTO CREDENCIAL_ACCESO (id_usuario, token_hash_sha256, fecha_emision, fecha_expiracion, estado_credencial) VALUES
(1, 'a3f5c8e910b2d476c1f09a8e7d6c5b4a3f2e1d0c9b8a7f6e5d4c3b2a1f0e9d8c', '2026-10-01 08:00:00', '2026-10-31 23:59:59', 'Revocada'),
(1, 'd9e8f7a654b3c210e9f8d7c6b5a4938271605f4e3d2c1b0a9f8e7d6c5b4a3f2e', '2026-11-01 08:00:00', '2027-03-31 23:59:59', 'Activa'),
(2, 'b4e6d9f021c3e587d2a10b9f8e7d6c5b4a3f2e1d0c9b8a7f6e5d4c3b2a1f0e9d', '2026-11-05 09:30:00', '2027-03-31 23:59:59', 'Activa'),
(3, 'e1f2a3b456c7d890e1f2a3b456c7d890e1f2a3b456c7d890e1f2a3b456c7d890', '2026-11-10 11:00:00', '2027-04-30 23:59:59', 'Activa'),
(4, 'c5f7e0a132d4f698e3b21c0a9f8e7d6c5b4a3f2e1d0c9b8a7f6e5d4c3b2a1f0e', '2026-10-15 10:00:00', '2026-11-15 10:00:00', 'Vencida');

INSERT INTO SERVICIO_COMERCIAL (id_usuario_comercio, nombre_servicio, descripcion, precio_referencial_bs, descuento_pct_con_pase) VALUES
(7, 'Degustación de Cacao Criollo de Chuao',    'Cata guiada de 4 tabletas artesanales y bebida caliente.', 320.00, 15.00),
(7, 'Almuerzo Ejecutivo Mantuanos',             'Pabellón criollo gourmet con bebida natural.',             550.00, 10.00),
(8, 'Hidratación y Alquiler de Tablas Sandboard','Kit de protección solar, agua fría y tabla para dunas.',  400.00, 20.00),
(9, 'Taller Exprés de Cerámica Venezolana',     'Sesión de 45 minutos con recuerdo artesanal incluido.',    480.00, 12.50);

-- ============================================================================
-- BLOQUE 4: MÓDULO D — EXPERIENCIAS, INCIDENCIAS, PRÓRROGAS Y RESEÑAS (Marian)
-- ============================================================================

INSERT INTO EXPERIENCIA_PROMOCIONAL (titulo_exp, descripcion, codigo_promocional, precio_consolidado_bs, porcentaje_descuento, cupo_maximo, fecha_activacion, fecha_vencimiento, id_usuario_comercio, id_ruta) VALUES
('Experiencia Libertador + Cacao', 'Recorrido accesible guiado por el Casco Histórico con cata de cacao incluida.', 'EXP-CCS-01', 680.00, 20.00, 20, '2026-11-15', '2027-02-28', 7, 1),
('Aventura Dorada en los Médanos', 'Caminata al atardecer con sandboard e hidratación incluida.',                   'EXP-FAL-01', 720.00, 15.00, 15, '2026-11-20', '2027-03-15', 8, 3),
('Chacao Arte y Cerámica',         'Ruta cultural con taller artesanal incluido en Chacao.',                      'EXP-MIR-01', 590.00, 10.00, 12, '2026-12-01', '2027-03-30', 9, 2);

INSERT INTO INCIDENCIA (num_reporte, fecha_deteccion, hora_deteccion, fecha_est_resolucion, narrativa, estado_incidencia, nivel_severidad, id_usuario_reportante, id_via, id_hito) VALUES
('INC-2026-001', '2026-11-18', '10:15:00', '2026-12-10', 'Bache profundo y drenaje obstruido en canal derecho de Av. Leopoldo Sucre Figarella.', 'Reportada',       'Alta',  1, 8, NULL),
('INC-2026-002', '2026-11-10', '08:30:00', '2026-12-05', 'Andamiaje preventivo por restauración de fachada norte de la Catedral de Coro.',       'En Reparacion',   'Media', 10, NULL, 7),
('INC-2026-003', '2026-11-20', '14:40:00', '2026-12-08', 'Falla temporal de luminarias en tramo norte de Avenida Universidad.',                    'En Verificacion', 'Baja',  10, 3, NULL),
('INC-2026-004', '2026-11-02', '09:00:00', '2026-11-12', 'Cierre preventivo por mantenimiento eléctrico en Quinta de Anauco.',                   'Cerrada',         'Media', 10, NULL, 11);

-- Prórrogas encadenadas (1 y 2) sobre INC-2026-002 y prórroga 1 sobre INC-2026-003
INSERT INTO PRORROGA (num_reporte, num_prorroga, nueva_fecha_resol, justificacion, fecha_solicitud) VALUES
('INC-2026-002', 1, '2026-12-18', 'Extensión requerida por lluvias estacionales que retrasaron el fraguado de cal artesanal.', '2026-11-28'),
('INC-2026-002', 2, '2027-01-05', 'Segundo ajuste técnico para curado estructural del campanario sur.',                        '2026-12-12'),
('INC-2026-003', 1, '2026-12-22', 'Espera de reposición de transformadores de alumbrado público municipal.',                   '2026-12-01');

INSERT INTO EVALUACION (calificacion, seguridad_percibida, fecha_emision, opinion, marca_verificada, id_usuario_visitante, id_ruta, id_hito) VALUES
(5, 5, '2026-11-22', 'Excelente trazado accesible, rampas operativas y narración histórica de primera.', TRUE,  2, 1, NULL),
(5, 4, '2026-11-23', 'El visor de realidad aumentada frente al Panteón proyectó el modelo sin retrasos.', TRUE,  1, NULL, 1),
(4, 4, '2026-11-25', 'Muy buen recorrido cultural en Chacao; recomendable ir después de las 4 PM.',      TRUE,  1, 2, NULL),
(5, 5, '2026-11-26', 'La experiencia en los Médanos superó las expectativas, guianza impecable.',         TRUE,  3, 3, NULL),
(4, 5, '2026-11-27', 'Ascenso muy cómodo y seguro desde la estación Barinitas.',                        TRUE,  2, NULL, 8),
(3, 4, '2026-11-28', 'Comentario general previo a validar ticket en taquilla.',                           FALSE, 3, NULL, 4);

COMMIT;
