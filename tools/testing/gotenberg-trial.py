#!/usr/bin/env python3
"""Prova di Gotenberg, il programma che trasforma in PDF la pagina del rapporto di collaudo (TSK-18, prima tappa).

Accende container usa e getta con l'immagine, le opzioni e i limiti di infra/compose.gotenberg.yaml, converte una pagina di
prova con dati inventati, misura tempi e memoria ed elimina soltanto ciò che ha creato. Non usa i servizi di ProtoForge.

Servono Docker e, per provare chi NON deve uscire, una rete verso Internet: si apre una connessione a github.com senza
inviare nulla. Solo libreria standard. Funziona su Linux e Windows:
  python3 tools/testing/gotenberg-trial.py --pdf CARTELLA
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import html
import http.client
import json
import os
from pathlib import Path
import platform
import re
import statistics
import subprocess
import sys
import tempfile
import threading
import time
import uuid

ROOT = Path(__file__).resolve().parents[2]
COMPOSE = ROOT / 'infra/compose.gotenberg.yaml'
FOLDER = ROOT / 'tools/testing/inspection-report'
PREFIX = 'protoforge-tsk18-gotenberg-'
ROUTE = '/forms/chromium/convert/html'
# I limiti proposti dal contratto: pezzi, verifiche, caratteri di una nota, byte del PDF, secondi.
PIECES, CHECKS, NOTE, LARGEST, SECONDS = 200, 1000, 500, 10 << 20, 10
# Una rotta per ogni funzione spenta con API_DISABLE, più la diagnostica. Con le funzioni accese nessuna delle prime risponde 404.
OFF = ('/forms/libreoffice/convert', '/forms/convert', '/forms/convert/html', '/forms/pdf/merge', '/forms/pdf/flatten')
FORM = dict(paperSize='A4', marginTop='15mm', marginBottom='20mm', marginLeft='15mm', marginRight='15mm')
SENTENCE = 'Quota controllata con il calibro: entro ±0,1 mm, superficie regolare, foro Ø 8 µm, nessuna bava. '


class Failed(Exception):
    """Fallimento descritto in italiano."""


def require(condition, message):
    if not condition:
        raise Failed(message)


def ok(criterion, message):
    print(f'{criterion} · {message}: riuscito', flush=True)


def command(*arguments, **options):
    return subprocess.run(arguments, **{'capture_output': True, 'text': True, 'encoding': 'utf-8', 'errors': 'replace', **options})


def docker(*arguments):
    result = command('docker', *arguments)
    require(result.returncode == 0, f'docker {arguments[0]} non riuscito: {result.stderr.strip()[-400:]}')
    return result.stdout.strip()


# -- pagina di prova -----------------------------------------------------------------------------------------------

def cut(text, name):
    """Divide il testo intorno a un blocco segnato con <!--nome--> e <!--/nome-->: prima, blocco, dopo."""
    before, rest = text.split(f'<!--{name}-->')
    block, after = rest.split(f'<!--/{name}-->')
    return before, block, after


def page(pieces, checks=1, note='', dataset=True, breaks='normal', extra=''):
    """La pagina con il numero di pezzi chiesto. I primi cinque, se si vogliono, sono quelli del dataset con i testi difficili."""
    before, mine, rest = cut((FOLDER / 'page.html').read_text(encoding='utf-8'), 'dataset')
    middle, piece, after = cut(rest, 'pezzo')
    head, check, tail = cut(piece, 'verifica')
    noted = f'<p class="nota">{html.escape(note)}</p>' if note else ''
    body = []
    for number in range(6 if dataset else 1, pieces + 1):
        rows = (check.replace('{verifica}', str(n)).replace('{esito}', 'Accettato' if n == checks else 'Respinto · Foratura fuori asse').replace('{nota}', noted)
                for n in range(1, checks + 1))
        body.append(head.replace('{pezzo}', f'{number:03}') + ''.join(rows) + tail)
    return (before + (mine if dataset else '') + middle + ''.join(body) + extra + after).replace('{pezzi}', str(pieces)).replace('{a-capo}', breaks)


def worst(note=(SENTENCE * 6)[:NOTE], breaks='normal'):
    return page(PIECES, CHECKS // PIECES, note, dataset=False, breaks=breaks)


def request(content, strict=True):
    """Corpo multipart della richiesta a Gotenberg, con la pagina e il piè di pagina."""
    boundary = uuid.uuid4().hex
    files = {'index.html': content, 'footer.html': (FOLDER / 'footer.html').read_text(encoding='utf-8')}
    parts = [f'name="files"; filename="{name}"\r\nContent-Type: text/html\r\n\r\n{text}' for name, text in files.items()]
    parts += [f'name="{name}"\r\n\r\n{value}' for name, value in {**FORM, 'failOnResourceLoadingFailed': str(strict).lower()}.items()]
    text = ''.join(f'--{boundary}\r\nContent-Disposition: form-data; {part}\r\n' for part in parts) + f'--{boundary}--\r\n'
    return text.encode(), {'Content-Type': f'multipart/form-data; boundary={boundary}'}


def pages(pdf):
    return len(re.findall(rb'/Type\s*/Page\b', pdf))


# -- container -----------------------------------------------------------------------------------------------------

class Trial:
    """Un progetto Compose usa e getta. Il file è quello di sviluppo, con la porta scelta dal sistema; le prove della rete
    aggiungono altri container, descritti in un file temporaneo."""
    def __init__(self, folder, change=None):
        self.project, self.file = PREFIX + uuid.uuid4().hex[:8], COMPOSE
        if change:
            configuration = json.loads(self.compose('config', '--format', 'json'))
            self.file = folder / f'{self.project}.json'
            self.file.write_text(json.dumps(dict(change(configuration), name=self.project)), encoding='utf-8')

    def compose(self, *arguments):
        result = command('docker', 'compose', '-p', self.project, '-f', str(self.file), *arguments, env=dict(os.environ, GOTENBERG_PORT='0'))
        require(result.returncode == 0, f'docker compose {arguments[0]} non riuscito: {result.stderr.strip()[-600:]}')
        return result.stdout.strip()

    def __enter__(self):
        try:
            self.compose('up', '-d', '--wait', '--wait-timeout', '60')
            self.port = int(self.compose('port', 'gotenberg', '3000').rsplit(':', 1)[1])
        except BaseException:
            self.__exit__()
            raise
        return self

    def __exit__(self, *_):
        require(self.project.startswith(PREFIX), 'progetto non di prova')
        self.compose('down', '--volumes', '--timeout', '2')

    def name(self, service='gotenberg'):
        return f'{self.project}-{service}-1'

    def inside(self, *arguments, service='gotenberg'):
        return docker('exec', self.name(service), *arguments)

    def send(self, method, path, body=None, headers=None):
        """Stato, corpo e secondi, dal collegamento all'ultimo byte."""
        started = time.monotonic()
        connection = http.client.HTTPConnection('127.0.0.1', self.port, timeout=30)
        try:
            connection.request(method, path, body, headers or {})
            answer = connection.getresponse()
            content = answer.read()
            return answer.status, content, time.monotonic() - started
        finally:
            connection.close()

    def convert(self, content, strict=True):
        return self.send('POST', ROUTE, *request(content, strict))

    def report(self, content):
        status, pdf, seconds = self.convert(content)
        require(status == 200 and pdf.startswith(b'%PDF-') and pdf.rstrip().endswith(b'%%EOF'), f'nessun PDF: HTTP {status}, {pdf[:200]!r}')
        return pdf, seconds

    def memory(self):
        """MiB in uso e massimo raggiunto dal container; fallisce se il kernel ha segnalato memoria esaurita."""
        now, peak, *events = self.inside('cat', '/sys/fs/cgroup/memory.current', '/sys/fs/cgroup/memory.peak', '/sys/fs/cgroup/memory.events').split()
        counters = dict(zip(events[::2], events[1::2]))
        require(counters['oom'] == counters['oom_kill'] == '0', f'memoria esaurita: {counters}')
        return int(now) >> 20, int(peak) >> 20

    def log(self, service='gotenberg'):
        result = command('docker', 'logs', self.name(service))
        return result.stdout + result.stderr


