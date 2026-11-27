import functools, http.server, threading, datetime
from playwright.sync_api import sync_playwright, expect
from PIL import Image
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 4178), functools.partial(Q, directory='dist'))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = 'http://127.0.0.1:4178/'
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(**p.devices['Pixel 7'], locale='pt-PT', timezone_id='UTC')
    ctx.route('**/*open-meteo.com/**', lambda r: r.abort())
    page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
    page.clock.install(time=datetime.datetime(2026, 11, 27, 23, 0, tzinfo=datetime.timezone.utc))
    Image.new('RGB', (600, 600), '#f2f2f0').save('/tmp/fa-p.jpg')
    for cat in ['Camisas', 'Chinos', 'Sapatos']:
        page.goto(URL + '#/guarda-roupa/nova')
        page.get_by_label('Galeria').set_input_files('/tmp/fa-p.jpg')
        expect(page.get_by_alt_text('Fotografia escolhida')).to_be_visible()
        page.get_by_label('Categoria', exact=True).select_option(cat); page.get_by_label('Cor', exact=True).select_option('Branco')
        page.get_by_role('button', name='Guardar peça').click()
        expect(page.get_by_role('button', name='Editar ou reavaliar')).to_be_visible()
    page.goto(URL + '#/hoje')
    expect(page.get_by_text('Sexta-feira, 27 de novembro de 2026', exact=False)).to_be_visible()
    # sábado: ocasião pessoal; em dia útil, as peças por classificar são explicadas
    page.get_by_label('Compromisso').select_option('Escrituras')
    expect(page.get_by_text('Há 3 peça(s) por classificar')).to_be_visible()
    print('unrated hint ok')
    page.clock.fast_forward('02:00:00')
    page.evaluate("document.dispatchEvent(new Event('visibilitychange')); 1")
    expect(page.get_by_text('de novembro de 2026')).to_contain_text('28')
    print('new day on resume ok')
    # dados estragados mostram aviso em vez de ecrã branco
    page.evaluate("new Promise((r) => { const q = indexedDB.open('fashion-adviser'); q.onsuccess = () => { const t = q.result.transaction('settings','readwrite'); t.objectStore('settings').put('estragado', 'favorites'); t.oncomplete = () => r(1) } })")
    page.goto(URL + '#/looks')
    expect(page.get_by_text('Algo correu mal neste ecrã.')).to_be_visible()
    page.get_by_role('link', name='Ir ao Perfil e exportar uma cópia').click()
    expect(page.get_by_role('button', name='Exportar cópia')).to_be_visible()
    print('error screen ok')
    b.close()
