# DOCUMENTO MAESTRO DE CONTEXTO Y TRASPASO DE SESIÓN (HANDOVER)
## Proyecto Académico: Ecosistema Turístico, Patrimonial y Multimodal *RutasVenezuela*
### Asignatura: Sistemas de Bases de Datos (INFO-02012) — UCAB Semestre Sep 2026 - Ene/Feb 2027
### Estado del Proyecto: Entrega 1 — Consolidación Total (100% de la Rúbrica)

> **PROPÓSITO DE ESTE DOCUMENTO**:  
> Este documento contiene el 100% de la memoria técnica, decisiones de diseño conceptual/lógico, inventario de archivos, formalización matemática en LPO, esquema relacional de 30 tablas, prototipos de interfaz y directrices académicas de la Dra. Marlene Goncalves. Ha sido diseñado para ser leído por un nuevo asistente de IA en una nueva sesión de chat o por cualquier evaluador, garantizando continuidad perfecta sin pérdida de contexto.

---

## 1. FICHA TÉCNICA Y MARCO INSTITUCIONAL

* **Universidad**: Universidad Católica Andrés Bello (UCAB), Campus Montalbán, Caracas, Venezuela.
* **Facultad y Escuela**: Facultad de Ingeniería / Escuela de Ingeniería Informática.
* **Cátedra**: Sistemas de Bases de Datos (INFO-02012).
* **Profesora Titular**: Dra. Marlene Goncalves.
* **Estudiante Principal / Usuario**: Gabriel (Desarrollador y expositor de Módulos A y B).
* **Integrantes del Equipo y Reparto Modular ("Opción A: Consolidación Total")**:
  1. **Gabriel**: **Módulo A** (*Territorio, Hitos Patrimoniales, Categorías, Eventos y Realidad Aumentada 3D*) y **Módulo B** (*Especialización de Rutas, Secuencias e Itinerarios XOR, Paradas Multimodales y Red Vial Conexa*).
  2. **Javier Bonilla**: **Módulo C** (*Actores, Directorio, Guías/Baquianos, Comercios Aliados, Servicios, Acreditaciones y Taquillas*).
  3. **Marian Reverol**: **Módulo D** (*Visitantes/Turistas, Experiencias, Reservas, Incidencias en Ruta, Prórrogas Débiles y Evaluaciones/Reseñas de Calidad*).
* **Literatura y Metodología Base**:
  * *Sistemas de Bases de Datos*, Ramez Elmasri & Shamkant B. Navathe (6ta y 7ma Edición).
  * Guías canónicas de la cátedra: *TraduccionER.pdf*, *TraduccionEER.pdf*, *RestriccionesLPO.pdf*, *CualidadesDeUnEsquema.pdf*.
  * Notación de arcos relacionales: **Notación canónica de Navathe $(min, max)$**.
  * Algoritmo de traducción ERE a Relacional: **7 Pasos formales de Navathe** (con **Paso 7, Opción 7A** para especializaciones disyuntas totales).
  * Formato editorial: **Normas APA (7ma edición)**, tipografía Arial 11/14, escala de grises limpia, bordes de tabla completos, sin colores festivos.
* **Regla Académica Clave para la Entrega 1**:
  * **CERO CÓDIGO SQL/DDL**: En la Entrega 1 **NO** se debe incluir código SQL de creación de tablas o triggers (`CREATE TABLE`, `CREATE TRIGGER`, PL/pgSQL). Por instrucción directa del usuario y cronograma de la cátedra, la Entrega 1 abarca exclusivamente: Planificación, Modelo Conceptual ERE, Restricciones Explícitas en Lenguaje Natural y LPO, Modelo Relacional Formal (Diccionario de Datos con tipos de datos estándar) y Especificación de Mockups. El código SQL corresponde estrictamente a la Entrega 2.

---

## 2. INVENTARIO COMPLETO DE ARCHIVOS Y RUTAS EN DISCO

