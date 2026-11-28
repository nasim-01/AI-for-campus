const role =
  params.get('user') === 'u_murat' || params.get('role') === 'admin'
    ? 'u_murat'
    : 'u_ayse'
const admin = role === 'u_murat'
const views = {
  overview: [
    t('Genel bakış', 'Overview'),
    'grid',
    t('Kampüs genel bakışı', 'Campus overview'),
    t(
      'Kayıp eşya, danışma envanteri ve teslim süreçleri.',
      'Lost property, desk inventory and returns across campus.',
    ),
  ],
  claims: [
    t('Talep yönetimi', 'Claims desk'),
    'inbox',
    t('Talep yönetimi', 'Claims desk'),
    t(
      'Sahiplik bilgilerini doğrulayın ve teslim kodu düzenleyin.',
      'Verify ownership and issue pickup codes.',
    ),
  ],
  analytics: [
    t('Kampüs analizi', 'Campus analytics'),
    'chart',
    t('Kampüs analizi', 'Campus analytics'),
    t(
      'Kayıp bildirimleri ve teslim sürelerini yer ve zamana göre inceleyin.',
      'Explore reports and recovery times by place and time.',
    ),
  ],
  system: [
    t('Eşleştirme sistemi', 'Match engine'),
    'cpu',
    t('Eşleştirme sistemi', 'Match engine'),
    t(
      'Eşleştirme olaylarını ve yapay zekâ sağlayıcılarını izleyin.',
      'Monitor matching activity and AI providers.',
    ),
  ],
}
const state = {
  places: [],
  stats: null,
  claims: [],
  claimsLoaded: false,
  found: [],
  events: [],
  config: [],
  tests: [],
  insights: null,
  days: 60,
  sort: 'heldNow',
  desc: true,
  focus: '',
  layers: new Set(['heat', 'held', 'found']),
  drafts: new Map(),
  done: new Map(),
}
let screen = 'overview',
  chart,
  lastClaimsHTML = '',
  lastStats = '',
  noticeTimer
const fail = new Set()
const pendingRequests = new Set()
const tFound = t('Bulunan', 'Found'),
  tLost = t('Kayıp', 'Lost'),
  tReturned = t('Teslim edilen', 'Returned')
const placesById = (id) => placeName(state.places.find((p) => p.id === id))
const safePic = (url) =>
  typeof url === 'string' &&
  (/^\/uploads\/[\w.-]+$/.test(url) ||
    /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(url))
    ? url
    : ''
