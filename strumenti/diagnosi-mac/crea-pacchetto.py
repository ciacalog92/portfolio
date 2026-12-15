"""Crea prova/diagnosi/igroup-diagnosi-mac.zip (versione con il Terminale) e copia la pagina in prova/diagnosi/index.html.
L'app per Mac (.dmg) la costruisce GitHub: .github/workflows/diagnosi-mac.yml."""
import os, shutil, sys, zipfile
sys.dont_write_bytecode = True
QUI = os.path.dirname(os.path.abspath(__file__))
DEST = os.path.join(QUI, '..', '..', 'prova', 'diagnosi')
FILES = ['Avvia IGroup Diagnosi.command', 'igroup_diagnosi.py', 'diagnosi.html', 'requirements.txt', 'LEGGIMI.txt']
os.makedirs(DEST, exist_ok=True)
with zipfile.ZipFile(os.path.join(DEST, 'igroup-diagnosi-mac.zip'), 'w', zipfile.ZIP_DEFLATED) as z:
    for f in FILES:
        src = 'LEGGIMI-terminale.txt' if f == 'LEGGIMI.txt' else f   # lo zip e la versione con il Terminale
        info = zipfile.ZipInfo('IGroup Diagnosi/' + f, date_time=(2026, 12, 9, 12, 0, 0))
        mode = 0o755 if f.endswith('.command') or f.endswith('.py') else 0o644
        info.external_attr = (0o100000 | mode) << 16
        info.compress_type = zipfile.ZIP_DEFLATED
        z.writestr(info, open(os.path.join(QUI, src), 'rb').read())
# pagina dentro IGroup Staff: con i dati di esempio del programma (--demo)
import json, re, sys
sys.path.insert(0, QUI)
import igroup_diagnosi as g
g.demo()
html = open(os.path.join(QUI, 'diagnosi.html'), encoding='utf-8').read()
demo_js = json.dumps(g.stato['demo']['report'], ensure_ascii=False, default=str).replace('</', '<\\/')
html = html.replace('/*DEMO*/null/*FINE*/', '/*DEMO*/' + demo_js + '/*FINE*/')
html = html.replace('/*VER*/null/*FINEVER*/', '/*VER*/' + json.dumps(g.VERSIONE) + '/*FINEVER*/')
import hashlib
h = hashlib.md5(open(os.path.join(DEST, 'igroup-diagnosi-mac.zip'), 'rb').read()).hexdigest()[:8]
html = html.replace('href="./igroup-diagnosi-mac.zip"', 'href="./igroup-diagnosi-mac.zip?v=' + h + '"')
open(os.path.join(DEST, 'index.html'), 'w', encoding='utf-8').write(html)
print('ok')

# aggiornamenti automatici dell'app (OTA): prova/diagnosi/ota/ota.json + ota/<versione>/
# L'app installata (dalla 1.9) li scarica all'avvio: niente nuovo DMG per le modifiche a pagina e codice.
# Serve un DMG nuovo solo se cambiano le librerie dentro l'app: in quel caso alza APP_MINIMA.
APP_MINIMA = '1.9'
OTA = os.path.join(DEST, 'ota')
os.makedirs(os.path.join(OTA, g.VERSIONE), exist_ok=True)
impronte = {}
for f in ('igroup_diagnosi.py', 'diagnosi.html'):
    dati = open(os.path.join(QUI, f), 'rb').read()
    open(os.path.join(OTA, g.VERSIONE, f), 'wb').write(dati)
    impronte[f] = hashlib.sha256(dati).hexdigest()
json.dump({'versione': g.VERSIONE, 'app_minima': APP_MINIMA, 'file': impronte}, open(os.path.join(OTA, 'ota.json'), 'w'), indent=1)
vecchie = sorted((d for d in os.listdir(OTA) if os.path.isdir(os.path.join(OTA, d))), key=lambda v: tuple(int(x) for x in v.split('.')))
for d in vecchie[:-3]:
    shutil.rmtree(os.path.join(OTA, d))
print('ota', g.VERSIONE)