Directorio Raíz: `C:\Users\Personal\Documents\.UCAB\5to SEMESTRE\ProyectoBD\`  
Subdirectorio de Entregables: `C:\Users\Personal\Documents\.UCAB\5to SEMESTRE\ProyectoBD\Entrega 1\`

### A. Documentos de Texto y Entregables Consolidados (Word y PDF)
1. **`Entrega 1\Entrega_1_RutasVenezuela_Completo.docx`** (2.75 MB, 910 párrafos, 59 tablas):
   * **El documento final consolidado maestro** que cumple al 100% con la Rúbrica 1.
   * Ensamblado mediante `docxcompose` en el orden estricto exigido por la profesora:
     1. *Planificación Entrega 1*: Cronograma semestral, matriz RACI grupal (Gabriel, Javier, Marian) y desglose de HUs.
     2. *ERE Para Imprimir*: Diagramas conceptuales de alta resolución extraídos de PDF con carátulas, títulos y autorías formales por módulo y general.
     3. *Restricciones LPO*: 25 restricciones explícitas (RE-01 a RE-25) redactadas en fichas estandarizadas de 6 campos, con fórmulas matemáticas en LPO y texto plano (sin cajas de tabla azules).
     4. *Modelo Relacional*: Esquema formal de 30 tablas (Módulos A, B, C, D) traducidas bajo el algoritmo de 7 pasos de Navathe (Opción 7A), formalización de claves y diccionario de datos (0 código SQL).
     5. *Especificación Interfaces Mockups*: 11 fichas técnicas completas con capturas HD 1440x900, componentes de UI, mapeo entidad-relación y reglas de negocio aplicadas.
2. **`Entrega 1\Planificacion_Entrega_1.docx`**: Planificación grupal autónoma.
3. **`Entrega 1\ERE_Para_Imprimir_Documento.docx`**: Subdocumento con los 3 diagramas ERE separados por módulo y autor.
4. **`Entrega 1\Restricciones_LPO_Entrega_1.docx`**: Restricciones explícitas completas (RE-01 a RE-25).
5. **`Entrega 1\Modelo_Relacional_Entrega_1.docx`**: Esquema de 30 tablas y formalización LPO.
6. **`Entrega 1\Especificacion_Interfaces_Mockups_Entrega_1.docx`**: 11 fichas técnicas de mockups con imágenes HD.

### B. Diagramas ERE en XML y Draw.io (Corregidos y 100% Funcionales en Lucidchart y Draw.io)
Se solucionó el problema de desbordamiento de búfer de Lucidchart formateando el XML con indentación y saltos de línea estándar (árbol de elementos XML limpio):
1. **`Entrega 1\modelo_ere_modulo_ab.xml`** (52,765 bytes, 575 líneas): Módulos A y B (Gabriel) — Territorio, Hitos, RA, Rutas, Paradas y Red Vial.
2. **`Entrega 1\modelo_ere_modulo_c.xml`** (39,351 bytes, 410 líneas): Módulo C (Javier) — Actores, Directorio, Comercios, Acreditaciones y Taquillas.
3. **`Entrega 1\modelo_ere_modulo_d.xml`** (33,665 bytes, 347 líneas): Módulo D (Marian) — Experiencias, Incidencias, Prórrogas y Reseñas.
4. **`Entrega 1\modelo_ere_integrado_completo.xml`** (64,049 bytes, 677 líneas): Modelo ERE general integrado que unifica los 4 módulos.
5. **`Entrega 1\modelo_ere_rutas_venezuela.drawio`**: Archivo fuente nativo de Draw.io.

### C. Prototipo Interactivo de Mockups y Capturas de Alta Resolución
1. **`Entrega 1\mockups\rutas_venezuela_mockups.html`** (y réplica en `ProyectoBD\mockups\rutas_venezuela_mockups.html`):
   * Aplicación Web SPA interactiva con 11 vistas completas de alta fidelidad.
   * **Bugs solucionados al 100%**:
     * Error de sintaxis en línea 3352 corregido.
     * `window.handleImgError` declarado en el `<head>` antes de cualquier etiqueta `<img>`.
     * Inyección de imágenes vectoriales SVG como respaldo offline (Panteón, Coro, Mukumbarí, Virgen de la Paz, etc.) garantizando que jamás aparezcan recuadros rotos o en blanco.
     * Visor de Realidad Aumentada 3D (HUD) con paleta de alto contraste: Verde Neón (`#00FF66`), Cian (`#00E5FF`) y Blanco puro sobre fondo oscuro.
     * Eliminación de la línea roja en el CRUD-06 (sustituida por borde rosa suave `#FFD1DC` y fondo `#FFF5F7`).
     * Soporte de Deep Linking mediante Hash y URL Query Param (`?view=...` o `#view-id`).