function thumb(post) {
  const src = safePic(post?.photoUrl)
  return (
    '<span class="thumb">' +
    (src ? '<img src="' + escapeHTML(src) + '" alt="">' : icon('box', 22)) +
    '</span>'
  )
}
function notice(message) {
  clearTimeout(noticeTimer)
  $('notice').hidden = false
  $('notice').textContent = message
  noticeTimer = setTimeout(() => ($('notice').hidden = true), 4200)
}
function live() {
  $('connection').textContent = fail.size
    ? t('Yeniden bağlanıyor…', 'Reconnecting…')
    : t('Canlı', 'Live')
  $('connection').classList.toggle('off', fail.size > 0)
}
async function refresh(key, path, render) {
  if (pendingRequests.has(key)) return
  pendingRequests.add(key)
  try {
    const data = await api(path, role)
    render(data)
    fail.delete(key)
  } catch {
    fail.add(key)
  } finally {
    pendingRequests.delete(key)
    live()
  }
}
function formScreen() {
  const v = location.hash.slice(1)
  screen = Object.hasOwn(views, v) ? v : 'overview'
  const current = views[screen]
  document.title = 'Refind · ' + current[2]
  $('crumb').textContent = current[0]
  $('pageTitle').textContent = current[2]
  $('heroText').textContent = current[3]
  document.querySelectorAll('[data-view]').forEach((a) => {
    const on = a.dataset.view === screen
    a.classList.toggle('active', on)
    if (on) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  })
  document.querySelectorAll('.panel').forEach((p) => {
    p.hidden = !p.dataset.views.split(' ').includes(screen)
  })
  $('side').classList.remove('open')
  window.scrollTo(0, 0)
  setTimeout(() => chart?.resize(), 50)
}
const panelSpecs = [
  [
    'map',
    'wide',
    'map',
    t('Kampüs haritası', 'Campus map'),
    t(
      'Kayıp yoğunluğu ve danışmalardaki eşya sayısı.',
      'Lost-item density and inventory at official desks.',
    ),
    'overview analytics',
  ],
  [
    'claims',
    'narrow',
    'inbox',
    t('Bekleyen talepler', 'Claims queue'),
    t(
      'Son karar personele aittir. Personel kararı yapay zekâ değerlendirmesinin önüne geçer.',
      'Staff make the final decision and can override the AI assessment.',
    ),
    'overview claims',
  ],
  [
    'category',
    '',
    'chart',
    t('En çok kaybolan eşyalar', 'Most-lost categories'),
    t(
      'Eşya türüne göre bildirim ve teslim sayısı.',
      'Reports and returns by item category.',
    ),
    'overview analytics',
  ],
  [
    'trend',
    '',
    'trend',
    t('30 günlük eğilim', '30-day trend'),
    t(
      'Günlük kayıp, bulunan ve teslim edilen eşya.',
      'Daily lost reports, found items and returns.',
    ),
    'overview analytics',
  ],
  [
    'insights',
    '',
    'spark',
    t('Kampüs içgörüleri', 'Campus insights'),
    t(
      'Kampüs verilerinden operasyon önerileri.',
      'Operational insights from campus records.',
    ),
    'overview analytics system',
  ],
  [
    'recent',
    '',
    'box',
    t('Son bulunan eşyalar', 'Recent found items'),
    t(
      'Öğrencilerin ve danışmaların son bildirimleri.',
      'Latest reports from students and desks.',
    ),
    'overview claims',
  ],
  [
    'hours',
    '',
    'clock',
    t('Bildirim zamanları', 'When items go missing'),
    t(
      'Saat ve haftanın gününe göre kayıp sayıları.',
      'Lost reports by hour and weekday.',
    ),
    'overview analytics',
  ],
  [
    'return',
    '',
    'return',
    t('Teslim süreleri', 'Time to return'),
    t(
      'Kategoriye göre medyan saat ve geri kazanım oranı.',
      'Median hours and recovery rate by category.',
    ),
    'overview analytics',
  ],
  [
    'places',
    '',
    'pin',
    t('Kampüs noktaları', 'Campus places'),
    t(
      'Haritada görmek için bir konum seçin.',
      'Select a location to focus the map.',
    ),
    'overview analytics claims',
  ],
  [
    'aging',
    '',
    'clock',
    t('7 günü geçen emanetler', 'Aging inventory'),
    t(
      'Kampüs politikasına göre 30 gün sonunda alınmayan eşyalar bağışlanır.',
      'Campus policy sends items unclaimed after 30 days to donation.',
    ),
    'overview analytics claims',
  ],
  [
    'engine',
    'full',
    'radar',
    t('Canlı eşleştirme akışı', 'Live engine activity'),
    t('Son 50 olay · en yeni üstte.', 'Latest 50 events, newest first.'),
    'overview system',
  ],
  [
    'provider',
    'full',
    'cpu',
    t('Yapay zekâ sağlayıcıları', 'AI providers'),
    admin
      ? t(
          'Anahtarlar sunucuda saklanır. Liste sırası yedek sağlayıcı önceliğini belirler.',
          'Keys stay on the server. List order sets fallback priority.',
        )
      : t(
          'Sağlayıcı ayarları yöneticilere açıktır.',
          'Provider settings are available to administrators.',
        ),
    'system',
  ],
]
function makePanels() {
  $('panels').innerHTML = panelSpecs
    .map(
      ([id, size, symbol, title, desc, views]) =>
        '<article id="panel-' +
        id +
        '" class="panel panel-' +
        id +
        ' ' +
        size +
        '" data-views="' +
        views +
        '"><div class="panel-head"><div class="title-wrap">' +
        icon(symbol, 19) +
        '<h2>' +
        title +
        '</h2></div><div class="head-extra" id="head-' +
        id +
        '"></div></div><p class="panel-description">' +
        desc +
        '</p><div class="panel-content" id="body-' +
        id +
        '"></div></article>',
    )
    .join('')
  $('body-map').innerHTML =
    '<div class="map-tools" id="mapTools"></div><iframe class="map-frame" id="campusFrame" title="' +
    t('Etkileşimli kampüs haritası', 'Interactive campus map') +
    '"></iframe>'
  $('head-insights').innerHTML =
    '<button class="soft-button" id="refreshInsights">' +
    icon('refresh', 13) +
    t('Yenile', 'Refresh') +
    '</button>'
  $('refreshInsights').onclick = () => loadInsights()
  $('body-trend').innerHTML =
    '<div class="series-key" id="trendKey"></div><div class="chart-wrap"><canvas id="trendChart" role="img"></canvas></div>'
  $('body-claims').innerHTML =
    '<div id="claimsRows" class="claims-scroll"></div><div id="deskSummary"></div>'
}
function updateMap() {
  const q = new URLSearchParams({
    embed: '1',
    lang,
    user: role,
    days: String(state.days),
    layers: [...state.layers].join(','),
  })
  const url =
    '/map?' +
    q +
    (state.focus ? '#focus=' + encodeURIComponent(state.focus) : '')
  $('campusFrame').src = url
  q.delete('embed')
  $('head-map').innerHTML =
    '<a class="icon-link" target="_blank" rel="noopener" href="/map?' +
    escapeHTML(q.toString()) +
    (state.focus ? '#focus=' + encodeURIComponent(state.focus) : '') +
    '" aria-label="' +
    t('Haritayı aç', 'Open map') +
    '" title="' +
    t('Haritayı aç', 'Open map') +
    '">' +
    icon('open', 15) +
    '</a>'
  $('mapTools').innerHTML = ['heat', 'held', 'lost', 'found']
    .map(
      (k) =>
        '<button class="chip" data-layer="' +
        k +
        '" aria-pressed="' +
        state.layers.has(k) +
        '">' +
        layerName(k) +
        '</button>',
    )
    .join('')
}
function makeShell() {
  $('brand').innerHTML = brand
  $('university').textContent = t(
    'Pamukkale Üniversitesi',
    'Pamukkale University',
  )
  $('campus').textContent = t('Kınıklı Yerleşkesi', 'Kınıklı Campus')
  $('sideNav').innerHTML =
    '<p class="nav-caption">' +
    t('Çalışma alanı', 'Workspace') +
    '</p>' +
    Object.entries(views)
      .map(
        ([k, [label, symbol]]) =>
          '<a class="navitem" data-view="' +
          k +
          '" href="#' +
          k +
          '">' +
          icon(symbol) +
          label +
          '</a>',
      )
      .join('')
  $('wholeMap').innerHTML =
    icon('map') + t('Tam ekran harita', 'Full campus map')
  $('wholeMap').href = '/map?lang=' + lang + '&user=' + role
  $('workspaceLabel').textContent = t('Kurum paneli', 'Institution console')
  $('langButtons').innerHTML = languageButtons()
  $('avatar').textContent = admin ? 'M' : 'A'
  $('roleName').textContent = admin ? 'Murat' : 'Ayşe'
  $('roleTitle').textContent = admin
    ? t('Kurum yöneticisi', 'Administrator')
    : t('Güvenlik danışması', 'Security desk')
  $('roleSelect').innerHTML =
    '<option value="u_ayse">' +
    t('Ayşe · Personel', 'Ayşe · Staff') +
    '</option><option value="u_murat">' +
    t('Murat · Yönetici', 'Murat · Admin') +
    '</option>'
  $('roleSelect').ariaLabel = t('Görev seç', 'Select role')
  $('roleSelect').value = role
  $('roleSelect').onchange = (e) => {
    const u = new URL(location.href)
    u.searchParams.delete('role')
    u.searchParams.set('user', e.target.value)
    location.assign(u)
  }
  $('menu').innerHTML = icon('menu')
  $('menu').ariaLabel = t('Gezinme', 'Navigation')
  $('menu').onclick = () => $('side').classList.toggle('open')
  $('heroKicker').innerHTML =
    icon('campus', 16) +
    ' PAÜ / ' +
    t('KAYIP EŞYA MERKEZİ', 'LOST PROPERTY OFFICE') +
    ' <span class="demo-badge">' +
    t('DEMO VERİSİ · 60 gün örnek geçmiş', 'DEMO DATA · 60 days sample history') +
    '</span>'
  $('metricsTitle').textContent = t('Operasyon özeti', 'Operations summary')
  $('periodLabel').innerHTML =
    '<small class="history-note">' +
    t('Örnek geçmiş + canlı bildirimler', 'Simulated history + live reports') +
    '</small>' +
    icon('calendar', 16) +
    '<select id="period" aria-label="' +
    t('Tarih aralığı', 'Reporting period') +
    '">' +
    [7, 30, 60]
      .map(
        (n) =>
          '<option value="' +
          n +
          '" ' +
          (n === 60 ? 'selected' : '') +
          '>' +
          t('Son ' + n + ' gün', 'Last ' + n + ' days') +
          '</option>',
      )
      .join('') +
    '</select>'
  $('period').onchange = (e) => {
    state.days = Number(e.target.value)
    updateMap()
    loadStats()
  }
  let topo = ''
  for (let n = 0; n < 26; n++) {
    const pts = []
    for (let i = 0; i <= 140; i++) {
      const a = (i * Math.PI) / 70
      const r =
        (10 + n * 7) *
        (1 + 0.15 * Math.cos(3 * a + 0.25) + 0.08 * Math.sin(5 * a))
      pts.push(
        [
          (325 + 1.54 * r * Math.cos(a)).toFixed(1),
          (80 + r * Math.sin(a)).toFixed(1),
        ].join(','),
      )
    }
    topo +=
      '<path d="M' +
      pts.join(' ') +
      'Z" fill="none" stroke="' +
      (n % 4 === 0 ? '#7d9a74' : '#637e60') +
      '" stroke-width="' +
      (n % 4 === 0 ? 1 : 0.6) +
      '"/>'
  }
  $('contours').innerHTML =
    topo +
    '<path d="M148 104 213 76 248 91 315 57" stroke="#e4a4bb" fill="none" stroke-width="1.8" stroke-dasharray="4 3"/>' +
    [
      [148, 104],
      [213, 76],
      [248, 91],
      [315, 57],
    ]
      .map(
        ([x, y], i) =>
          '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="' +
          (i === 3 ? 7 : 4) +
          '" fill="#284032" stroke="#edbfd2" stroke-width="2"/>',
      )
      .join('')
  makePanels()
  formScreen()
  updateMap()
  renderStats(null)
  renderClaims()
  live()
  $('mapTools').onclick = (e) => {
    const k = e.target.closest('[data-layer]')?.dataset.layer
    if (!k) return
    if (state.layers.has(k)) state.layers.delete(k)
    else state.layers.add(k)
    updateMap()
  }
  addEventListener('hashchange', formScreen)
}
function metrics(k = {}) {
  const defs = [
    [
      'lostTotal',
      t('Kayıp bildirimi', 'Lost reports'),
      'radar',
      '#a34e26',
      '#faeade',
      '',
    ],
    [
      'foundTotal',
      t('Bulunan eşya', 'Found items'),
      'box',
      '#3d7650',
      '#e5f0e2',
      '',
    ],
    [
      'returnedTotal',
      t('Teslim edilen', 'Returned'),
      'return',
      '#876443',
      '#f2e9df',
      '',
    ],
    [
      'recoveryRate',
      t('Geri kazanım', 'Recovery rate'),
      'trend',
      '#4e7651',
      '#e7efdf',
      '%',
    ],
    [
      'medianHoursToReturn',
      t('Medyan süre', 'Median return'),
      'clock',
      '#687766',
      '#edf0e6',
      t('sa', 'h'),
    ],
    ['heldNow', t('Danışmada', 'At desks'), 'inbox', '#426554', '#e3ece4', ''],
    [
      'aiAutoMatchShare',
      t('YZ eşleşme payı', 'AI match share'),
      'spark',
      '#a13770',
      '#fae7f2',
      '%',
    ],
  ]
  $('kpis').innerHTML = defs
    .map(
      ([key, label, sym, c, w, unit]) =>
        '<div class="metric" style="--tint:' +
        c +
        ';--wash:' +
        w +
        '"><div class="metric-top"><span class="metric-icon">' +
        icon(sym, 15) +
        '</span></div><div class="metric-value">' +
        fmt(k[key]) +
        '<small>' +
        unit +
        '</small></div><span class="metric-label">' +
        label +
        '</span></div>',
    )
    .join('')
}
const noData = () =>
  '<p class="muted">' + t('Yeterli veri yok.', 'Not enough data.') + '</p>'
