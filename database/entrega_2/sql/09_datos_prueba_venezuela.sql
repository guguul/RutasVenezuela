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
-- Todas las cuentas de prueba usan la contraseña 'RutasVzla#2026' y se guardan
-- como hash bcrypt (pgcrypto). Los ids 1..11 se mantienen porque el Módulo D
-- los referencia (incidencias, experiencias y evaluaciones).

INSERT INTO USUARIO (id_usuario, email, clave_hash, fecha_registro, estado_cuenta, tipo_usuario) VALUES
(1,  'valeria.rojas@ucab.edu.ve',          crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-10-10', 'Activa',     'Visitante'),
(2,  'mateo.silva@correo.es',              crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-10-12', 'Activa',     'Visitante'),
(3,  'andrea.molina@viajeros.ve',          crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-10-18', 'Activa',     'Visitante'),
(4,  'carlos.mendoza@guiasve.org',         crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-10-05', 'Activa',     'Guia'),
(5,  'rosa.guanipa@corotours.ve',          crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-10-06', 'Activa',     'Guia'),
(6,  'miguel.andrade@sierranevada.ve',     crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-10-07', 'Activa',     'Guia'),
(7,  'contacto@cacaodelcentro.ve',         crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-10-08', 'Activa',     'Comercio'),
(8,  'posada@medanosdorados.ve',           crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-10-09', 'Activa',     'Comercio'),
(9,  'artesania@chacaocreativo.ve',        crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-10-11', 'Activa',     'Comercio'),
(10, 'enlace.patrimonio@ipc.gob.ve',       crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-10-01', 'Activa',     'Institucion'),
(11, 'operaciones@inparques.gob.ve',       crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-10-02', 'Activa',     'Institucion'),
(12, 'luca.bianchi@posta.it',              crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-10-20', 'Activa',     'Visitante'),
(13, 'sophie.martin@mail.fr',              crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-10-22', 'Activa',     'Visitante'),
(14, 'jose.perez@gmail.com',               crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-10-25', 'Activa',     'Visitante'),
(15, 'hannah.muller@web.de',               crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-11-02', 'Activa',     'Visitante'),
(16, 'ana.gonzalez@hotmail.com',           crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-11-04', 'Suspendida', 'Visitante'),
(17, 'pedro.lander@baquianos.ve',          crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-10-03', 'Activa',     'Guia'),
(18, 'elena.marcano@andes.ve',             crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-10-04', 'Activa',     'Guia'),
(19, 'jesus.blanco@canaima.ve',            crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-10-14', 'Activa',     'Guia'),
(20, 'hola@techodelaballena.ve',           crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-10-15', 'Activa',     'Comercio'),
(21, 'rentas@bicisavila.ve',               crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-10-16', 'Activa',     'Comercio'),
(22, 'servicios@sanitariosmukumbari.ve',   crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-10-17', 'Activa',     'Comercio'),
(23, 'turismo@alcaldiacoro.gob.ve',        crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-10-19', 'Activa',     'Institucion'),
(24, 'cultura@cormetur.gob.ve',            crypt('RutasVzla#2026', gen_salt('bf', 8)), '2026-10-21', 'Activa',     'Institucion');

SELECT setval(pg_get_serial_sequence('usuario', 'id_usuario'), 24, true);

INSERT INTO VISITANTE (id_usuario, tipo_doc, num_doc, nombres, apellidos, pais_origen, idioma_nativo, telefono_emergencia, grupo_sanguineo, necesidad_accesibilidad) VALUES
(1,  'Cedula',    '29451022',  'Valeria Valentina', 'Rojas Pérez',      'Venezuela', 'Español',  '+58 414 2201100',  'O+',  'Ninguna'),
(2,  'Pasaporte', 'XDB883920', 'Mateo',             'Silva Navarro',    'España',    'Español',  '+34 612 883 920',  'A+',  'Silla de ruedas'),
(3,  'Cedula',    '27890123',  'Andrea Carolina',   'Molina Díaz',      'Venezuela', 'Español',  '+58 424 3305511',  'B+',  'Ninguna'),
(12, 'Pasaporte', 'YA4471820', 'Luca',              'Bianchi',          'Italia',    'Italiano', '+39 333 4471820',  'A-',  'Ninguna'),
(13, 'Pasaporte', '21FR77310', 'Sophie',            'Martin',           'Francia',   'Francés',  '+33 6 12 77 31 05','AB+', 'Ninguna'),
(14, 'Cedula',    '18492014',  'José Gregorio',     'Pérez Rangel',     'Venezuela', 'Español',  '+58 412 5550198',  'O-',  'Baja visión'),
(15, 'Pasaporte', 'C4F8H2K91', 'Hannah',            'Müller',           'Alemania',  'Alemán',   '+49 151 23456789', 'B-',  'Ninguna'),
(16, 'Cedula',    '24567890',  'Ana Isabel',        'González Briceño', 'Venezuela', 'Español',  '+58 416 7012345',  'A+',  'Movilidad reducida');

INSERT INTO GUIA (id_usuario, nombre_completo, nro_rtn, cod_licencia, acreditacion_oficial, anos_trayectoria, tarifa_horaria, zona_asignada) VALUES
(4,  'Carlos Mendoza',      'RTN-00412', 'MPPTT-GUIA-8821', 'INATUR — Guía Nacional Certificado',     8,  60.00, 'Casco Histórico de Caracas y Chacao'),
(5,  'Rosa Guanipa',        'RTN-01890', 'MPPTT-GUIA-9104', 'INATUR — Guía Regional de Falcón',       5,  55.00, 'Coro y Parque Nacional Médanos de Coro'),
(6,  'Miguel Andrade',      'RTN-02215', 'MPPTT-GUIA-9450', 'INPARQUES — Baquiano Certificado',      11,  70.00, 'Mérida y Sistema Teleférico Mukumbarí'),
(17, 'Pedro Lander',        'RTN-48912', 'MPPTT-GUIA-4891', 'INATUR — Licencia Vigente 2026',        12,  60.00, 'Distrito Capital: Casco Histórico y El Ávila'),
(18, 'Elena Marcano Silva', 'RTN-31055', 'MPPTT-GUIA-3105', 'INPARQUES — Baquiano Certificado',       8,  75.00, 'Parque Nacional Sierra Nevada (Mérida)'),
(19, 'Jesús Blanco',        'RTN-27740', 'MPPTT-GUIA-2774', 'INPARQUES — Guía de Parque Nacional',   15,  90.00, 'Canaima y Gran Sabana (Bolívar)');

INSERT INTO GUIA_IDIOMA (id_usuario, idioma) VALUES
(4, 'Español'), (4, 'Inglés'),
(5, 'Español'), (5, 'Inglés'),
(6, 'Español'), (6, 'Inglés'), (6, 'Alemán'),
(17, 'Español'), (17, 'Inglés'),
(18, 'Español'), (18, 'Francés'), (18, 'Alemán'),
(19, 'Español'), (19, 'Inglés'), (19, 'Pemón');

INSERT INTO GUIA_ESPECIALIDAD (id_usuario, especialidad) VALUES
(4, 'Historia republicana'), (4, 'Arquitectura colonial'),
(5, 'Patrimonio mundial UNESCO'), (5, 'Ecoturismo de dunas'),
(6, 'Alta montaña'), (6, 'Primeros auxilios WFR'),
(17, 'Alta montaña'), (17, 'Casco histórico'), (17, 'Primeros auxilios WFR'),
(18, 'Ecoturismo andino'), (18, 'Observación de aves'),
(19, 'Expediciones a tepuyes'), (19, 'Fotografía de naturaleza');

-- Cada comercio queda en la parroquia de alguno de los hitos de las rutas
-- (SE_LOCALIZA_EN), para que la consulta CC-09 encuentre sus servicios.
INSERT INTO COMERCIO_ALIADO (id_usuario, rif_comercio, razon_social, categoria_comercial, aforo_max, num_permiso_sanitario, hora_apertura, hora_cierre, cuenta_bancaria, cod_estado, nombre_mun, nombre_par) VALUES
(7,  'J-40912834-1', 'Chocolatería Artesanal Cacao del Centro C.A.', 'Gastronomia',         45, 'MSDS-CCS-2026-441', '08:30', '19:00', '01020111220000123456', 'DC', 'Libertador', 'Catedral'),
(8,  'J-31554902-7', 'Posada y Operadora Médanos Dorados S.R.L.',    'Hospedaje',           60, 'MSDS-FAL-2026-119', '07:00', '22:00', '01340222110000654321', 'FA', 'Miranda',    'Santa Ana'),
(9,  'J-50112233-4', 'Taller y Galería Chacao Creativo C.A.',        'Artesania',           30, 'MSDS-MIR-2026-308', '10:00', '18:00', '01050333440000998877', 'MI', 'Chacao',     'Chacao'),
(20, 'J-40819283-1', 'Café El Techo de la Ballena C.A.',             'Gastronomia',         45, 'MSDS-CCS-2025-089', '08:00', '20:00', '01910044550000112233', 'DC', 'Libertador', 'Altagracia'),
(21, 'J-41255678-3', 'Bicis Ávila Alquiler de Equipos C.A.',         'Alquiler de equipos', 25, 'MSDS-CCS-2026-512', '07:00', '18:00', NULL,                   'MI', 'Chacao',     'Chacao'),
(22, 'J-42001234-5', 'Servicios Sanitarios Mukumbarí C.A.',          'Sanitario',           80, 'MSDS-MER-2026-077', '06:00', '21:00', '01020555660000445566', 'ME', 'Libertador', 'Milla');

INSERT INTO INSTITUCION (id_usuario, rif_institucion, denominacion_oficial, nivel_competencia, funcionario_enlace, decreto_adscripcion) VALUES
(10, 'G-20004512-9', 'Instituto del Patrimonio Cultural (IPC)',              'Nacional',  'Arq. Carlos Briceño',   'G.O. N° 35.299 — Ley de Protección del Patrimonio Cultural'),
(11, 'G-20001890-4', 'Instituto Nacional de Parques (INPARQUES)',            'Nacional',  'Ing. Luis Delgado',     'G.O. N° 2.290 — Ley del Instituto Nacional de Parques'),
(23, 'G-20005678-1', 'Dirección de Turismo de la Alcaldía de Miranda (Coro)', 'Municipal', 'Lcda. Mariela Colina',  'Decreto Municipal N° 112-2025'),
(24, 'G-20009876-0', 'Corporación Merideña de Turismo (CORMETUR)',           'Estadal',   'Lic. Andrés Peña',      'Decreto Estadal N° 045-2024');


-- Cuentas personales de PostgreSQL (creadas en 08) y el actor que representa
-- cada una, para la seguridad por filas (fn_actor_actual).
INSERT INTO CUENTA_ACTOR (nombre_cuenta, id_usuario) VALUES
('usr_visitante_portal', 1),
('usr_guia_carlos',      4),
('usr_comercio_cacao',   7),
('usr_ipc_patrimonio',  10);

-- Servicios (entidad SERVICIO): cada uno lo ofrece un único comercio (OFRECE).
INSERT INTO SERVICIO_COMERCIAL (codigo_servicio, id_usuario_comercio, nombre_servicio, tipologia_servicio, descripcion_servicio, precio_referencial_bs, descuento_pct_con_pase) VALUES
('SRV-0001', 7,  'Degustación de Cacao Criollo de Chuao',         'Gastronomia',             'Cata guiada de 4 tabletas artesanales y bebida caliente.',        320.00, 15.00),
('SRV-0002', 7,  'Almuerzo Ejecutivo Mantuanos',                   'Gastronomia',             'Pabellón criollo gourmet con bebida natural.',                    550.00, 10.00),
('SRV-0003', 7,  'Taller de Bombones con Cacao Venezolano',        'Gastronomia',             'Elaboración de 6 bombones rellenos con frutas locales.',          380.00, 10.00),
('SRV-0004', 8,  'Hidratación y Alquiler de Tablas Sandboard',     'Alquiler de equipos',     'Kit de protección solar, agua fría y tabla para dunas.',          400.00, 20.00),
('SRV-0005', 8,  'Habitación Doble con Desayuno',                  'Hospedaje',               'Noche en habitación climatizada a 10 minutos de los médanos.',   1450.00, 10.00),
('SRV-0006', 8,  'Traslado 4x4 a los Médanos de Coro',             'Transporte especializado', 'Ida y vuelta desde la posada en vehículo rústico con chofer.',    600.00, 15.00),
('SRV-0007', 9,  'Taller Exprés de Cerámica Venezolana',           'Artesania',               'Sesión de 45 minutos con recuerdo artesanal incluido.',           480.00, 12.50),
('SRV-0008', 9,  'Demostración de Tejido de Chinchorro Wayuu',     'Artesania',               'Una tejedora invitada explica la técnica y el visitante practica.', 350.00, 10.00),
('SRV-0009', 20, 'Café de Altura y Golfeado',                      'Gastronomia',             'Café de Caripe recién colado con golfeado caraqueño.',            180.00, 10.00),
('SRV-0010', 20, 'Desayuno Criollo Caraqueño',                     'Gastronomia',             'Arepas, perico, queso de mano y jugo natural.',                   290.00,  5.00),
('SRV-0011', 21, 'Alquiler de Bicicleta de Montaña (4 h)',         'Alquiler de equipos',     'Bicicleta con casco, candado y kit de reparación.',               250.00, 15.00),
('SRV-0012', 21, 'Alquiler de Bastones y Casco de Senderismo',     'Alquiler de equipos',     'Par de bastones telescópicos y casco por jornada.',                90.00, 10.00),
('SRV-0013', 21, 'Traslado en Rústico a Sabas Nieves',             'Transporte especializado', 'Subida grupal hasta la entrada del sendero en El Ávila.',         300.00, 10.00),
('SRV-0014', 22, 'Baño con Ducha Caliente en Estación Barinitas',  'Sanitario',               'Uso de baño y ducha con toalla en la estación base.',              60.00,  0.00),
('SRV-0015', 22, 'Baño Accesible PMR en Estación Loma Redonda',    'Sanitario',               'Baño adaptado para personas con movilidad reducida.',              40.00,  0.00),
('SRV-0016', 22, 'Puesto de Hidratación y Primeros Auxilios',      'Sanitario',               'Agua, sales de rehidratación y atención básica por la altura.',   120.00, 10.00);

SELECT setval('seq_codigo_servicio', 16, true);

-- Credenciales de acceso (pases digitales). Cada pase reserva un hito de pago
-- o un servicio y lo valida un guía o un comercio; si es un servicio, lo valida
-- el comercio que lo ofrece. Los visitantes 1, 2 y 3 tienen pases porque el
-- Módulo D (RL-D05) solo certifica reseñas de quien tiene credencial.
-- monto_abonado de un servicio = precio con el descuento por pase.
INSERT INTO CREDENCIAL_ACCESO (codigo_verificacion, id_usuario, fecha_emision, fecha_hora_visita, monto_abonado, nro_beneficiarios, estado_credencial, fecha_hora_canje, id_hito, codigo_servicio, id_usuario_comercio, id_usuario_guia) VALUES
('RV-3F9A1C07', 1,  '2026-11-04 19:20:00', '2026-11-11 09:00:00', 1200.00, 2, 'Canjeada',  '2026-11-11 09:05:00', 8,    NULL,       NULL, 6),
('RV-8B2D4E19', 2,  '2026-11-09 10:00:00', '2026-11-14 15:00:00',  510.00, 1, 'Canjeada',  '2026-11-14 15:10:00', NULL, 'SRV-0006', 8,    NULL),
('RV-C47E0A52', 3,  '2026-11-15 08:45:00', '2026-11-20 18:00:00',  150.00, 1, 'Canjeada',  '2026-11-20 17:55:00', 5,    NULL,       NULL, 4),
('RV-1D6F8B33', 1,  '2026-11-18 21:10:00', '2026-11-22 11:00:00',  272.00, 1, 'Vencida',   NULL,                  NULL, 'SRV-0001', 7,    NULL),
('RV-5E0C2D88', 12, '2026-11-20 12:00:00', '2026-11-28 10:00:00',  400.00, 2, 'Cancelada', NULL,                  10,   NULL,       7,    NULL),
('RV-9A7B3E41', 13, '2026-11-26 17:30:00', '2026-11-29 08:00:00',  212.50, 1, 'Canjeada',  '2026-11-29 08:10:00', NULL, 'SRV-0011', 21,   NULL),
('RV-2C8E6F05', 14, '2026-11-24 09:15:00', '2026-11-25 10:00:00',   40.00, 1, 'Canjeada',  '2026-11-25 10:20:00', NULL, 'SRV-0015', 22,   NULL),
('RV-6D1A9F27', 2,  '2026-11-30 14:00:00', '2026-12-09 08:30:00', 1200.00, 2, 'Emitida',   NULL,                  8,    NULL,       NULL, 18),
('RV-4B5C7D90', 15, '2026-12-01 10:30:00', '2026-12-07 14:00:00', 1305.00, 2, 'Emitida',   NULL,                  NULL, 'SRV-0005', 8,    NULL),
('RV-E3F0B6A4', 3,  '2026-12-02 18:40:00', '2026-12-07 09:00:00',  162.00, 1, 'Emitida',   NULL,                  NULL, 'SRV-0009', 20,   NULL),
('RV-7C2E9D15', 12, '2026-12-03 11:25:00', '2026-12-11 19:00:00',  300.00, 2, 'Emitida',   NULL,                  5,    NULL,       9,    NULL),
('RV-0A9F4C63', 13, '2026-12-03 16:05:00', '2026-12-12 10:00:00',  200.00, 1, 'Emitida',   NULL,                  10,   NULL,       7,    NULL),
('RV-B8D2E7F1', 1,  '2026-12-04 07:50:00', '2026-12-13 07:30:00',  270.00, 1, 'Emitida',   NULL,                  NULL, 'SRV-0013', 21,   NULL),
('RV-D5A3C9E8', 14, '2026-12-04 20:15:00', '2026-12-06 12:30:00',  495.00, 1, 'Emitida',   NULL,                  NULL, 'SRV-0002', 7,    NULL);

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