2. **`Entrega 1\mockups\capturas\`**:
   * Contiene 11 capturas de pantalla a resolución 1440x900 capturadas con Google Chrome Headless:
     * `vista_01_crud01_explorador_hitos.png`
     * `vista_02_cc01_ficha_detalle_hito.png`
     * `vista_03_crud02_visor_ra_anclajes.png`
     * `vista_04_crud03_planificador_rutas.png`
     * `vista_05_crud04_infraestructura_vial.png`
     * `vista_06_rep01_rep04_analitica_movilidad.png`
     * `vista_07_crud05_directorio_actores.png`
     * `vista_08_crud06_acreditacion_registro.png`
     * `vista_09_rep05_monitoreo_comercios.png`
     * `vista_10_auth_portal_login.png`
     * `vista_11_mod_d_incidencias_evaluaciones.png`

### D. Material de Preparación para la Defensa Oral
* **`Guia_Defensa_Oral_Gabriel_Entrega1.md`** (en el directorio de artefactos): Guía intensiva de defensa oral para Gabriel, enfocada en justificación teórica (Navathe 7A, claves compuestas de entidades débiles, exclusión XOR, fórmulas LPO y respuestas a las 6 preguntas críticas que suele formular la Dra. Marlene Goncalves).

---

## 3. ESQUEMA RELACIONAL FORMAL (30 TABLAS Y 7 PASOS DE NAVATHE)

El modelo relacional mapea íntegramente los Módulos A, B, C y D bajo el estándar canónico de Navathe:

### A. Módulo A: Territorio, Hitos y Realidad Aumentada (Gabriel)
1. **`ESTADO`** (`cod_estado` PK, `nombre` UQ) — *Paso 1: Entidad Regular Fuerte*.
2. **`MUNICIPIO`** (`cod_estado` PK/FK, `nombre_mun` PK) — *Paso 2: Entidad Débil de ESTADO*.
3. **`PARROQUIA`** (`cod_estado` PK/FK, `nombre_mun` PK/FK, `nombre_par` PK) — *Paso 2: Entidad Débil de MUNICIPIO*.
4. **`HITO`** (`id_hito` PK, `nombre`, `descripcion`, `latitud`, `longitud`, `elevacion`, `estado_op`, `es_libre_acceso`, `cod_estado` FK, `nombre_mun` FK, `nombre_par` FK) — *Paso 1 y Paso 3 (1:N)*.
5. **`CATEGORIA_HITO`** (`cod_cat` PK, `nombre_cat` UQ, `descripcion`) — *Paso 1*.
6. **`HITO_CLASIFICADO_CATEGORIA`** (`id_hito` PK/FK, `cod_cat` PK/FK) — *Paso 5: Relación M:N*.
7. **`EVENTO_CULTURAL`** (`id_evento` PK, `nom_evento`, `fecha_inicio`, `fecha_fin`, `descripcion`, `id_hito` FK) — *Paso 1 y Paso 3*.
8. **`RECURSO_3D`** (`cod_recurso` PK, `formato`, `peso_mb`, `url_recurso`) — *Paso 1*.
9. **`PUNTO_ANCLAJE_RA`** (`id_hito` PK/FK, `num_anclaje` PK, `radio_act`, `altitud_suelo`, `escala_vis`, `azimut`, `inclinacion`, `rotacion`, `latitud_anc`, `longitud_anc`, `cod_recurso` FK) — *Paso 2: Entidad Débil de HITO*.
10. **`HITO_HORARIOS_VISITA`** (`id_hito` PK/FK, `dia_semana` PK, `hora_apertura` PK, `hora_cierre` PK) — *Paso 6: Atributo Multivaluado de HITO*.

### B. Módulo B: Rutas, Secuencias XOR, Paradas y Red Vial (Gabriel)
11. **`RUTA`** (`id_ruta` PK, `nombre_ruta` UQ, `descripcion`, `dificultad`, `duracion_est_min`, `distancia_total_km`, `costo_est`, `tipo_ruta`, `cod_estado_inicio` FK, `nombre_mun_inicio` FK) — *Paso 1 y Paso 7 (Superclase de jerarquía disyunta total)*.
12. **`RUTA_FIJA`** (`id_ruta` PK/FK $\rightarrow$ RUTA, `horario_salida`, `guia_curador`, `cupo_maximo`) — *Paso 7, Opción 7A (Subclase)*.
13. **`RUTA_DINAMICA`** (`id_ruta` PK/FK $\rightarrow$ RUTA, `preferencia_transporte`, `ritmo_caminata`) — *Paso 7, Opción 7A (Subclase)*.
14. **`SECUENCIA_RUTA`** (`id_ruta` PK/FK, `num_secuencia` PK, `desnivel_acum`, `tiempo_escala`, `id_hito` FK nullable, `cod_terminal` FK nullable) — *Paso 2: Entidad Débil de RUTA con exclusión mutua XOR*.
15. **`PARADA_TRANSPORTE`** (`cod_terminal` PK, `nombre_parada`, `modalidad`, `tarifa_bs`, `equipamiento`, `accesibilidad`, `latitud_parada`, `longitud_parada`, `elevacion_parada`, `id_via` FK) — *Paso 1 y Paso 3*.
16. **`HITO_PARADA_INMEDIATA`** (`id_hito` PK/FK, `cod_terminal` PK/FK, `distancia_metros`) — *Paso 5: Relación M:N con atributo descriptivo*.
17. **`VIA`** (`id_via` PK, `nombre_via`, `tipo_condicion`, `tipo_infraestructura`, `velocidad_max_kmh`) — *Paso 1*.
18. **`VIA_CONECTA_VIA`** (`id_via_origen` PK/FK, `id_via_destino` PK/FK) — *Paso 5: Relación recursiva M:N*.
19. **`VIA_MODOS_PERMITIDOS`** (`id_via` PK/FK, `modo_transporte` PK) — *Paso 6: Atributo Multivaluado de VIA*.

### C. Módulo C: Actores, Servicios, Acreditaciones y Taquillas (Javier Bonilla)
20. **`USUARIO`** (`id_usuario` PK, `doc_identidad` UQ, `nombre`, `apellido`, `email` UQ, `telefono`, `tipo_usuario`) — *Paso 1 y Paso 7 (Superclase)*.
21. **`GUIA_BAQUIANO`** (`id_usuario` PK/FK $\rightarrow$ USUARIO, `nro_rtn` UQ, `licencia_mpptt`, `anios_experiencia`, `tarifa_hora`) — *Paso 7, Opción 7A*.
22. **`COMERCIO_ALIADO`** (`id_usuario` PK/FK $\rightarrow$ USUARIO, `rif` UQ, `razon_social`, `categoria_comercio`, `horario_atencion`) — *Paso 7, Opción 7A*.
23. **`ENTE_PUBLICO`** (`id_usuario` PK/FK $\rightarrow$ USUARIO, `siglas_ente`, `dependencia_ministerial`, `jurisdiccion`) — *Paso 7, Opción 7A*.
24. **`SERVICIO_TURISTICO`** (`id_servicio` PK, `nombre_servicio`, `tipo_servicio`, `precio_base`, `id_usuario_comercio` FK) — *Paso 1 y Paso 3*.
25. **`ACREDITACION`** (`cod_acreditacion` PK, `id_usuario_guia` FK, `fecha_emision`, `fecha_vencimiento`, `estatus`, `ente_emisor`) — *Paso 1 y Paso 3*.
26. **`TAQUILLA`** (`cod_taquilla` PK, `nombre_taquilla`, `ubicacion_ref`, `id_hito` FK, `horario_taquilla`) — *Paso 1 y Paso 3*.

### D. Módulo D: Experiencias, Incidencias, Prórrogas y Reseñas (Marian Reverol)
27. **`EXPERIENCIA_TURISTA`** (`id_experiencia` PK, `id_turista` FK $\rightarrow$ USUARIO, `id_ruta` FK, `fecha_inicio`, `fecha_fin`, `estatus_recorrido`) — *Paso 1 y Paso 3*.
28. **`INCIDENCIA`** (`id_incidencia` PK, `id_experiencia` FK, `tipo_incidencia`, `descripcion`, `fecha_hora_reporte`, `estado_resolucion`) — *Paso 1 y Paso 3*.
29. **`PRORROGA`** (`id_incidencia` PK/FK, `num_prorroga` PK, `horas_solicitadas`, `motivo_prorroga`, `aprobada`) — *Paso 2: Entidad Débil de INCIDENCIA*.
30. **`EVALUACION_RESENA`** (`id_evaluacion` PK, `id_turista` FK $\rightarrow$ USUARIO, `puntuacion_estrellas` (1..5), `comentario`, `fecha_evaluacion`, `id_hito` FK nullable, `id_ruta` FK nullable) — *Paso 1 y Paso 3 (con exclusión semántica hito vs ruta)*.

---

## 4. MATRIZ DE RESTRICCIONES EXPLÍCITAS EN LÓGICA DE PRIMER ORDEN (LPO)

Todas las restricciones están formalizadas en LPO sin ambigüedades, asociadas a su módulo y justificación de negocio:

| Código | Módulo | Nombre de la Restricción | Resumen en Lenguaje Natural | Formalización en LPO |
| :---: | :---: | :--- | :--- | :--- |
| **RE-01** | A | Unicidad Homónima por Parroquia | No pueden existir dos hitos distintos con el mismo nombre dentro de la misma parroquia territorial. | $\forall h_1, h_2 \in HITO : ((h_1.cod\_estado = h_2.cod\_estado \land h_1.nombre\_mun = h_2.nombre\_mun \land h_1.nombre\_par = h_2.nombre\_par \land h_1.nombre = h_2.nombre) \implies h_1.id\_hito = h_2.id\_hito)$ |
| **RE-02** | A | Hito Operativo para RA | Un punto de anclaje de Realidad Aumentada solo puede pertenecer y activarse en hitos que se encuentren en estado `'Operativo'`. | $\forall p \in PUNTO\_ANCLAJE\_RA, \exists h \in HITO : (p.id\_hito = h.id\_hito \land h.estado\_op = 'Operativo')$ |
| **RE-03** | A/B | Coordenadas en Territorio Venezolano | Toda coordenada geográfica de hitos y paradas debe encontrarse dentro de los límites geodésicos continentales e insulares de Venezuela. | $\forall x \in (HITO \cup PARADA\_TRANSPORTE) : (0.6^\circ \le x.latitud \le 12.5^\circ \land -73.4^\circ \le x.longitud \le -59.8^\circ \land -50 \le x.elevacion \le 5000)$ |
| **RE-04** | A | Densidad Máxima de Anclajes RA | Un hito turístico no puede poseer más de 10 puntos de anclaje de Realidad Aumentada vinculados simultáneamente. | $\forall h \in HITO : |\{p \in PUNTO\_ANCLAJE\_RA \mid p.id\_hito = h.id\_hito\}| \le 10$ |
| **RE-05** | A | Formato y Peso de Modelos 3D | Los recursos 3D deben ser estrictamente en formato `'.glb'` o `'.usdz'` y su peso de descarga no puede exceder los 25.00 MB. | $\forall r \in RECURSO\_3D : (r.formato \in \{'.glb', '.usdz'\} \land 0 < r.peso\_mb \le 25.00)$ |
| **RE-06** | B | Exclusión Mutua XOR en Escalas | Cada parada o escala de una secuencia de ruta debe vincularse estrictamente a un hito o a una parada de transporte, jamás a ambos ni a ninguno. | $\forall s \in SECUENCIA\_RUTA : ((s.id\_hito \ne \text{NULL} \land s.cod\_terminal = \text{NULL}) \lor (s.id\_hito = \text{NULL} \land s.cod\_terminal \ne \text{NULL}))$ |
| **RE-07** | B | Coherencia Territorial de Origen | Si la primera escala (secuencia 1) de una ruta visita un hito, dicho hito debe pertenecer al municipio donde inicia la ruta. | $\forall s \in SECUENCIA\_RUTA, \forall r \in RUTA, \forall h \in HITO : ((s.id\_ruta = r.id\_ruta \land s.num\_secuencia = 1 \land s.id\_hito = h.id\_hito) \implies (h.cod\_estado = r.cod\_estado\_inicio \land h.nombre\_mun = r.nombre\_mun\_inicio))$ |
| **RE-08** | B | Paradas Operativas en Rutas | Las paradas de transporte integradas en una ruta turística deben estar activas y operativas para el servicio. | $\forall s \in SECUENCIA\_RUTA, \forall p \in PARADA\_TRANSPORTE : ((s.cod\_terminal = p.cod\_terminal) \implies p.accesibilidad \ne \text{NULL})$ |
| **RE-09** | B | Irreflexividad en Conectividad Vial | Un segmento o tramo de vía no puede conectarse topológicamente consigo mismo ($origen \ne destino$). | $\forall v \in VIA\_CONECTA\_VIA : (v.id\_via\_origen \ne v.id\_via\_destino)$ |
| **RE-10** | B | Secuencia Continua de Escalas | Las escalas de una ruta deben ser consecutivas desde 1 hasta N sin huecos, requiriendo un mínimo de 2 escalas por ruta. | $\forall r \in RUTA : (\exists s_1, s_2 \in SECUENCIA\_RUTA : s_1.id\_ruta = r.id\_ruta \land s_2.id\_ruta = r.id\_ruta \land s_1.num\_secuencia = 1 \land s_2.num\_secuencia = 2) \land (\forall s \in SECUENCIA\_RUTA, s.id\_ruta = r.id\_ruta \implies (s.num\_secuencia = 1 \lor \exists s_{prev} \in SECUENCIA\_RUTA : s_{prev}.id\_ruta = r.id\_ruta \land s_{prev}.num\_secuencia = s.num\_secuencia - 1))$ |
| **RE-11** | B | Proximidad Peatonal Inmediata | La distancia física registrada entre un hito y una parada en `HITO_PARADA_INMEDIATA` debe ser mayor a 0 y menor o igual a 500 metros caminables. | $\forall hpi \in HITO\_PARADA\_INMEDIATA : (0 < hpi.distancia\_metros \le 500.00)$ |
| **RE-12** | B | Disyunción Jerárquica de Rutas | Toda tupla en `RUTA` debe especializarse disyuntivamente en `RUTA_FIJA` o en `RUTA_DINAMICA` conforme a su discriminante `tipo_ruta`. | $\forall r \in RUTA : ((r.tipo\_ruta = 'Fija' \land \exists! rf \in RUTA\_FIJA : rf.id\_ruta = r.id\_ruta \land \neg \exists rd \in RUTA\_DINAMICA : rd.id\_ruta = r.id\_ruta) \lor (r.tipo\_ruta = 'Dinamica' \land \exists! rd \in RUTA\_DINAMICA : rd.id\_ruta = r.id\_ruta \land \neg \exists rf \in RUTA\_FIJA : rf.id\_ruta = r.id\_ruta))$ |
| **RE-13** | B | Accesibilidad Universal Plena (CC-02) | Si una ruta posee dificultad o perfil `'Accesible'`, el 100% de sus paradas deben tener rampa/ascensor (`accesibilidad = TRUE`) y sus hitos deben ser de libre acceso. | $\forall r \in RUTA : (r.dificultad = 'Accesible' \implies (\forall s \in SECUENCIA\_RUTA : s.id\_ruta = r.id\_ruta \implies (\forall p \in PARADA\_TRANSPORTE : s.cod\_terminal = p.cod\_terminal \implies p.accesibilidad = \text{TRUE})))$ |
| **RE-14** | B | Coherencia de Modos Viales | Vías de tipo senderos peatonales o ciclovías no admiten modos de transporte pesado (`'bus'`, `'metrobus'`). | $\forall vm \in VIA\_MODOS\_PERMITIDOS, \forall v \in VIA : ((vm.id\_via = v.id\_via \land v.tipo\_infraestructura \in \{'sendero\_peatonal', 'ciclovia'\}) \implies vm.modo\_transporte \notin \{'bus', 'metrobus'\})$ |
| **RE-15** | B | Velocidad Vial Acotada | La velocidad máxima de circulación en vías urbanas o turísticas no puede ser menor a 5 km/h ni superar los 120 km/h. | $\forall v \in VIA : (5 \le v.velocidad\_max\_kmh \le 120)$ |
| **RE-16** | C | Exclusividad de Roles en Usuarios | Un usuario pertenece disyuntivamente a un rol principal: Guía, Comercio o Ente Público, consistente con su discriminante. | $\forall u \in USUARIO : ((u.tipo\_usuario = 'Guia' \land \exists! g \in GUIA\_BAQUIANO : g.id\_usuario = u.id\_usuario) \lor (u.tipo\_usuario = 'Comercio' \land \exists! c \in COMERCIO\_ALIADO : c.id\_usuario = u.id\_usuario) \lor (u.tipo\_usuario = 'Ente' \land \exists! e \in ENTE\_PUBLICO : e.id\_usuario = u.id\_usuario))$ |
| **RE-17** | C | Vigencia de Acreditación de Guías | La fecha de vencimiento de una acreditación debe ser estrictamente posterior a la fecha de emisión. | $\forall a \in ACREDITACION : (a.fecha\_vencimiento > a.fecha\_emision)$ |
| **RE-18** | C | Unicidad de RIF Comercial | No pueden existir dos comercios aliados con el mismo Registro de Información Fiscal (RIF). | $\forall c_1, c_2 \in COMERCIO\_ALIADO : (c_1.rif = c_2.rif \implies c_1.id\_usuario = c_2.id\_usuario)$ |
| **RE-19** | C | Tarifa Horaria Positiva en Guías | La tarifa de honorarios por hora de un guía o baquiano debe ser un valor positivo mayor a cero. | $\forall g \in GUIA\_BAQUIANO : (g.tarifa\_hora > 0)$ |
| **RE-20** | C | Taquillas en Hitos Operativos | Una taquilla de atención o boletaje solo puede instalarse en hitos cuyo estado sea `'Operativo'`. | $\forall t \in TAQUILLA, \exists h \in HITO : (t.id\_hito = h.id\_hito \land h.estado\_op = 'Operativo')$ |
| **RE-21** | D | Coherencia Cronológica de Experiencia | La fecha de culminación de una experiencia turística debe ser mayor o igual a su fecha de inicio. | $\forall e \in EXPERIENCIA\_TURISTA : (e.fecha\_fin \ge e.fecha\_inicio)$ |
| **RE-22** | D | Puntuación de Reseñas Acotada | La puntuación en evaluaciones de hitos y rutas debe ser un valor entero acotado entre 1 y 5 estrellas. | $\forall ev \in EVALUACION\_RESENA : (ev.puntuacion\_estrellas \in \{1, 2, 3, 4, 5\})$ |
| **RE-23** | D | Exclusión de Objeto en Evaluación | Una reseña evalúa exclusivamente a un Hito o a una Ruta, jamás a ambos de forma simultánea. | $\forall ev \in EVALUACION\_RESENA : ((ev.id\_hito \ne \text{NULL} \land ev.id\_ruta = \text{NULL}) \lor (ev.id\_hito = \text{NULL} \land ev.id\_ruta \ne \text{NULL}))$ |
| **RE-24** | D | Prórroga Vinculada a Incidencia Abierta | Solo pueden solicitarse prórrogas horarias sobre incidencias activas en estado `'Pendiente'` o `'En Proceso'`. | $\forall p \in PRORROGA, \exists i \in INCIDENCIA : (p.id\_incidencia = i.id\_incidencia \land i.estado\_resolucion \in \{'Pendiente', 'En Proceso'\})$ |
| **RE-25** | D | Horas de Prórroga Acotadas | Las horas solicitadas en una prórroga deben ser positivas y no exceder las 24 horas continuas. | $\forall p \in PRORROGA : (0 < p.horas\_solicitadas \le 24)$ |

---

## 5. TRAZABILIDAD DE MOCKUPS, VISTAS Y ESPECIFICACIÓN TÉCNICA

Las 11 vistas interactivas corresponden exactamente a las User Stories (HU), operaciones CRUD, Consultas Complejas (CC) y Reportes Analíticos (REP) de la planificación:

1. **Vista 01 (`CRUD-01`)**: *Explorador de Hitos Turísticos (Split View)*. Catálogo con tarjetas, mapa vectorial interactivo y filtros jerárquicos por Estado, Municipio y Parroquia (Soporta HU-01, RE-01, RE-03).
2. **Vista 02 (`CC-01`)**: *Ficha Detallada de Hito (Airbnb Style)*. Galería fotográfica con respaldo SVG offline, atributos relacionales, horarios de apertura y estado operativo.
3. **Vista 03 (`CRUD-02`)**: *Visor de Realidad Aumentada 3D Móvil y Gestión de Anclajes*. HUD militar futurista con telemetría angular 3D (`azimut`, `inclinacion`, `rotacion`, `escala_vis`), radio de cobertura y cálculo de distancia euclidiana tridimensional (Soporta HU-02, CC-03, RE-02, RE-04, RE-05).
4. **Vista 04 (`CRUD-03`)**: *Planificador y Creador de Rutas e Itinerarios 1..N*. Constructor paso a paso con conmutador XOR (Hito vs Parada), cálculo de desnivel acumulado y tiempos de escala (Soporta HU-03, RE-06, RE-07, RE-10, RE-12).
5. **Vista 05 (`CRUD-04`)**: *Infraestructura Vial y Paradas Intermodales*. Matriz de conectividad recursiva de vías (`VIA_CONECTA_VIA`), validación de modos de transporte y proximidad intermodal caminable $\le 500\text{ m}$ (Soporta HU-04, CC-04, RE-09, RE-11, RE-14, RE-15).
6. **Vista 06 (`REP-01` a `REP-04`)**: *Dashboard Analítico de Movilidad y Turismo*. Gráficos de cobertura intermodal por municipio, trazado multimodal óptimo (CC-01) y filtro de accesibilidad PMR (CC-02, RE-13).
7. **Vista 07 (`CRUD-05`)**: *Directorio de Actores y Prestadores de Servicio (Módulo C - Javier)*. Gestión de perfiles para Baquianos, Comercios Aliados y Entes Públicos (Soporta HU-05, RE-16).
8. **Vista 08 (`CRUD-06`)**: *Portal de Acreditación y Registro de Guías (Módulo C - Javier)*. Formulario de validación de credenciales RTN, licencias oficiales y tarifas horarias (Soporta HU-06, RE-17, RE-19).
9. **Vista 09 (`REP-05` / `REP-06`)**: *Monitoreo de Comercios Aliados y Servicios (Módulo C - Javier)*. Catálogo de servicios turísticos y taquillas operativas en hitos (Soporta RE-18, RE-20).
10. **Vista 10 (`AUTH`)**: *Portal de Acceso y Gestión de Identidad*. Autenticación unificada de usuarios y control de acceso basado en roles (RBAC).
11. **Vista 11 (`MÓDULO D`)**: *Gestión de Experiencias, Incidencias y Reseñas (Marian Reverol)*. Bitácora de incidencias activas en ruta, solicitud de prórrogas y sistema de reseñas por estrellas (Soporta HU-07, HU-08, RE-21 a RE-25).

---

## 6. PREGUNTAS TÍPICAS DE DEFENSA CON LA DRA. MARLENE GONCALVES

Gabriel debe dominar los siguientes fundamentos conceptuales para la defensa oral:

1. **¿Por qué utilizó la Opción 7A para especializar `RUTA` y no la 7B, 7C o 7D?**
   * *Respuesta*: "Utilizamos la Opción 7A de Navathe porque la superclase `RUTA` posee atributos propios y relaciones críticas comunes que no deben duplicarse (como `inicia_en` hacia `MUNICIPIO` y `contiene` hacia `SECUENCIA_RUTA`). Si usáramos la Opción 7B, tendríamos que duplicar la tabla de itinerarios en dos tablas distintas y las consultas generales requerirían un costoso `UNION`. Las opciones 7C y 7D introducen valores nulos y violan la pureza de la 3FN".
2. **¿Cómo garantizó que una secuencia de ruta no apunte simultáneamente a un hito y a una parada?**
   * *Respuesta*: "A nivel conceptual se diseñó un arco de exclusión mutua ($XOR$) entre las interrelaciones `visita_hito` y `transborda`. En el modelo relacional, esto se traduce en dos claves foráneas nulables (`id_hito`, `cod_terminal`) acotadas formalmente por la restricción RE-06: `((id_hito IS NOT NULL AND cod_terminal IS NULL) OR (id_hito IS NULL AND cod_terminal IS NOT NULL))`".
3. **¿Por qué `MUNICIPIO`, `PARROQUIA`, `PUNTO_ANCLAJE_RA` y `SECUENCIA_RUTA` son entidades débiles?**
   * *Respuesta*: "Porque carecen de clave primaria propia y sufren de dependencia de existencia e identificación. En Navathe (Paso 2), su clave primaria se compone heredando la clave primaria completa de la entidad identificadora más su propio discriminante parcial (ej. `(cod_estado, nombre_mun)` para Municipio, y `(id_ruta, num_secuencia)` para Secuencia)".
4. **¿Por qué modeló las coordenadas espaciales como tuplas primitivas `DECIMAL` y no con PostGIS?**
   * *Respuesta*: "Para preservar la pureza relacional en 1FN sin acoplar el modelo conceptual/lógico a extensiones propietarias de un motor específico. Esto permite calcular distancias euclidianas tridimensionales en CC-03 de forma algebraica pura: $\sqrt{(x_2-x_1)^2 + (y_2-y_1)^2 + (z_2-z_1)^2}$".

---

## 7. HOJA DE RUTA Y DIRECTRICES PARA LA ENTREGA 2

Cuando se inicie la Entrega 2, el trabajo se centrará en:
1. **Script DDL en PostgreSQL**:
   * Creación formal de las 30 tablas con tipos de datos nativos (`SERIAL`/`UUID`, `VARCHAR`, `DECIMAL(10,8)`, `BOOLEAN`, `TIMESTAMP`).
   * Definición explícita de `PRIMARY KEY`, `FOREIGN KEY` compuestas, cláusulas `ON DELETE CASCADE` / `RESTRICT`.
   * Implementación de restricciones de tupla y tabla mediante `CHECK` (RE-03, RE-05, RE-06, RE-09, RE-11, RE-15, RE-17, RE-22, RE-23, RE-25).
2. **Funciones y Triggers en PL/pgSQL**:
   * Automatización de restricciones que involucran agregaciones o cruces entre tablas:
     * RE-02 (Validar que el hito esté 'Operativo' antes de insertar anclaje RA).
     * RE-04 (Trigger `BEFORE INSERT` que cuenta anclajes y rechaza si excede 10).
     * RE-07 (Validación de coincidencia de municipio en la primera escala).
     * RE-10 (Validación de secuencia ordinal continua y mínimo 2 escalas).
     * RE-12 y RE-16 (Disyunción total en jerarquías EER).
     * RE-13 (Accesibilidad universal en rutas PMR).
3. **Normalización Formal (1FN, 2FN, 3FN, BCNF)**:
   * Demostración teórica formal de que cada una de las 30 tablas se encuentra en Tercera Forma Normal (3FN) y Forma Normal de Boyce-Codd (BCNF), fundamentada en dependencias funcionales elementales ($X \to Y$).
4. **Población de Datos Semánticos (Inserts)**:
   * Carga de datos realistas de Venezuela (Distrito Capital, Falcón, Mérida, Bolívar; Hitos como Panteón Nacional, Coro, Teleférico Mukumbarí; Rutas y Paradas intermodales del Metro y Metrobús).
5. **Consultas Complejas (CC-01 a CC-08) y Vistas de Negocio**:
   * Implementación de scripts SQL con `JOIN`, subconsultas correlacionadas, funciones de ventana (`ROW_NUMBER()`, `LAG()`, `LEAD()`) y `GROUP BY / HAVING`.

---

## 8. PROMPT DE INICIALIZACIÓN RECOMENDADO PARA EL NUEVO CHAT

Copia y pega el siguiente bloque de texto en el primer mensaje de la nueva conversación:

```text
Hola Antigravity. Soy Gabriel y estoy cursando Sistemas de Bases de Datos (INFO-02012) en la UCAB con la Dra. Marlene Goncalves. Estamos desarrollando el proyecto "RutasVenezuela" (Módulos A, B, C y D).

