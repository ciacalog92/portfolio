#!/usr/bin/env python3
"""IGroup Diagnosi - programma per Mac.

Quando colleghi un iPhone o un iPad con il cavo e tocchi "Autorizza" sul dispositivo,
legge modello, identificativi, batteria, memoria e stato di attivazione e prepara una
diagnosi. La pagina della diagnosi si apre nel browser all'indirizzo
http://127.0.0.1:47811 e funziona solo su questo computer: nessun dato esce dal Mac.

Uso:  python3 igroup_diagnosi.py          (con un dispositivo vero)
      python3 igroup_diagnosi.py --demo   (dati di esempio, senza dispositivo)
"""
import re
import argparse
import asyncio
import json
import os
import sys
import threading
import time
import traceback
import webbrowser
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

VERSIONE = '1.10'
PORTA = 47811
APP = bool(getattr(sys, 'frozen', False))  # True dentro l'app per Mac (IGroup Diagnosi.app)
# con un aggiornamento automatico attivo, pagina e codice arrivano dalla cartella dell'aggiornamento
CARTELLA = os.environ.get('IGROUP_OTA_ATTIVO') or getattr(sys, '_MEIPASS', None) or os.path.dirname(os.path.abspath(__file__))
VERSIONE_APP = os.environ.get('IGROUP_VERSIONE_APP') or VERSIONE  # versione del DMG installato
# pagine che possono leggere lo stato del programma (IGroup Staff online)
ORIGINI = {'https://ciacalog92.github.io', 'null'}
SOLO_LOCALE = True  # la diagnosi si usa solo da questo Mac (l'accesso dall'iPad è stato tolto)


def _chiave():
    """Chiave segreta per aprire la diagnosi da un altro dispositivo (iPad) sulla rete del negozio.
    Resta la stessa tra un avvio e l'altro, così il segnalibro sull'iPad continua a funzionare."""
    import secrets
    for cartella in (os.path.expanduser('~/Library/Application Support/IGroup Diagnosi'), CARTELLA):
        f = os.path.join(cartella, 'chiave-ipad.txt')
        try:
            with open(f) as h:
                k = h.read().strip()
            if len(k) >= 10:
                return k
        except OSError:
            pass
        try:
            os.makedirs(cartella, exist_ok=True)
            k = secrets.token_urlsafe(12)
            with open(f, 'w') as h:
                h.write(k)
            os.chmod(f, 0o600)
            return k
        except OSError:
            continue
    return secrets.token_urlsafe(12)


CHIAVE = None


def ip_rete():
    """Indirizzo del Mac sulla rete locale (nessun dato viene inviato)."""
    import socket
    try:
        so = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        so.connect(('10.255.255.255', 1))
        ip = so.getsockname()[0]
        so.close()
        return None if ip.startswith('127.') else ip
    except OSError:
        return None


def nome_bonjour():
    import subprocess
    try:
        n = subprocess.run(['scutil', '--get', 'LocalHostName'], capture_output=True, text=True, timeout=2).stdout.strip()
        return n + '.local' if n else None
    except Exception:  # noqa: BLE001
        return None

ATTESA = 'Se sul dispositivo compare “Vuoi autorizzare questo computer?”, tocca Autorizza e inserisci il codice.'
stato = {}            # udid -> {stato, messaggio, nome, modello, report, aggiornato}
blocco = threading.Lock()


def log(*a):
    print(datetime.now().strftime('%H:%M:%S'), *a, flush=True)


# --------------------------------------------------------------------- lettura del dispositivo