# -- prove ---------------------------------------------------------------------------------------------------------

def isolation(trial):
    image = json.loads(trial.compose('config', '--format', 'json'))['services']['gotenberg']['image']
    require(re.fullmatch(r'gotenberg/gotenberg:\d+\.\d+\.\d+-chromium@sha256:[0-9a-f]{64}', image), f'versione o impronta non fissata: {image}')
    ok('AC18-22, prima parte', f'versione e impronta fissate: {image}')
    found = json.loads(docker('inspect', trial.name()))[0]
    host = found['HostConfig']
    limit = host['Memory']
    require(host['ReadonlyRootfs'] and host['CapDrop'] == ['ALL'] and any('no-new-privileges' in option for option in host['SecurityOpt']), 'permessi del container inattesi')
    require(limit == 512 << 20 and host['MemorySwap'] == limit and not found['Mounts'], 'limite di memoria, swap o volumi inattesi')
    require({p['HostIp'] for mapped in found['NetworkSettings']['Ports'].values() for p in mapped or ()} == {'127.0.0.1'}, 'porta aperta fuori dal PC')
    user, *kernel = trial.inside('sh', '-c', 'id -u; cat /sys/fs/cgroup/memory.max /sys/fs/cgroup/memory.swap.max').split()
    require(user == '1001' and kernel == [str(limit), '0'], f'utente o limiti effettivi inattesi: {user}, {kernel}')
    # /var/tmp è aperta a ogni utente: può rifiutare soltanto la sola lettura.
    require('Read-only file system' in command('docker', 'exec', trial.name(), 'touch', '/var/tmp/prova').stderr, 'il file system non è in sola lettura')
    ok('AC18-01', 'sola lettura, nessun privilegio, utente 1001, 512 MiB senza swap, porta solo su 127.0.0.1')