Acabamos de culminar al 100% la Entrega 1 con todos los requisitos y rúbrica impecables. Toda la memoria técnica, arquitectura y decisiones de diseño están documentadas detalladamente en el archivo:
C:\Users\Personal\Documents\.UCAB\5to SEMESTRE\ProyectoBD\Contexto_Migracion_Entrega1_Final.md

Resumen de lo que ya tenemos listo y archivado en "C:\Users\Personal\Documents\.UCAB\5to SEMESTRE\ProyectoBD\Entrega 1\":
1. 'Entrega_1_RutasVenezuela_Completo.docx': Documento consolidado maestro (2.75 MB, 910 párrafos, 59 tablas) con Planificación, Diagramas ERE de alta resolución, 25 Restricciones en LPO (RE-01 a RE-25 en texto plano), Modelo Relacional de 30 tablas (0 código SQL, conforme a las reglas de la Entrega 1) y 11 Fichas Técnicas de Mockups.
2. Diagramas ERE en XML y Draw.io: 4 archivos XML indentados y compatibles con Lucidchart ('modelo_ere_modulo_ab.xml', 'modelo_ere_modulo_c.xml', 'modelo_ere_modulo_d.xml' y 'modelo_ere_integrado_completo.xml').
3. Prototipo Web Interactivo: 'mockups\rutas_venezuela_mockups.html' con 11 vistas completas, respaldo vectorial SVG offline, visor AR 3D con contraste corregido y sin líneas rojas.
4. Capturas HD: 11 imágenes en 'mockups\capturas\' a 1440x900.
5. Guía de Defensa Oral para Gabriel con justificación de Navathe Opción 7A, claves de entidades débiles, exclusión XOR y fórmulas LPO.

Por favor, lee el archivo 'Contexto_Migracion_Entrega1_Final.md' para confirmar que tienes cargado el 100% del contexto y confírmame cómo continuamos (ya sea para preparar la defensa oral con preguntas simuladas de la Dra. Marlene o para comenzar con los ejercicios de normalización y DDL/Triggers de la Entrega 2).
```