def _numero(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def salute_batteria(raw):
    """Percentuale di capacita massima rispetto a quella di fabbrica (stima)."""
    if not raw:
        return None, None
    bd = raw.get('BatteryData') or {}

    def cerca(k):
        v = raw.get(k)
        return bd.get(k) if v is None else v

    pct = cerca('MaximumCapacityPercent')
    if pct:
        return int(round(float(pct))), 'MaximumCapacityPercent'
    design = _numero(cerca('DesignCapacity'))
    for chiave in ('NominalChargeCapacity', 'AppleRawMaxCapacity', 'FullChargeCapacity'):
        v = _numero(cerca(chiave))
        # alcune versioni riportano FullChargeCapacity in percentuale (<=100)
        if v and design and v > 100:
            return int(round(min(v / design * 100, 100))), chiave
    return None, None


# --------------------------------------------------------------------- componenti interni
# Un componente compare nel registro hardware di iOS (IORegistry) solo quando il suo driver
# lo ha trovato e ci comunica. I nomi dei driver cambiano tra modelli: per questo un componente
# "non rilevato" va confermato con il test manuale, non e per forza guasto.
COMPONENTI = [
    ('schermo', 'Schermo', ['AppleCLCD2', 'AppleCLCD', 'IOMobileFramebuffer']),
    ('touch', 'Touch', ['AppleMultitouchDevice', 'AppleMultitouchSPI']),
    ('fotocamere', 'Fotocamere (processore immagine)', ['AppleH16CamIn', 'AppleH13CamIn', 'AppleH10CamIn', 'AppleH9CamIn', 'AppleH6CamIn', 'AppleH4CamIn']),
    ('faceid', 'Face ID', ['ApplePearlSEPDriver', 'AppleH10PearlCamIn', 'AppleSEPPearl']),
    ('audio', 'Audio (codec)', ['AppleCS42L83Audio', 'AppleCS42L77Audio', 'AppleCS42L75Audio', 'AppleCS46L06Audio', 'AppleEmbeddedAudio']),
    ('taptic', 'Taptic Engine', ['AppleHapticsSupportCallan', 'AppleHapticsDriver', 'AppleHapticsSupportLEAP']),
    ('nfc', 'NFC (Apple Pay)', ['AppleStockholmControl']),
    ('bluetooth', 'Bluetooth', ['AppleConvergedIPCOLYBTControl', 'AppleBCMBTControl', 'AppleBluetoothModule']),
    ('modem', 'Modem cellulare', ['AppleBasebandPCIControl', 'AppleBasebandManager', 'AppleBaseband']),
    ('batteria', 'Chip della batteria', ['AppleSmartBatteryPack', 'IOPMPowerSource']),
]


def _major(pt):
    m = re.match(r'[A-Za-z]+(\d+),(\d+)', pt or '')
    return (int(m.group(1)), int(m.group(2))) if m else (0, 0)


def ha_componente(chiave, disp):
    """Esclude i componenti che quel modello non ha, per non segnalarli come guasti."""
    pt, tipo, nome = disp.get('product_type') or '', disp.get('tipo') or '', (disp.get('modello') or '')
    ma, mi = _major(pt)
    if tipo == 'iPad' or pt.startswith('iPad'):
        if chiave in ('taptic', 'nfc'):
            return False
        if chiave == 'modem':
            return bool(disp.get('imei'))  # solo i modelli Wi-Fi + Cellular
        if chiave == 'faceid':
            return pt in IPAD_PRO_FACEID or ('iPad Pro' in nome and ma >= 8)
        return True
    if (tipo == 'iPhone' or pt.startswith('iPhone')) and chiave == 'faceid' and ma:
        # iPhone 8/8 Plus, SE 2 e SE 3 hanno Touch ID
        return ma >= 10 and pt not in ('iPhone10,1', 'iPhone10,2', 'iPhone10,4', 'iPhone10,5', 'iPhone12,8', 'iPhone14,6')
    return True


IPAD_PRO_FACEID = {'iPad8,%d' % i for i in range(1, 13)} | {'iPad13,%d' % i for i in range(4, 12)} | {'iPad14,%d' % i for i in range(3, 7)} | {'iPad16,%d' % i for i in range(3, 7)} | {'iPad17,%d' % i for i in range(1, 5)}


WIFI_CANDIDATI = [
    ('class', 'IO80211SkywalkInterface'), ('class', 'IO80211InterfaceV2'), ('name', 'en0'),
    ('class', 'AppleWLANSkywalkInterface'), ('class', 'AppleWiFiSkywalkInterface'), ('class', 'AppleOLYHALPCIDriver'),
    ('class', 'IO80211Controller'), ('class', 'IO80211Family'),
]


async def componenti(d, disp):
    out = []
    for chiave, nome, classi in COMPONENTI:
        if not ha_componente(chiave, disp):
            continue
        trovato = None
        for c in classi:
            try:
                r = await d.ioregistry(ioclass=c)
            except Exception:  # noqa: BLE001
                r = None
            if r:
                trovato = c
                break
        out.append({'id': chiave, 'nome': nome, 'risponde': bool(trovato), 'driver': trovato})
    # Wi-Fi: lettura dedicata
    # Wi-Fi: i chip Broadcom (fino a iPhone 16) e il chip Apple N1 (iPhone Air, 17) hanno nomi diversi
    wifi, driver = None, None
    try:
        wifi = await d.get_wifi()
    except Exception:  # noqa: BLE001
        pass
    if wifi:
        driver = wifi.get('IOClass') if isinstance(wifi, dict) else 'Wi-Fi'
    else:
        for tipo, nome in WIFI_CANDIDATI:
            try:
                r = await (d.ioregistry(name=nome) if tipo == 'name' else d.ioregistry(ioclass=nome))
            except Exception:  # noqa: BLE001
                r = None
            if r:
                wifi, driver = r, nome
                break
    # nessun nome noto: con indirizzo Wi-Fi presente non lo diamo per guasto, va verificato a mano
    incerto = not wifi and bool(disp.get('wifi'))
    out.insert(2, {'id': 'wifi', 'nome': 'Wi-Fi', 'risponde': bool(wifi), 'driver': driver, 'incerto': incerto})
    # il modem conta come attivo anche se risponde con IMEI e firmware
    for x in out:
        if x['id'] == 'modem' and not x['risponde'] and disp.get('imei') and disp.get('baseband'):
            x['risponde'], x['driver'] = True, 'IMEI e firmware letti'
    return out


# --------------------------------------------------------------------- riavvii anomali (panic)
SENSORI = {
    'mic1': 'Microfono 1', 'mic2': 'Microfono 2', 'mic3': 'Microfono 3', 'mic4': 'Microfono 4',
    'prs0': 'Barometro (sensore di pressione)',
    'TG0B': 'Sensore temperatura batteria', 'TG0V': 'Sensore temperatura batteria', 'TG0C': 'Sensore temperatura batteria',
}
CAUSE = [
    (r'missing sensor', 'Un sensore non risponde', 'Sensori'),
    (r'thermalmonitord', 'Sensori termici non rispondono: spesso flex di ricarica, batteria o microfoni', 'Sensori'),
    (r'SMC PANIC', 'Controller di sistema (SMC): alimentazione o scheda logica', 'Scheda logica'),
    (r'AOP PANIC|\bAOP\b', 'Coprocessore dei sensori (movimento, prossimità, Face ID)', 'Sensori'),
    (r'\bANS2?\b|NAND|nvme', 'Memoria interna (NAND)', 'Memoria'),
    (r'baseband|\bbbcpu\b|BBPANIC', 'Modem cellulare', 'Modem'),
    (r'wifid|\bWLAN\b|AppleBCMWLAN', 'Chip Wi-Fi', 'Wi-Fi'),
    (r'bluetoothd', 'Chip Bluetooth', 'Bluetooth'),
    (r'backboardd', 'Schermo o touch (il sistema che li gestisce si è bloccato)', 'Schermo e touch'),
    (r'applecamerad|AppleH\d+CamIn|\bisp\b', 'Fotocamera', 'Fotocamere'),
    (r'SEP Panic|\bSEP\b', 'Secure Enclave (Face ID, Touch ID)', 'Face ID'),
    (r'\bi2c\b', 'Un componente collegato non risponde sul bus I2C (flex o connettore)', 'Flex e connettori'),
    (r'watchdog', 'Il sistema si è bloccato (watchdog)', 'Sistema'),
]


def analizza_panic(testo):
    import re
    stringa = testo
    data = None
    try:
        righe = testo.split('\n', 1)
        head = json.loads(righe[0])
        data = head.get('timestamp')
        corpo = json.loads(righe[1]) if len(righe) > 1 else {}
        stringa = corpo.get('panicString') or testo
        data = data or corpo.get('date')
    except Exception:  # noqa: BLE001
        pass
    prima = stringa.strip().split('\n')[0][:300]
    causa, area, sensori = 'Causa non riconosciuta: probabile errore di sistema o della scheda logica', 'Sistema', []
    m = re.search(r'missing sensor\(s\):\s*([^\n\\"]+)', stringa, re.I)
    if m:
        sensori = [x.strip() for x in re.split(r'[,\s]+', m.group(1)) if x.strip()]
    for rx, c, a in CAUSE:
        if re.search(rx, stringa, re.I):
            causa, area = c, a
            break
    if sensori:
        nomi = [SENSORI.get(x, 'sensore ' + x) for x in sensori]
        causa = 'Non risponde: ' + ', '.join(nomi) + '. Controlla il flex o il connettore di quel componente.'
        area = 'Sensori'
    return {'data': data, 'causa': causa, 'area': area, 'sensori': sensori, 'testo': prima}


async def panic(lockdown):
    from pymobiledevice3.services.crash_reports import CrashReportsManager
    out = []
    async with CrashReportsManager(lockdown) as cr:
        try:
            files = await cr.ls('/', depth=2)
        except Exception:  # noqa: BLE001
            files = await cr.ls('/')
        pf = sorted([f for f in files if 'panic' in os.path.basename(f).lower() and not f.endswith('/')], reverse=True)[:12]
        for f in pf:
            try:
                b = await cr.afc.get_file_contents(f)
                x = analizza_panic(b.decode('utf-8', 'replace'))
                x['file'] = os.path.basename(f)
                out.append(x)
            except Exception as e:  # noqa: BLE001
                log('panic non leggibile', f, e)
    return out


async def _leggi(udid):
    from pymobiledevice3.lockdown import create_using_usbmux
    from pymobiledevice3.services.diagnostics import DiagnosticsService

    lockdown = await create_using_usbmux(serial=udid, autopair=True, pair_timeout=180)
    with blocco:
        if udid in stato:
            stato[udid].update(stato='lettura', messaggio='Autorizzato. Leggo il dispositivo…')
    try:
        v = lockdown.all_values
        rep = {'letto': datetime.now().isoformat(timespec='seconds')}
        modello = lockdown.display_name or v.get('ProductType')
        disp = {
            'nome': v.get('DeviceName'),
            'modello': modello,
            'tipo': v.get('DeviceClass'),
            'product_type': v.get('ProductType'),
            'model_number': (v.get('ModelNumber') or '') + (v.get('RegionInfo') or ''),
            'hardware': v.get('HardwareModel'),
            'ios': v.get('ProductVersion'),
            'build': v.get('BuildVersion'),
            'seriale': v.get('SerialNumber'),
            'imei': v.get('InternationalMobileEquipmentIdentity'),
            'imei2': v.get('InternationalMobileEquipmentIdentity2'),
            'udid': v.get('UniqueDeviceID') or udid,
            'wifi': v.get('WiFiAddress'),
            'bluetooth': v.get('BluetoothAddress'),
            'baseband': v.get('BasebandVersion'),
            'attivazione': v.get('ActivationState'),
            'telefono': v.get('PhoneNumber'),
            'sim': v.get('SIMStatus'),
        }
        rep['dispositivo'] = disp

        # memoria
        mem = {}
        try:
            du = await lockdown.get_value(domain='com.apple.disk_usage') or {}
            mem = {'totale': du.get('TotalDiskCapacity'), 'dati': du.get('TotalDataCapacity'), 'libera': du.get('TotalDataAvailable') or du.get('AmountDataAvailable')}
        except Exception as e:  # noqa: BLE001
            log('memoria non disponibile:', e)
        rep['memoria'] = mem

        # Trova il mio (non tutte le versioni lo dicono)
        fmip = None
        try:
            fmip = await lockdown.get_value(domain='com.apple.fmip', key='IsAssociated')
        except Exception:  # noqa: BLE001
            pass
        rep['trova_il_mio'] = fmip

        # batteria
        bat = {}
        try:
            async with DiagnosticsService(lockdown) as d:
                raw = await d.get_battery() or {}
                bd = raw.get('BatteryData') or {}
                salute, fonte = salute_batteria(raw)
                temp = raw.get('Temperature')
                bat = {
                    'livello': raw.get('CurrentCapacity'),
                    'salute': salute,
                    'fonte_salute': fonte,
                    'cicli': raw.get('CycleCount') if raw.get('CycleCount') is not None else bd.get('CycleCount'),
                    'temperatura': None if temp is None else round(temp / 100, 1),
                    'voltaggio': raw.get('Voltage'),
                    'in_carica': raw.get('IsCharging') or (_numero(raw.get('InstantAmperage')) or 0) > 0,
                    'corrente': raw.get('InstantAmperage'),
                    'motivo_no_carica': (raw.get('ChargerData') or {}).get('NotChargingReason'),
                    'limite_carica': raw.get('ChargeLimitPercent') or raw.get('MaxChargeLimit'),
                    'alimentato': raw.get('ExternalConnected'),
                    'carica_completa': raw.get('FullyCharged'),
                    'capacita_progetto': raw.get('DesignCapacity') or bd.get('DesignCapacity'),
                    'capacita_attuale': bd.get('NominalChargeCapacity') or raw.get('AppleRawMaxCapacity') or raw.get('FullChargeCapacity'),
                    'seriale_batteria': raw.get('Serial') or bd.get('Serial'),
                }
        except Exception as e:  # noqa: BLE001
            log('batteria non disponibile:', e)
            try:
                b2 = await lockdown.get_value(domain='com.apple.mobile.battery') or {}
                bat = {'livello': b2.get('BatteryCurrentCapacity'), 'in_carica': b2.get('BatteryIsCharging'), 'alimentato': b2.get('ExternalConnected'), 'carica_completa': b2.get('FullyCharged')}
            except Exception:  # noqa: BLE001
                pass
        rep['batteria'] = bat

        # componenti interni
        try:
            async with DiagnosticsService(lockdown) as d:
                rep['componenti'] = await componenti(d, disp)
        except Exception as e:  # noqa: BLE001
            log('componenti non leggibili:', e)
            rep['componenti'] = None

        # riavvii anomali
        try:
            rep['panic'] = await panic(lockdown)
        except Exception as e:  # noqa: BLE001
            log('log dei riavvii non leggibili:', e)
            rep['panic'] = None
        rep['controlli'] = controlli(rep)
        return rep
    finally:
        await lockdown.close()


def _giorni(data):
    if not data:
        return None
    try:
        t = datetime.strptime(str(data)[:19].replace('T', ' '), '%Y-%m-%d %H:%M:%S')
        return (datetime.now() - t).days
    except ValueError:
        return None


def it(n, d=1):
    return ('%.*f' % (d, n)).replace('.', ',')


def controlli(rep):
    """Esiti automatici: ok, attenzione, ko, info."""
    out = []
    d, b, m = rep.get('dispositivo', {}), rep.get('batteria', {}), rep.get('memoria', {})

    s = b.get('salute')
    if s is None:
        out.append(['Salute batteria', 'info', 'Non leggibile su questo modello o versione di iOS: controlla in Impostazioni > Batteria.'])
    elif s >= 85:
        out.append(['Salute batteria', 'ok', '%d%% della capacità originale.' % s])
    elif s >= 80:
        out.append(['Salute batteria', 'attenzione', '%d%%: vicina alla soglia di sostituzione (80%%).' % s])
    else:
        out.append(['Salute batteria', 'ko', '%d%%: sotto l\'80%%, sostituzione consigliata.' % s])

    c = b.get('cicli')
    if c is not None:
        out.append(['Cicli di ricarica', 'attenzione' if c >= 800 else 'ok', '%d cicli%s' % (c, ': batteria molto usata.' if c >= 800 else '.')])

    t = b.get('temperatura')
    if t is not None:
        out.append(['Temperatura batteria', 'attenzione' if t >= 40 else 'ok', '%s °C%s' % (it(t), ': troppo calda, verifica consumi anomali.' if t >= 40 else '.')])

    if b.get('alimentato') is not None:
        if b.get('alimentato') and not b.get('in_carica') and not b.get('carica_completa') and (b.get('livello') or 0) < 95:
            out.append(['Ricarica dal cavo', 'attenzione', 'Collegato al Mac ma in questo momento non carica. Spesso è normale: porta del Mac poco potente, Mac in stop, ricarica ottimizzata o limite di carica. Prova con un alimentatore: se lì carica, il connettore è a posto.'])
        elif b.get('alimentato'):
            out.append(['Ricarica dal cavo', 'ok', 'Riconosce l\'alimentazione dal cavo' + (' e si sta caricando.' if b.get('in_carica') else '.')])

    tot, lib = m.get('dati') or m.get('totale'), m.get('libera')
    if tot and lib is not None:
        pct = lib / tot * 100
        out.append(['Spazio libero', 'attenzione' if pct < 5 else 'ok', '%s GB liberi (%.0f%%)%s' % (it(lib / 1e9), pct, ': memoria quasi piena, può rallentare il telefono.' if pct < 5 else '.')])

    att = d.get('attivazione')
    if att:
        ok = att in ('Activated', 'FactoryActivated')
        out.append(['Attivazione', 'ok' if ok else 'attenzione', 'Attivato.' if ok else 'Stato: %s. Il dispositivo non risulta attivato.' % att])

    fm = rep.get('trova_il_mio')
    if fm is True:
        out.append(['Trova il mio', 'attenzione', 'Attivo: per la riparazione chiedi al cliente di disattivarlo.'])
    elif fm is False:
        out.append(['Trova il mio', 'ok', 'Disattivato.'])

    comp = rep.get('componenti')
    if comp:
        assenti = [x['nome'] for x in comp if not x['risponde']]
        essenziali = [x['nome'] for x in comp if not x['risponde'] and not x.get('incerto') and x['id'] in ('wifi', 'batteria')]
        if essenziali:
            out.append(['Componenti interni', 'ko', 'Non rispondono: ' + ', '.join(essenziali) + '.'])
        elif assenti:
            out.append(['Componenti interni', 'attenzione', 'Da verificare a mano: ' + ', '.join(assenti) + '. Su alcuni modelli il nome cambia: se funzionano nell\'uso normale sono a posto.'])
        else:
            out.append(['Componenti interni', 'ok', 'Tutti i %d componenti controllati rispondono.' % len(comp)])

    pn = rep.get('panic')
    if pn is not None:
        recenti = [x for x in pn if _giorni(x.get('data')) is not None and _giorni(x.get('data')) <= 30]
        if not pn:
            out.append(['Riavvii anomali', 'ok', 'Nessun riavvio anomalo registrato sul dispositivo.'])
        else:
            aree = sorted({x['area'] for x in (recenti or pn)})
            esito = 'ko' if len(recenti) >= 3 else 'attenzione'
            out.append(['Riavvii anomali', esito, '%d negli ultimi 30 giorni (%d in totale). Area sospetta: %s.' % (len(recenti), len(pn), ', '.join(aree))])

    if d.get('imei'):
        out.append(['Modem e rete', 'ok', 'IMEI letto: ' + d['imei'] + '.'])
    elif d.get('tipo') == 'iPhone':
        out.append(['Modem e rete', 'attenzione', 'IMEI non leggibile: possibile problema al modem o alla scheda logica.'])
    return out


def diagnosi(udid):
    try:
        with blocco:
            stato[udid].update(stato='collegato', messaggio=ATTESA)
        rep = asyncio.run(_leggi(udid))
        with blocco:
            stato[udid].update(stato='pronto', messaggio='', report=rep, nome=rep['dispositivo'].get('nome'), modello=rep['dispositivo'].get('modello'), aggiornato=time.time())
        log('diagnosi pronta:', rep['dispositivo'].get('modello'), rep['dispositivo'].get('seriale'))
        ascolta_tasti(udid)
    except Exception as e:  # noqa: BLE001
        nome = type(e).__name__
        if nome == 'PasswordRequiredError':
            st, msg = 'sblocca', 'Sblocca il dispositivo con il codice, poi tocca “Autorizza”.'
        elif nome in ('PairingDialogResponsePendingError', 'NotPairedError'):
            st, msg = 'autorizza', 'Sul dispositivo tocca “Autorizza” e inserisci il codice.'
        elif nome == 'UserDeniedPairingError':
            st, msg = 'rifiutato', 'Sul dispositivo è stato toccato “Non autorizzare”. Scollega e ricollega il cavo per riprovare.'
        elif nome in ('ConnectionAbortedError', 'ConnectionFailedError', 'BrokenPipeError', 'NoDeviceConnectedError', 'DeviceNotFoundError'):
            st, msg = 'scollegato', 'Il dispositivo si è scollegato durante la lettura.'
        else:
            st, msg = 'errore', 'Lettura non riuscita (%s). Scollega e ricollega il cavo.' % nome
            traceback.print_exc()
        log('stato', udid[:8], st, nome)
        with blocco:
            if udid in stato:
                stato[udid].update(stato=st, messaggio=msg)


def sorveglia():
    """Controlla i dispositivi collegati via cavo e avvia la diagnosi di quelli nuovi."""
    from pymobiledevice3.usbmux import list_devices
    avvisato = False
    while True:
        try:
            devs = [x for x in asyncio.run(list_devices()) if x.is_usb]
            presenti = {x.serial for x in devs}
            with blocco:
                for u in list(stato):
                    if u not in presenti:
                        log('scollegato', u[:8])
                        del stato[u]
                nuovi = [u for u in presenti if u not in stato]
                for u in nuovi:
                    stato[u] = {'udid': u, 'stato': 'collegato', 'messaggio': ATTESA, 'report': None, 'tentativo': time.time()}
                riprova = [u for u, s in stato.items() if s['stato'] in ('sblocca', 'autorizza', 'errore') and not s.get('in_corso') and time.time() - s.get('tentativo', 0) > 3]
                for u in set(nuovi) | set(riprova):
                    stato[u]['in_corso'] = True
                    stato[u]['tentativo'] = time.time()
            for u in set(nuovi) | set(riprova):
                log('collegato', u[:8])
                threading.Thread(target=_esegui, args=(u,), daemon=True).start()
            avvisato = False
        except Exception as e:  # noqa: BLE001
            if not avvisato:
                log('non riesco a vedere i dispositivi collegati:', e)
                avvisato = True
        time.sleep(1.5)


def _esegui(u):
    try:
        diagnosi(u)
    finally:
        with blocco:
            if u in stato:
                stato[u]['in_corso'] = False


# --------------------------------------------------------------------- tasti premuti (via cavo)
# Safari sul telefono non vede i tasti volume: li legge il Mac dal registro di sistema dell'iPhone
# (stesso flusso di Console.app) e dalle notifiche di sistema (blocco schermo, silenzioso).
# I nomi nei messaggi cambiano tra versioni di iOS: le righe "candidate" finiscono nel registro
# dell'app (Libreria > Logs > IGroup Diagnosi.log) per poter affinare le regole.
TASTI_NOTIFICHE = {
    'com.apple.springboard.lockstate': 'laterale',
    'com.apple.springboard.lockcomplete': 'laterale',
    'com.apple.springboard.hasBlankedScreen': 'laterale',
    'com.apple.springboard.ringerstate': 'silenzioso',
    'com.apple.springboard.ringerVolumeChanged': 'volume',
    'com.apple.springboard.volumechanged': 'volume',
    'com.apple.mediaserverd.volume': 'volume',
}
TASTI_REGOLE = [
    ('vol_su', re.compile(r'volume\W*(up|increment|increase|\+)|increaseVolume|VolumeIncrement|usage[: =]+(0x)?e9\b|\busage[: =]+233\b', re.I)),
    ('vol_giu', re.compile(r'volume\W*(down|decrement|decrease|-)|decreaseVolume|VolumeDecrement|usage[: =]+(0x)?ea\b|\busage[: =]+234\b', re.I)),
    ('azione', re.compile(r'action\s*button|SBActionButton|ActionButton', re.I)),
    ('ctrlcam', re.compile(r'camera\s*(control|capture)?\s*button|capture\s*button|SBCaptureButton', re.I)),
    ('home', re.compile(r'home\s*button|HomeButton|menu\s*button|SBHomeHardwareButton', re.I)),
    ('silenzioso', re.compile(r'ringer\s*(switch|state)|RingerSwitch|SBRingerHardwareButton|mute\s*switch', re.I)),
    ('laterale', re.compile(r'lock\s*button|LockHardwareButton|SBLockHardwareButton|power\s*button|SBSleepWakeHardwareButton', re.I)),
]
RE_CANDIDATA = re.compile(r'button|volume|ringer|usagePage|HIDEvent', re.I)
PROCESSI_TASTI = ('SpringBoard', 'backboardd', 'mediaserverd', 'audiomxd', 'CommCenter', 'locationd')


def _tasto(udid, k, fonte):
    with blocco:
        s = stato.get(udid)
        if not s:
            return
        t = s.setdefault('tasti', {})
        nuovo = k not in t
        t[k] = time.time()
    if nuovo:
        log('tasto rilevato:', k, '(' + fonte + ')')


async def _ascolta_tasti(udid):
    from pymobiledevice3.lockdown import create_using_usbmux
    from pymobiledevice3.services.notification_proxy import NotificationProxyService
    from pymobiledevice3.services.os_trace import OsTraceService
    lockdown = await create_using_usbmux(serial=udid)
    ultimo_volume = [0.0]

    async def notifiche():
        try:
            async with NotificationProxyService(lockdown) as np_:
                for n in TASTI_NOTIFICHE:
                    await np_.notify_register_dispatch(n)
                async for ev in np_.receive_notification():
                    k = TASTI_NOTIFICHE.get(ev.get('Name'))
                    if k == 'volume':
                        ultimo_volume[0] = time.time()
                    elif k:
                        _tasto(udid, k, ev.get('Name'))
        except Exception as e:  # noqa: BLE001
            log('notifiche dei tasti non disponibili:', type(e).__name__, e)

    async def registro():
        viste = 0
        try:
            async for e in OsTraceService(lockdown).syslog():
                proc = os.path.basename(e.filename or e.image_name or '')
                msg = e.message or ''
                if proc not in PROCESSI_TASTI or not RE_CANDIDATA.search(msg):
                    continue
                if viste < 300:  # per affinare le regole sui modelli nuovi
                    viste += 1
                    log('tasti? [%s] %s' % (proc, msg[:200]))
                for k, rx in TASTI_REGOLE:
                    if rx.search(msg):
                        _tasto(udid, k, proc)
                        break
        except Exception as e:  # noqa: BLE001
            log('registro dei tasti non disponibile:', type(e).__name__, e)

    try:
        await asyncio.gather(notifiche(), registro())
    finally:
        await lockdown.close()


def ascolta_tasti(udid):
    with blocco:
        s = stato.get(udid)
        if not s or s.get('ascolto_tasti'):
            return
        s['ascolto_tasti'] = True
    def corri():
        try:
            asyncio.run(_ascolta_tasti(udid))
        except Exception as e:  # noqa: BLE001
            log('ascolto tasti terminato:', type(e).__name__, e)
        finally:
            with blocco:
                if udid in stato:
                    stato[udid]['ascolto_tasti'] = False
    threading.Thread(target=corri, daemon=True).start()


# --------------------------------------------------------------------- dati di esempio

def demo():
    rep = {
        'letto': datetime.now().isoformat(timespec='seconds'),
        'dispositivo': {'nome': 'iPhone di Giulia', 'modello': 'iPhone 13 Pro', 'tipo': 'iPhone', 'product_type': 'iPhone14,2', 'model_number': 'MLVF3QL/A', 'hardware': 'D63AP',
                        'ios': '18.6.2', 'build': '22G100', 'seriale': 'F2LXK0QJ0D', 'imei': '356789104523871', 'imei2': '356789104598264', 'udid': '00008110-001A2B3C4D5E801E',
                        'wifi': 'a4:c3:f0:12:9e:3b', 'bluetooth': 'a4:c3:f0:12:9e:3c', 'baseband': '6.00.00', 'attivazione': 'Activated', 'telefono': None, 'sim': 'kCTSIMSupportSIMStatusReady'},
        'memoria': {'totale': 256000000000, 'dati': 243000000000, 'libera': 9800000000},
        'trova_il_mio': True,
        'batteria': {'livello': 64, 'salute': 79, 'fonte_salute': 'NominalChargeCapacity', 'cicli': 912, 'temperatura': 31.4, 'voltaggio': 3921, 'in_carica': True, 'alimentato': True,
                     'carica_completa': False, 'capacita_progetto': 3095, 'capacita_attuale': 2445, 'seriale_batteria': 'F8Y2341ABCD1234'},
    }
    oggi = datetime.now()
    def gg(n):
        from datetime import timedelta
        return (oggi - timedelta(days=n)).strftime('%Y-%m-%d %H:%M:%S.00 +0100')
    rep['componenti'] = [{'id': k, 'nome': n, 'risponde': k != 'faceid', 'driver': c[0] if k != 'faceid' else None} for k, n, c in COMPONENTI]
    rep['componenti'].insert(2, {'id': 'wifi', 'nome': 'Wi-Fi', 'risponde': True, 'driver': 'AppleBCMWLANSkywalkInterface'})
    rep['panic'] = [
        dict(analizza_panic(json.dumps({'timestamp': gg(2)}) + '\n' + json.dumps({'panicString': 'panic(cpu 0 caller 0xfffffff0): userspace watchdog timeout: no successful checkins from thermalmonitord\nMissing sensor(s): mic2 prs0'})), file='panic-full-demo-1.ips'),
        dict(analizza_panic(json.dumps({'timestamp': gg(9)}) + '\n' + json.dumps({'panicString': 'panic(cpu 1 caller 0xfffffff0): userspace watchdog timeout: no successful checkins from thermalmonitord\nMissing sensor(s): mic2'})), file='panic-full-demo-2.ips'),
        dict(analizza_panic(json.dumps({'timestamp': gg(40)}) + '\n' + json.dumps({'panicString': 'panic(cpu 4 caller 0xfffffff0): Kernel data abort.'})), file='panic-full-demo-3.ips'),
    ]
    rep['controlli'] = controlli(rep)
    stato['demo'] = {'udid': 'demo', 'stato': 'pronto', 'messaggio': '', 'report': rep, 'nome': rep['dispositivo']['nome'], 'modello': rep['dispositivo']['modello'], 'aggiornato': time.time()}


# --------------------------------------------------------------------- server locale

# --------------------------------------------------------------------- Wi-Fi e Bluetooth via AirDrop
# Il test sul telefono invia con AirDrop un file "IGroup-Test-<codice>.txt" a questo Mac.
# AirDrop trova il Mac con il Bluetooth e trasferisce il file con il Wi-Fi: se il file arriva,
# entrambi funzionano. Il file finisce in Download: lo leggiamo, ci segniamo il codice e lo togliamo.
AIRDROP = {}  # codice -> ora di arrivo
RE_AIRDROP = re.compile(r'^IGroup-Test-([0-9a-f]{8})[^/]*\.txt$', re.I)


def airdrop_ricevuti():
    with blocco:
        return {k: v for k, v in AIRDROP.items() if time.time() - v < 3 * 3600}


def controlla_airdrop(cartella):
    try:
        nomi = os.listdir(cartella)
    except OSError:
        return
    for n in nomi:
        m = RE_AIRDROP.match(n)
        if not m:
            continue
        f = os.path.join(cartella, n)
        try:
            # il nome basta; nel contenuto c'è lo stesso codice
            if time.time() - os.path.getmtime(f) > 3 * 3600:
                continue
            os.remove(f)
        except OSError:
            pass
        with blocco:
            nuovo = m.group(1).lower() not in AIRDROP
            AIRDROP[m.group(1).lower()] = time.time()
        if nuovo:
            log('AirDrop ricevuto: Wi-Fi e Bluetooth del telefono funzionano (codice %s)' % m.group(1).lower())


def sorveglia_airdrop():
    cartella = os.path.expanduser('~/Downloads')
    while True:
        controlla_airdrop(cartella)
        time.sleep(1.5)


class Pagina(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _cors(self):
        o = self.headers.get('Origin')
        if o in ORIGINI or (o or '').startswith('http://127.0.0.1') or (o or '').startswith('http://localhost'):
            self.send_header('Access-Control-Allow-Origin', o)
            self.send_header('Vary', 'Origin')
            self.send_header('Access-Control-Allow-Private-Network', 'true')

    def _locale(self):
        return self.client_address[0] in ('127.0.0.1', '::1', '::ffff:127.0.0.1')

    def _autorizzato(self, u):
        return self._locale()

    def _json(self, obj, code=200):
        b = json.dumps(obj, ensure_ascii=False, default=str).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self._cors()
        self.end_headers()
        self.wfile.write(b)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.send_header('Access-Control-Allow-Methods', 'GET, POST')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, X-IGroup, X-Chiave')
        self.end_headers()

    def do_GET(self):
        u = urlparse(self.path)
        if u.path in ('/', '/index.html'):
            with open(os.path.join(CARTELLA, 'diagnosi.html'), 'rb') as f:
                b = f.read()
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            self.wfile.write(b)
            return
        if u.path.startswith('/api/') and not self._autorizzato(u):
            return self._json({'errore': 'chiave mancante o sbagliata: riapri il link dal QR sul Mac'}, 403)
        if u.path == '/api/rete':
            if not self._locale():
                return self._json({'errore': 'solo dal Mac'}, 403)
            ip, bj = ip_rete(), nome_bonjour()
            base = lambda h: 'http://%s:%d/?k=%s' % (h, PORTA, CHIAVE)
            return self._json({'attivo': not SOLO_LOCALE, 'url': base(ip) if ip else None, 'bonjour': base(bj) if bj else None})
        if u.path == '/api/stato':
            with blocco:
                lista = [{k: s.get(k) for k in ('udid', 'stato', 'messaggio', 'nome', 'modello', 'aggiornato', 'tasti')} for s in stato.values()]
            return self._json({'programma': 'IGroup Diagnosi', 'versione': VERSIONE, 'app': APP, 'versione_app': VERSIONE_APP, 'aggiornamento_pronto': AGGIORNAMENTO['pronto'], 'airdrop': airdrop_ricevuti(), 'dispositivi': lista})
        if u.path == '/api/diagnosi':
            udid = (parse_qs(u.query).get('udid') or [''])[0]
            with blocco:
                s = stato.get(udid)
                rep = s and s.get('report')
            return self._json(rep) if rep else self._json({'errore': 'nessuna diagnosi per questo dispositivo'}, 404)
        self._json({'errore': 'pagina non trovata'}, 404)

    def do_POST(self):
        u = urlparse(self.path)
        if not self._autorizzato(u):
            return self._json({'errore': 'chiave mancante o sbagliata'}, 403)
        if u.path == '/api/chiudi' and self.headers.get('X-IGroup') == '1' and self._locale():
            self._json({'ok': True})
            log('chiuso dalla pagina o per avviare una versione nuova')
            threading.Timer(0.2, lambda: os._exit(0)).start()
            return
        if u.path == '/api/rifai':
            udid = (parse_qs(u.query).get('udid') or [''])[0]
            with blocco:
                s = stato.get(udid)
                ok = bool(s) and udid != 'demo' and not s.get('in_corso')
                if ok:
                    s['in_corso'] = True
            if udid == 'demo':
                return self._json({'ok': True})
            if not ok:
                return self._json({'errore': 'dispositivo non collegato o lettura in corso'}, 409)
            threading.Thread(target=_esegui, args=(udid,), daemon=True).start()
            return self._json({'ok': True})
        self._json({'errore': 'pagina non trovata'}, 404)


def versione_aperta():
    import urllib.request
    try:
        with urllib.request.urlopen('http://127.0.0.1:%d/api/stato' % PORTA, timeout=2) as r:
            return json.loads(r.read().decode('utf-8')).get('versione') or '?'
    except Exception:  # noqa: BLE001
        return None


def avvia_server():
    """Avvia il server; se e gia aperta un'altra versione la chiude e prende il suo posto."""
    import urllib.request
    for tentativo in range(12):
        # prima controllo se risponde già un programma (anche una versione vecchia legata solo a 127.0.0.1)
        v = versione_aperta()
        if v is None:
            try:
                return ThreadingHTTPServer(('127.0.0.1' if SOLO_LOCALE else '0.0.0.0', PORTA), Pagina)
            except OSError:
                time.sleep(0.5)
                continue
        if v == VERSIONE:
            print('IGroup Diagnosi %s è già aperto: apro la pagina nel browser.' % VERSIONE)
            return None
        if tentativo == 0:
            print('È aperta un\'altra versione di IGroup Diagnosi (%s): la chiudo e avvio la %s.' % (v or 'vecchia', VERSIONE))
            try:
                req = urllib.request.Request('http://127.0.0.1:%d/api/chiudi' % PORTA, data=b'', method='POST', headers={'X-IGroup': '1'})
                urllib.request.urlopen(req, timeout=2).close()
            except Exception:  # noqa: BLE001
                pass
        time.sleep(0.5)
    print('')
    print('  Non riesco a chiudere la versione vecchia di IGroup Diagnosi.')
    print('  Chiudi la sua finestra del Terminale (o riavvia il Mac) e riapri il programma.')
    print('')
    _avviso_mac('È ancora aperta una versione vecchia di IGroup Diagnosi e non riesco a chiuderla. Riavvia il Mac e riapri IGroup Diagnosi.')
    return False


def _avviso_mac(testo):
    """Nell'app non c'è il Terminale: i problemi si mostrano in una finestra di macOS."""
    if not APP:
        return
    import subprocess
    t = testo.replace('\\', '\\\\').replace('"', '\\"')
    try:
        subprocess.run(['osascript', '-e', 'display dialog "%s" with title "IGroup Diagnosi" buttons {"OK"} default button "OK" with icon caution' % t], timeout=120)
    except Exception:  # noqa: BLE001
        pass


def _registro_app():
    """Nell'app i messaggi finiscono in ~/Library/Logs/IGroup Diagnosi.log (utile per l'assistenza)."""
    try:
        d = os.path.expanduser('~/Library/Logs')
        os.makedirs(d, exist_ok=True)
        f = os.path.join(d, 'IGroup Diagnosi.log')
        if os.path.exists(f) and os.path.getsize(f) > 2_000_000:
            os.replace(f, f + '.1')
        h = open(f, 'a', buffering=1, encoding='utf-8')
        sys.stdout = sys.stderr = h
    except Exception:  # noqa: BLE001
        pass


def _autotest():
    """Controllo usato quando si costruisce l'app: i componenti per leggere iPhone e iPad ci sono tutti."""
    import importlib
    for m in ('pymobiledevice3', 'pymobiledevice3.lockdown', 'pymobiledevice3.usbmux',
              'pymobiledevice3.services.diagnostics', 'pymobiledevice3.services.crash_reports'):
        importlib.import_module(m)
    if APP:
        importlib.import_module('webview')
        importlib.import_module('WebKit')
    with open(os.path.join(CARTELLA, 'diagnosi.html'), 'rb') as f:
        assert b'Diagnosi dispositivo' in f.read()
    try:
        from pymobiledevice3.usbmux import list_devices
        list_devices()
    except Exception as e:  # noqa: BLE001  (sul computer di build non c'è usbmuxd: va bene)
        print('usbmux:', type(e).__name__)
    print('autotest ok', VERSIONE)


# --------------------------------------------------------------------- finestra dell'app (niente browser)

def _trova_webkit(vista):
    from WebKit import WKWebView
    if isinstance(vista, WKWebView):
        return vista
    for v in vista.subviews() or []:
        r = _trova_webkit(v)
        if r is not None:
            return r
    return None


def _finestra_ns():
    import AppKit
    import webview
    w = webview.windows[0] if webview.windows else None
    n = getattr(w, 'native', None)
    if n is not None and not hasattr(n, 'contentView'):
        n = getattr(n, 'window', None)
    return n or AppKit.NSApp.mainWindow() or AppKit.NSApp.keyWindow()


def _stampa_nativa():
    """Finestra di stampa di macOS (da lì anche "Salva come PDF")."""
    import AppKit
    try:
        nsw = _finestra_ns()
        wk = _trova_webkit(nsw.contentView())
        info = AppKit.NSPrintInfo.sharedPrintInfo().copy()
        info.setHorizontalPagination_(getattr(AppKit, 'NSFitPagination', 1))
        info.setVerticallyCentered_(False)
        for lato in ('Top', 'Bottom', 'Left', 'Right'):
            getattr(info, 'set%sMargin_' % lato)(24)
        op = wk.printOperationWithPrintInfo_(info)
        op.setShowsPrintPanel_(True)
        op.setShowsProgressPanel_(True)
        dim = info.paperSize()
        op.view().setFrame_(AppKit.NSMakeRect(0, 0, dim.width, dim.height))
        op.runOperationModalForWindow_delegate_didRunSelector_contextInfo_(nsw, None, None, None)
        log('stampa aperta')
    except Exception as e:  # noqa: BLE001
        log('stampa nativa non riuscita:', repr(e))
        traceback.print_exc()
        webbrowser.open('http://127.0.0.1:%d/' % PORTA)   # ripiego: stampa dal browser


class ApiFinestra:
    """Funzioni che la pagina chiama dentro l'app (window.pywebview.api)."""

    def stampa(self):
        from PyObjCTools import AppHelper
        AppHelper.callAfter(_stampa_nativa)
        return True

    def salva_file(self, nome, testo):
        import webview
        nome = os.path.basename(str(nome or 'diagnosi.json'))
        r = webview.windows[0].create_file_dialog(webview.SAVE_DIALOG, directory=os.path.expanduser('~/Desktop'), save_filename=nome)
        if not r:
            return False
        dest = r if isinstance(r, str) else r[0]
        with open(dest, 'w', encoding='utf-8') as f:
            f.write(str(testo))
        log('salvato', dest)
        return True

    def versione(self):
        return VERSIONE


def _apri_finestra(url):
    """Apre la diagnosi nella finestra dell'app e resta qui finché la finestra è aperta."""
    import webview
    try:
        webview.settings['ALLOW_DOWNLOADS'] = True
        webview.settings['OPEN_EXTERNAL_LINKS_IN_BROWSER'] = True
    except Exception:  # noqa: BLE001
        pass
    w = webview.create_window('IGroup Diagnosi', url, width=1240, height=880, min_size=(820, 600),
                              js_api=ApiFinestra(), text_select=True, background_color='#E6ECEF')
    w.events.loaded += lambda: log('finestra aperta', VERSIONE)
    cartella = os.path.expanduser('~/Library/Application Support/IGroup Diagnosi/finestra')
    os.makedirs(cartella, exist_ok=True)
    webview.start(private_mode=False, storage_path=cartella)
    log('finestra chiusa: esco')


# --------------------------------------------------------------------- aggiornamenti automatici (OTA)
# L'app installata contiene Python e le librerie; la pagina e il codice della diagnosi si aggiornano
# da soli: all'avvio scarica da GitHub la versione più recente, ne controlla l'impronta (sha256)
# e la usa. Se l'aggiornamento non parte, torna alla versione dentro l'app.
OTA_URL = [
    'https://raw.githubusercontent.com/ciacalog92/portfolio/claude/confident-hawking-cJqXY/prova/diagnosi/ota/',
    'https://ciacalog92.github.io/portfolio/prova/diagnosi/ota/',
]
OTA_DIR = os.path.expanduser('~/Library/Application Support/IGroup Diagnosi/aggiornamenti')
OTA_FILE = ('igroup_diagnosi.py', 'diagnosi.html')


def _ver(v):
    try:
        return tuple(int(x) for x in str(v).split('.'))
    except ValueError:
        return (0,)


def _scarica(url, timeout=6):
    import ssl
    import urllib.request
    ctx = None
    try:
        import certifi
        ctx = ssl.create_default_context(cafile=certifi.where())
    except Exception:  # noqa: BLE001
        pass
    req = urllib.request.Request(url + ('&' if '?' in url else '?') + 't=%d' % int(time.time()), headers={'User-Agent': 'IGroupDiagnosi/' + VERSIONE})
    with urllib.request.urlopen(req, timeout=timeout, context=ctx) as r:
        return r.read()


def ota_controlla():
    """Scarica l'ultima versione se è più nuova di quelle già presenti. Ritorna la versione scaricata o None."""
    import hashlib
    for base in OTA_URL:
        try:
            man = json.loads(_scarica(base + 'ota.json'))
            break
        except Exception as e:  # noqa: BLE001
            log('aggiornamenti: %s non raggiungibile (%s)' % (base.split('/')[2], e))
    else:
        return None
    v = str(man.get('versione') or '')
    if not v or _ver(v) <= _ver(VERSIONE) or _ver(VERSIONE_APP) < _ver(man.get('app_minima') or '0'):
        return None
    dest = os.path.join(OTA_DIR, v)
    if os.path.exists(os.path.join(dest, 'ok')):
        return None
    tmp = dest + '.tmp'
    import shutil
    shutil.rmtree(tmp, ignore_errors=True)
    os.makedirs(tmp, exist_ok=True)
    for f in OTA_FILE:
        dati = _scarica(base + v + '/' + f, timeout=20)
        if hashlib.sha256(dati).hexdigest() != (man.get('file') or {}).get(f):
            shutil.rmtree(tmp, ignore_errors=True)
            log('aggiornamenti: impronta di %s non valida, ignoro la %s' % (f, v))
            return None
        with open(os.path.join(tmp, f), 'wb') as h:
            h.write(dati)
    compile(open(os.path.join(tmp, 'igroup_diagnosi.py'), encoding='utf-8').read(), 'igroup_diagnosi.py', 'exec')
    with open(os.path.join(tmp, 'ok'), 'w') as h:
        h.write(datetime.now().isoformat())
    shutil.rmtree(dest, ignore_errors=True)
    os.replace(tmp, dest)
    log('aggiornamenti: scaricata la versione', v)
    return v


def ota_migliore():
    try:
        vv = [d for d in os.listdir(OTA_DIR) if os.path.exists(os.path.join(OTA_DIR, d, 'ok')) and not os.path.exists(os.path.join(OTA_DIR, d, 'difettosa'))]
    except OSError:
        return None
    vv = [d for d in vv if _ver(d) > _ver(VERSIONE)]
    return max(vv, key=_ver) if vv else None


def ota_avvia():
    """Solo nell'app: aggiorna e, se c'è una versione più nuova, avvia quella. True se è partita."""
    if not APP or os.environ.get('IGROUP_OTA_ATTIVO') or '--autotest' in sys.argv or '--no-ota' in sys.argv:
        return False
    try:
        ota_controlla()
    except Exception as e:  # noqa: BLE001
        log('aggiornamenti: controllo non riuscito:', e)
    v = ota_migliore()
    if not v:
        return False
    cartella = os.path.join(OTA_DIR, v)
    os.environ['IGROUP_OTA_ATTIVO'] = cartella
    os.environ['IGROUP_VERSIONE_APP'] = VERSIONE
    try:
        import importlib.util
        spec = importlib.util.spec_from_file_location('igroup_ota', os.path.join(cartella, 'igroup_diagnosi.py'))
        mod = importlib.util.module_from_spec(spec)
        sys.modules['igroup_ota'] = mod
        spec.loader.exec_module(mod)
        log('aggiornamenti: avvio la versione', v)
        mod.main()
        return True
    except SystemExit:
        raise
    except Exception:  # noqa: BLE001
        log('aggiornamenti: la versione %s non parte, torno a quella dell\'app\n%s' % (v, traceback.format_exc()))
        try:
            open(os.path.join(cartella, 'difettosa'), 'w').close()
        except OSError:
            pass
        os.environ.pop('IGROUP_OTA_ATTIVO', None)
        return False


def ota_sorveglia():
    """Mentre il programma è aperto controlla ogni 6 ore: la nuova versione parte al prossimo avvio."""
    while True:
        time.sleep(6 * 3600)
        try:
            v = ota_controlla()
            if v:
                with blocco:
                    AGGIORNAMENTO['pronto'] = v
        except Exception as e:  # noqa: BLE001
            log('aggiornamenti: controllo non riuscito:', e)


AGGIORNAMENTO = {'pronto': None}


def main():
    if APP and not os.environ.get('IGROUP_OTA_ATTIVO'):
        _registro_app()
        if ota_avvia():
            return
    ap = argparse.ArgumentParser(description='IGroup Diagnosi')
    ap.add_argument('--demo', action='store_true', help='mostra dati di esempio, senza dispositivo')
    ap.add_argument('--no-browser', action='store_true', help='non aprire il browser')
    ap.add_argument('--solo-questo-mac', action='store_true', help="non permettere l'accesso dall'iPad sulla rete del negozio")
    ap.add_argument('--autotest', action='store_true', help=argparse.SUPPRESS)
    ap.add_argument('--no-ota', action='store_true', help=argparse.SUPPRESS)
    a, _ = ap.parse_known_args()   # il Finder può aggiungere parametri suoi
    if a.autotest:
        _autotest()
        return
    global SOLO_LOCALE, CHIAVE
    SOLO_LOCALE = True
    CHIAVE = _chiave()
    srv = avvia_server()
    if srv is False:
        sys.exit(1)
    if srv is None:
        if not a.no_browser:
            if APP:
                _apri_finestra('http://127.0.0.1:%d/' % PORTA)
            else:
                webbrowser.open('http://127.0.0.1:%d/' % PORTA)
        return
    if a.demo:
        demo()
    else:
        try:
            import pymobiledevice3  # noqa: F401
        except ImportError:
            print('Manca pymobiledevice3: avvia il programma con "Avvia IGroup Diagnosi.command".')
            _avviso_mac('Il programma è incompleto: scarica di nuovo IGroup Diagnosi dalla pagina Diagnosi di IGroup Staff.')
            sys.exit(1)
        threading.Thread(target=sorveglia, daemon=True).start()
    threading.Thread(target=sorveglia_airdrop, daemon=True).start()
    if APP:
        threading.Thread(target=ota_sorveglia, daemon=True).start()
    url = 'http://127.0.0.1:%d/' % PORTA
    print('')
    print('  IGroup Diagnosi %s è pronto: %s' % (VERSIONE, url))
    print('  Collega un iPhone o un iPad con il cavo e tocca "Autorizza".')
    print('  Per chiudere il programma: ' + ('chiudi la finestra dell\'app (o Cmd+Q).' if APP else 'pulsante "Chiudi programma" nella pagina o chiudi questa finestra.'))
    print('')
    if APP and not a.no_browser:
        # app per Mac: la diagnosi sta nella finestra dell'app, il server lavora dietro
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        try:
            _apri_finestra(url)
        except Exception:  # noqa: BLE001
            log('finestra non disponibile, uso il browser')
            traceback.print_exc()
            webbrowser.open(url)
            threading.Event().wait()
        os._exit(0)
    if not a.no_browser:
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
