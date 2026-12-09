"""Crea prova/diagnosi/igroup-diagnosi-mac.zip e copia la pagina in prova/diagnosi/index.html."""
import os, shutil, zipfile
QUI = os.path.dirname(os.path.abspath(__file__))
DEST = os.path.join(QUI, '..', '..', 'prova', 'diagnosi')
FILES = ['Avvia IGroup Diagnosi.command', 'igroup_diagnosi.py', 'diagnosi.html', 'requirements.txt', 'LEGGIMI.txt']
os.makedirs(DEST, exist_ok=True)
with zipfile.ZipFile(os.path.join(DEST, 'igroup-diagnosi-mac.zip'), 'w', zipfile.ZIP_DEFLATED) as z:
    for f in FILES:
        info = zipfile.ZipInfo('IGroup Diagnosi/' + f, date_time=(2026, 12, 9, 12, 0, 0))
        mode = 0o755 if f.endswith('.command') or f.endswith('.py') else 0o644
        info.external_attr = (0o100000 | mode) << 16
        info.compress_type = zipfile.ZIP_DEFLATED
        z.writestr(info, open(os.path.join(QUI, f), 'rb').read())
shutil.copyfile(os.path.join(QUI, 'diagnosi.html'), os.path.join(DEST, 'index.html'))
print('ok')
