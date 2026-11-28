const embed = params.get('embed') === '1'
const layers = new Set(
  (params.get('layers') ?? 'heat,held,found')
    .split(',')
    .filter((k) => layerNames[k]),
)
const days = Math.max(1, Math.min(365, Number(params.get('days')) || 30))
const mapUser = params.get('user') || params.get('userId') || 'u_elif'
let focusIds = [],
  trail = []

function readOverlay() {
  const fragment = new URLSearchParams(location.hash.slice(1))
  focusIds = (fragment.get('focus') ?? params.get('focus') ?? '')
    .split(',')
    .filter(Boolean)
  trail = []
  try {
    const raw = JSON.parse(fragment.get('trail') ?? params.get('trail') ?? '[]')
    if (Array.isArray(raw)) {
      trail = raw
        .filter((s) => s && typeof s.placeId === 'string')
        .sort((a, b) => String(a.start).localeCompare(String(b.start)))
    }
  } catch {
    /* A malformed fragment yields an empty overlay. */
  }
}
readOverlay()
$('brand').innerHTML = brand
$('mapTitle').textContent = t('Kampüs haritası', 'Campus map')
document.title = 'Refind · ' + $('mapTitle').textContent
$('langButtons').innerHTML = languageButtons()
$('mapHeader').hidden = embed
$('layerControls').hidden = embed
$('mapLegend').hidden = embed && params.get('compact') === '1'
if (params.has('height') && !embed)
  document.body.style.minHeight =
    Math.min(1800, Math.max(180, Number(params.get('height')) || 180)) + 'px'
$('map').setAttribute('aria-label', $('mapTitle').textContent)
$('resetMap').innerHTML = icon('target', 17)
$('resetMap').title = $('resetMap').ariaLabel = t(
  'Kampüse ortala',
  'Center campus',
)
const extent = [
  [37.7255, 29.082],
  [37.7535, 29.122],
]
const map = L.map('map', {
  zoomControl: false,
  minZoom: 15,
  maxZoom: 19,
  zoomSnap: 0.25,
  zoomDelta: 0.5,
  scrollWheelZoom: !embed,
  maxBounds: extent,
  maxBoundsViscosity: 0.9,
}).setView([37.7371, 29.1026], 16.5)
map.attributionControl.setPrefix(false)
L.imageOverlay('/refind-assets/campus.svg', extent, {
  attribution:
    '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
}).addTo(map)
L.control
  .zoom({
    position: 'bottomright',
    zoomInTitle: t('Yaklaş', 'Zoom in'),
    zoomOutTitle: t('Uzaklaş', 'Zoom out'),
  })
  .addTo(map)
let places = [],
  points = [],
  heat = null,
  centered = false,
  pending = 0
