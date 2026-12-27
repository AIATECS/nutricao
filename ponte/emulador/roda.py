# Percorre o caminho inteiro em um Android de verdade (emulador): site publicado no Chrome, ponte, permissão do Health Connect e volta.
import subprocess, time, re, json, os, urllib.request, xml.etree.ElementTree as ET, websocket
O = 'resultado'; os.makedirs(O, exist_ok=True); lg = open(O + '/log.txt', 'w'); falhas = []
def diz(*a): s = ' '.join(map(str, a)); print(s, flush=True); lg.write(s + '\n'); lg.flush()
def ok(n, c, x=''): diz(('OK    ' if c else 'FALHA ') + n, x); c or falhas.append(n)
def adb(*a, t=90):
    try: r = subprocess.run(['adb', *a], capture_output=True, timeout=t); return (r.stdout + r.stderr).decode('utf8', 'replace').strip()
    except subprocess.TimeoutExpired: return '(tempo esgotado)'
sh = lambda c, t=90: adb('shell', c, t=t)
def foto(n): open(f'{O}/{n}.png', 'wb').write(subprocess.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True).stdout)
def nos():
    sh('uiautomator dump /sdcard/u.xml'); x = subprocess.run(['adb', 'exec-out', 'cat', '/sdcard/u.xml'], capture_output=True).stdout.decode('utf8', 'replace')
    try: return list(ET.fromstring(x[x.index('<'):]).iter('node'))
    except Exception: return []
rot = lambda n: (n.get('text') or n.get('content-desc') or '').strip()
def toca(n): m = list(map(int, re.findall(r'\d+', n.get('bounds')))); sh(f'input tap {(m[0]+m[2])//2} {(m[1]+m[3])//2}')
def foco(): return sh('dumpsys activity activities | grep -m1 -E "topResumedActivity|ResumedActivity"')
diz('Android', sh('getprop ro.build.version.release'), 'API', sh('getprop ro.build.version.sdk')); adb('root'); time.sleep(4); adb('wait-for-device')
sh('settings put global window_animation_scale 0; settings put global transition_animation_scale 0; settings put global animator_duration_scale 0'); diz('fuso', sh('cmd alarm set-timezone America/Sao_Paulo'), sh('date'))
diz('ponte', adb('install', 'docs/ponte.apk')); diz('semeador', adb('install', 'ponte/emulador/semeador.apk'))
for w in 'STEPS DISTANCE EXERCISE HEART_RATE RESTING_HEART_RATE ACTIVE_CALORIES_BURNED TOTAL_CALORIES_BURNED SLEEP WEIGHT BODY_FAT LEAN_BODY_MASS BASAL_METABOLIC_RATE HYDRATION'.split():
    r = sh(f'pm grant com.aiatecs.nutricao.semeador android.permission.health.WRITE_{w}'); r and diz('grant', w, r[:200])
adb('logcat', '-c'); sh('am start -W -n com.aiatecs.nutricao.semeador/.Semear'); r = ''
for i in range(20):
    time.sleep(2); r = adb('logcat', '-d', '-s', 'SEMEADOR:*')
    if 'ok ' in r or 'erro ' in r: break
foto('1-semeador'); ok('dados inventados gravados no Health Connect', 'ok ' in r, r[-300:])
diz('navegadores', sh('pm list packages | grep -iE "chrome|browser"'))
sh('echo "_ --disable-fre --no-first-run --no-default-browser-check --remote-allow-origins=*" > /data/local/tmp/chrome-command-line; chmod 644 /data/local/tmp/chrome-command-line; am set-debug-app --persistent com.android.chrome'); link = open('ponte/emulador/link.txt').read().strip()
diz(sh(f"am start -W -a android.intent.action.VIEW -p com.android.chrome -d '{link}'")[:400]); time.sleep(15); foto('2-chrome'); adb('forward', 'tcp:9222', 'localabstract:chrome_devtools_remote')
def paginas():
    try: return [p for p in json.load(urllib.request.urlopen('http://127.0.0.1:9222/json', timeout=15)) if p.get('type') == 'page']
    except Exception as e: diz('cdp', e); return []
def js(c, gesto=False, qual='/nutricao/'):
    ps = [x for x in paginas() if qual in x['url']]
    if not ps: return None
    ws = websocket.create_connection(ps[0]['webSocketDebuggerUrl'], suppress_origin=True, timeout=40); ws.send(json.dumps({'id': 1, 'method': 'Runtime.evaluate', 'params': {'expression': c, 'awaitPromise': True, 'returnByValue': True, 'userGesture': gesto}}))
    while True:
        r = json.loads(ws.recv())
        if r.get('id') == 1: ws.close(); return r['result'].get('result', {}).get('value', str(r)[:400])
txt = lambda: js('document.body.innerText') or ''
def clica(t, gesto=False): return js(f"(()=>{{const b=[...document.querySelectorAll('button,a')].find(x=>x.innerText.trim()==={json.dumps(t)});if(!b)return 'sem botão';b.scrollIntoView({{block:'center'}});b.click();return 'ok'}})()", gesto)
for x in nos():
    if rot(x) in ('No thanks', 'Não, obrigado'): toca(x); time.sleep(1); break
