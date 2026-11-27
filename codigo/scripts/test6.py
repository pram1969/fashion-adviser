import functools, http.server, shutil, threading, tempfile, json, datetime
from playwright.sync_api import sync_playwright, expect

root = tempfile.mkdtemp()
shutil.copytree('/tmp/fa-old', root, dirs_exist_ok=True, copy_function=shutil.copyfile)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 4175), functools.partial(Q, directory=root))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = 'http://127.0.0.1:4175/'

# Peças fictícias, criadas através do formulário real
from PIL import Image
PIECES = [('Camisas','Branco','#f2f2f0','adequada'), ('Camisas','Azul-claro','#a9c4e0','adequada'), ('Polos','Verde','#2f5a45','adequada'),
          ('Calças clássicas','Azul-marinho','#1f2d50','adequada'), ('Chinos','Bege','#c9b48f','adequada'), ('Sapatos','Castanho','#5a3b28','adequada'),
          ('Botas','Castanho','#4a2f20','adequada'), ('Blazers','Antracite','#3a3c40','adequada'), ('Sapatilhas','Branco','#e8e8e8','inadequadaPro')]

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(**p.devices['Pixel 7'], locale='pt-PT', timezone_id='UTC', accept_downloads=True)
    calls = []
    state = {'down': False}
    def meteo(route):
        url = route.request.url; calls.append(url)
        if state['down']: return route.abort()
        cors = {'Access-Control-Allow-Origin': '*'}
        if 'geocoding' in url:
            return route.fulfill(headers=cors, json={'results': [{'name': 'Braga', 'latitude': 41.55, 'longitude': -8.42, 'admin1': 'Braga', 'country': 'Portugal'}]})
        t0 = datetime.datetime.now(datetime.timezone.utc).date()
        days = [str(t0 + datetime.timedelta(i)) for i in range(14)]
        v = lambda x: [x] * 14
        route.fulfill(headers=cors, json={'daily': {'time': days, 'temperature_2m_min': v(7), 'temperature_2m_max': v(14), 'apparent_temperature_min': v(5), 'apparent_temperature_max': v(13),
            'precipitation_probability_max': v(80), 'precipitation_sum': v(4.2), 'wind_speed_10m_max': v(22), 'relative_humidity_2m_mean': v(78)}})
    ctx.route('**/*open-meteo.com/v1/**', meteo)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    page.on('dialog', lambda d: d.accept())
    nav = page.get_by_role('navigation')
    def fits():
        w = page.evaluate('[document.documentElement.scrollWidth, innerWidth]'); assert w[0] <= w[1], w
    def add(cat, color, hexa, rating):
        Image.new('RGB', (600, 600), hexa).save('/tmp/fa-p.jpg')
        page.goto(URL + '#/guarda-roupa/nova')
        page.get_by_label('Galeria').set_input_files('/tmp/fa-p.jpg')
        expect(page.get_by_alt_text('Fotografia escolhida')).to_be_visible()
        page.get_by_label('Categoria', exact=True).select_option(cat)
        page.get_by_label('Cor', exact=True).select_option(color)
        page.get_by_label('Classificação geral').select_option(rating)
        page.get_by_role('button', name='Guardar peça').click()
        expect(page.get_by_role('button', name='Editar ou reavaliar')).to_be_visible()

    # dados criados na versão atualmente publicada têm de sobreviver à atualização
    page.goto(URL); page.evaluate('navigator.serviceWorker.ready.then(() => 1)')
    add(*PIECES[0])
    nav.get_by_role('link', name='Hoje').click(); page.get_by_label('Compromisso').select_option('Escrituras'); page.wait_for_timeout(300)
    page.wait_for_timeout(1100); shutil.copytree('dist', root, dirs_exist_ok=True, copy_function=shutil.copyfile)
    page.reload(); page.wait_for_timeout(2500); page.reload()
    expect(page.get_by_label('Compromisso')).to_have_value('Escrituras')
    nav.get_by_role('link', name='Guarda-roupa').click(); expect(page.get_by_text('1 de 1 peça')).to_be_visible()
    page.get_by_role('link', name='Lista de compras').click()
    expect(page.locator('h1')).to_have_text('Compras')
    expect(page.get_by_role('article', name='Camisa branca')).to_contain_text('Tem 1 de 2.')
    print('update from phase 5 ok, data kept')
    for piece in PIECES[1:]: add(*piece)

    page.goto(URL + '#/compras')
    expect(page.get_by_role('article', name='Camisa branca')).to_contain_text('Tem 1 de 2.')
    expect(page.get_by_role('article', name='Cinto castanho')).to_be_visible()
    page.get_by_label('Por mês (€)').fill('150'); page.get_by_label('Por peça (€)').fill('100')
    page.get_by_role('button', name='Guardar orçamento').click()
    expect(page.get_by_text('restam 150 €')).to_be_visible()
    expect(page.get_by_text('✓ Cabe no orçamento deste mês').first).to_be_visible()
    expect(page.get_by_role('article', name='Fato')).to_contain_text('Acima do seu limite por peça.')
    fits(); page.wait_for_timeout(500); page.screenshot(path='/tmp/fa6-compras.png')
    shirt = page.get_by_role('article', name='Camisa branca')
    shirt.get_by_label('Prioridade').select_option('Opcional')
    shirt.get_by_role('button', name='Já comprei').click()
    shirt.get_by_label('Preço pago (€)').fill('39,90'); shirt.get_by_role('button', name='Confirmar compra').click()
    expect(page.get_by_text('Gasto este mês: 39,9 €')).to_be_visible()
    expect(shirt).to_contain_text('Compra registada.')
    page.get_by_role('article', name='Fato').get_by_role('button', name='Retirar').click()
    expect(page.get_by_role('article', name='Fato')).to_have_count(0)
    page.get_by_label('Peça que quer comprar').fill('Pasta de couro'); page.get_by_label('Preço previsto (€)').fill('60')
    page.get_by_role('button', name='Acrescentar', exact=True).click()
    expect(page.get_by_role('article', name='Pasta de couro')).to_be_visible()
    page.reload()
    expect(page.get_by_role('article', name='Camisa branca').get_by_label('Prioridade')).to_have_value('Opcional')
    expect(page.get_by_role('article', name='Pasta de couro')).to_be_visible()
    expect(page.get_by_role('article', name='Fato')).to_have_count(0)
    fits(); print('shopping ok')
    page.goto(URL + '#/consultor'); page.get_by_label('Pergunta', exact=True).select_option('comprar')
    expect(page.get_by_role('link', name='Ver lista de compras')).to_be_visible()

    # favoritos, histórico, planeamento e imagem
    page.goto(URL + '#/ocasioes'); page.get_by_role('button', name='Reunião com compradores').click()
    page.get_by_role('button', name='Ver propostas').click()
    first = page.get_by_role('article').first
    first.get_by_role('button', name='♡ Guardar').click(); first.get_by_role('button', name='Usei hoje').click()
    page.evaluate("navigator.canShare = () => true; navigator.share = async (d) => { const f = d.files[0]; const u = await new Promise((r) => { const x = new FileReader(); x.onload = () => r(x.result); x.readAsDataURL(f) }); window.shared = { type: f.type, url: u, keys: Object.keys(d) } }; 1")
    first.get_by_role('button', name='Partilhar imagem').click()
    page.wait_for_function('window.shared')
    expect(first.get_by_text('Imagem partilhada.')).to_be_visible()
    import base64
    shared = page.evaluate('window.shared'); assert shared['type'] == 'image/jpeg' and shared['keys'] == ['files']
    open('/tmp/fa6-imagem.jpg','wb').write(base64.b64decode(shared['url'].split(',')[1]))
    page.evaluate('navigator.canShare = () => false; 1')
    with page.expect_download() as d: first.get_by_role('button', name='Partilhar imagem').click()
    assert d.value.suggested_filename == 'conjunto.jpg'
    nav.get_by_role('link', name='Looks').click()
    page.get_by_text('Utilização nos últimos 30 dias').click()
    expect(page.get_by_text('1 vez(es)').first).to_be_visible()
    page.get_by_text('Planear para um dia').click()
    t = (datetime.datetime.now(datetime.timezone.utc).date() + datetime.timedelta(days=1))
    page.get_by_label('Dia a planear').fill(str(t))
    page.get_by_role('button', name='Usar neste dia').click()
    expect(page.get_by_text('Planeado para')).to_be_visible()
    fits(); page.wait_for_timeout(500); page.screenshot(path='/tmp/fa6-looks.png')
    print('favourites, usage, plan and image ok')

    nav.get_by_role('link', name='Perfil').click()
    page.get_by_label('Hora do lembrete').fill('08:15')
    href = page.get_by_role('link', name='Criar lembrete no calendário').get_attribute('href')
    assert 'T081500' in href and 'FREQ%3DDAILY' in href, href
    page.get_by_role('link', name='Criar lembrete no calendário').scroll_into_view_if_needed(); page.screenshot(path='/tmp/fa6-lembrete.png')
    fits()
    with page.expect_download() as d: page.get_by_role('button', name='Exportar cópia').click()
    d.value.save_as('/tmp/fa6-backup.json')
    j = json.load(open('/tmp/fa6-backup.json'))
    assert j['shopping']['monthly'] == '150' and len(j['shopping']['bought']) == 1 and str(t) in j['plan']
    c2 = b.new_context(**p.devices['Pixel 7'], timezone_id='UTC'); c2.route('**/*open-meteo.com/v1/**', meteo)
    p2 = c2.new_page(); p2.on('dialog', lambda d: d.accept())
    p2.goto(URL + '#/perfil'); p2.get_by_label('Importar cópia').set_input_files('/tmp/fa6-backup.json')
    expect(p2.get_by_text('Importadas 9 peça(s).')).to_be_visible()
    p2.goto(URL + '#/compras'); expect(p2.get_by_role('article', name='Pasta de couro')).to_be_visible(); expect(p2.get_by_label('Por mês (€)')).to_have_value('150'); c2.close()
    print('reminder and backup ok')

    for h in ['#/hoje', '#/semana', '#/ocasioes', '#/looks', '#/consultor']:
        page.goto(URL + h); fits()
    errors_online = [e for e in errors if 'ERR_FAILED' not in e]
    ctx.set_offline(True); state['down'] = True; srv.shutdown(); srv.server_close()
    page.goto(URL + '#/compras'); page.reload()
    expect(page.get_by_role('article', name='Pasta de couro')).to_be_visible()
    print('offline ok; errors:', errors_online)
    b.close()