const series = [
  [tLost, '#c4501a', 'lost'],
  [tFound, '#1e7f4f', 'found'],
  [tReturned, '#8a5a2b', 'returned'],
]
function seriesKey() {
  return series
    .map(
      ([label, c]) =>
        '<span><i style="--series:' + c + '"></i>' + label + '</span>',
    )
    .join('')
}
function renderStats(data) {
  metrics(data?.kpis)
  if (!data) return
  const cats = [...data.byCategory].sort((a, b) => b.lost - a.lost)
  const max = Math.max(
    1,
    ...cats.map((x) => Math.max(x.lost, x.found, x.returned)),
  )
  $('body-category').innerHTML = cats.length
    ? '<p class="chart-summary">' +
      t('İlk sırada ', 'Most lost · ') +
      escapeHTML(category(cats[0].category)) +
      ' · ' +
      fmt(cats[0].lost) +
      '</p><div class="series-key">' +
      seriesKey() +
      '</div><div class="bars">' +
      cats
        .map(
          (r) =>
            '<div class="bar-row"><span>' +
            escapeHTML(category(r.category)) +
            '</span><div class="multi-bars">' +
            series
              .map(
                ([, color, key]) =>
                  '<i style="width:' +
                  Math.min(100, (100 * r[key]) / max) +
                  '%;background:' +
                  color +
                  '"></i>',
              )
              .join('') +
            '</div><strong title="' +
            series.map(([l, , k]) => l + ' ' + r[k]).join(' · ') +
            '">' +
            [r.lost, r.found, r.returned].map(fmt).join(' / ') +
            '</strong></div>',
        )
        .join('') +
      '</div>'
    : noData()
  const eligible = cats
    .filter((c) => c.medianHoursToReturn != null)
    .sort((a, b) => b.medianHoursToReturn - a.medianHoursToReturn)
  const slow = Math.max(1, ...eligible.map((c) => c.medianHoursToReturn))
  $('body-return').innerHTML = eligible.length
    ? '<div class="bars return-bars">' +
      eligible
        .map(
          (r) =>
            '<div class="bar-row"><span>' +
            escapeHTML(category(r.category)) +
            '</span><div class="track"><i style="width:' +
            (100 * r.medianHoursToReturn) / slow +
            '%"></i></div><strong>' +
            fmt(r.medianHoursToReturn) +
            ' ' +
            t('sa', 'h') +
            ' · ' +
            fmt(r.recoveryRate) +
            '%</strong></div>',
        )
        .join('') +
      '</div>'
    : noData()
  const heats = (arr, labels) => {
    const peak = Math.max(1, ...arr)
    return arr
      .map((n, i) => {
        const colors = [
          '#e7ece4',
          '#f8ebbf',
          '#e3bc69',
          '#cd8656',
          '#a74659',
          '#802557',
        ]
        const level = n ? Math.min(5, Math.ceil((5 * n) / peak)) : 0
        return (
          '<div style="--heat:' +
          colors[level] +
          ';--txt:' +
          (level > 3 ? 'white' : '#25352b') +
          '"><b>' +
          fmt(n) +
          '</b>' +
          labels[i] +
          '</div>'
        )
      })
      .join('')
  }
  const hours = data.byHour,
    peak = hours.indexOf(Math.max(...hours))
  $('body-hours').innerHTML =
    '<p class="chart-summary">' +
    t('En yoğun saat', 'Peak hour') +
    ' · ' +
    String(peak).padStart(2, '0') +
    ':00</p><div class="hour-strip">' +
    heats(
      hours,
      hours.map((_, i) => String(i).padStart(2, '0')),
    ) +
    '</div><div class="weekday">' +
    heats(
      data.byWeekday,
      t(
        ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'],
        ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      ),
    ) +
    '</div>'
  $('body-aging').innerHTML = data.aging.length
    ? '<div class="table-scroll">' +
      [...data.aging]
        .sort((a, b) => b.days - a.days)
        .map(
          (r) =>
            '<div class="aging-line"><div><b>' +
            escapeHTML(r.title) +
            '</b><small>' +
            escapeHTML(placesById(r.heldAtPlaceId)) +
            '</small></div><span class="tag">' +
            fmt(r.days) +
            ' ' +
            t('gün', 'days') +
            '</span></div>',
        )
        .join('') +
      '</div>'
    : noData()
  renderPlaces()
  renderDesks()
  renderTrend(data.daily)
}
function renderTrend(daily) {
  $('trendKey').innerHTML = seriesKey()
  const dates = daily.slice(-30)
  const sets = series.map(([label, color, key]) => ({
    label,
    borderColor: color,
    backgroundColor: color,
    data: dates.map((row) => row[key]),
    pointRadius: 0,
    pointHoverRadius: 4,
    borderWidth: 2,
    tension: 0.22,
  }))
  $('trendChart').ariaLabel = series
    .map(
      ([label, , key]) =>
        label + ' ' + fmt(dates.reduce((n, r) => n + r[key], 0)),
    )
    .join(', ')
  if (chart) {
    chart.data.labels = dates.map((r) => day(r.date))
    chart.data.datasets = sets
    chart.update('none')
    return
  }
  chart = new Chart($('trendChart'), {
    type: 'line',
    data: { labels: dates.map((r) => day(r.date)), datasets: sets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { display: false } },
      scales: {
        x: {
          grid: { display: false },
          ticks: { maxTicksLimit: 5, maxRotation: 0, font: { size: 10 } },
        },
        y: {
          beginAtZero: true,
          grid: { color: '#e4e9e0' },
          ticks: { precision: 0, font: { size: 10 } },
        },
      },
    },
  })
}
function renderDesks() {
  if (!state.stats) return
  const desks = state.stats.byPlace
    .filter((r) =>
      state.places.some((p) => p.id === r.placeId && p.isOfficialDesk),
    )
    .sort((a, b) => b.heldNow - a.heldNow)
  $('deskSummary').innerHTML =
    '<div class="desk-summary"><strong>' +
    t('Danışma envanteri', 'Desk inventory') +
    '</strong>' +
    desks
      .slice(0, 3)
      .map(
        (d) =>
          '<button data-place="' +
          escapeHTML(d.placeId) +
          '">' +
          escapeHTML(placesById(d.placeId)) +
          '<b>' +
          fmt(d.heldNow) +
          '</b></button>',
      )
      .join('') +
    '</div>'
}
function renderPlaces() {
  if (!state.stats) return
  const fields = [
    ['placeId', t('Konum', 'Place')],
    ['lost', tLost],
    ['found', tFound],
    ['heldNow', t('Emanet', 'Held')],
  ]
  const list = [...state.stats.byPlace].sort(
    (a, b) =>
      (state.sort === 'placeId'
        ? placesById(a.placeId).localeCompare(placesById(b.placeId), locale)
        : a[state.sort] - b[state.sort]) * (state.desc ? -1 : 1),
  )
  $('body-places').innerHTML =
    '<div class="table-scroll"><table><thead><tr>' +
    fields
      .map(
        ([key, l]) =>
          '<th><button data-sort="' +
          key +
          '">' +
          l +
          (state.sort === key ? (state.desc ? ' ↓' : ' ↑') : '') +
          '</button></th>',
      )
      .join('') +
    '</tr></thead><tbody>' +
    list
      .map(
        (r) =>
          '<tr><td><button class="place-link" data-place="' +
          escapeHTML(r.placeId) +
          '">' +
          escapeHTML(placesById(r.placeId)) +
          '</button></td><td>' +
          fmt(r.lost) +
          '</td><td>' +
          fmt(r.found) +
          '</td><td>' +
          fmt(r.heldNow) +
          '</td></tr>',
      )
      .join('') +
    '</tbody></table></div>'
}
const verdicts = {
  approve: t('Onay önerisi', 'Approve'),
  reject: t('Ret önerisi', 'Reject'),
  unsure: t('Belirsiz', 'Unsure'),
}
function draftFor(id) {
  if (!state.drafts.has(id))
    state.drafts.set(id, { action: null, note: '', busy: false, detail: false })
  return state.drafts.get(id)
}
function renderClaims(force = false) {
  if (!state.claimsLoaded) {
    $('head-claims').textContent = '—'
    $('claimsRows').innerHTML =
      '<p class="muted">' +
      t('Talepler yükleniyor…', 'Loading claims…') +
      '</p>'
    return
  }
  const rows = state.claims
  $('head-claims').innerHTML =
    '<span class="tag">' +
    fmt(rows.length) +
    ' ' +
    t('bekliyor', 'waiting') +
    '</span>'
  const html =
    [...state.done.values()]
      .map((done) => '<div class="notice">' + escapeHTML(done) + '</div>')
      .join('') +
    rows
      .map((c) => {
        const draft = draftFor(c.id),
          a = c.ai || {},
          post = c.post || {}
        const opposing =
          (draft.action === 'approved' && a.verdict === 'reject') ||
          (draft.action === 'rejected' && a.verdict === 'approve')
        const decisionText =
          draft.action === 'approved'
            ? t('Onayı tamamla', 'Confirm approval')
            : t('Reddi tamamla', 'Confirm rejection')
        const review = draft.action
          ? '<div class="claim-edit">' +
            (opposing
              ? '<p>' +
                t(
                  'Bu karar yapay zekâ önerisini geçersiz kılar. Devam edilsin mi?',
                  'This overrides the AI recommendation. Continue?',
                ) +
                '</p>'
              : '') +
            '<label for="note-' +
            escapeHTML(c.id) +
            '">' +
            (draft.action === 'rejected'
              ? t(
                  'Öğrencinin göreceği ret gerekçesi',
                  'Reason the student will see',
                )
              : t('Teslim notu (isteğe bağlı)', 'Pickup note (optional)')) +
            '</label><textarea id="note-' +
            escapeHTML(c.id) +
            '" data-note maxlength="500">' +
            escapeHTML(draft.note) +
            '</textarea><div class="claim-actions"><button class="primary" data-act="confirm" ' +
            (draft.busy ? 'disabled' : '') +
            '>' +
            decisionText +
            '</button><button class="soft-button" data-act="cancel" ' +
            (draft.busy ? 'disabled' : '') +
            '>' +
            t('Vazgeç', 'Cancel') +
            '</button></div></div>'
          : '<div class="claim-actions"><button class="primary" data-act="approved">' +
            icon('check', 14) +
            t('Onayla ve kod ver', 'Approve and issue code') +
            '</button><button class="soft-button" data-act="rejected">' +
            t('Reddet', 'Reject') +
            '</button></div>'
        return (
          '<div class="claim" data-claim="' +
          escapeHTML(c.id) +
          '"><div class="claim-head">' +
          thumb(post) +
          '<div><h3>' +
          escapeHTML(post.analysis?.title || c.foundId) +
          '</h3><small>' +
          escapeHTML(c.claimant?.name || c.claimantId) +
          ' · ' +
          escapeHTML(placesById(post.heldAtPlaceId)) +
          ' · ' +
          time(c.createdAt) +
          '</small></div></div><blockquote>“' +
          escapeHTML(c.answer) +
          '”</blockquote><details ' +
          (draft.detail ? 'open' : '') +
          '><summary>' +
          icon('lock', 12) +
          ' ' +
          t(
            'Personele özel ayırt edici bilgi',
            'Staff-only verification detail',
          ) +
          '</summary><p>' +
          escapeHTML(
            c.secretDetail || t('Ek bilgi yok.', 'No detail recorded.'),
          ) +
          '</p></details><div class="ai-verdict"><b>' +
          t('YZ', 'AI') +
          ' · ' +
          escapeHTML(verdicts[a.verdict] || '') +
          ' · ' +
          fmt(a.confidence) +
          '%</b><p>' +
          escapeHTML(a.reason) +
          '</p><small>' +
          escapeHTML(providerLabel(a.provider)) +
          '</small></div>' +
          review +
          '</div>'
        )
      })
      .join('')
  const result =
    html ||
    '<div class="empty-state"><span class="empty-icon">' +
      icon('inbox', 24) +
      '</span><b>' +
      t('Bekleyen talep yok', 'Queue is clear') +
      '</b><p>' +
      t(
        'Yeni sahiplik talepleri burada görünür.',
        'New ownership claims appear here.',
      ) +
      '</p></div>'
  if (force || result !== lastClaimsHTML) {
    if (
      !force &&
      $('claimsRows').contains(document.activeElement) &&
      document.activeElement.matches('textarea')
    )
      return
    $('claimsRows').innerHTML = result
    lastClaimsHTML = result
    $('claimsRows')
      .querySelectorAll('details')
      .forEach(
        (el) =>
          (el.ontoggle = () => {
            draftFor(el.closest('[data-claim]').dataset.claim).detail = el.open
          }),
      )
  }
}
function providerLabel(provider) {
  return /fallback|rule/i.test(String(provider))
    ? t('Kural tabanlı yedek sistem', 'Rule-based fallback')
    : String(provider || '—')
}
async function submitDecision(id) {
  const draft = draftFor(id),
    claim = state.claims.find((c) => c.id === id)
  if (!claim || draft.busy) return
  if (draft.action === 'rejected' && !draft.note.trim()) {
    notice(
      t('Ret gerekçesini yazın.', 'Enter a reason for rejecting the claim.'),
    )
    $('note-' + id)?.focus()
    return
  }
  draft.busy = true
  renderClaims(true)
  try {
    const decided = await api(
      '/claims/' + encodeURIComponent(id) + '/decision',
      role,
      { decision: draft.action, note: draft.note.trim() },
    )
    const name = claim.claimant?.name || claim.claimantId
    const message =
      decided.status === 'approved'
        ? t(
            name + ' için ' + decided.pickupCode + ' teslim kodu gönderildi.',
            'Pickup code ' + decided.pickupCode + ' sent to ' + name + '.',
          )
        : t(
            'Talep reddedildi. Öğrenci bilgilendirildi.',
            'Claim rejected. The student has been notified.',
          )
    state.claims = state.claims.filter((c) => c.id !== id)
    state.done.set(id, message)
    state.drafts.delete(id)
    renderClaims(true)
    notice(message)
    setTimeout(() => {
      state.done.delete(id)
      renderClaims(true)
    }, 4000)
    loadStats()
    loadEvents()
    loadRecent()
  } catch (error) {
    draft.busy = false
    renderClaims(true)
    notice(error.message)
    loadClaims()
  }
}
function renderRecent(list) {
  state.found = list
  $('body-recent').innerHTML = list.length
    ? '<div class="rows">' +
      list
        .slice(0, 5)
        .map(
          (p) =>
            '<div class="item-line">' +
            thumb(p) +
            '<div><b>' +
            escapeHTML(p.analysis.title) +
            '</b><small>' +
            escapeHTML(placesById(p.foundPlaceId)) +
            ' · ' +
            day(p.createdAt) +
            ' ' +
            time(p.createdAt) +
            '</small></div>' +
            (Date.now() - new Date(p.createdAt).getTime() < 60000
              ? '<span class="tag">' + t('Yeni', 'Just posted') + '</span>'
              : '') +
            '</div>',
        )
        .join('') +
      '</div>'
    : noData()
}
function renderInsights(data) {
  state.insights = data
  const caption = /fallback|rule/i.test(data.provider)
    ? t(
        'Kural tabanlı yedek sistem ile üretildi.',
        'Generated using the rule-based fallback.',
      )
    : providerLabel(data.provider) +
      (data.ms ? ' · ' + fmt(data.ms / 1000) + ' s' : '')
  $('body-insights').innerHTML =
    '<ul class="insight-list">' +
    data.insights.map((text) => '<li>' + escapeHTML(text) + '</li>').join('') +
    '</ul><p class="muted" style="margin-top:8px">' +
    escapeHTML(caption) +
    '</p>'
}
const eventNames = {
  scored: t('Puanlama', 'Scored'),
  notified: t('Bildirim', 'Notified'),
  sweep: t('Tarama', 'Sweep'),
  claim_judged: t('Sahiplik kontrolü', 'Claim judged'),
  staff_decision: t('Personel kararı', 'Staff decision'),
  provider_fallback: t('Yedek sağlayıcı', 'Provider fallback'),
}
function renderEvents(events) {
  state.events = events
    .slice()
    .sort((a, b) => String(b.at).localeCompare(String(a.at)))
    .slice(0, 50)
  $('body-engine').innerHTML = state.events.length
    ? '<div class="engine-log">' +
      state.events
        .map(
          (e) =>
            '<div class="event"><time>' +
            time(e.at) +
            '</time><strong>' +
            escapeHTML(eventNames[e.kind] || e.kind) +
            '</strong>' +
            escapeHTML(e.text) +
            (e.provider
              ? ' <small>· ' +
                escapeHTML(providerLabel(e.provider)) +
                '</small>'
              : '') +
            '</div>',
        )
        .join('') +
      '</div>'
    : '<p class="muted">' +
      t('Eşleştirme olayları bekleniyor.', 'Waiting for matching activity.') +
      '</p>'
}
function renderProviders() {
  if (!admin) return
  const names = {
    openrouter: 'OpenRouter',
    openai: 'OpenAI',
    groq: 'Groq',
    google: 'Google',
    custom: t('Özel', 'Custom'),
  }
  const props = [
    ['baseURL', t('API adresi', 'Base URL')],
    ['textModel', t('Metin modeli', 'Text model')],
    ['visionModel', t('Görüntü modeli', 'Vision model')],
    ['apiKey', t('API anahtarı', 'API key')],
  ]
  $('body-provider').innerHTML =
    '<form id="providerForm" autocomplete="off">' +
    state.config
      .map((p, i) => {
        const test = state.tests.find((r) => r.id === p.id)
        const status = !p.enabled
          ? t('Kapalı', 'Disabled')
          : !p.configured
            ? t('Anahtar eksik', 'No key')
            : p.ok
              ? t('Hazır', 'Ready')
              : t('Hata', 'Error')
        return (
          '<fieldset data-provider="' +
          escapeHTML(p.id) +
          '"><div class="provider-header"><b>' +
          String(i + 1).padStart(2, '0') +
          ' · ' +
          escapeHTML(names[p.id] || p.id) +
          '</b><button type="button" data-move="-1" ' +
          (i === 0 ? 'disabled' : '') +
          ' aria-label="' +
          t('Yukarı taşı', 'Move up') +
          '">↑</button><button type="button" data-move="1" ' +
          (i === state.config.length - 1 ? 'disabled' : '') +
          ' aria-label="' +
          t('Aşağı taşı', 'Move down') +
          '">↓</button><label><input type="checkbox" name="enabled" ' +
          (p.enabled ? 'checked' : '') +
          '> ' +
          t('Etkin', 'Enabled') +
          '</label><span class="tag">' +
          status +
          '</span></div><div class="provider-inputs">' +
          props
            .map(
              ([key, label]) =>
                '<label>' +
                label +
                '<input name="' +
                key +
                '" type="' +
                (key === 'apiKey' ? 'password' : 'text') +
                '" ' +
                (key === 'baseURL' ? 'readonly' : '') +
                ' value="' +
                escapeHTML(key === 'apiKey' ? p.newKey || '' : p[key] || '') +
                '" placeholder="' +
                escapeHTML(
                  key === 'apiKey'
                    ? p.configured
                      ? '••••' + String(p.apiKey || '').slice(-4)
                      : '—'
                    : '—',
                ) +
                '"></label>',
            )
            .join('') +
          '</div>' +
          (test
            ? '<p class="provider-test">' +
              (test.ok
                ? t('Bağlantı başarılı', 'Connection successful')
                : t('Bağlantı başarısız', 'Connection failed')) +
              ' · ' +
              fmt(test.ms) +
              ' ms ' +
              escapeHTML(test.error || '') +
              '</p>'
            : '') +
          '</fieldset>'
        )
      })
      .join('') +
    '<div class="provider-actions"><button class="primary" type="submit">' +
    t('Ayarları kaydet', 'Save settings') +
    '</button><button class="soft-button" type="button" id="testProviders">' +
    t('Tümünü test et', 'Test all') +
    '</button></div></form>'
  $('providerForm').onsubmit = async (e) => {
    e.preventDefault()
    collectProviders()
    const btn = e.submitter
    btn.disabled = true
    try {
      const result = await api('/admin/ai-config', role, {
        providers: state.config.map((p) => ({
          id: p.id,
          enabled: p.enabled,
          baseURL: p.baseURL,
          visionModel: p.visionModel || null,
          textModel: p.textModel,
          apiKey: p.newKey || '',
        })),
      })
      state.config = result.providers
      state.tests = []
      renderProviders()
      notice(t('Ayarlar kaydedildi.', 'Settings saved.'))
    } catch (err) {
      notice(err.message)
      btn.disabled = false
    }
  }
  $('testProviders').onclick = async (e) => {
    const button = e.currentTarget
    button.disabled = true
    button.textContent = t('Test ediliyor…', 'Testing…')
    try {
      const result = await api('/admin/ai-test', role, {})
      collectProviders()
      state.tests = result.results
      renderProviders()
    } catch (err) {
      button.disabled = false
      button.textContent = t('Tümünü test et', 'Test all')
      notice(err.message)
    }
  }
  $('providerForm').onclick = (e) => {
    const btn = e.target.closest('[data-move]')
    if (!btn) return
    collectProviders()
    const i = state.config.findIndex(
        (p) => p.id === btn.closest('fieldset').dataset.provider,
      ),
      j = i + Number(btn.dataset.move)
    if (j < 0 || j >= state.config.length) return
    ;[state.config[i], state.config[j]] = [state.config[j], state.config[i]]
    renderProviders()
  }
}
function collectProviders() {
  $('providerForm')
    .querySelectorAll('fieldset')
    .forEach((f) => {
      const p = state.config.find((p) => p.id === f.dataset.provider)
      p.enabled = f.elements.enabled.checked
      p.textModel = f.elements.textModel.value
      p.visionModel = f.elements.visionModel.value
      p.newKey = f.elements.apiKey.value
    })
}
const loadStats = () => {
  const days = state.days
  return refresh('stats-' + days, '/stats?days=' + days, (data) => {
    if (days !== state.days) return
    state.stats = data
    const stamp = JSON.stringify(data)
    if (stamp !== lastStats) {
      renderStats(data)
      lastStats = stamp
    }
  })
}
const loadClaims = () =>
  refresh('claims', '/claims?status=pending_staff', (data) => {
    state.claims = data
    state.claimsLoaded = true
    renderClaims()
  })
