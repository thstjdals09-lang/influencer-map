"""data.json 을 고친 뒤 실행:  python build.py

만드는 것
  schedule.js            앱이 읽는 일정 데이터
  index.html             전체 지도 (template.html 기반)
  <아이디>/index.html    인플루언서별 페이지 — 검색엔진·카카오톡 미리보기용 제목/설명/이미지 포함
  ics/<아이디>.ics       캘린더 구독 파일
  sitemap.xml, robots.txt

공유 미리보기 이미지(og/*.png)와 앱 아이콘은 인플루언서를 추가했을 때만 다시 만들면 됩니다:
  python tools/og.py   (Chrome 과 websocket-client 필요)
"""
import datetime
import hashlib
import html
import io
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
TYPE_LABEL = {'popup': '팝업스토어', 'fanmeet': '팬미팅', 'shoot': '촬영', 'festival': '공연·행사', 'travel': '여행·브이로그',
              'tourney': '토너먼트', 'satellite': '새틀라이트', 'bounty': '바운티', 'team': '팀전'}
BRAND = '홀인위키'


def read(name):
    return io.open(os.path.join(HERE, name), encoding='utf-8').read()


def write(name, text):
    path = os.path.join(HERE, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    io.open(path, 'w', encoding='utf-8', newline='\n').write(text)


def md(date):
    return '%d/%d' % (int(date[5:7]), int(date[8:10]))


def times(ev):
    m = re.findall(r'(\d{1,2}):(\d{2})', ev.get('time') or '')
    start = '%02d:%s' % (int(m[0][0]), m[0][1]) if m else None
    end = '%02d:%s' % (int(m[1][0]), m[1][1]) if len(m) > 1 else None
    if start and not end:  # 종료 시간이 없으면 5시간짜리로 본다
        mins = min(int(m[0][0]) * 60 + int(m[0][1]) + 300, 23 * 60 + 59)
        end = '%02d:%02d' % divmod(mins, 60)
    return start, end


def jsonld_event(f, ev, url):
    start, end = times(ev)
    tz = '+09:00' if ev.get('country') == 'KR' else ''
    out = {
        '@type': 'Event',
        'name': '%s · %s' % (f['name'], ev['title']),
        'startDate': ev['date'] + ('T%s%s' % (start, tz) if start else ''),
        'eventAttendanceMode': 'https://schema.org/OfflineEventAttendanceMode',
        'eventStatus': 'https://schema.org/EventScheduled',
        'location': {'@type': 'Place', 'name': ev['place'], 'address': ev['address'],
                     'geo': {'@type': 'GeoCoordinates', 'latitude': ev['lat'], 'longitude': ev['lng']}},
        'performer': {'@type': 'Person', 'name': f['name']},
        'url': url + '#' + ev['date'],
    }
    if end:
        out['endDate'] = ev['date'] + 'T%s%s' % (end, tz)
    return out


def ics(f, site):
    def t(s):
        return re.sub(r'([\\;,])', r'\\\1', s)
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//eodiga//KO', 'CALSCALE:GREGORIAN',
             'X-WR-CALNAME:' + t(f['name'] + ' 일정 (%s)' % BRAND), 'X-PUBLISHED-TTL:PT6H']
    for ev in f['events']:
        start, end = times(ev)
        d = ev['date'].replace('-', '')
        lines += ['BEGIN:VEVENT', 'UID:%s-%s@eodiga' % (f['id'], ev['date']), 'DTSTAMP:' + stamp]
        if start:
            lines += ['DTSTART:%sT%s00' % (d, start.replace(':', '')),
                      'DTEND:%sT%s00' % (d, (end or start).replace(':', ''))]
        else:
            lines += ['DTSTART;VALUE=DATE:' + d]
        lines += ['SUMMARY:' + t('%s · %s' % (f['name'], ev['title'])),
                  'LOCATION:' + t('%s (%s)' % (ev['place'], ev['address'])),
                  'DESCRIPTION:' + t('%s%s/#%s' % (site, f['id'], ev['date'])), 'END:VEVENT']
    lines.append('END:VCALENDAR')
    return '\r\n'.join(lines) + '\r\n'