def routes(trial):
    found = {path: trial.send('POST', path, *request(page(5)))[0] for path in OFF}
    require(set(found.values()) == {404}, f'rotte non spente: {found}')
    require(trial.send('GET', '/debug')[0] == 404, 'rotta di diagnostica accesa')
    ok('AC18-20, prima parte', f'{len(OFF)} rotte spente e la diagnostica rispondono 404')


def spread(values, digits=0):
    low, middle, high = min(values), statistics.median(values), max(values)
    return ' / '.join(f'{value:.{digits}f}'.replace('.', ',') for value in (low, middle, high))


def measures(folder, times, keep):
    """Ogni giro usa container nuovi: il massimo di memoria si azzera solo così, e la prima richiesta è davvero la prima."""
    found = {name: [] for name in ('riposo', 'prima', 'poi', 'picco20', 'peso20', 'limite', 'piccoL', 'pesoL')}
    for turn in range(times):
        with Trial(folder) as trial:
            time.sleep(2)
            found['riposo'].append(trial.memory()[0])
            pdf, seconds = trial.report(page(20))
            found['prima'].append(seconds)
            found['peso20'].append(len(pdf) / 1024)
            found['poi'] += [trial.report(page(20))[1] for _ in range(4)]
            found['picco20'].append(trial.memory()[1])
            if keep and not turn:
                (keep / 'rapporto-di-prova-20-pezzi.pdf').write_bytes(pdf)
            twenty = pages(pdf)
        with Trial(folder) as trial:
            pdf, seconds = trial.report(worst())
            found['limite'].append(seconds)
            found['pesoL'].append(len(pdf) / 1024)
            found['piccoL'].append(trial.memory()[1])
            if keep and not turn:
                (keep / 'rapporto-di-prova-al-limite.pdf').write_bytes(pdf)
    print(f'  Misure su {times} giri, ognuno con container nuovi: minimo / mediano / massimo')
    for label, key, unit, digits in (('Memoria a riposo', 'riposo', 'MiB', 0), ('20 pezzi, prima richiesta', 'prima', 's', 2), ('20 pezzi, successive', 'poi', 's', 2),
                                     (f'20 pezzi, picco di memoria ({twenty} pagine)', 'picco20', 'MiB', 0), ('20 pezzi, peso del PDF', 'peso20', 'KiB', 0),
                                     (f'{PIECES} pezzi e {CHECKS} verifiche', 'limite', 's', 2), (f'al limite, picco di memoria ({pages(pdf)} pagine)', 'piccoL', 'MiB', 0),
                                     ('al limite, peso del PDF', 'pesoL', 'KiB', 0)):
        print(f'    {label:<48}{spread(found[key], digits):>20} {unit}')
    require(max(found['limite'] + found['prima'] + found['poi']) < SECONDS and max(found['pesoL']) < LARGEST / 1024, 'tempi o peso oltre i limiti del contratto')
    ok('AC18-15 e 16, prima parte', f'tutte le conversioni entro {SECONDS} secondi e {LARGEST >> 20} MiB, memoria mai esaurita')


