import subprocess, json, os
from playwright.sync_api import sync_playwright
R=os.path.dirname(os.path.abspath(__file__)); os.makedirs(R+'/icones',exist_ok=True)
svgs=json.loads(subprocess.check_output(['node','-e',f"import('{R}/icone.mjs').then(m=>console.log(JSON.stringify(Object.fromEntries(Object.entries(m.TEMAS).map(([k,t])=>[k,[m.icone(t,false),m.icone(t,true)]])))))"]))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME') or None,args=['--no-sandbox'])
    for k,(a,m) in svgs.items():
        for n,s,t in [('icon-192.png',192,a),('icon-512.png',512,a),('icon-mask-512.png',512,m)]:
            pg=b.new_page(viewport={'width':s,'height':s}); pg.set_content(f'<body style="margin:0;background:transparent"><div style="width:{s}px;height:{s}px;overflow:hidden;border-radius:{0 if "mask" in n else s*0.22}px">{t.replace("<svg ",f"<svg width={s} height={s} style=display:block ")}</div>'); pg.screenshot(path=f'{R}/icones/{k}-{n}',omit_background=True); pg.close()
    b.close()