const loadRecent = () => refresh('recent', '/found?status=all', renderRecent)
const loadEvents = () => refresh('events', '/engine/events', renderEvents)
const loadInsights = () => {
  const button = $('refreshInsights')
  button.disabled = true
  return refresh('insights', '/stats/insights', renderInsights).finally(
    () => (button.disabled = false),
  )
}
async function start() {
  makeShell()
  $('panels').addEventListener('input', (e) => {
    if (e.target.matches('[data-note]'))
      draftFor(e.target.closest('[data-claim]').dataset.claim).note =
        e.target.value
  })
  $('panels').addEventListener('click', (e) => {
    const place = e.target.closest('[data-place]')?.dataset.place,
      sort = e.target.closest('[data-sort]')?.dataset.sort,
      act = e.target.closest('[data-act]')?.dataset.act
    if (place) {
      state.focus = place
      if ($('panel-map').hidden) location.hash = 'overview'
      updateMap()
      setTimeout(
        () =>
          $('panel-map').scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          }),
        60,
      )
    }
    if (sort) {
      state.desc = state.sort === sort ? !state.desc : sort !== 'placeId'
      state.sort = sort
      renderPlaces()
    }
    if (act) {
      const id = e.target.closest('[data-claim]').dataset.claim
      const d = draftFor(id)
      if (act === 'confirm') {
        submitDecision(id)
        return
      }
      d.action = act === 'cancel' ? null : act
      renderClaims(true)
      if (d.action === 'rejected') $('note-' + id)?.focus()
    }
  })
  await refresh('places', '/places', (list) => {
    state.places = list
  })
  await Promise.all([
    loadStats(),
    loadClaims(),
    loadRecent(),
    loadEvents(),
    loadInsights(),
    admin
      ? refresh('provider', '/admin/ai-config', (data) => {
          state.config = data.providers
          renderProviders()
        })
      : Promise.resolve(),
  ])
}
start()
setInterval(() => {
  if (!state.places.length)
    refresh('places', '/places', (list) => {
      state.places = list
      renderStats(state.stats)
    })
  loadStats()
  if (fail.has('provider') && admin)
    refresh('provider', '/admin/ai-config', (data) => {
      state.config = data.providers
      renderProviders()
    })
}, 15000)
setInterval(loadClaims, 3000)
setInterval(loadEvents, 2000)
setInterval(loadRecent, 5000)
