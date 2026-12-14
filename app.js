(() => {
  const CFG = window.CONFIG || {};
  const INFS = window.INFLUENCERS;
  INFS.forEach(f => {
    f.events.sort((a, b) => a.date.localeCompare(b.date));
    f.byDate = Object.fromEntries(f.events.map(e => [e.date, e]));
  });
  const byId = Object.fromEntries(INFS.map(f => [f.id, f]));
  const $ = s => document.querySelector(s);
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const md = date => `${+date.slice(5, 7)}/${+date.slice(8)}`;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const enc = encodeURIComponent;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const TODAY = ymd(new Date());

  const TYPES = {
    popup:    { icon: '🛍️', label: '팝업스토어' },
    fanmeet:  { icon: '💖', label: '팬미팅' },
    shoot:    { icon: '🎬', label: '촬영' },
    festival: { icon: '🎤', label: '공연·행사' },
    travel:   { icon: '📸', label: '여행·브이로그' },
    tourney:   { icon: '🃏', label: '토너먼트' },
    satellite: { icon: '🎟️', label: '새틀라이트' },
    bounty:    { icon: '🎯', label: '바운티' },
    team:      { icon: '⚔️', label: '팀전' },
  };
  const modeFor = km => km < 3 ? { k: 'walk', t: '걸어가는 중' }
    : km < 60 ? { k: 'taxi', t: '택시 타고 이동 중' }
    : km < 400 ? { k: 'train', t: 'KTX 타고 이동 중' }
    : { k: 'plane', t: '비행기 타고 이동 중' };

  function km(a, b) {
    const R = 6371, r = x => x * Math.PI / 180;
    const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const fmtKm = d => d < 1 ? `${Math.round(d * 1000)}m` : d < 100 ? `${d.toFixed(1)}km` : `${Math.round(d).toLocaleString()}km`;
  const face = f => f.photo ? `<img src="${esc(f.photo)}" alt="">` : window.headSVG(f);
  const evKey = (f, e) => `${f.id}:${e.date}`;

  // ---------- 주소 ----------
  const ROOT = document.querySelector('meta[name=root]')?.content || '';
  const PAGE_ID = document.querySelector('meta[name=page-id]')?.content || '';
  const HTTP = location.protocol.startsWith('http');
  const SITE_PATH = new URL(ROOT || './', location.href).pathname.replace(/index\.html$/, '');
  const SITE = HTTP ? location.origin + SITE_PATH : CFG.SITE_URL;
  const BASE = new URL(ROOT || './', location.href).href;
  const asset = p => new URL(p, BASE).href;
  const pageUrl = (id, date) => SITE + (id ? id + '/' : '') + (date ? '#' + date : '');
  // 주소가 /아이디/ 로 바뀌어도 아이콘·매니페스트 경로가 틀어지지 않게 절대 경로로 고정
  document.querySelectorAll('link[rel=icon], link[rel=apple-touch-icon], link[rel=manifest]').forEach(l => { l.href = l.href; });

  // ---------- 이 기기에 저장되는 것 (팔로우, 갈게요, 스탬프) ----------
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('eodiga:' + k)) ?? d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('eodiga:' + k, JSON.stringify(v)); } catch (e) { /* 저장 불가 환경 */ } },
  };
  const follows = new Set(store.get('follows', []));
  const going = new Set(store.get('going', []));
  let stamps = store.get('stamps', []);

  // ---------- 서버 카운터 (Supabase 연결 시) ----------
  const API = CFG.SUPABASE_URL && CFG.SUPABASE_KEY ? CFG.SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/' : null;
  const HDR = API ? { apikey: CFG.SUPABASE_KEY, Authorization: 'Bearer ' + CFG.SUPABASE_KEY, 'Content-Type': 'application/json' } : null;
  const counts = {};
  async function loadCounts(pattern) {
    if (!API) return;
    try {
      const r = await fetch(`${API}counters?select=key,n&key=like.${enc(pattern)}`, { headers: HDR });
      if (r.ok) (await r.json()).forEach(x => { counts[x.key] = x.n; });
    } catch (e) { /* 오프라인이면 숫자 없이 진행 */ }
  }
  async function bump(key, d = 1) {
    counts[key] = Math.max(0, (counts[key] || 0) + d);
    if (!API) return;
    try {
      const r = await fetch(`${API}rpc/bump`, { method: 'POST', headers: HDR, body: JSON.stringify({ k: key, d }) });
      const n = await r.json();
      if (typeof n === 'number') counts[key] = n;
    } catch (e) { /* 다음 접속 때 서버 값으로 맞춰짐 */ }
  }
  const goN = (f, e) => Math.max(counts['go:' + evKey(f, e)] || 0, going.has(evKey(f, e)) ? 1 : 0);

  // ---------- 시간·D-day ----------
  function times(e) {
    const m = [...String(e.time || '').matchAll(/(\d{1,2}):(\d{2})/g)].map(x => +x[1] * 60 + +x[2]);
    return { s: m[0] ?? 0, e: m[1] ?? (m[0] != null ? Math.min(m[0] + 300, 1439) : 1440) };
  }
  function status(e) {
    if (e.date < TODAY) return { k: 'past', t: '종료' };
    if (e.date === TODAY) {
      const now = new Date(), cur = now.getHours() * 60 + now.getMinutes(), t = times(e);
      return cur > t.e ? { k: 'past', t: '종료' } : cur >= t.s ? { k: 'live', t: '● LIVE' } : { k: 'today', t: '오늘' };
    }
    const n = Math.round((new Date(e.date + 'T00:00') - new Date(TODAY + 'T00:00')) / 864e5);
    return { k: n <= 7 ? 'soon' : '', t: 'D-' + n };
  }
  const ddHtml = e => { const s = status(e); return `<span class="dd ${s.k}">${s.t}</span>`; };

  // ---------- 상태 ----------
  let selDate = TODAY, focusId = null, onlyFollow = false, runId = 0, me = null;
  const pool = () => onlyFollow ? INFS.filter(f => follows.has(f.id)) : INFS;

  // ---------- 지도 ----------
  const map = L.map('map', { zoomControl: false, maxZoom: 18 }).setView([36.3, 127.8], 7);
  const base = L.maplibreGL({
    style: 'https://tiles.openfreemap.org/styles/liberty',
    attribution: '<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  const gl = base.getMaplibreMap();
  gl.on('load', () => gl.getStyle().layers.forEach(l => {
    if (l.type === 'symbol' && JSON.stringify(l.layout?.['text-field'] || '').includes('name'))
      gl.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:ko'], ['get', 'name']]);
  }));
  map.attributionControl.setPrefix(false);
  // 아래쪽 카드·날짜 바에 캐릭터가 가려지지 않도록 지도 중심을 위로 올려 잡는다
  const PADB = () => Math.min(innerHeight * 0.5, 120 + $('#strip').offsetHeight + 230);
  const FIT = () => ({ paddingTopLeft: [30, 150], paddingBottomRight: [70, PADB()] });
  const centerFor = (to, zoom) => map.unproject(map.project([to.lat, to.lng], zoom).add([0, (PADB() - 150) / 2]), zoom);
  const trails = L.layerGroup().addTo(map), pins = L.layerGroup().addTo(map), fans = L.layerGroup().addTo(map);

  const chars = new Map();
  function charOf(f) {
    let m = chars.get(f.id);
    if (!m) {
      m = L.marker([f.base.lat, f.base.lng], {
        zIndexOffset: 1000,
        icon: L.divIcon({
          className: '', iconSize: [64, 98], iconAnchor: [32, 94],
          html: `<div class="char" style="--c:${f.color}"><div class="tag">${esc(f.name)}</div><div class="body">${f.photo ? `<img src="${esc(f.photo)}" alt="">` : window.charSVG(f, 'idle')}</div><div class="badge"></div></div>`,
        }),
      });
      m.on('click', () => { if (focusId === f.id) cheer(f); else { stopPlay(); setFocus(f.id); } });
      chars.set(f.id, m);
    }
    return m;
  }
  // state: idle | rest | walk | taxi | train | plane
  function setChar(f, state, badge, flip, live) {
    const el = charOf(f).getElement()?.querySelector('.char');
    if (!el) return;
    if (!f.photo) el.querySelector('.body').innerHTML = window.charSVG(f, state);
    el.querySelector('.badge').textContent = badge || '';
    el.classList.toggle('moving', state !== 'idle' && state !== 'rest');
    el.classList.toggle('flip', !!flip);
    el.classList.toggle('live', !!live);
  }
  const posOf = f => { const p = charOf(f).getLatLng(); return { lat: p.lat, lng: p.lng }; };
  const arrive = (f, ev) => setChar(f, ev ? 'idle' : 'rest', ev ? TYPES[ev.type].icon : '', false, ev && status(ev).k === 'live');

  async function move(f, to, id, delay) {
    const m = charOf(f), from = posOf(f), d = km(from, to);
    if (!map.hasLayer(m)) m.addTo(map);
    if (d < 0.05) return true;
    setChar(f, modeFor(d).k, '', to.lng < from.lng);
    await sleep(delay);
    if (id !== runId) return false;
    const line = L.polyline([[from.lat, from.lng]], { color: f.color, weight: 4, dashArray: '2 10', lineCap: 'round' }).addTo(trails);
    const dur = Math.min(3800, 1400 + Math.log10(1 + d) * 800), t0 = performance.now();
    return new Promise(res => {
      (function step(now) {
        if (id !== runId) return res(false);
        const t = Math.min(1, Math.max(0, (now - t0) / dur)), k = t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        const pos = [from.lat + (to.lat - from.lat) * k, from.lng + (to.lng - from.lng) * k];
        m.setLatLng(pos);
        line.addLatLng(pos);
        t < 1 ? requestAnimationFrame(step) : res(true);
      })(t0);
    });
  }

  // ---------- 날짜 이동 ----------
  function syncUrl() {
    const f = focusId && byId[focusId];
    document.title = f ? `${f.name} 일정 · 홀인위키` : '홀인위키 — 홀덤 인플루언서 일정 지도';
    try {
      history.replaceState(null, '', HTTP ? SITE_PATH + (focusId ? focusId + '/' : '') + '#' + selDate : '#' + (focusId || 'all') + '/' + selDate);
    } catch (e) { /* 주소를 못 바꾸는 환경이면 그대로 둔다 */ }
  }

  async function go(date) {
    selDate = date;
    const id = ++runId;
    let arrived = false;
    trails.clearLayers(); fans.clearLayers();
    document.querySelectorAll('.day').forEach(b => b.classList.toggle('sel', b.dataset.date === date));
    document.querySelector(`.day[data-date="${date}"]`)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    $('#card').classList.remove('show');
    syncUrl();
    loadCounts(`go:*:${date}`).then(() => { if (API && arrived && id === runId) { renderCard(); renderFans(); } });

    if (focusId) {
      const f = byId[focusId], ev = f.byDate[date], to = ev || f.base;
      chars.forEach((m, k) => { if (k !== f.id) m.remove(); });
      const from = posOf(f), d = km(from, to);
      charOf(f).addTo(map);
      if (d > 0.05) {
        $('#where').textContent = `${modeFor(d).t}… (${fmtKm(d)})`;
        map.flyToBounds(L.latLngBounds([from.lat, from.lng], [to.lat, to.lng]).pad(0.1), { ...FIT(), duration: 0.8, maxZoom: 16 });
      }
      if (!(await move(f, to, id, 950))) return false;
      map.flyTo(centerFor(to, ev ? 16 : 11), ev ? 16 : 11, { duration: 0.9 });
      arrive(f, ev);
      $('#where').textContent = ev ? `${md(date)} · ${ev.place}에서 ${ev.title}` : `${md(date)} · 일정 없음, ${f.base.name}에서 쉬는 중`;
    } else {
      const list = pool().filter(f => f.byDate[date]), ids = new Set(list.map(f => f.id));
      chars.forEach((m, k) => { if (!ids.has(k)) m.remove(); });
      if (list.length) {
        const pts = [];
        list.forEach(f => { const p = posOf(f), e = f.byDate[date]; pts.push([p.lat, p.lng], [e.lat, e.lng]); });
        $('#where').textContent = `${md(date)} · ${list.length}명이 행사장으로 이동 중…`;
        map.flyToBounds(L.latLngBounds(pts).pad(0.1), { ...FIT(), duration: 0.8, maxZoom: 15 });
        await Promise.all(list.map(f => move(f, f.byDate[date], id, 950)));
        if (id !== runId) return false;
        list.forEach(f => arrive(f, f.byDate[date]));
        map.flyToBounds(L.latLngBounds(list.map(f => [f.byDate[date].lat, f.byDate[date].lng])).pad(0.15), { ...FIT(), duration: 0.9, maxZoom: 14 });
        $('#where').textContent = `${md(date)} · 행사 ${list.length}건`;
      } else {
        $('#where').textContent = `${md(date)} · 등록된 일정이 없어요`;
      }
    }
    arrived = true;
    renderCard(); renderFans();
    return true;
  }

  // 행사장에 모인 팬들 ("갈게요" 인원만큼, 최대 12명)
  function renderFans() {
    fans.clearLayers();
    const list = focusId ? [byId[focusId]] : pool();
    list.forEach(f => {
      const e = f.byDate[selDate], n = e ? Math.min(goN(f, e), 12) : 0;
      if (!n) return;
      let html = '';
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + 0.6, r = 40 + (i % 3) * 13;
        html += window.fanSVG(i).replace('<svg ', `<svg style="left:${Math.round(Math.cos(a) * r - 11)}px;top:${Math.round(Math.sin(a) * r * 0.55 - 20)}px;animation-delay:${(i % 5) * -0.14}s" `);
      }
      L.marker([e.lat, e.lng], { interactive: false, zIndexOffset: 500, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="fans">${html}</div>` }) }).addTo(fans);
    });
  }

  // 캐릭터를 누르면 하트
  let cheerSent = 0;
  function cheer(f) {
    const p = map.latLngToContainerPoint(charOf(f).getLatLng()), r = $('#map').getBoundingClientRect();
    for (let i = 0; i < 6; i++) {
      const s = document.createElement('span');
      s.textContent = ['💖', '💗', '✨', '💕'][i % 4];
      s.style.cssText = `left:${r.left + p.x - 12}px;top:${r.top + p.y - 70}px;--dx:${Math.round((Math.random() - .5) * 110)}px;animation-delay:${i * 0.06}s`;
      $('#fx').appendChild(s);
      setTimeout(() => s.remove(), 1600);
    }
    if (cheerSent++ < 30) bump('cheer:' + f.id);
  }

  // ---------- 인플루언서 선택 ----------
  function setFocus(id, date) {
    focusId = id || null;
    if (date) selDate = date;
    const f = focusId && byId[focusId];
    $('#title').textContent = f ? `${f.name} · 지금 어디?` : onlyFollow ? '내 팔로우는 어디에?' : '홀인위키 · 오늘 누가 어디에?';
    renderChips();
    pins.clearLayers();
    if (f) {
      f.events.forEach(e => {
        L.marker([e.lat, e.lng], {
          icon: L.divIcon({ className: '', html: `<div class="pin${e.date < TODAY ? ' past' : ''}" style="--c:${f.color}"><span>${TYPES[e.type].icon}</span></div>`, iconSize: [34, 34], iconAnchor: [17, 34] }),
        }).addTo(pins).on('click', () => { stopPlay(); showMonth(e.date); go(e.date); });
      });
      if (!sessionStorage.getItem('v:' + f.id)) { try { sessionStorage.setItem('v:' + f.id, 1); } catch (e) { /* 무시 */ } bump('view:' + f.id); }
    }
    showMonth(selDate, true);
    go(selDate);
  }
  function renderChips() {
    const sorted = [...INFS].sort((a, b) => follows.has(b.id) - follows.has(a.id) || (counts['view:' + b.id] || 0) - (counts['view:' + a.id] || 0));
    const shown = sorted.filter((f, i) => i < 12 || follows.has(f.id) || f.id === focusId);
    $('#chips').innerHTML =
      `<button class="chip${!focusId && !onlyFollow ? ' sel' : ''}" data-id=""><em>🗺️</em>전체</button>` +
      (follows.size ? `<button class="chip${!focusId && onlyFollow ? ' sel' : ''}" data-id="*" style="--c:#ffb400"><em>★</em>팔로우</button>` : '') +
      shown.map(f => `<button class="chip${f.id === focusId ? ' sel' : ''}" data-id="${f.id}" style="--c:${f.color}">${face(f)}${esc(f.name)} <small>${follows.has(f.id) ? '★' : esc(f.category)}</small></button>`).join('') +
      (sorted.length > shown.length ? '<button class="chip" data-id="+"><em>➕</em>더보기</button>' : '');
  }
  $('#chips').addEventListener('click', e => {
    const b = e.target.closest('.chip');
    if (!b) return;
    stopPlay();
    const id = b.dataset.id;
    if (id === '+') return openExplore('people');
    onlyFollow = id === '*';
    setFocus(id === '*' ? null : id);
  });
  function toggleFollow(id) {
    follows.has(id) ? follows.delete(id) : follows.add(id);
    store.set('follows', [...follows]);
    if (!follows.size && onlyFollow) { onlyFollow = false; if (!focusId) setFocus(null); }
    renderChips();
    toast(follows.has(id) ? `★ ${byId[id].name} 팔로우! 위쪽 ‘팔로우’에서 모아볼 수 있어요.` : '팔로우를 취소했어요.');
  }

  // ---------- 길찾기 ----------
  // q(검색어)가 있는 행사는 좌표 대신 주소·상호 검색으로 연다 (좌표가 건물 단위로 정확하지 않을 수 있어서)
  const kakaoUrl = ev => ev.q ? 'https://map.kakao.com/link/search/' + enc(ev.q) : 'https://map.kakao.com/link/' +
    (me ? `from/${enc('내 위치')},${me.lat},${me.lng}/` : '') + `to/${enc(ev.place)},${ev.lat},${ev.lng}`;
  const naverWebUrl = ev => ev.q ? 'https://map.naver.com/p/search/' + enc(ev.q) : 'https://map.naver.com/index.nhn?' +
    (me ? `slng=${me.lng}&slat=${me.lat}&stext=${enc('내 위치')}&` : '') +
    `elng=${ev.lng}&elat=${ev.lat}&etext=${enc(ev.place)}&menu=route&pathType=1`;
  const naverAppUrl = ev => ev.q ? `nmap://search?query=${enc(ev.q)}&appname=${enc(location.hostname || 'influencer-map')}` : 'nmap://route/car?' +
    (me ? `slat=${me.lat}&slng=${me.lng}&sname=${enc('내 위치')}&` : '') +
    `dlat=${ev.lat}&dlng=${ev.lng}&dname=${enc(ev.place)}&appname=${enc(location.hostname || 'influencer-map')}`;
  const googleUrl = ev => `https://www.google.com/maps/dir/?api=1&destination=${ev.lat},${ev.lng}` +
    (me ? `&origin=${me.lat},${me.lng}` : '');
  function openNaver(ev) {
    if (!isMobile) return window.open(naverWebUrl(ev), '_blank', 'noopener');
    setTimeout(() => { if (!document.hidden) location.href = naverWebUrl(ev); }, 1500);
    location.href = naverAppUrl(ev);
  }
  let kakaoReady = null;
  function openKakaoNavi(ev) {
    kakaoReady = kakaoReady || new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.2/kakao.min.js';
      s.onload = () => { window.Kakao.init(CFG.KAKAO_JS_KEY); res(); };
      s.onerror = rej;
      document.head.appendChild(s);
    });
    kakaoReady.then(() => window.Kakao.Navi.start({ name: ev.place, x: ev.lng, y: ev.lat, coordType: 'wgs84' }))
      .catch(() => toast('카카오내비를 불러오지 못했어요. 카카오맵 길찾기를 이용해 주세요.'));
  }
  async function share(text, url) {
    try {
      if (navigator.share) await navigator.share({ title: '홀인위키', text, url });
      else { await navigator.clipboard.writeText(url); toast('링크를 복사했어요.'); }
    } catch (e) { /* 사용자가 공유를 취소함 */ }
  }

  // ---------- 캘린더 ----------
  const hm = n => pad(Math.floor(n / 60) % 24) + pad(n % 60);
  const icsText = s => String(s).replace(/([\\;,])/g, '\\$1');
  function icsFor(f, e) {
    const t = times(e), d = e.date.replace(/-/g, '');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//eodiga//KO', 'BEGIN:VEVENT',
      `UID:${f.id}-${e.date}@eodiga`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`,
      `DTSTART:${d}T${hm(t.s)}00`, `DTEND:${d}T${hm(Math.min(t.e, 1439))}00`,
      `SUMMARY:${icsText(`${f.name} · ${e.title}`)}`, `LOCATION:${icsText(`${e.place} (${e.address})`)}`,
      `DESCRIPTION:${icsText(pageUrl(f.id, e.date))}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  }
  function download(name, blob) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function openCalendar(f, e) {
    const t = times(e), d = e.date.replace(/-/g, '');
    const g = 'https://calendar.google.com/calendar/render?action=TEMPLATE' +
      `&text=${enc(`${f.name} · ${e.title}`)}&dates=${d}T${hm(t.s)}00/${d}T${hm(Math.min(t.e, 1439))}00` +
      `&location=${enc(`${e.place} ${e.address}`)}&details=${enc(pageUrl(f.id, e.date))}` + (e.country === 'KR' ? '&ctz=Asia/Seoul' : '');
    openSheet(`<h2>📅 캘린더에 추가</h2><div class="meta">${esc(f.name)} · ${esc(e.title)} (${md(e.date)} ${esc(e.time)})</div>
      <div class="btns"><a class="pri" href="${esc(g)}" target="_blank" rel="noopener">구글 캘린더</a><button data-act="ics">내 폰 캘린더 (.ics)</button></div>
      ${HTTP ? `<div class="btns"><a href="webcal://${location.host}${SITE_PATH}ics/${f.id}.ics">🔔 ${esc(f.name)} 일정 전체 구독 (자동 업데이트)</a></div>` : ''}`,
      act => { if (act === 'ics') download(`${f.id}-${e.date}.ics`, new Blob([icsFor(f, e)], { type: 'text/calendar' })); });
  }

  // ---------- 카드 ----------
  function renderCard() {
    const card = $('#card');
    if (!focusId) {
      const list = pool().filter(f => f.byDate[selDate]);
      card.innerHTML = list.length
        ? `<h2>🗓 ${md(selDate)} 일정 ${list.length}건</h2>` + list.map(f => {
            const e = f.byDate[selDate], n = goN(f, e);
            return `<button class="row" data-act="focus" data-id="${f.id}" style="--c:${f.color}">${face(f)}<div class="tx"><b>${esc(f.name)} · ${esc(e.title)}</b><span>${esc(e.time)} · ${esc(e.place)}</span></div><div class="r">${ddHtml(e)}${n ? `<span>🙋 ${n}</span>` : ''}</div></button>`;
          }).join('')
        : (() => {
            const dates = [...new Set(pool().flatMap(f => f.events.map(e => e.date)))].sort();
            const next = dates.find(d => d > selDate), prev = dates.filter(d => d < selDate).pop();
            return `<h2>🗓 ${md(selDate)}</h2><div class="meta">이 날은 ${onlyFollow ? '팔로우한 인플루언서의 ' : ''}등록된 일정이 없어요.</div><div class="btns">
              ${prev ? `<button data-act="go" data-date="${prev}">← ${md(prev)} 지난 일정</button>` : ''}${next ? `<button class="pri" data-act="go" data-date="${next}">${md(next)} 다음 일정 →</button>` : ''}
              <button data-act="explore">📋 전체 일정</button></div>`;
          })();
    } else {
      const f = byId[focusId], ev = f.byDate[selDate];
      const by = `<button class="by" data-act="profile" style="color:${f.color}">${face(f)}<span>${esc(f.name)} · ${esc(f.category)} ›</span><span class="sp"></span>${ev ? ddHtml(ev) : ''}</button>`;
      if (!ev) {
        const next = f.events.find(e => e.date > selDate), prev = f.events.filter(e => e.date < selDate).pop();
        card.innerHTML = `${by}<h2>💤 쉬는 날</h2><div class="meta">${md(selDate)}에는 일정이 없어요.${next ? ` 다음 일정은 ${md(next.date)} ${esc(next.title)}` : prev ? ` 최근 출연은 ${md(prev.date)} ${esc(prev.title)}` : ''}</div>
          <div class="btns">${prev ? `<button data-act="go" data-date="${prev.date}">← 지난 출연</button>` : ''}${next ? `<button class="pri" data-act="go" data-date="${next.date}">다음 일정 →</button>` : ''}<button data-act="follow" class="${follows.has(f.id) ? 'on' : ''}">${follows.has(f.id) ? '★ 팔로우 중' : '☆ 팔로우'}</button></div>`;
      } else {
        const t = TYPES[ev.type], n = goN(f, ev), mine = going.has(evKey(f, ev)), st = status(ev);
        let nav;
        if (ev.country === 'KR') {
          nav = `<a class="kakao" href="${esc(kakaoUrl(ev))}" target="_blank" rel="noopener">${ev.q ? '카카오맵에서 열기' : '카카오맵 길찾기'}</a><button class="naver" data-act="naver">${ev.q ? '네이버 지도에서 열기' : '네이버 길찾기'}</button>` +
            (CFG.KAKAO_JS_KEY && isMobile ? '<button class="kakao" data-act="kakaonavi">카카오내비</button>' : '');
        } else {
          nav = `<a class="google" href="${esc(googleUrl(ev))}" target="_blank" rel="noopener">구글 지도 길찾기</a>`;
        }
        if (ev.link) nav += `<a href="${esc(ev.link)}" target="_blank" rel="noopener">행사 정보</a>`;
        card.innerHTML = `${by}<div class="evhead">
            ${ev.poster ? `<button class="poster" data-act="poster" aria-label="포스터 크게 보기"><img src="${esc(asset(ev.poster))}" alt="" loading="lazy"></button>` : ''}
            <div class="tx"><h2>${t.icon} ${esc(ev.title)}</h2>${ev.gtd ? `<span class="gtd">${esc(ev.gtd)}</span>` : ''}
            <div class="meta">🗓 ${esc(ev.date)} · ${esc(ev.time)}<br>📌 ${esc(ev.place)} <span style="color:#9aa0b8">(${esc(ev.address)}${ev.approx ? ' · 지도 위치는 대략' : ''})</span>${ev.with ? `<br>👥 함께: ${esc(ev.with.join(', '))}` : ''}</div></div></div>
          ${ev.info ? `<div class="info">${ev.info.slice(0, 4).map(([k, v]) => `<b>${esc(k)}</b><span>${esc(v)}</span>`).join('')}</div><button class="more" data-act="poster">대회 정보·포스터 전체 보기 ›</button>` : ''}
          ${me ? `<div class="dist">📍 내 위치에서 직선거리 ${fmtKm(km(me, ev))}</div>` : ''}
          ${n ? `<div class="goline">🙋 ${n}명이 간대요${mine ? ' (나 포함)' : ''}</div>` : ''}
          <div class="btns">${nav}</div>
          <div class="btns sm">${st.k !== 'past' ? `<button data-act="going" class="${mine ? 'on' : ''}">${mine ? '✅ 갈게요!' : '🙋 나도 갈게요'}</button>` : ''}
            ${ev.date === TODAY && !ev.approx ? '<button data-act="stamp">🎫 도착 인증</button>' : ''}
            <button data-act="cal">📅 캘린더</button><button data-act="share">🔗 공유</button></div>`;
      }
    }
    card.classList.add('show');
  }
  $('#card').addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act, f = focusId && byId[focusId], ev = f && f.byDate[selDate];
    if (act === 'focus') { stopPlay(); onlyFollow = false; setFocus(b.dataset.id); }
    else if (act === 'explore') openExplore('events');
    else if (act === 'profile') openProfile(f);
    else if (act === 'go') { stopPlay(); showMonth(b.dataset.date); go(b.dataset.date); }
    else if (act === 'follow') { toggleFollow(f.id); renderCard(); }
    else if (act === 'naver') openNaver(ev);
    else if (act === 'kakaonavi') openKakaoNavi(ev);
    else if (act === 'cal') openCalendar(f, ev);
    else if (act === 'share') share(`${f.name} · ${md(ev.date)} ${ev.title} @ ${ev.place}`, pageUrl(f.id, ev.date));
    else if (act === 'stamp') tryStamp(f, ev);
    else if (act === 'poster') openPoster(f, ev);
    else if (act === 'going') {
      const k = evKey(f, ev), on = !going.has(k);
      on ? going.add(k) : going.delete(k);
      store.set('going', [...going]);
      bump('go:' + k, on ? 1 : -1).then(() => { renderCard(); renderFans(); });
      renderCard(); renderFans();
      if (on) toast('🙋 팬 캐릭터가 행사장에 합류했어요! 캘린더에도 넣어두세요.');
    }
  });

  // ---------- 시트(아래에서 올라오는 창) ----------
  let sheetAct = null;
  function openSheet(html, onAct) {
    $('#sheetContent').innerHTML = html;
    sheetAct = onAct || null;
    $('#sheet').classList.add('show');
    $('#sheetBody').scrollTop = 0;
  }
  const closeSheet = () => $('#sheet').classList.remove('show');
  $('#sheetBg').addEventListener('click', closeSheet);
  $('#sheetX').addEventListener('click', closeSheet);
  $('#sheetContent').addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (b && sheetAct) sheetAct(b.dataset.act, b, e);
  });
  $('#sheetContent').addEventListener('input', e => { if (sheetAct && e.target.dataset.input) sheetAct('input:' + e.target.dataset.input, e.target, e); });

  // ---------- 포스터·대회 정보 ----------
  function openPoster(f, ev) {
    openSheet(`<h2>${TYPES[ev.type].icon} ${esc(ev.title)}</h2>
      <div class="meta">${esc(f.name)}${ev.with ? ', ' + esc(ev.with.join(', ')) : ''} · ${esc(ev.date)} ${esc(ev.time)} · ${esc(ev.place)}</div>
      ${ev.info ? `<div class="info full">${ev.info.map(([k, v]) => `<b>${esc(k)}</b><span>${esc(v)}</span>`).join('')}</div>` : ''}
      ${ev.poster ? `<img class="posterfull" src="${esc(asset(ev.poster))}" alt="${esc(ev.title)} 포스터">` : ''}
      <div class="meta" style="font-size:12px;margin-top:8px">대회 정보는 주최 측 포스터를 옮긴 것으로, 변경될 수 있어요. 참가 전 매장 공지를 확인하세요.</div>`);
  }

  // ---------- 프로필 ----------
  function monthKm(f, prefix) {
    let p = f.base, sum = 0;
    f.events.filter(e => e.date.startsWith(prefix)).forEach(e => { sum += km(p, e); p = e; });
    return sum;
  }
  function openProfile(f) {
    const prefix = selDate.slice(0, 7), mon = +prefix.slice(5);
    const up = f.events.filter(e => e.date >= TODAY), past = f.events.filter(e => e.date < TODAY).reverse();
    const evRow = e => `<button class="row" data-act="ev" data-date="${e.date}" style="--c:${f.color}"><div class="tx"><b>${TYPES[e.type].icon} ${esc(e.title)}</b><span>${md(e.date)} ${esc(e.time)} · ${esc(e.place)}</span></div><div class="r">${ddHtml(e)}</div></button>`;
    const links = Object.entries(f.links || {}).filter(([, v]) => v).map(([k, v]) => `<a href="${esc(v)}" target="_blank" rel="noopener">${esc(k)}</a>`).join('');
    const render = () => openSheet(`<div class="prof">
        <div class="big">${f.photo ? `<img src="${esc(f.photo)}" alt="" style="width:120px;height:120px;border-radius:50%">` : window.charSVG(f, 'idle')}</div>
        <h2>${esc(f.name)}</h2><p style="color:${f.color};font-weight:700">${esc(f.category)}</p><p>${esc(f.bio || '')}</p>
        ${links ? `<div class="sns">${links}</div>` : ''}
        <div class="stats"><div><b>${f.events.length}회</b>총 출연</div><div><b>${new Set(f.events.map(e => e.place)).size}곳</b>방문한 펍</div><div><b>${fmtKm(monthKm(f, prefix))}</b>${mon}월 이동거리</div>
          ${API ? `<div><b>${(counts['cheer:' + f.id] || 0).toLocaleString()}</b>응원 💖</div>` : ''}</div>
        <div class="btns"><button data-act="follow" class="${follows.has(f.id) ? 'on' : 'pri'}">${follows.has(f.id) ? '★ 팔로우 중' : '☆ 팔로우'}</button><button data-act="image">🖼 일정 이미지</button><button data-act="share">🔗 공유</button></div>
        ${HTTP ? `<div class="btns"><a href="webcal://${location.host}${SITE_PATH}ics/${f.id}.ics">🔔 캘린더 구독 (일정 자동 업데이트)</a></div>` : ''}
        <div class="sub">다가오는 일정</div>
        ${up.length ? up.map(evRow).join('') : '<div class="empty" style="padding:12px">예정된 일정이 아직 없어요.</div>'}
        ${past.length ? `<div class="sub">지난 출연 기록</div>${past.map(evRow).join('')}` : ''}
      </div>`, (act, b) => {
        if (act === 'follow') { toggleFollow(f.id); render(); if (focusId === f.id) renderCard(); }
        else if (act === 'share') share(`${f.name} 일정을 지도에서 확인해요 · 홀인위키`, pageUrl(f.id));
        else if (act === 'image') storyImage(f, prefix);
        else if (act === 'ev') { closeSheet(); stopPlay(); onlyFollow = false; setFocus(f.id, b.dataset.date); }
      });
    render();
    loadCounts(`cheer:${f.id}`).then(() => { if (API && $('#sheet').classList.contains('show')) render(); });
  }

  // 인스타 스토리 크기(1080x1920)의 월간 일정 이미지
  async function storyImage(f, prefix) {
    toast('이미지를 만드는 중…');
    try {
      const W = 1080, H = 1920, c = document.createElement('canvas'), x = c.getContext('2d');
      c.width = W; c.height = H;
      const g = x.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, f.color); g.addColorStop(1, '#ffd9a8');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      const rr = (X, Y, w, h, r) => { x.beginPath(); x.roundRect ? x.roundRect(X, Y, w, h, r) : x.rect(X, Y, w, h); x.fill(); };
      x.fillStyle = '#fff'; rr(60, 520, W - 120, H - 700, 56);
      if (!f.photo) {
        const svg = window.charSVG(f, 'idle').replace('viewBox="0 0 64 80" width="64" height="80"', 'viewBox="-6 -10 76 94" width="532" height="658"');
        const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'data:image/svg+xml;charset=utf-8,' + enc(svg); });
        x.drawImage(img, (W - 420) / 2, 60, 420, 520);
      }
      const FONT = '"Pretendard","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
      x.textAlign = 'center'; x.fillStyle = '#1f2333';
      x.font = `800 68px ${FONT}`; x.fillText(`${f.name}의 ${+prefix.slice(5)}월 일정`, W / 2, 680);
      x.font = `600 34px ${FONT}`; x.fillStyle = f.color; x.fillText(f.category, W / 2, 735);
      const evs = f.events.filter(e => e.date.startsWith(prefix)).slice(0, 8);
      x.textAlign = 'left';
      const fit = (t, w) => { while (x.measureText(t).width > w && t.length > 2) t = t.slice(0, -2) + '…'; return t; };
      evs.forEach((e, i) => {
        const y = 810 + i * 118;
        x.fillStyle = f.color; x.beginPath(); x.arc(150, y + 34, 44, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `800 32px ${FONT}`; x.fillText(md(e.date), 150, y + 46);
        x.textAlign = 'left'; x.fillStyle = '#1f2333'; x.font = `700 40px ${FONT}`; x.fillText(fit(e.title, W - 330), 220, y + 26);
        x.fillStyle = '#6b7088'; x.font = `500 30px ${FONT}`; x.fillText(fit(`${e.time} · ${e.place}`, W - 330), 220, y + 70);
      });
      if (!evs.length) { x.textAlign = 'center'; x.fillStyle = '#8a8fa6'; x.font = `600 38px ${FONT}`; x.fillText('이번 달은 쉬어가요 💤', W / 2, 980); }
      x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = `800 44px ${FONT}`; x.fillText('홀인위키 🃏 지도에서 따라가기', W / 2, H - 100);
      x.font = `500 30px ${FONT}`; x.fillText(pageUrl(f.id).replace(/^https?:\/\//, ''), W / 2, H - 50);
      const blob = await new Promise(res => c.toBlob(res, 'image/png'));
      const file = new File([blob], `${f.id}-${prefix}.png`, { type: 'image/png' });
      if (isMobile && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: `${f.name} 일정` });
      else { download(file.name, blob); toast('이미지를 저장했어요. 스토리에 올려보세요!'); }
    } catch (e) { if (e?.name !== 'AbortError') toast('이미지를 만들지 못했어요.'); }
  }

  // ---------- 스탬프 ----------
  function tryStamp(f, ev) {
    const k = evKey(f, ev);
    if (stamps.some(s => s.k === k)) return openStamps();
    if (!navigator.geolocation) return toast('이 브라우저는 위치 기능을 지원하지 않아요.');
    toast('행사장 근처인지 확인하는 중…');
    navigator.geolocation.getCurrentPosition(pos => {
      setMe(pos);
      const d = km(me, ev);
      if (d > 0.5) return toast(`행사장까지 ${fmtKm(d)} 남았어요. 500m 안에서 인증할 수 있어요.`);
      stamps.push({ k, id: f.id, date: ev.date, title: ev.title, place: ev.place });
      store.set('stamps', stamps);
      openStamps(); toast('🎫 스탬프를 받았어요!');
    }, () => toast('위치 권한이 있어야 도착 인증을 할 수 있어요.'), { enableHighAccuracy: true, timeout: 10000 });
  }
  function openStamps() {
    openSheet(`<h2>🎫 스탬프북 <small style="font-weight:500;color:#8a8fa6">${stamps.length}개</small></h2>
      <div class="meta">행사 당일 행사장 500m 안에서 ‘도착 인증’을 누르면 스탬프가 찍혀요.</div>` +
      (stamps.length ? `<div class="stampgrid">${stamps.map(s => { const f = byId[s.id]; return `<div class="stamp" style="--c:${f ? f.color : '#888'}">${f ? face(f) : ''}<span>${esc(f ? f.name : s.id)}</span><span>${md(s.date)} ${esc(s.place)}</span></div>`; }).join('')}</div>`
        : '<div class="empty">아직 스탬프가 없어요.<br>좋아하는 인플루언서의 행사에 가서 첫 스탬프를 모아보세요!</div>'));
  }

  // ---------- 탐색 ----------
  const ex = { tab: 'events', sort: 'date', q: '', cat: '', when: 'up', pub: '' };
  function openExplore(tab) {
    if (tab) { ex.tab = tab; ex.pub = ''; }
    if (!INFS.some(f => f.events.some(e => e.date >= TODAY))) ex.when = ex.when || 'past';
    const cats = [...new Set(INFS.map(f => f.category))];
    const render = keep => {
      let body;
      if (ex.tab === 'events') {
        let list = INFS.filter(f => !ex.cat || f.category === ex.cat).flatMap(f => f.events.filter(e => ex.pub ? e.place === ex.pub : ex.when === 'up' ? e.date >= TODAY : e.date < TODAY).map(e => ({ f, e })));
        if (ex.follow) list = list.filter(x => follows.has(x.f.id));
        const dir = ex.when === 'up' && !ex.pub ? 1 : -1;
        list.sort(ex.sort === 'near' && me ? (a, b) => km(me, a.e) - km(me, b.e) : (a, b) => dir * a.e.date.localeCompare(b.e.date));
        body = (ex.pub ? `<div class="pills"><button class="on" data-act="pubclear">🏠 ${esc(ex.pub)} ✕</button></div>`
          : `<div class="pills"><button data-act="when" data-v="up" class="${ex.when === 'up' ? 'on' : ''}">다가오는</button><button data-act="when" data-v="past" class="${ex.when === 'past' ? 'on' : ''}">지난 일정</button></div>`) +
          `<div class="pills"><button data-act="sort" data-v="date" class="${ex.sort === 'date' ? 'on' : ''}">날짜순</button><button data-act="sort" data-v="near" class="${ex.sort === 'near' ? 'on' : ''}">📍 가까운순</button><button data-act="onlyfollow" class="${ex.follow ? 'on' : ''}">★ 팔로우만</button></div>` +
          (list.length ? list.slice(0, 60).map(({ f, e }) => `<button class="row" data-act="ev" data-id="${f.id}" data-date="${e.date}" style="--c:${f.color}">${face(f)}<div class="tx"><b>${esc(f.name)} · ${esc(e.title)}</b><span>${md(e.date)} ${esc(e.time)} · ${esc(e.place)}</span></div><div class="r">${ddHtml(e)}${me ? `<span>${fmtKm(km(me, e))}</span>` : ''}</div></button>`).join('')
            : `<div class="empty">${ex.when === 'up' && !ex.pub ? '예정된 일정이 아직 없어요.<br>‘지난 일정’에서 출연 기록을 볼 수 있어요.' : '조건에 맞는 일정이 없어요.'}</div>`);
      } else if (ex.tab === 'pubs') {
        const pubs = new Map();
        INFS.forEach(f => f.events.forEach(e => {
          const p = pubs.get(e.place) || { name: e.place, address: e.address, who: new Set(), dates: new Set(), last: '' };
          p.who.add(f.name); p.dates.add(e.date + e.title); if (e.date > p.last) p.last = e.date;
          pubs.set(e.place, p);
        }));
        const q = ex.q.trim().toLowerCase();
        const list = [...pubs.values()].filter(p => !q || p.name.toLowerCase().includes(q) || p.address.toLowerCase().includes(q)).sort((a, b) => b.dates.size - a.dates.size || b.last.localeCompare(a.last));
        body = list.length ? list.map(p => `<button class="row" data-act="pub" data-v="${esc(p.name)}"><div class="tx"><b>🏠 ${esc(p.name)}</b><span>${esc(p.address)}</span><span>출연: ${esc([...p.who].join(', '))}</span></div><div class="r"><span class="dd">대회 ${p.dates.size}건</span><span>최근 ${md(p.last)}</span></div></button>`).join('')
          : '<div class="empty">찾는 펍이 없어요.</div>';
      } else {
        const q = ex.q.trim().toLowerCase();
        const list = INFS.filter(f => (!ex.cat || f.category === ex.cat) && (!q || f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q) || f.id.includes(q)))
          .sort((a, b) => follows.has(b.id) - follows.has(a.id) || (counts['view:' + b.id] || 0) - (counts['view:' + a.id] || 0));
        body = (list.length ? list.slice(0, 80).map(f => {
          const next = f.events.find(e => e.date >= TODAY), v = counts['view:' + f.id];
          return `<div class="row" data-act="who" data-id="${f.id}" style="--c:${f.color};cursor:pointer">${face(f)}<div class="tx"><b>${esc(f.name)} <small style="color:#8a8fa6;font-weight:500">${esc(f.category)}${v ? ` · 👀 ${v.toLocaleString()}` : ''}</small></b><span>${next ? `다음: ${md(next.date)} ${esc(next.title)}` : '예정된 일정 없음'}</span></div><button class="star${follows.has(f.id) ? ' on' : ''}" data-act="star" data-id="${f.id}" aria-label="팔로우">★</button></div>`;
        }).join('') : '<div class="empty">찾는 인플루언서가 없나요?<br>‘제보’로 알려주시면 추가할게요.</div>');
      }
      const html = `<div class="tabs"><button data-act="tab" data-v="events" class="${ex.tab === 'events' ? 'on' : ''}">📋 다가오는 일정</button><button data-act="tab" data-v="people" class="${ex.tab === 'people' ? 'on' : ''}">👥 인플루언서</button><button data-act="tab" data-v="pubs" class="${ex.tab === 'pubs' ? 'on' : ''}">🏠 펍</button></div>
        ${ex.tab !== 'events' ? `<input class="search" data-input="q" type="search" placeholder="${ex.tab === 'pubs' ? '펍 이름·지역 검색' : '이름·분야 검색'}" value="${esc(ex.q)}" autocomplete="off">` : ''}
        ${ex.tab !== 'pubs' ? `<div class="pills"><button data-act="cat" data-v="" class="${ex.cat ? '' : 'on'}">전체</button>${cats.map(c => `<button data-act="cat" data-v="${esc(c)}" class="${ex.cat === c ? 'on' : ''}">${esc(c)}</button>`).join('')}</div>` : ''}
        <div id="exBody">${body}</div>`;
      if (keep) { $('#exBody').innerHTML = body; return; }
      openSheet(html, (act, b, e) => {
        if (act === 'tab') { ex.tab = b.dataset.v; ex.q = ''; render(); }
        else if (act === 'when') { ex.when = b.dataset.v; render(); }
        else if (act === 'pub') { ex.pub = b.dataset.v; ex.tab = 'events'; render(); }
        else if (act === 'pubclear') { ex.pub = ''; render(); }
        else if (act === 'cat') { ex.cat = b.dataset.v; render(); }
        else if (act === 'sort') {
          ex.sort = b.dataset.v;
          if (ex.sort === 'near' && !me) return locate(() => render());
          render();
        }
        else if (act === 'onlyfollow') { ex.follow = !ex.follow; render(); }
        else if (act === 'input:q') { ex.q = b.value; render(true); }
        else if (act === 'star') { e.stopPropagation(); toggleFollow(b.dataset.id); render(true); }
        else if (act === 'ev') { closeSheet(); stopPlay(); onlyFollow = false; setFocus(b.dataset.id, b.dataset.date); }
        else if (act === 'who') { if (e.target.closest('.star')) return; closeSheet(); stopPlay(); onlyFollow = false; setFocus(b.dataset.id); }
      });
    };
    render();
    loadCounts('view:*').then(() => { if (API && ex.tab === 'people' && $('#exBody')) render(true); });
  }

  // ---------- 일정 제보 ----------
  function openSubmit() {
    openSheet(`<h2>✍️ 일정 제보</h2><div class="meta">인플루언서 본인·소속사·팬 누구나 알려주세요. 확인 후 지도에 올라갑니다.</div>
      <form id="subForm">
        <label class="field">인플루언서 이름 *<input name="influencer" required maxlength="60"></label>
        <label class="field">행사 이름 *<input name="title" required maxlength="120" placeholder="예: 성수 팝업스토어"></label>
        <label class="field">날짜 *<input name="date" type="date" required></label>
        <label class="field">시간<input name="time" maxlength="40" placeholder="예: 14:00 – 18:00"></label>
        <label class="field">장소·주소 *<input name="place" required maxlength="160"></label>
        <label class="field">출처 링크 (공지 글 등)<input name="link" type="url" maxlength="400" placeholder="https://"></label>
        <label class="field">연락처 (선택)<input name="contact" maxlength="120" placeholder="이메일 또는 인스타 아이디"></label>
        <div class="btns"><button class="pri" type="submit">보내기</button></div>
      </form>`);
    $('#subForm').addEventListener('submit', async e => {
      e.preventDefault();
      const data = Object.fromEntries([...new FormData(e.target)].map(([k, v]) => [k, String(v).trim() || null]));
      try {
        const r = await fetch(`${API}submissions`, { method: 'POST', headers: { ...HDR, Prefer: 'return=minimal' }, body: JSON.stringify(data) });
        if (!r.ok) throw new Error(r.status);
        closeSheet(); toast('고마워요! 확인 후 지도에 반영할게요.');
      } catch (err) { toast('전송에 실패했어요. 잠시 후 다시 시도해 주세요.'); }
    });
  }

  // ---------- 내 위치 ----------
  let meMarker = null;
  function setMe(pos) {
    me = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    if (!meMarker) meMarker = L.marker([me.lat, me.lng], { interactive: false, icon: L.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }) }).addTo(map);
    meMarker.setLatLng([me.lat, me.lng]);
    document.querySelector('#side [data-act=me]').classList.add('on');
  }
  function locate(then) {
    if (!navigator.geolocation) return toast('이 브라우저는 위치 기능을 지원하지 않아요.');
    toast('내 위치를 확인하는 중…');
    navigator.geolocation.getCurrentPosition(pos => { setMe(pos); then(); },
      () => toast('위치 권한이 없어요. 길찾기는 각 지도 앱의 현재 위치로 안내돼요.'), { enableHighAccuracy: true, timeout: 10000 });
  }
  $('#side').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'explore') openExplore();
    else if (act === 'stamps') openStamps();
    else if (act === 'submit') openSubmit();
    else if (act === 'me') locate(() => {
      const ev = focusId && byId[focusId].byDate[selDate];
      if (ev) { map.flyToBounds(L.latLngBounds([me.lat, me.lng], [ev.lat, ev.lng]).pad(0.1), { ...FIT(), duration: 0.8, maxZoom: 16 }); toast('내 위치를 출발지로 설정했어요.'); }
      else { map.flyTo([me.lat, me.lng], 13); toast('내 위치를 표시했어요. ‘탐색 → 가까운순’으로 근처 행사를 찾아보세요.'); }
      renderCard();
    });
  });
  $('#status').addEventListener('click', () => focusId ? openProfile(byId[focusId]) : openExplore('events'));

  // ---------- 날짜 바 ----------
  let viewY, viewM;
  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  function showMonth(date, force) {
    const [y, m] = date.split('-').map(Number);
    if (!force && y === viewY && m === viewM) return;
    viewY = y; viewM = m;
    $('#monthLabel').textContent = `${y}년 ${m}월`;
    const n = new Date(y, m, 0).getDate(), f = focusId && byId[focusId], list = pool();
    let html = '';
    for (let d = 1; d <= n; d++) {
      const ds = `${y}-${pad(m)}-${pad(d)}`, wd = new Date(y, m - 1, d).getDay();
      let mark = '<i></i>';
      if (f) { if (f.byDate[ds]) mark = `<i>${TYPES[f.byDate[ds].type].icon}</i>`; }
      else { const c = list.filter(x => x.byDate[ds]).length; if (c) mark = `<i class="n">${c}</i>`; }
      html += `<button class="day${ds === TODAY ? ' today' : ''}${ds === selDate ? ' sel' : ''}${wd === 0 ? ' sun' : ''}" data-date="${ds}"><small>${WEEK[wd]}</small><b>${d}</b>${mark}</button>`;
    }
    $('#days').innerHTML = html;
  }
  $('#days').addEventListener('click', e => {
    const b = e.target.closest('.day');
    if (!b) return;
    stopPlay(); go(b.dataset.date);
    if (!$('#hint').hidden) { $('#hint').hidden = true; store.set('seen', 1); }
  });
  const shiftMonth = k => showMonth(ymd(new Date(viewY, viewM - 1 + k, 1)));
  $('#prevM').addEventListener('click', () => shiftMonth(-1));
  $('#nextM').addEventListener('click', () => shiftMonth(1));
  $('#btnToday').addEventListener('click', () => { stopPlay(); showMonth(TODAY); go(TODAY); });

  // ---------- 재생 ----------
  let playing = false;
  function stopPlay() { playing = false; $('#btnPlay').classList.remove('on'); $('#btnPlay').textContent = '▶ 재생'; }
  $('#btnPlay').addEventListener('click', async () => {
    if (playing) return stopPlay();
    const prefix = `${viewY}-${pad(viewM)}`;
    const src = focusId ? byId[focusId].events : pool().flatMap(f => f.events);
    const dates = [...new Set(src.map(e => e.date).filter(d => d.startsWith(prefix)))].sort();
    if (!dates.length) return toast('이 달에는 일정이 없어요.');
    playing = true; $('#btnPlay').classList.add('on'); $('#btnPlay').textContent = '■ 정지';
    for (const d of dates) {
      if (!playing) return;
      if (!(await go(d))) return;
      await sleep(2200);
    }
    if (playing) stopPlay();
  });

  let toastT;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3000);
  }

  // ---------- 시작 ----------
  // 주소 형식: /아이디/#날짜 (웹) 또는 #아이디/날짜 (파일로 열었을 때)
  const parts = decodeURIComponent(location.hash.slice(1)).split('/');
  const hdate = parts.find(p => /^\d{4}-\d{2}-\d{2}$/.test(p)), hid = parts.find(p => byId[p]);
  if (hdate) selDate = hdate;
  if (API) document.querySelector('#side [data-act=submit]').hidden = false;
  if (!store.get('seen')) $('#hint').hidden = false;
  loadCounts('view:*').then(() => { if (API) renderChips(); });
  setTimeout(() => setFocus(byId[PAGE_ID] ? PAGE_ID : hid || null), 300);
  if (HTTP && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register(SITE_PATH + 'sw.js').catch(() => {});
})();
