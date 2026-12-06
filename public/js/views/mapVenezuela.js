/**
 * VISOR GEOGRÁFICO REAL DE VENEZUELA (Módulo A/B — Gabriel)
 * Utiliza Leaflet sobre coordenadas reales (latitud, longitud) de PostgreSQL.
 * Combina teselas OpenStreetMap (si hay conectividad) con respaldo geodésico
 * offline de Venezuela (VENEZUELA_GEOJSON) para garantizar 100% operatividad.
 */
window.MapVenezuela = {
  map: null,
  layerHitos: null,
  layerParadas: null,
  layerRuta: null,

  esc(txt) {
    return String(txt ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  },

  colorEstado(estado) {
    if (estado === 'Operativo' || estado === 'Activa') return '#15803d';
    if (estado === 'Restauracion' || estado === 'En mantenimiento') return '#d97706';
    return '#b91c1c';
  },

  init(containerId, { hitos = [], paradas = [], onSelectHito = null }) {
    if (typeof window.L === 'undefined') {
      const el = document.getElementById(containerId);
      if (el) el.innerHTML = '<p style="padding:14px;color:#b91c1c;">No se cargó Leaflet (/vendor/leaflet).</p>';
      return;
    }

    if (this.map) {
      this.map.remove();
      this.map = null;
    }

    const map = L.map(containerId, { zoomControl: true }).setView([8.6, -66.5], 6);
    this.map = map;

    // Capa base vectorial de Venezuela (siempre visible offline u online)
    if (window.VENEZUELA_GEOJSON) {
      L.geoJSON(window.VENEZUELA_GEOJSON, {
        style: {
          color: '#0f4c81',
          weight: 2,
          fillColor: '#f1f5f9',
          fillOpacity: 0.72
        }
      }).addTo(map);
    }

    // Graticule geodésico ligero (meridianos y paralelos de Venezuela)
    const graticule = L.layerGroup().addTo(map);
    for (let lat = 2; lat <= 12; lat += 2) {
      L.polyline([[lat, -74], [lat, -59.5]], { color: '#cbd5e1', weight: 0.8, dashArray: '4 4' }).addTo(graticule);
    }
    for (let lon = -72; lon <= -60; lon += 2) {
      L.polyline([[0.5, lon], [12.8, lon]], { color: '#cbd5e1', weight: 0.8, dashArray: '4 4' }).addTo(graticule);
    }

    // Capa OpenStreetMap real (se superpone suavemente si hay conexión a internet)
    const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap • Datos reales PostgreSQL RutasVenezuela'
    });
    osm.on('tileerror', () => {
      // Modo offline silencioso: permanece el contorno vectorial geodésico de Venezuela
    });
    osm.addTo(map);

    this.layerHitos = L.layerGroup().addTo(map);
    this.layerParadas = L.layerGroup().addTo(map);
    this.layerRuta = L.layerGroup().addTo(map);

    this.renderMarkers(hitos, paradas, onSelectHito);
    setTimeout(() => map.invalidateSize(), 120);
  },

  renderMarkers(hitos = [], paradas = [], onSelectHito = null) {
    if (!this.map) return;
    this.layerHitos.clearLayers();
    this.layerParadas.clearLayers();

    const bounds = [];
    hitos.forEach((h) => {
      const lat = Number(h.latitud);
      const lon = Number(h.longitud);
      if (Number.isNaN(lat) || Number.isNaN(lon)) return;
      bounds.push([lat, lon]);

      const fill = this.colorEstado(h.estado_op);
      const icon = L.divIcon({
        className: 'rv-map-pin',
        html: `<div style="background:${fill};color:#fff;border:2px solid #fff;border-radius:999px;padding:3px 7px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.35);">${h.id_hito} · ${this.esc(h.nombre).slice(0, 22)}${String(h.nombre).length > 22 ? '…' : ''}</div>`,
        iconSize: null,
        iconAnchor: [14, 12]
      });

      const marker = L.marker([lat, lon], { icon });
      marker.bindTooltip(`<strong>${this.esc(h.nombre)}</strong><br>${this.esc(h.estado_op)} • ${lat.toFixed(4)}, ${lon.toFixed(4)} (${h.elevacion} m)`, { direction: 'top' });
      marker.on('click', () => {
        if (onSelectHito) onSelectHito(h.id_hito, lat, lon);
      });
      marker.addTo(this.layerHitos);
    });

    paradas.forEach((p) => {
      const lat = Number(p.latitud_parada);
      const lon = Number(p.longitud_parada);
      if (Number.isNaN(lat) || Number.isNaN(lon)) return;
      const fill = p.estado_operativo === 'Activa' ? '#1d4ed8' : '#b45309';
      const icon = L.divIcon({
        className: 'rv-stop-pin',
        html: `<div style="background:${fill};color:#fff;border:1px solid #fff;border-radius:4px;padding:1px 5px;font-size:10px;font-weight:700;box-shadow:0 1px 4px rgba(0,0,0,0.3);">🚌 ${this.esc(p.cod_terminal)}</div>`,
        iconSize: null
      });
      L.marker([lat, lon], { icon })
        .bindTooltip(`<strong>${this.esc(p.nombre_parada)}</strong><br>${this.esc(p.modalidad)} • ${this.esc(p.estado_operativo)} • PMR: ${p.accesibilidad ? 'Sí' : 'No'}`)
        .addTo(this.layerParadas);
    });

    if (bounds.length) {
      this.map.fitBounds(bounds, { padding: [32, 32], maxZoom: 13 });
    }
  },

  toggleParadas(visible) {
    if (!this.map || !this.layerParadas) return;
    if (visible) this.layerParadas.addTo(this.map);
    else this.map.removeLayer(this.layerParadas);
  },

  focusRegion(center, zoom) {
    if (this.map && Array.isArray(center)) {
      this.map.setView(center, zoom, { animate: true });
    }
  },

  drawRouteSequence(secuencia = []) {
    if (!this.map || !this.layerRuta) return;
    this.layerRuta.clearLayers();
    const coords = secuencia
      .filter((s) => s.latitud != null && s.longitud != null)
      .map((s) => ({
        lat: Number(s.latitud),
        lon: Number(s.longitud),
        label: `#${s.num_secuencia}: ${s.nombre_hito || s.nombre_parada} (${s.tiempo_escala} min)`
      }));

    if (coords.length >= 2) {
      const latLngs = coords.map((c) => [c.lat, c.lon]);
      L.polyline(latLngs, { color: '#e11d48', weight: 4, dashArray: '8 6' }).addTo(this.layerRuta);
      coords.forEach((c) => {
        L.circleMarker([c.lat, c.lon], {
          radius: 7,
          color: '#e11d48',
          fillColor: '#fff',
          fillOpacity: 1,
          weight: 2.5
        }).bindTooltip(this.esc(c.label)).addTo(this.layerRuta);
      });
      this.map.fitBounds(latLngs, { padding: [45, 45], maxZoom: 16 });
    } else if (coords.length === 1) {
      this.map.setView([coords[0].lat, coords[0].lon], 15);
    }
  }
};
