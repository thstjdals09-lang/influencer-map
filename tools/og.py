"""공유 미리보기 이미지(og/*.png)와 앱 아이콘(icons/*.png)을 만든다.  실행: python tools/og.py
Chrome 을 화면 없이 띄워 tools/og.html 을 찍는다. (pip install websocket-client 필요)"""
import base64
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.request

import websocket

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CHROME = os.environ.get('CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe')
PORT = 9334


def main():
    ids = [f['id'] for f in json.load(open(os.path.join(ROOT, 'data.json'), encoding='utf-8'))['influencers']]
    jobs = [('og/default.png', '', 1200, 630)] + [('og/%s.png' % i, 'id=' + i, 1200, 630) for i in ids] + \
           [('icons/icon-%d.png' % n, 'icon=%d' % n, n, n) for n in (180, 192, 512)]
    profile = tempfile.mkdtemp(prefix='og-chrome-')
    proc = subprocess.Popen([CHROME, '--headless=new', '--remote-debugging-port=%d' % PORT, '--remote-allow-origins=*',
                             '--user-data-dir=' + profile, '--allow-file-access-from-files', 'about:blank'],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(40):
            try:
                tabs = json.load(urllib.request.urlopen('http://127.0.0.1:%d/json' % PORT))
                break
            except Exception:
                time.sleep(0.5)
        ws = websocket.create_connection([t for t in tabs if t['type'] == 'page'][0]['webSocketDebuggerUrl'])
        n = [0]

        def call(method, **params):
            n[0] += 1
            ws.send(json.dumps({'id': n[0], 'method': method, 'params': params}))
            while True:
                r = json.loads(ws.recv())
                if r.get('id') == n[0]:
                    return r

        base = 'file:///' + os.path.join(HERE, 'og.html').replace('\\', '/')
        for out, query, w, h in jobs:
            call('Emulation.setDeviceMetricsOverride', width=w, height=h, deviceScaleFactor=1, mobile=False)
            call('Page.navigate', url=base + '?' + query)
            time.sleep(1.0)
            data = call('Page.captureScreenshot', format='png')['result']['data']
            path = os.path.join(ROOT, out)
            os.makedirs(os.path.dirname(path), exist_ok=True)
            open(path, 'wb').write(base64.b64decode(data))
            sys.stdout.write(out + '\n')
    finally:
        proc.terminate()


if __name__ == '__main__':
    main()