def extremes(folder):
    """Le note più pesanti che il contratto di Qualità accetta. Ognuna in un container nuovo, per leggerne il picco."""
    notes = {'500 virgolette, 3 MB di HTML': '"' * NOTE, 'una parola di 500 caratteri': 'ABCDEFGHIJ' * (NOTE // 10), '500 W, le più larghe': 'W' * NOTE,
             '500 ideogrammi, altro carattere': '漢' * NOTE, '250 a capo mostrati come spazi': 'a\n' * (NOTE // 2)}
    for name, note in notes.items():
        with Trial(folder) as trial:
            pdf, seconds = trial.report(worst(note))
            print(f'    {name:<34}{seconds:5.2f} s, picco {trial.memory()[1]} MiB, {pages(pdf)} pagine, {len(pdf) >> 10} KiB'.replace('.', ',', 1))
            require(seconds < SECONDS and len(pdf) < LARGEST, f'{name}: oltre i limiti del contratto')
    with Trial(folder) as trial:
        status, _, seconds = trial.convert(worst('a\n' * (NOTE // 2), 'pre-line'))
        killed = re.search(r'oom_kill (\d+)', trial.inside('cat', '/sys/fs/cgroup/memory.events')).group(1)
        print(f'    250 a capo CONSERVATI in ogni nota: HTTP {status} dopo {seconds:.1f} s, processi interrotti per memoria {killed}. Vedere la scheda')
        # Chromium riparte da sé: una richiesta normale deve riuscire di nuovo.
        deadline = time.monotonic() + 30
        while trial.convert(page(20))[0] != 200:
            require(time.monotonic() < deadline, 'Gotenberg non torna a convertire dopo un fallimento')
            time.sleep(0.5)
    ok('AC18-15, prima parte', 'note più pesanti entro i limiti; dopo una conversione fallita Gotenberg riprende')


def writes(trial):
    """Dove scrive Chromium e quanto occupa, guardando di continuo durante il caso al limite."""
    looking, seen = threading.Event(), {}
    def look():
        while not looking.is_set():
            for line in trial.inside('du', '-sk', '/tmp', '/home/gotenberg').splitlines():
                size, folder = line.split('\t')
                seen[folder] = max(seen.get(folder, 0), int(size))
    watcher = threading.Thread(target=look)
    watcher.start()
    try:
        for _ in range(3):
            trial.report(worst())
    finally:
        looking.set()
        watcher.join()
    names = trial.inside('sh', '-c', 'find /tmp /home/gotenberg -mindepth 1 -maxdepth 3').splitlines()
    shown = sorted({re.sub(r'[0-9a-f]{8}-[0-9a-f-]{27}', '<casuale>', name) for name in names})
    require(all(size < 32 << 10 for size in seen.values()), f'cartelle in memoria oltre metà dello spazio: {seen}')
    print(f'    Massimo in KiB: {seen}. Contenuto: {", ".join(shown[:8])}{"…" if len(shown) > 8 else ""}')
    ok('AC18-01', 'Chromium scrive soltanto nelle due cartelle in memoria')


def queue(trial):
    """Dieci richieste insieme: quattro posti, le altre rifiutate subito. Poi il posto si libera."""
    body = request(worst())
    with ThreadPoolExecutor(10) as pool:
        answers = list(pool.map(lambda _: trial.send('POST', ROUTE, *body), range(10)))
    served, refused = ([a[2] for a in answers if a[0] == status] for status in (200, 429))
    require(len(served) + len(refused) == 10 and len(served) >= 4 and refused, f'stati inattesi: {sorted(a[0] for a in answers)}')
    require(min(refused) < min(served), 'un rifiuto è arrivato dopo la prima conversione')
    trial.report(page(20))
    ok('AC18-11, prima parte', f'dieci richieste insieme: {len(served)} servite, {len(refused)} rifiutate con 429, la prima dopo {min(refused):.2f} s; poi si converte di nuovo')


def abandoned(trial):
    """Chi chiama chiude il collegamento, a conversione iniziata: quella abbandonata non deve occupare il posto."""
    body, headers = request(worst())
    alone = min(trial.send('POST', ROUTE, body, headers)[2] for _ in range(3))
    before = len(trial.log().splitlines())
    connections = [http.client.HTTPConnection('127.0.0.1', trial.port, timeout=30) for _ in range(4)]
    for connection in connections:
        connection.request('POST', ROUTE, body, headers)
    time.sleep(alone / 2)
    for connection in connections:
        connection.close()
    _, seconds = trial.report(page(20))
    time.sleep(0.5)
    lines = [json.loads(line) for line in trial.log().splitlines()[before:] if line.startswith('{')]
    left = [(line['status'], round(line['latency'] / 1e9, 2)) for line in lines if line.get('log_type') == 'access'][:-1]
    print(f'    Una conversione intera dura {alone:.2f} s. Quattro abbandonate, nel log (stato, secondi): {left}. La richiesta seguente ha atteso {seconds:.2f} s')
    require([status for status, _ in left] == [499] * 4 and seconds < SECONDS, 'richieste abbandonate non chiuse, o posto ancora occupato')
    ok('AC18-16, prima parte', 'quattro richieste abbandonate non bloccano la successiva')


SECRET_WORDS = ('Attenzione', 'Superficie ripresa', 'PF-DEMO-005', 'SPEC-DEMO-005', 'Piastra dimostrativa', 'ABCDEFGHIJ', 'Quota controllata', 'calibro')


def silent(trial):
    """Nei log nessun testo del rapporto, nemmeno dopo una conversione fallita."""
    status, _, _ = trial.convert(page(5, extra='<img src="manca.png">'))
    require(status == 409, f'un file mancante doveva far fallire la conversione: HTTP {status}')
    trial.report(page(20))
    text = trial.log()
    found = [word for word in SECRET_WORDS if word in text]
    require('request handled' in text and not found, f'testo del rapporto nei log: {found}')
    ok('AC18-14, prima parte', 'nessun testo del rapporto nei log di Gotenberg, anche dopo un errore')


def outside(folder):
    """Distingue le due difese: le opzioni di Gotenberg e la rete. Per ognuna c'è il caso in cui manca, che deve passare."""
    def change(configuration):
        protected = configuration['services']['gotenberg']
        # Senza le due opzioni: serve a dimostrare che la prova si accorgerebbe di uno script o di una richiesta.
        free = {**protected, 'environment': {k: v for k, v in protected['environment'].items() if k not in ('CHROMIUM_DISABLE_JAVASCRIPT', 'OUTBOUND_DENY')}}
        alone = {k: v for k, v in free.items() if k != 'ports'}
        return dict(configuration, services=dict(gotenberg=protected, libero=dict(alone), chiuso=dict(alone, networks={'interna': None}), bersaglio=dict(alone)),
                    networks=dict(configuration.get('networks') or {}, interna=dict(internal=True)))

    def convert(service, content, strict=False):
        # Dall'interno, perché una rete interna non pubblica porte.
        body, headers = request(content, strict)
        result = subprocess.run(['docker', 'exec', '-i', trial.name(service), 'curl', '--silent', '--max-time', '20', '--header', f'Content-Type: {headers["Content-Type"]}',
                                 '--data-binary', '@-', f'http://127.0.0.1:3000{ROUTE}'], input=body, capture_output=True)
        return result.stdout

    def asks(service, address):
        return command('docker', 'exec', trial.name(service), 'curl', '--silent', '--max-time', '4', '--output', '/dev/null', address).returncode == 0

    def arrived(mark):
        time.sleep(0.5)
        return mark in trial.log('bersaglio')

    with Trial(folder, change) as trial:
        marks = {name: uuid.uuid4().hex for name in ('comando', 'libero', 'protetto', 'chiuso')}
        def linked(name):
            return page(5, extra=f'<img src="http://bersaglio:3000/{marks[name]}">')
        script = page(5, extra='<script>for (let n = 0; n < 9; n++) document.body.innerHTML += "<h1 style=\'break-before: page\'>ESEGUITO</h1>"</script>')
        plain, executed, still = pages(convert('gotenberg', page(5))), pages(convert('libero', script)), pages(convert('gotenberg', script))
        require(plain and still == plain and executed >= plain + 9, f'pagine: {plain} senza script, {still} con JavaScript spento, {executed} acceso')
        ok('AC18-08, prima parte', f'JavaScript non eseguito: {still} pagine, le stesse di prima; con l\'opzione tolta lo script ne aggiunge {executed - plain}')

        require(asks('gotenberg', f'http://bersaglio:3000/{marks["comando"]}') and arrived(marks['comando']), 'il container di prova non raggiunge il bersaglio')
        convert('libero', linked('libero'))
        require(arrived(marks['libero']), 'senza opzioni la risorsa non viene chiesta: la prova non dimostrerebbe nulla')
        require(convert('gotenberg', linked('protetto')).startswith(b'%PDF-') and not arrived(marks['protetto']), 'risorsa esterna caricata nonostante OUTBOUND_DENY')
        # failOnResourceLoadingFailed vale per ciò che Chromium prova a caricare, non per ciò che le regole rifiutano prima.
        refused = convert('gotenberg', linked('protetto'), strict=True).startswith(b'%PDF-')
        print(f'    Con failOnResourceLoadingFailed la pagina con la risorsa rifiutata {"esce lo stesso, senza la risorsa" if refused else "non esce"}. Vedere la scheda')
        require(not arrived(marks['protetto']), 'risorsa esterna caricata nonostante OUTBOUND_DENY')
        ok('AC18-21, opzioni', 'la rete lo permetterebbe, ma la risorsa esterna non viene chiesta; senza OUTBOUND_DENY la richiesta parte')

        require(asks('libero', 'https://github.com'), 'nemmeno il container sulla rete normale raggiunge Internet: la prova della rete non si può fare')
        convert('chiuso', linked('chiuso'))
        require(not asks('chiuso', 'https://github.com') and not asks('chiuso', f'http://bersaglio:3000/{marks["chiuso"]}') and not arrived(marks['chiuso']), 'la rete interna lascia uscire')
        ok('AC18-21, rete', 'senza opzioni ma su una rete interna non si raggiungono né Internet né l\'altro container')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--giri', type=int, default=5, help='ripetizioni delle misure, con container nuovi ogni volta (predefinito: 5)')
    parser.add_argument('--pdf', type=Path, help='cartella in cui lasciare i PDF di esempio, fuori dalla repository')
    options = parser.parse_args()
    if options.pdf:
        options.pdf.mkdir(parents=True, exist_ok=True)
        if options.pdf.resolve().is_relative_to(ROOT):
            parser.error('la cartella dei PDF deve stare fuori dalla repository')
    started = time.monotonic()
    try:
        engine = docker('version', '--format', '{{.Server.Version}}') + ', ' + docker('info', '--format', '{{.OperatingSystem}}, {{.MemTotal}} byte, {{.NCPU}} CPU, cgroup {{.CgroupVersion}}')
        print(f'{platform.system()} {platform.release()}, Python {platform.python_version()}, Docker {engine}', flush=True)
        with tempfile.TemporaryDirectory(prefix='protoforge-gotenberg-') as name:
            folder = Path(name)
            with Trial(folder) as trial:
                isolation(trial)
                routes(trial)
                writes(trial)
                queue(trial)
                abandoned(trial)
                silent(trial)
                trial.memory()
            outside(folder)
            measures(folder, options.giri, options.pdf)
            extremes(folder)
    except (Failed, OSError, http.client.HTTPException, KeyError, ValueError) as error:
        sys.exit(f'FALLITO: {type(error).__name__}, {error}')
    print(f'Prova completa in {time.monotonic() - started:.0f} secondi. Container e reti di prova eliminati; l\'immagine resta sul PC.')
    if options.pdf:
        print(f'PDF di esempio in {options.pdf.resolve()}')


if __name__ == '__main__':
    main()
