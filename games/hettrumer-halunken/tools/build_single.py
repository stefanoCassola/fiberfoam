#!/usr/bin/env python3
"""Packs the whole game into one HTML file that opens without a server.

usage: build_single.py [OUT.html]   (default dist/hettrumer-halunken.html)"""
import base64, os, re, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(R, 'dist', 'hettrumer-halunken.html')
rd = lambda p: open(os.path.join(R, p), encoding='utf-8').read()
safe = lambda s: re.sub(r'</(script)', r'<\\/\1', s, flags=re.I)
h = rd('index.html'); h = h.replace('<link rel="stylesheet" href="css/game.css">', '<style>\n' + re.sub(r'url\((fonts/[\w-]+\.woff2)\)', lambda m: 'url(data:font/woff2;base64,' + base64.b64encode(open(os.path.join(R, 'css', m[1]), 'rb').read()).decode() + ')', rd('css/game.css')) + '</style>')
q = lambda s: "'" + s.replace('\\', '\\\\').replace("'", "\\'").replace('\n', '\\n') + "'"
parts = ["'world.json':" + q(rd('data/world.json'))]
for n in sorted(os.listdir(os.path.join(R, 'assets'))):
    if n == 'layers.json': continue
    if n.endswith('.json'): parts.append(q(n) + ':' + q(rd('assets/' + n)))
    else: parts.append(q(n) + ":'data:image/" + n.rsplit('.', 1)[1] + ';base64,' + base64.b64encode(open(os.path.join(R, 'assets', n), 'rb').read()).decode() + "'")
store = '<script>window.HASSET={' + ',\n'.join(safe(p) for p in parts) + '};</script>\n'
h = re.sub(r'<script src="([^"]+)"></script>', lambda m: '<script>\n' + safe(rd(m[1])) + '\n</script>', h); h = h.replace('<script>', store + '<script>', 1)
os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True); open(OUT, 'w', encoding='utf-8').write(h); print(OUT, os.path.getsize(OUT) // 1024, 'KB')
