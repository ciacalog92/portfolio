# Ricetta PyInstaller per "IGroup Diagnosi.app" (app con la sua finestra, niente browser):
# Python, la finestra (pywebview + WebKit di macOS) e i componenti per leggere
# iPhone e iPad sono dentro l'app, quindi sul Mac non serve installare nulla.
# Si costruisce da solo su GitHub (.github/workflows/diagnosi-mac.yml).
import os, re
from PyInstaller.utils.hooks import collect_all, copy_metadata

QUI = SPECPATH
SRC = os.path.normpath(os.path.join(QUI, '..'))
RADICE = os.path.normpath(os.path.join(QUI, '..', '..', '..'))
VERSIONE = re.search(r"VERSIONE = '([^']+)'", open(os.path.join(SRC, 'igroup_diagnosi.py'), encoding='utf-8').read()).group(1)

datas, binaries, hidden = collect_all('pymobiledevice3')
# alcuni componenti leggono la propria versione (importlib.metadata): servono i loro dati
datas += copy_metadata('pymobiledevice3', recursive=True)
datas += [(os.path.join(SRC, 'diagnosi.html'), '.')]

a = Analysis([os.path.join(SRC, 'igroup_diagnosi.py')], pathex=[SRC], binaries=binaries, datas=datas,
             hiddenimports=hidden + ['webview', 'webview.platforms.cocoa', 'WebKit', 'AppKit', 'Foundation', 'PyObjCTools.AppHelper', 'certifi'], excludes=['tkinter', 'IPython', 'pytest'], noarchive=False)
pyz = PYZ(a.pure)
exe = EXE(pyz, a.scripts, [], exclude_binaries=True, name='IGroup Diagnosi', console=False,
          argv_emulation=False, codesign_identity=None, entitlements_file=None)
coll = COLLECT(exe, a.binaries, a.datas, name='IGroup Diagnosi')
app = BUNDLE(
    coll, name='IGroup Diagnosi.app',
    icon=os.path.join(RADICE, 'logo512.png'),
    bundle_identifier='it.igroup.diagnosi',
    version=VERSIONE,
    info_plist={
        'CFBundleDisplayName': 'IGroup Diagnosi',
        'CFBundleShortVersionString': VERSIONE,
        'CFBundleVersion': VERSIONE,
        'NSHighResolutionCapable': True,     # finestra nitida sui display Retina
        'NSRequiresAquaSystemAppearance': False,
        'LSMinimumSystemVersion': '11.0',
        'NSHumanReadableCopyright': 'IGroup',
        'NSLocalNetworkUsageDescription': "Serve per aprire la diagnosi dall'iPad sulla rete del negozio.",
    },
)