const markers = L.layerGroup().addTo(map)
// An embedded map can be collapsed by a parent tab while Leaflet handles resize.
const CampusHeatLayer = L.HeatLayer.extend({
  _redraw() {
    if (!this._canvas?.width || !this._canvas?.height) {
      this._frame = null
      return
    }
    return L.HeatLayer.prototype._redraw.call(this)
  },
})
let selected = null
function centerMap() {
  const focused = focusIds
    .map((id) => places.find((p) => p.id === id))
    .filter(Boolean)
  const stops = layers.has('trail')
    ? trail.map((s) => places.find((p) => p.id === s.placeId)).filter(Boolean)
    : []
  const targets = focused.length ? focused : stops.length ? stops : places
  if (
    targets.length &&
    targets.every((p) => p.lat === targets[0].lat && p.lng === targets[0].lng)
  )
    map.setView([targets[0].lat, targets[0].lng], 17.5)
  else if (targets.length)
    map.fitBounds(
      targets.map((p) => [p.lat, p.lng]),
      { padding: [30, 23], maxZoom: 17.25, animate: false },
    )
}
$('resetMap').onclick = centerMap
function notify(id) {
  selected = id
  const data = { type: 'place', placeId: id }
  if (window.parent !== window) window.parent.postMessage(data, '*')
  window.ReactNativeWebView?.postMessage(JSON.stringify(data))
}
function popupTitle(p) {
  return (
    '<p class="map-popup-kind">' +
    (p.isOfficialDesk
      ? t('Kayıp eşya danışması', 'Lost & found desk')
      : t('Kampüs noktası', 'Campus place')) +
    '</p><h2>' +
    escapeHTML(placeName(p)) +
    '</h2><p>' +
    escapeHTML(p.name) +
    '</p>' +
    (p.locationScope === 'building-proxy'
      ? '<p class="muted">' +
        t(
          'İşaret hizmetin bulunduğu binayı gösterir.',
          'Pin marks the building that houses this service.',
        ) +
        '</p>'
      : '')
  )
}
function makeMarker(p, options, content, selectOnTap = true) {
  const m = L.marker([p.lat, p.lng], {
    title: placeName(p),
    alt: placeName(p),
    ...options,
  }).addTo(markers)
  m.bindPopup(content)
  if (selectOnTap) m.on('click', () => notify(p.id))
  return m
}
function divIcon(css, html, size, anchor) {
  return L.divIcon({
    className: css,
    html,
    iconSize: [size, size],
    iconAnchor: anchor || [size / 2, size / 2],
  })
}
function updateControls() {
  $('layerControls').innerHTML = [
    'heat',
    'held',
    'lost',
    'found',
    ...(trail.length ? ['trail'] : []),
    ...(focusIds.length ? ['retrace'] : []),
  ]
    .map(
      (k) =>
        '<button class="chip" data-layer="' +
        k +
        '" aria-pressed="' +
        layers.has(k) +
        '">' +
        layerName(k) +
        '</button>',
    )
    .join('')
  $('mapLegend').innerHTML = [...layers]
    .map(
      (k) => '<span class="key ' + k + '"><i></i>' + layerName(k) + '</span>',
    )
    .join('')
  if (!layers.size) $('mapLegend').hidden = true
  else $('mapLegend').hidden = embed && params.get('compact') === '1'
}
$('layerControls').addEventListener('click', (e) => {
  const key = e.target.closest('[data-layer]')?.dataset.layer
  if (!key) return
  if (layers.has(key)) layers.delete(key)
  else layers.add(key)
  updateControls()
  draw()
  loadMap()
})
function arrangeLabels() {
  const area = $('map').getBoundingClientRect()
  if (!area.width || !area.height) return
  const occupied = Array.from(
    document.querySelectorAll(
      '.rank-box,.leaflet-control-zoom,.leaflet-control-attribution,.map-compass,.map-reset',
    ),
    (el) => el.getBoundingClientRect(),
  )
  for (const el of [...$('map').querySelectorAll('.place-label')].reverse()) {
    const r = el.getBoundingClientRect()
    const outside =
      r.left < area.left ||
      r.right > area.right ||
      r.top < area.top ||
      r.bottom > area.bottom
    const overlaps = occupied.some(
      (b) =>
        r.left < b.right + 4 &&
        r.right > b.left - 4 &&
        r.top < b.bottom + 2 &&
        r.bottom > b.top - 2,
    )
    el.style.visibility = outside || overlaps ? 'hidden' : 'visible'
    if (!outside && !overlaps) occupied.push(r)
  }
}
map.on('moveend zoomend resize', () => requestAnimationFrame(arrangeLabels))
function draw() {
  const openAt = map._popup?.isOpen() ? map._popup.getLatLng() : null
  markers.clearLayers()
  if (heat) {
    heat.remove()
    heat = null
  }
  const lost = points.filter((p) => p.kind === 'lost')
  if (layers.has('heat') && lost.length) {
    const freq = new Map()
    for (const p of lost)
      freq.set(
        p.placeId,
        (freq.get(p.placeId) || 0) + Math.max(1, p.weight || 1),
      )
    const max = Math.max(...freq.values())
    const weighted = places
      .filter((p) => freq.has(p.id))
      .map((p) => [p.lat, p.lng, Math.sqrt(freq.get(p.id) / max)])
    heat = new CampusHeatLayer(weighted, {
      radius: 33,
      blur: 22,
      maxZoom: 16,
      minOpacity: 0.2,
      gradient: {
        0.14: '#fcefc2',
        0.35: '#e4b346',
        0.62: '#db783e',
        1: '#ac3e70',
      },
    }).addTo(map)
  }
  const sites = new Map()
  for (const place of places) {
    const key = [place.lat, place.lng].join(',')
    if (!sites.has(key)) sites.set(key, [])
    sites.get(key).push(place)
  }
  const routeOnly =
    layers.size &&
    [...layers].every((layer) => layer === 'trail' || layer === 'retrace')
  for (const members of sites.values()) {
    const p = members[0],
      shared = members.length > 1
    if (routeOnly && embed && params.get('compact') === '1') continue
    const hasDesk = members.some((site) => site.isOfficialDesk)
    const records = points.filter((pt) =>
      members.some((place) => place.id === pt.placeId),
    )
    const held = records.filter((row) => row.kind === 'held')
    const count = held.reduce((n, row) => n + row.weight, 0)
    const siteTitle = shared
      ? t('Rektörlük ve kütüphane', 'Rectorate and library')
      : placeName(p)
    const detail = (place) => {
      const desk = held.find((row) => row.placeId === place.id)
      const categories = Object.entries(desk?.categoryCounts || {})
      return (
        popupTitle(place) +
        (place.isOfficialDesk && layers.has('held')
          ? '<p><strong>' +
            fmt(desk?.weight || 0) +
            '</strong> ' +
            t('emanet eşya', 'items in custody') +
            '</p>' +
            '<ul>' +
            categories
              .map(
                ([key, n]) =>
                  '<li>' + escapeHTML(category(key)) + ' · ' + fmt(n) + '</li>',
              )
              .join('') +
            '</ul>'
          : '')
      )
    }
    const popup = shared
      ? '<p class="map-popup-kind">' +
        t('Ortak bina', 'Shared building') +
        '</p><h2>' +
        escapeHTML(siteTitle) +
        '</h2><div class="service-picker">' +
        members
          .map(
            (place) =>
              '<details><summary data-service="' +
              escapeHTML(place.id) +
              '">' +
              escapeHTML(placeName(place)) +
              (place.isOfficialDesk && layers.has('held')
                ? ' · ' +
                  fmt(held.find((row) => row.placeId === place.id)?.weight || 0)
                : '') +
              '</summary>' +
              detail(place) +
              '</details>',
          )
          .join('') +
        '</div>'
      : detail(p)
    const markerIcon =
      hasDesk && layers.has('held')
        ? divIcon('marker-box', fmt(count), 23)
        : hasDesk
          ? divIcon('marker-box', '', 12)
          : divIcon('place-ring', '', 9)
    const marker = makeMarker(
      p,
      {
        icon: markerIcon,
        title: siteTitle,
        alt: siteTitle,
        zIndexOffset: hasDesk ? 350 : 0,
      },
      popup,
      !shared,
    )
    const label = [
      'security',
      'library',
      'eng',
      'sports',
      'yemekhane',
      'tip',
      'teknoloji',
      'main-gate',
    ].includes(p.id)
    marker.bindTooltip(escapeHTML(siteTitle), {
      permanent: label,
      className: 'place-label',
      direction: ['security', 'yemekhane', 'teknoloji'].includes(p.id)
        ? 'top'
        : 'bottom',
      opacity: 1,
    })
    for (const kind of ['lost', 'found']) {
      if (!layers.has(kind)) continue
      const reports = records
        .filter((pt) => pt.kind === kind)
        .sort((a, b) => String(b.at).localeCompare(String(a.at)))
      if (!reports.length) continue
      const body =
        '<p class="map-popup-kind">' +
        layerName(kind) +
        ' · ' +
        fmt(reports.length) +
        '</p><h2>' +
        escapeHTML(siteTitle) +
        '</h2><ul>' +
        reports
          .map(
            (pt) =>
              '<li>' + escapeHTML(pt.title) + ' · ' + day(pt.at) + '</li>',
          )
          .join('') +
        '</ul>'
      makeMarker(
        p,
        {
          icon: divIcon(
            'point-dot ' + kind,
            '',
            10,
            kind === 'found' ? [-7, 7] : [17, 7],
          ),
          zIndexOffset: 200,
          title: siteTitle,
          alt: siteTitle,
        },
        body,
        !shared,
      )
    }
  }
  if (layers.has('trail')) {
    const stops = trail
      .map((s) => ({ ...s, p: places.find((p) => p.id === s.placeId) }))
      .filter((s) => s.p)
    L.polyline(
      stops.map((s) => [s.p.lat, s.p.lng]),
      { color: '#b4236e', weight: 3, opacity: 0.75 },
    ).addTo(markers)
    const visitsBySite = new Map()
    stops.forEach((stop, idx) => {
      const key = [stop.p.lat, stop.p.lng].join(',')
      if (!visitsBySite.has(key)) visitsBySite.set(key, [])
      visitsBySite.get(key).push({ ...stop, rank: idx + 1 })
    })
    for (const visits of visitsBySite.values()) {
      const latest = visits.at(-1)
      const content =
        visits.length === 1
          ? popupTitle(latest.p) + '<p>' + time(latest.start) + '</p>'
          : '<h2>' +
            t('Bu binadaki ziyaretler', 'Visits at this building') +
            '</h2><div class="visit-picker">' +
            visits
              .map(
                (v) =>
                  '<button data-service="' +
                  escapeHTML(v.p.id) +
                  '">' +
                  v.rank +
                  ' · ' +
                  escapeHTML(placeName(v.p)) +
                  ' · ' +
                  time(v.start) +
                  '</button>',
              )
              .join('') +
            '</div>'
      const rank =
        visits.length === 1 ? latest.rank : visits.map((v) => v.rank).join('·')
      const marker = makeMarker(
        latest.p,
        {
          icon: divIcon(
            'rank-box trail' + (visits.length > 1 ? ' multiple' : ''),
            rank,
            visits.length > 1 ? 29 : 21,
          ),
          zIndexOffset: 420 + latest.rank,
        },
        content,
        visits.length === 1,
      )
      if (routeOnly) {
        const direction =
          {
            eng: 'left',
            yemekhane: 'top',
            'library-study': 'right',
            library: 'right',
          }[latest.p.id] || 'bottom'
        const gap = visits.length > 1 ? 18 : 15
        marker.bindTooltip(escapeHTML(placeName(latest.p)), {
          permanent: true,
          className: 'place-label',
          direction,
          offset: {
            left: [-gap, 0],
            right: [gap, 0],
            top: [0, -gap],
            bottom: [0, gap],
          }[direction],
        })
      }
    }
  }
  focusIds.forEach((id, i) => {
    const p = places.find((p) => p.id === id)
    if (p)
      makeMarker(
        p,
        { icon: divIcon('rank-box focus', i + 1, 25), zIndexOffset: 500 },
        popupTitle(p),
      )
  })
  requestAnimationFrame(arrangeLabels)
  if (openAt && selected) {
    const marker = markers
      .getLayers()
      .find(
        (m) =>
          m.getLatLng &&
          m.getPopup &&
          m.getPopup() &&
          m.getLatLng().equals(openAt),
      )
    marker?.openPopup()
  }
}
async function loadMap() {
  const seq = ++pending
  const ask = new Set(
    [...layers].filter((k) => ['lost', 'found', 'held'].includes(k)),
  )
  if (layers.has('heat')) ask.add('lost')
  try {
    const [rows, data] = await Promise.all([
      places.length ? places : api('/places', mapUser),
      ask.size
        ? api(
            '/map/points?days=' + days + '&layers=' + [...ask].join(','),
            mapUser,
          )
        : [],
    ])
    if (seq !== pending) return
    places = rows
    points = data
    if (!centered) {
      centerMap()
      centered = places.length > 0
    }
    if (!map._popup?.isOpen()) draw()
    $('network').hidden = true
  } catch {
    if (seq === pending) {
      $('network').hidden = false
      $('network').textContent = t('Yeniden bağlanıyor…', 'Reconnecting…')
    }
  }
}
$('map').addEventListener(
  'click',
  (event) => {
    const service = event.target.closest('[data-service]')
    if (service) notify(service.dataset.service)
  },
  true,
)
window.addEventListener('hashchange', () => {
  readOverlay()
  map.closePopup()
  updateControls()
  draw()
  centerMap()
})
updateControls()
loadMap()
setInterval(loadMap, 15000)
new ResizeObserver(() => {
  map.invalidateSize()
  if (!centered) centerMap()
}).observe($('map'))