def main():
    data = json.loads(read('data.json'))
    infs = data['influencers']
    site = re.search(r"SITE_URL:\s*'([^']+)'", read('config.js')).group(1)
    today = datetime.date.today().isoformat()
    template = read('template.html')

    ids = [f['id'] for f in infs]
    assert len(ids) == len(set(ids)), '아이디가 중복됩니다'
    for f in infs:
        assert re.fullmatch(r'[a-z0-9_-]{1,40}', f['id']), '아이디는 영문 소문자·숫자·-·_ 만: ' + f['id']
        f['events'].sort(key=lambda e: e['date'])
        for ev in f['events']:
            assert ev['type'] in TYPE_LABEL, '알 수 없는 type: ' + ev['type']

    write('schedule.js', '// build.py 가 data.json 으로부터 만든 파일입니다. 직접 고치지 마세요.\nwindow.INFLUENCERS = '
          + json.dumps(infs, ensure_ascii=False, separators=(',', ':')) + ';\n')
    version = hashlib.sha1(''.join(read(n) for n in ('app.js', 'style.css', 'chars.js', 'config.js', 'data.json')).encode('utf-8')).hexdigest()[:8]

    def page(path, root, page_id, title, desc, url, og, events, static):
        ld = {'@context': 'https://schema.org', '@graph': [{'@type': 'WebSite', 'name': BRAND, 'url': site}] + events}
        rep = {'TITLE': html.escape(title), 'DESC': html.escape(desc), 'URL': url, 'OG_IMAGE': og, 'ROOT': root,
               'PAGE_ID': page_id, 'V': version, 'STATIC': static,
               'JSONLD': json.dumps(ld, ensure_ascii=False).replace('</', '<\\/')}
        out = template
        for k, v in rep.items():
            out = out.replace('%%' + k + '%%', v)
        assert '%%' not in out
        write(path, out)

    def ev_li(f, ev, url):
        return '<li><a href="%s#%s">%s %s — %s %s (%s, %s)</a></li>' % (
            url, ev['date'], ev['date'], html.escape(ev.get('time') or ''), html.escape(f['name']),
            html.escape(ev['title']), html.escape(ev['place']), html.escape(ev['address']))

    # 전체 지도
    upcoming = sorted(((f, ev) for f in infs for ev in f['events'] if ev['date'] >= today), key=lambda x: x[1]['date'])
    recent = sorted(((f, ev) for f in infs for ev in f['events']), key=lambda x: x[1]['date'], reverse=True)[:50]
    names = ', '.join(f['name'] for f in infs[:8])
    page('index.html', '', '', '홀인위키 — 홀덤 인플루언서 일정 지도',
         '홀덤 인플루언서가 오늘 어느 펍에 가는지 지도에서 확인하세요. 초청 토너먼트 일정·포스터·대회 정보·길찾기를 한 번에. %s 등 %d명.' % (names, len(infs)),
         site, site + 'og/default.png',
         [jsonld_event(f, ev, site + f['id'] + '/') for f, ev in upcoming[:50]],
         '<h1>홀인위키 — 홀덤 인플루언서 일정 지도</h1><ul>%s</ul><h2>일정</h2><ul>%s</ul>' % (
             ''.join('<li><a href="%s/">%s (%s) 일정</a></li>' % (f['id'], html.escape(f['name']), html.escape(f['category'])) for f in infs),
             ''.join(ev_li(f, ev, f['id'] + '/') for f, ev in (upcoming[:50] or recent))))

    # 인플루언서별 페이지
    for f in infs:
        url = site + f['id'] + '/'
        nxt = next((ev for ev in f['events'] if ev['date'] >= today), None)
        desc = '%s의 홀덤펍 초청 토너먼트 일정·포스터·대회 정보를 지도에서 확인하세요.' % f['name']
        last = f['events'][-1] if f['events'] else None
        if nxt:
            desc += ' 다음 일정: %s %s (%s)' % (md(nxt['date']), nxt['title'], nxt['place'])
        elif last:
            desc += ' 최근 출연: %s %s (%s)' % (md(last['date']), last['title'], last['place'])
        page(f['id'] + '/index.html', '../', f['id'], '%s 일정·출연 기록 | 홀인위키' % f['name'], desc, url,
             site + 'og/%s.png' % f['id'],
             [jsonld_event(f, ev, url) for ev in f['events'] if ev['date'] >= today],
             '<h1>%s 일정·출연 기록</h1><p>%s</p><ul>%s</ul><p><a href="../">홀인위키 — 홀덤 인플루언서 일정 지도</a></p>' % (
                 html.escape(f['name']), html.escape(f.get('bio', '')), ''.join(ev_li(f, ev, '') for ev in f['events'])))
        write('ics/%s.ics' % f['id'], ics(f, site))

    urls = [site] + [site + f['id'] + '/' for f in infs]
    write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
          + ''.join('  <url><loc>%s</loc><lastmod>%s</lastmod><changefreq>daily</changefreq></url>\n' % (u, today) for u in urls) + '</urlset>\n')
    write('robots.txt', 'User-agent: *\nAllow: /\nSitemap: %ssitemap.xml\n' % site)
    print('built: %d influencers, %d events, version %s' % (len(infs), sum(len(f['events']) for f in infs), version))


if __name__ == '__main__':
    main()
