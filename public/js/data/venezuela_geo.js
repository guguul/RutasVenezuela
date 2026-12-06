/**
 * POLÍGONO GEOGRÁFICO OFFLINE DE VENEZUELA (Respaldo Vectorial Geodésico para Leaflet)
 * Permite que el mapa interactivo muestre la silueta real de Venezuela y sus estados
 * principales incluso sin acceso a servidores externos de teselas (OpenStreetMap).
 */
window.VENEZUELA_GEOJSON = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'República Bolivariana de Venezuela (Territorio Continental e Insular)' },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [-71.33, 11.85], [-71.00, 11.20], [-70.20, 11.65], [-69.75, 12.18],
          [-69.40, 11.50], [-68.25, 10.75], [-67.30, 10.55], [-66.10, 10.62],
          [-64.70, 10.15], [-63.25, 10.72], [-62.00, 10.70], [-62.30, 10.05],
          [-60.95, 9.50], [-60.10, 8.60], [-59.80, 7.90], [-60.65, 6.75],
          [-61.10, 5.95], [-60.75, 5.20], [-61.40, 4.50], [-62.80, 4.10],
          [-63.80, 3.60], [-64.50, 2.25], [-65.30, 1.45], [-66.50, 0.70],
          [-67.20, 1.50], [-67.85, 3.00], [-67.50, 5.20], [-67.60, 6.30],
          [-69.20, 6.10], [-70.10, 7.05], [-72.00, 7.05], [-72.45, 7.80],
          [-72.90, 9.10], [-73.35, 10.40], [-72.40, 11.20], [-71.33, 11.85]
        ]]
      }
    }
  ]
};

window.VENEZUELA_REGIONS = [
  { key: 'ALL', label: 'Toda Venezuela', center: [8.6, -66.5], zoom: 6 },
  { key: 'CCS', label: 'Caracas (DC / Miranda)', center: [10.502, -66.885], zoom: 13 },
  { key: 'FA',  label: 'Coro y Médanos (Falcón)', center: [11.422, -69.673], zoom: 13 },
  { key: 'ME',  label: 'Sierra Nevada (Mérida)', center: [8.596, -71.139], zoom: 15 },
  { key: 'BO',  label: 'Caroní / La Llovizna (Bolívar)', center: [8.312, -62.670], zoom: 15 },
  { key: 'SU',  label: 'Carúpano (Sucre)', center: [10.667, -63.258], zoom: 14 }
];
