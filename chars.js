// SD 캐릭터 일러스트 (SVG로 직접 그림)
// look: { hair: 머리색, style: long|short|twin|bun|pony, skin: 피부색, mask: 마스크 색(선택),
//         acc: bow|chef|cap|headset|star|helmet|cat|horn|crown }
// state: idle(행사장 도착, 손 흔들기) | rest(쉬는 날) | walk | taxi | train | plane
(() => {
  const DEF = { hair: '#5a3d2b', style: 'short', skin: '#ffe1cf', acc: '' };
  const INK = '#3a2a35';

  function hairBack(style, c) {
    const base = `<circle cx="32" cy="27" r="21.5" fill="${c}"/>`;
    if (style === 'long') return `<path d="M11 28 Q11 6 32 6 Q53 6 53 28 L55 54 Q50 58 45 54 L45 30 L19 30 L19 54 Q14 58 9 54 Z" fill="${c}"/>`;
    if (style === 'twin') return base + `<ellipse cx="8" cy="38" rx="6" ry="11" fill="${c}"/><ellipse cx="56" cy="38" rx="6" ry="11" fill="${c}"/>`;
    if (style === 'bun') return base + `<circle cx="32" cy="5" r="7.5" fill="${c}"/>`;
    if (style === 'pony') return base + `<path d="M50 14 Q64 16 60 40 Q54 30 49 27 Z" fill="${c}"/>`;
    return base;
  }

  function accessory(acc, outfit) {
    switch (acc) {
      case 'bow': return `<path d="M43 12 l-8 -5.5 v11 z M43 12 l8 -5.5 v11 z" fill="#ff4d7d"/><circle cx="43" cy="12" r="2.4" fill="#ff9dbb"/>`;
      case 'chef': return `<path d="M19 13 Q13 2 24 3 Q28 -4 34 2 Q43 -2 43 5 Q52 5 45 13 Z" fill="#fff" stroke="#d5d9e6" stroke-width="1"/><rect x="19" y="11" width="26" height="6.5" rx="2" fill="#fff" stroke="#d5d9e6" stroke-width="1"/>`;
      case 'cap': return `<path d="M13 22 Q13 5 32 5 Q51 5 51 22 Z" fill="${outfit}"/><rect x="10.5" y="19.5" width="43" height="5.5" rx="2.7" fill="#fff"/><circle cx="32" cy="13" r="3.2" fill="#ffd84d"/>`;
      case 'headset': return `<path d="M12 30 Q12 6 32 6 Q52 6 52 30" fill="none" stroke="#2b2b3a" stroke-width="3.5"/><rect x="7.5" y="26" width="7.5" height="13" rx="3.7" fill="#2b2b3a"/><rect x="49" y="26" width="7.5" height="13" rx="3.7" fill="#2b2b3a"/><path d="M11.5 39 Q13 47 23 45.5" fill="none" stroke="#2b2b3a" stroke-width="2" stroke-linecap="round"/><circle cx="24" cy="45.3" r="2" fill="#2b2b3a"/>`;
      case 'star': return `<path d="M20 9 l1.8 3.7 4 .6 -2.9 2.8 .7 4 -3.6 -1.9 -3.6 1.9 .7 -4 -2.9 -2.8 4 -.6z" fill="#ffd84d" stroke="#f0b400" stroke-width=".6"/>`;
    }
    switch (acc) {
      case 'helmet': return `<path d="M12 22 Q12 3 32 3 Q52 3 52 22 Z" fill="#f6f6f6" stroke="#cfd3dc" stroke-width="1"/><rect x="29" y="3" width="6" height="17" rx="2" fill="#e3e6ee"/><rect x="8.5" y="20" width="47" height="5.5" rx="2.7" fill="#f6f6f6" stroke="#cfd3dc" stroke-width="1"/>`;
      case 'cat': return `<path d="M13 15 L15 -3 L28 8 Z" fill="#fff" stroke="#f3c6d8" stroke-width="1"/><path d="M17 10 L18 2 L24 8 Z" fill="#ffb3cf"/><path d="M51 15 L49 -3 L36 8 Z" fill="#fff" stroke="#f3c6d8" stroke-width="1"/><path d="M47 10 L46 2 L40 8 Z" fill="#ffb3cf"/>`;
      case 'horn': return `<path d="M18 13 Q11 4 16 -4 Q22 2 26 9 Z" fill="#e5484d"/><path d="M46 13 Q53 4 48 -4 Q42 2 38 9 Z" fill="#e5484d"/>`;
      case 'crown': return `<path d="M22 10 L20 -2 L27 4 L32 -4 L37 4 L44 -2 L42 10 Z" fill="#ffd84d" stroke="#f0b400" stroke-width=".8"/>`;
    }
    return '';
  }

  function faceParts(state) {
    const blush = `<ellipse cx="19.5" cy="39" rx="3.4" ry="2.1" fill="#ff8fa3" opacity=".55"/><ellipse cx="44.5" cy="39" rx="3.4" ry="2.1" fill="#ff8fa3" opacity=".55"/>`;
    if (state === 'rest') {
      return blush + `<path d="M21.5 34 q3.2 2.6 6.4 0 M36.1 34 q3.2 2.6 6.4 0" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>
        <circle cx="32" cy="41" r="1.4" fill="#e8556d"/>
        <g class="zz" fill="#7a86b8" font-weight="800" font-family="sans-serif"><text x="50" y="13" font-size="11">z</text><text x="57" y="4" font-size="8">z</text></g>`;
    }
    const eyes = `<ellipse cx="24.7" cy="33.5" rx="2.7" ry="3.5" fill="${INK}"/><ellipse cx="39.3" cy="33.5" rx="2.7" ry="3.5" fill="${INK}"/>
      <circle cx="25.6" cy="32.2" r="1.05" fill="#fff"/><circle cx="40.2" cy="32.2" r="1.05" fill="#fff"/>`;
    const mouth = state === 'idle'
      ? `<path d="M28.8 39 Q32 44.5 35.2 39 Z" fill="#e8556d"/>`
      : `<path d="M29.5 39.6 Q32 42.2 34.5 39.6" fill="none" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>`;
    return blush + eyes + mouth;
  }

  function body(state, skin, outfit) {
    const wheel = (x, r = 5.5) => `<circle cx="${x}" cy="70.5" r="${r}" fill="#2b2b3a"/><circle cx="${x}" cy="70.5" r="${r * 0.38}" fill="#cfd3e0"/>`;
    if (state === 'taxi') {
      return `<ellipse cx="32" cy="76.5" rx="24" ry="2.6" fill="#000" opacity=".16"/>
        <rect x="5" y="52" width="54" height="17" rx="8.5" fill="#ffcc33"/><rect x="5" y="59" width="54" height="3.4" fill="#2b2b3a"/>
        <circle cx="56" cy="56.5" r="1.8" fill="#fff6c9"/>${wheel(18)}${wheel(46)}`;
    }
    if (state === 'train') {
      return `<ellipse cx="32" cy="76.5" rx="27" ry="2.4" fill="#000" opacity=".16"/>
        <path d="M4 51 H46 Q62 53 62 66 Q62 70 58 70 H4 Q2 70 2 68 V53 Q2 51 4 51Z" fill="#fff" stroke="#c4cfe8" stroke-width="1"/>
        <path d="M2 61.5 H61.3 Q62 64 62 66 H2Z" fill="#2f6df0"/><rect x="47" y="54.5" width="9" height="5" rx="2.2" fill="#9fd0ff"/>
        ${wheel(14, 3.4)}${wheel(30, 3.4)}${wheel(46, 3.4)}`;
    }
    if (state === 'plane') {
      return `<path d="M8 54 L2 41 L11 41 L19 53Z" fill="${outfit}"/>
        <path d="M4 60 Q4 52 16 52 H46 Q62 54 62 61 Q62 68 46 68 H12 Q4 68 4 60Z" fill="#fff" stroke="#c4cfe8" stroke-width="1"/>
        <path d="M24 62 L14 78 L25 78 L40 62Z" fill="#8fbfff"/><circle cx="52" cy="59" r="2.3" fill="#9fd0ff"/><circle cx="45" cy="59" r="2.3" fill="#9fd0ff"/>`;
    }
    const leg = (cls, x) => `<g class="${cls}"><rect x="${x}" y="61" width="5.6" height="14" rx="2.8" fill="${skin}"/><ellipse cx="${x + 2.8}" cy="75.2" rx="4.3" ry="2.7" fill="${INK}"/></g>`;
    const armR = state === 'idle'
      ? `<g class="wave"><ellipse cx="48.5" cy="46.5" rx="3.4" ry="6.8" fill="${skin}" transform="rotate(38 48.5 46.5)"/></g>`
      : `<ellipse cx="44.8" cy="56" rx="3.4" ry="6.8" fill="${skin}" transform="rotate(-16 44.8 56)"/>`;
    return `<ellipse cx="32" cy="77" rx="14" ry="2.8" fill="#000" opacity=".16"/>
      ${leg('lg1', 25.2)}${leg('lg2', 33.2)}
      <ellipse cx="19.2" cy="56" rx="3.4" ry="6.8" fill="${skin}" transform="rotate(16 19.2 56)"/>${armR}
      <path d="M22 49 Q32 43.5 42 49 L45 65 Q32 70 19 65 Z" fill="${outfit}"/><path d="M27.5 47.2 L32 52.5 L36.5 47.2 Z" fill="#fff"/>`;
  }

  function draw(f, state, headOnly) {
    const k = Object.assign({}, DEF, f.look), outfit = f.color || '#ff5c8a';
    const head = hairBack(k.style, k.hair) +
      (headOnly ? '' : body(state, k.skin, outfit)) +
      `<circle cx="32" cy="30" r="19" fill="${k.skin}"/>
       <path d="M13.2 31 Q12 11 32 10.5 Q52 11 50.8 31 Q47 22 39 20.5 Q33 25 25 21 Q17 23 13.2 31Z" fill="${k.hair}"/>` +
      faceParts(state) + (k.mask ? `<path d="M16.5 36.5 Q32 31 47.5 36.5 Q47 46.5 32 49.2 Q17 46.5 16.5 36.5Z" fill="${k.mask}"/>` : '') + accessory(k.acc, outfit);
    return headOnly
      ? `<svg xmlns="http://www.w3.org/2000/svg" class="ch" viewBox="6 -5 52 56" style="overflow:visible" aria-hidden="true">${head}</svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" class="ch st-${state}" viewBox="0 0 64 80" width="64" height="80" style="overflow:visible" aria-hidden="true">${head}</svg>`;
  }

  window.charSVG = (f, state) => draw(f, state || 'idle', false);
  window.headSVG = f => draw(f, 'walk', true);
  // 행사장에 모여든 작은 팬 캐릭터 (i 번째마다 색이 다름)
  const FAN = ['#ffb3c7', '#ffd27a', '#9fe0d6', '#b9b0ff', '#9fd0ff', '#ffc09f'];
  const FANHAIR = ['#5a3d2b', '#2f3a5c', '#8a5a3a', '#3b2f2f'];
  window.fanSVG = i => `<svg viewBox="0 0 22 26" aria-hidden="true"><path d="M5 16 Q11 12 17 16 L18 24 Q11 26 4 24Z" fill="${FAN[i % FAN.length]}"/><circle cx="11" cy="9" r="8" fill="${FANHAIR[i % FANHAIR.length]}"/><circle cx="11" cy="10.5" r="6.6" fill="#ffe1cf"/><circle cx="8.6" cy="11" r="1.1" fill="#3a2a35"/><circle cx="13.4" cy="11" r="1.1" fill="#3a2a35"/><path d="M9.6 13.6 Q11 15 12.4 13.6" fill="none" stroke="#3a2a35" stroke-width=".8" stroke-linecap="round"/></svg>`;
})();