for i in range(8):
    if 'Oi, Juliana' in txt(): break
    time.sleep(4)
ok('site publicado abre no Chrome do Android', 'Oi, Juliana' in txt()); diz(clica('Começar sem metas')); time.sleep(2); js("location.href='./?ir=integracoes'"); time.sleep(6); [toca(x) for x in nos() if rot(x) in ('No thanks',)]; time.sleep(1); foto('3-integracoes'); diz(txt()[:700])
def sincroniza(n):
    adb('logcat', '-c'); t0 = time.time(); diz('botão', clica('Sincronizar agora', True)); time.sleep(3); foto(f'{n}-a-ponte'); marcou = False
    for i in range(24):
        f = foco()
        if 'chrome' in f and i > 0 and time.time() - t0 > 6: break
        l = nos(); r = [rot(x) for x in l if rot(x)]; diz(f'[{i}]', f[-90:], '|', ' / '.join(r)[:900]); foto(f'{n}-b{i}') if i < 6 else None
        alvo = next((x for x in l if rot(x) in ('Get started', 'Começar')), None)
        if alvo is not None: toca(alvo); time.sleep(2); continue
        tudo = next((x for x in l if rot(x) in ('Allow all', 'Permitir tudo')), None)
        if tudo is not None and not marcou: toca(tudo); marcou = True; time.sleep(1.5); foto(f'{n}-c-marcado'); continue
        sim = next((x for x in l if rot(x) in ('Allow', 'Permitir') and x.get('enabled') == 'true'), None)
        if sim is not None: toca(sim); time.sleep(2); continue
        time.sleep(1.5)
    diz('levou', round(time.time() - t0, 1), 's'); time.sleep(7); foto(f'{n}-d-volta'); e = adb('logcat', '-d', '-s', 'AndroidRuntime:E'); ok('a ponte não quebrou', 'FATAL' not in e, e[-1500:] if 'FATAL' in e else '')
LE = """(async()=>{const d=await new Promise((s,n)=>{const r=indexedDB.open('nutricao-juliana');r.onsuccess=()=>s(r.result);r.onerror=()=>n(r.error)});const l=await new Promise((s,n)=>{const r=d.transaction('docs').objectStore('docs').getAll();r.onsuccess=()=>s(r.result);r.onerror=()=>n(r.error)});d.close();return JSON.stringify(l.filter(x=>['saude','bio'].includes(x.col)||(x.col==='cfg'&&x.id==='ponte')).map(x=>x.id==='ponte'?{...x,k:x.k?'presente':null}:x))})()"""
def confere(n):
    d = json.loads(js(LE) or '[]'); json.dump(d, open(f'{O}/{n}-dados.json', 'w'), ensure_ascii=False, indent=1); import datetime as D
    h = D.date.fromisoformat(js("new Date().toLocaleDateString('sv')")); s = {x['id']: x for x in d if x.get('col') == 'saude'}; b = [x for x in d if x.get('col') == 'bio']; dia = lambda k: s.get(str(h - D.timedelta(days=k)), {})
    for k in range(1, 10): x = dia(k); ok(f'{k} dias atrás: passos, distância, repouso e sono', (x.get('passos'), x.get('dist'), x.get('fcRep'), x.get('sonoMin')) == (5700, 4.2, 58, 420), json.dumps({a: x.get(a) for a in ('passos', 'dist', 'fcRep', 'fcMed', 'kcalAtivas', 'sonoMin', 'aguaSaude')}))
    for k in range(1, 6): e = dia(k).get('exerc') or []; q = 2 if k in (1, 3, 5) else 1; ok(f'{k} dias atrás: {q} atividade(s)', len(e) == q, json.dumps(e, ensure_ascii=False)[:400])
    ok('peso, gordura, massa magra e metabolismo', len(b) == 1 and abs(b[0].get('peso', 0) - 60.2) < .01 and abs(b[0].get('pg', 0) - 26) < .01 and abs((b[0].get('tmb') or 0) - 1332) <= 1, json.dumps(b, ensure_ascii=False)[:400]); return d
sincroniza('4'); diz(txt()[:900]); a = confere('4'); ok('a sincronização ficou registrada', any(x.get('id') == 'ponte' and x.get('ultima') and not x.get('erros') for x in a)); ok('o endereço ficou limpo', all('#ponte' not in p['url'] for p in paginas()), [p['url'][:80] for p in paginas()])
js("location.href='./?ir=integracoes'"); time.sleep(5); sincroniza('5'); b = confere('5'); foto('5-e')
sh('am start -W -n com.aiatecs.nutricao.ponte/.Principal'); time.sleep(2); foto('6-ponte-sozinha'); diz(' / '.join(rot(x) for x in nos() if rot(x))[:600])
js("location.href='./?ir=hoje'"); sh('am start -p com.android.chrome -a android.intent.action.MAIN'); time.sleep(5); [toca(x) for x in nos() if rot(x) in ('No thanks', 'Close')]; time.sleep(2); foto('7-hoje')
diz('FALHAS:', falhas or 'nenhuma')
