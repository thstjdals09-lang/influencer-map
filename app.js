(() => {
  const INFS = window.INFLUENCERS;
  INFS.forEach(f => {
    f.events.sort((a, b) => a.date.localeCompare(b.date));
    f.byDate = Object.fromEntries(f.events.map(e => [e.date, e]));
  });
  const byId = Object.fromEntries(INFS.map(f => [f.id, f]));
  const $ = s => document.querySelector(s);
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const md = date => date.slice(5).replace('-', '/');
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
  };
  // 거리(km)에 따른 이동 수단
  const modeFor = km => km < 3 ? { k: 'walk', t: '걸어가는 중' }
    : km < 60 ? { k: 'taxi', t: '택시 타고 이동 중' }
    : km < 400 ? { k: 'train', t: 'KTX 타고 이동 중' }
    : { k: 'plane', t: '비행기 타고 이동 중' };

  function km(a, b) {
    const R = 6371, r = x => x * Math.PI / 180;
    const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const fmtKm = d => d < 1 ? `${Math.round(d * 1000)}m` : d < 100 ? `${d.toFixed(1)}km` : `${Math.round(d)}km`;
  const face = f => f.photo ? `<img src="${esc(f.photo)}" alt="">` : window.headSVG(f);

  // ---------- 상태 ----------
  let selDate = TODAY, focusId = null, runId = 0, me = null;

  // ---------- 지도 ----------
  const map = L.map('map', { zoomControl: false, maxZoom: 18 }).setView([36.3, 127.8], 7);
  // 배경 지도: OpenFreeMap (키·사용량 제한 없는 무료 벡터 타일)
  const base = L.maplibreGL({
    style: 'https://tiles.openfreemap.org/styles/liberty',
    attribution: '<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  // 지명을 한국어 우선으로 표시
  const gl = base.getMaplibreMap();
  gl.on('load', () => gl.getStyle().layers.forEach(l => {
    if (l.type === 'symbol' && JSON.stringify(l.layout?.['text-field'] || '').includes('name'))
      gl.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:ko'], ['get', 'name']]);
  }));
  map.attributionControl.setPosition('bottomright');
  const trails = L.layerGroup().addTo(map), pins = L.layerGroup().addTo(map);

  // 인플루언서별 캐릭터 마커 (필요할 때 생성)
  const chars = new Map();
  function charOf(f) {
    let m = chars.get(f.id);
    if (!m) {
      m = L.marker([f.base.lat, f.base.lng], {
        zIndexOffset: 1000,
        icon: L.divIcon({
          className: '', iconSize: [64, 98], iconAnchor: [32, 94],
          html: `<div class="char" style="--c:${f.color}"><div class="tag">${esc(f.name)}</div><div class="body">${window.charSVG(f, 'idle')}</div><div class="badge"></div></div>`,
        }),
      });
      m.on('click', () => { stopPlay(); setFocus(f.id); });
      chars.set(f.id, m);
    }
    return m;
  }
  // state: idle | rest | walk | taxi | train | plane (chars.js 참고)
  function setChar(f, state, badge, flip) {
    const el = charOf(f).getElement()?.querySelector('.char');
    if (!el) return;
    el.querySelector('.body').innerHTML = window.charSVG(f, state);
    el.querySelector('.badge').textContent = badge || '';
    el.classList.toggle('moving', state !== 'idle' && state !== 'rest');
    el.classList.toggle('flip', !!flip);
  }
  const posOf = f => { const p = charOf(f).getLatLng(); return { lat: p.lat, lng: p.lng }; };

  // 캐릭터 한 명을 목적지까지 이동 (카메라는 호출하는 쪽에서 처리)
  async function move(f, to, id, delay) {
    const m = charOf(f), from = posOf(f), d = km(from, to);
    if (!map.hasLayer(m)) m.addTo(map);
    if (d < 0.05) return true;
    const mode = modeFor(d);
    setChar(f, mode.k, '', to.lng < from.lng); // 탈것 그림은 오른쪽을 보므로 서쪽으로 갈 때 뒤집는다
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
  async function go(date) {
    selDate = date;
    const id = ++runId;
    trails.clearLayers();
    document.querySelectorAll('.day').forEach(b => b.classList.toggle('sel', b.dataset.date === date));
    document.querySelector(`.day[data-date="${date}"]`)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    $('#card').classList.remove('show');
    history.replaceState(null, '', '#' + (focusId || 'all') + '/' + date);

    if (focusId) {
      const f = byId[focusId], ev = f.byDate[date], to = ev || f.base;
      chars.forEach((m, k) => { if (k !== f.id) m.remove(); });
      const from = posOf(f), d = km(from, to);
      charOf(f).addTo(map);
      if (d > 0.05) {
        $('#where').textContent = `${modeFor(d).t}… (${fmtKm(d)})`;
        map.flyToBounds(L.latLngBounds([from.lat, from.lng], [to.lat, to.lng]).pad(0.35), { duration: 0.8, maxZoom: 16 });
      }
      if (!(await move(f, to, id, 950))) return false;
      map.flyTo([to.lat, to.lng], ev ? 16 : 11, { duration: 0.9 });
      setChar(f, ev ? 'idle' : 'rest', ev ? TYPES[ev.type].icon : '');
      $('#where').textContent = ev ? `${md(date)} · ${ev.place}에서 ${ev.title}` : `${md(date)} · 일정 없음, ${f.base.name}에서 쉬는 중`;
    } else {
      const list = INFS.filter(f => f.byDate[date]);
      chars.forEach((m, k) => { if (!byId[k].byDate[date]) m.remove(); });
      if (list.length) {
        const pts = [];
        list.forEach(f => { const p = posOf(f), e = f.byDate[date]; pts.push([p.lat, p.lng], [e.lat, e.lng]); });
        $('#where').textContent = `${md(date)} · ${list.length}명이 행사장으로 이동 중…`;
        map.flyToBounds(L.latLngBounds(pts).pad(0.3), { duration: 0.8, maxZoom: 15 });
        await Promise.all(list.map(f => move(f, f.byDate[date], id, 950)));
        if (id !== runId) return false;
        list.forEach(f => setChar(f, 'idle', TYPES[f.byDate[date].type].icon));
        map.flyToBounds(L.latLngBounds(list.map(f => [f.byDate[date].lat, f.byDate[date].lng])).pad(0.4), { duration: 0.9, maxZoom: 14 });
        $('#where').textContent = `${md(date)} · 행사 ${list.length}건`;
      } else {
        $('#where').textContent = `${md(date)} · 등록된 일정이 없어요`;
      }
    }
    renderCard();
    return true;
  }

  // ---------- 인플루언서 선택 ----------
  function setFocus(id) {
    focusId = id;
    const f = id && byId[id];
    $('#title').textContent = f ? `${f.name}는 지금 어디?` : '오늘 누가 어디에?';
    renderChips();
    pins.clearLayers();
    if (f) f.events.forEach(e => {
      L.marker([e.lat, e.lng], {
        icon: L.divIcon({ className: '', html: `<div class="pin${e.date < TODAY ? ' past' : ''}" style="--c:${f.color}"><span>${TYPES[e.type].icon}</span></div>`, iconSize: [34, 34], iconAnchor: [17, 34] }),
      }).addTo(pins).on('click', () => { stopPlay(); showMonth(e.date); go(e.date); });
    });
    showMonth(selDate, true);
    go(selDate);
  }
  function renderChips() {
    const q = $('#q').value.trim().toLowerCase();
    const list = INFS.filter(f => !q || f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q) || f.id.includes(q));
    $('#chips').innerHTML = `<button class="chip${focusId ? '' : ' sel'}" data-id=""><em>🗺️</em>전체</button>` +
      list.map(f => `<button class="chip${f.id === focusId ? ' sel' : ''}" data-id="${f.id}" style="--c:${f.color}">${face(f)}${esc(f.name)} <small>${esc(f.category)}</small></button>`).join('');
  }
  $('#chips').addEventListener('click', e => {
    const b = e.target.closest('.chip');
    if (b) { stopPlay(); setFocus(b.dataset.id || null); }
  });
  $('#q').addEventListener('input', renderChips);

  // ---------- 길찾기 ----------
  const kakaoUrl = ev => 'https://map.kakao.com/link/' +
    (me ? `from/${enc('내 위치')},${me.lat},${me.lng}/` : '') + `to/${enc(ev.place)},${ev.lat},${ev.lng}`;
  const naverWebUrl = ev => 'https://map.naver.com/index.nhn?' +
    (me ? `slng=${me.lng}&slat=${me.lat}&stext=${enc('내 위치')}&` : '') +
    `elng=${ev.lng}&elat=${ev.lat}&etext=${enc(ev.place)}&menu=route&pathType=1`;
  const naverAppUrl = ev => 'nmap://route/car?' +
    (me ? `slat=${me.lat}&slng=${me.lng}&sname=${enc('내 위치')}&` : '') +
    `dlat=${ev.lat}&dlng=${ev.lng}&dname=${enc(ev.place)}&appname=${enc(location.hostname || 'influencer-map')}`;
  const googleUrl = ev => `https://www.google.com/maps/dir/?api=1&destination=${ev.lat},${ev.lng}` +
    (me ? `&origin=${me.lat},${me.lng}` : '');

  function openNaver(ev) {
    if (!isMobile) return window.open(naverWebUrl(ev), '_blank', 'noopener');
    // 앱이 있으면 앱으로, 없으면 1.5초 뒤 웹 지도로
    setTimeout(() => { if (!document.hidden) location.href = naverWebUrl(ev); }, 1500);
    location.href = naverAppUrl(ev);
  }
  let kakaoReady = null;
  function openKakaoNavi(ev) {
    kakaoReady = kakaoReady || new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.2/kakao.min.js';
      s.onload = () => { window.Kakao.init(window.KAKAO_JS_KEY); res(); };
      s.onerror = rej;
      document.head.appendChild(s);
    });
    kakaoReady.then(() => window.Kakao.Navi.start({ name: ev.place, x: ev.lng, y: ev.lat, coordType: 'wgs84' }))
      .catch(() => toast('카카오내비를 불러오지 못했어요. 카카오맵 길찾기를 이용해 주세요.'));
  }
  async function share(text) {
    try {
      if (navigator.share) await navigator.share({ title: document.title, text, url: location.href });
      else { await navigator.clipboard.writeText(location.href); toast('링크를 복사했어요.'); }
    } catch (e) { /* 사용자가 공유를 취소함 */ }
  }

  // ---------- 카드 ----------
  function renderCard() {
    const card = $('#card');
    if (!focusId) {
      const list = INFS.filter(f => f.byDate[selDate]);
      card.innerHTML = list.length
        ? `<h2>🗓 ${md(selDate)} 일정 ${list.length}건</h2>` + list.map(f => {
            const e = f.byDate[selDate];
            return `<button class="row" data-id="${f.id}" style="--c:${f.color}">${face(f)}<div><b>${esc(f.name)} · ${esc(e.title)}</b><span>${esc(e.time)} · ${esc(e.place)}</span></div></button>`;
          }).join('')
        : `<h2>🗓 ${md(selDate)}</h2><div class="meta">이 날은 등록된 일정이 없어요. 달력에서 숫자 표시가 있는 날을 눌러보세요.</div>`;
      card.querySelectorAll('.row').forEach(b => b.addEventListener('click', () => { stopPlay(); setFocus(b.dataset.id); }));
    } else {
      const f = byId[focusId], ev = f.byDate[selDate];
      const by = `<div class="by" style="color:${f.color}">${face(f)} ${esc(f.name)} · ${esc(f.category)}</div>`;
      if (!ev) {
        const next = f.events.find(e => e.date > selDate);
        card.innerHTML = `${by}<h2>💤 쉬는 날</h2><div class="meta">${md(selDate)}에는 일정이 없어요.${next ? ` 다음 일정은 ${md(next.date)} ${esc(next.title)}` : ''}</div>` +
          (next ? '<div class="btns"><button data-act="next">다음 일정 보기 →</button></div>' : '');
        card.querySelector('[data-act="next"]')?.addEventListener('click', () => { stopPlay(); showMonth(next.date); go(next.date); });
      } else {
        const t = TYPES[ev.type];
        const dist = me ? `<div class="dist">📍 내 위치에서 직선거리 ${fmtKm(km(me, ev))}</div>` : '';
        let btns;
        if (ev.country === 'KR') {
          btns = `<a class="kakao" href="${esc(kakaoUrl(ev))}" target="_blank" rel="noopener">카카오맵 길찾기</a>
                  <button class="naver" data-act="naver">네이버 지도 길찾기</button>` +
            (window.KAKAO_JS_KEY && isMobile ? '<button class="kakao" data-act="kakaonavi">카카오내비 안내 시작</button>' : '');
        } else {
          btns = `<a class="google" href="${esc(googleUrl(ev))}" target="_blank" rel="noopener">구글 지도 길찾기</a>`;
        }
        if (ev.link) btns += `<a href="${esc(ev.link)}" target="_blank" rel="noopener">행사 정보</a>`;
        btns += '<button data-act="share">🔗 공유</button>';
        card.innerHTML = `${by}<h2>${t.icon} ${esc(ev.title)}</h2>
          <div class="meta">🗓 ${esc(ev.date)} · ${esc(ev.time)}<br>📌 ${esc(ev.place)} <span style="color:#9aa0b8">(${esc(ev.address)})</span></div>
          ${dist}<div class="btns">${btns}</div>`;
        card.querySelector('[data-act="naver"]')?.addEventListener('click', () => openNaver(ev));
        card.querySelector('[data-act="kakaonavi"]')?.addEventListener('click', () => openKakaoNavi(ev));
        card.querySelector('[data-act="share"]').addEventListener('click', () => share(`${f.name} · ${md(ev.date)} ${ev.title} @ ${ev.place}`));
      }
    }
    card.classList.add('show');
  }

  // ---------- 내 위치 ----------
  let meMarker = null;
  $('#btnMe').addEventListener('click', () => {
    if (!navigator.geolocation) return toast('이 브라우저는 위치 기능을 지원하지 않아요.');
    toast('내 위치를 확인하는 중…');
    navigator.geolocation.getCurrentPosition(pos => {
      me = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      if (!meMarker) meMarker = L.marker([me.lat, me.lng], { icon: L.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }) }).addTo(map);
      meMarker.setLatLng([me.lat, me.lng]);
      $('#btnMe').classList.add('on');
      const ev = focusId && byId[focusId].byDate[selDate];
      if (ev) { map.flyToBounds(L.latLngBounds([me.lat, me.lng], [ev.lat, ev.lng]).pad(0.3), { duration: 0.8, maxZoom: 16 }); toast('내 위치를 출발지로 설정했어요.'); }
      else { map.flyTo([me.lat, me.lng], 13); toast('내 위치를 표시했어요.'); }
      renderCard();
    }, () => toast('위치 권한이 없어요. 길찾기는 각 지도 앱의 현재 위치로 안내돼요.'), { enableHighAccuracy: true, timeout: 10000 });
  });

  // ---------- 날짜 바 ----------
  let viewY, viewM;
  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  function showMonth(date, force) {
    const [y, m] = date.split('-').map(Number);
    if (!force && y === viewY && m === viewM) return;
    viewY = y; viewM = m;
    $('#monthLabel').textContent = `${y}년 ${m}월`;
    const n = new Date(y, m, 0).getDate(), f = focusId && byId[focusId];
    let html = '';
    for (let d = 1; d <= n; d++) {
      const ds = `${y}-${pad(m)}-${pad(d)}`, wd = new Date(y, m - 1, d).getDay();
      let mark = '<i></i>';
      if (f) { if (f.byDate[ds]) mark = `<i>${TYPES[f.byDate[ds].type].icon}</i>`; }
      else { const c = INFS.filter(x => x.byDate[ds]).length; if (c) mark = `<i class="n">${c}</i>`; }
      html += `<button class="day${ds === TODAY ? ' today' : ''}${ds === selDate ? ' sel' : ''}${wd === 0 ? ' sun' : ''}" data-date="${ds}"><small>${WEEK[wd]}</small><b>${d}</b>${mark}</button>`;
    }
    $('#days').innerHTML = html;
  }
  $('#days').addEventListener('click', e => {
    const b = e.target.closest('.day');
    if (b) { stopPlay(); go(b.dataset.date); }
  });
  const shiftMonth = k => showMonth(ymd(new Date(viewY, viewM - 1 + k, 1)));
  $('#prevM').addEventListener('click', () => shiftMonth(-1));
  $('#nextM').addEventListener('click', () => shiftMonth(1));

  // ---------- 재생 ----------
  let playing = false;
  function stopPlay() { playing = false; $('#btnPlay').classList.remove('on'); $('#btnPlay').textContent = '▶ 재생'; }
  $('#btnPlay').addEventListener('click', async () => {
    if (playing) return stopPlay();
    const prefix = `${viewY}-${pad(viewM)}`;
    const src = focusId ? byId[focusId].events : INFS.flatMap(f => f.events);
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
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2800);
  }

  // ---------- 시작: 주소(#아이디/날짜)가 있으면 그 화면으로 ----------
  const [hid, hdate] = decodeURIComponent(location.hash.slice(1)).split('/');
  if (/^\d{4}-\d{2}-\d{2}$/.test(hdate || '')) selDate = hdate;
  setTimeout(() => setFocus(byId[hid] ? hid : null), 300);
})();
