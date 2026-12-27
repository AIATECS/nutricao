# Acrescenta minerais e vitaminas à base: [cálcio, ferro, magnésio, potássio, zinco, vitamina A (RAE), vitamina C] por 100 g.
# Uso: python3 micros.py TACO.xls pasta_do_USDA/   (roda depois de monta_base.py e pode ser repetido)
# TACO primeiro. Célula em branco quer dizer "não analisado": onde o nutriente é relevante, entra o equivalente do USDA, e o alimento leva a marca me (estimado).
import sys, json, xlrd
COL = [11, 16, 12, 18, 20, 23, 28]; USD = ['301', '303', '304', '306', '309', '320', '401']
s = xlrd.open_workbook(sys.argv[1]).sheet_by_index(0); T = {}
def num(v):
    t = str(v).strip()
    if t in ('Tr', 'NA'): return 0.0
    try: return float(t.replace(',', '.'))
    except ValueError: return None
for r in range(3, s.nrows):
    v = s.row_values(r)
    if isinstance(v[0], float) and str(v[1]).strip(): T[int(v[0])] = [num(v[c]) for c in COL]
U = {}
for l in open(sys.argv[2] + 'NUT_DATA.txt', encoding='latin-1'):
    c = [x.strip('~') for x in l.split('^')[:3]]
    if c[1] in USD: U.setdefault(c[0], {})[c[1]] = float(c[2])
usda = lambda n: [U[n].get(k) for k in USD]
G = {}
for l in open(sys.argv[2] + 'NUT_DATA.txt', encoding='latin-1'):
    c = [x.strip('~') for x in l.split('^')[:3]]
    if c[1] == '204': G[c[0]] = float(c[2])
# vitamina A de ovos, leite, queijos, vegetais e frutas que a TACO não analisou
VA = {488: '01129', 489: '01123', 490: '01128', 487: '01125', 485: '01140', 484: '01130', 448: '01116', 449: '01118', 454: '01106', 455: '01102', 456: '01091', 459: '01090', 463: '01026', 462: '01026', 464: '01032', 465: '01042', 467: '01022', 469: '01036', 461: '01228', 261: '01001', 262: '01145', 447: '01050', 163: '09037', 524: '04025', 453: '01095', 495: '19120', 498: '19902',
      164: '09266', 189: '09263', 194: '09089', 212: '09201', 216: '09201', 220: '09159', 221: '09003', 230: '09176', 233: '09231', 237: '09218', 238: '09218', 239: '09316', 242: '09252', 243: '09252', 244: '09236', 257: '09132', 64: '11644', 70: '11478', 74: '11119', 77: '11252', 95: '11210', 97: '11081', 98: '11080', 100: '11091', 107: '11282', 112: '11150', 113: '11149', 118: '11136', 138: '11961', 139: '11961', 148: '11429', 150: '11112', 151: '11113', 161: '11529', 137: '11564', 125: '11043'}
PROP = {468: ('01017', None)}                      # requeijão: vitamina A na proporção da gordura do cream cheese
SEM_A = {'u01085': '01151', 'u01079': '01174'}      # leite sem a vitamina A que os EUA adicionam
CRU = {88: 89, 533: 33, 62: 43, 86: 87}              # cozido sem análise: usa o cru, corrigido pela energia
VC = {217: ('t', 215), 560: ('u', '11308')}
ROT = {'l_sevenboys': 't51', 'l_panco': 't51', 'l_pullman': 't51', 'l_wickbold': 't51', 'l_sevenint': 't52', 'l_reqtir': 't468', 'l_reqcat': 't468', 'l_reqpoc': 't468', 'l_reqlight': 't468', 'l_yopro': 'u01256', 'l_yopronat': 'u01256', 'l_skyr': 'u01256', 'l_wheyim': 'u14066', 'l_wheygr': 'u14066', 'l_rap10': 'u18364', 'l_goma': 't146'}
b = json.load(open('base.json')); m = {f['i']: f for f in b}; out = {}
for f in b:
    if f['i'][0] == 'u':
        v = usda(f['i'][1:]); e = 0
        if f['i'] in SEM_A: v[5] = U[SEM_A[f['i']]]['320']; e = 1
        if f['gt'] in ('noz', 'legum'): v[5:] = [x or 0.0 for x in v[5:]]
        out[f['i']] = (v, e); continue
    if f['i'][0] != 't': continue
    n = int(f['i'][1:]); v = list(T[n]); e = 0; g = f['gt']
    if g == 'gordura' and all(x is None for x in v[:5]): v = [0.0] * 5 + [0.0, 0.0]       # óleos
    if v[5] is None:
        if n in VA: v[5] = U[VA[n]].get('320'); e = 1
        elif n in PROP: v[5] = U['01017']['320'] * f['g'] / G['01017']; e = 1
        elif n in CRU and T[CRU[n]][5] is not None: v[5] = T[CRU[n]][5] * f['k'] / m['t%d' % CRU[n]]['k']; e = 1
        elif g in ('acomp', 'acomp_cru', 'pao', 'matinal', 'legum', 'noz', 'embutido', 'bebida', 'tempero') or n in (486, 492, 493, 494, 507, 508, 510, 415, 416, 417, 584, 90, 93, 132, 259, 523, 582): v[5] = 0.0
    if v[6] is None:
        if n in VC: t, k = VC[n]; v[6] = T[k][6] if t == 't' else U[k].get('401'); e = 1
        elif g not in ('fruta', 'verdura', 'prato'): v[6] = 0.0
    out[f['i']] = (v, e)
for k, r in ROT.items():
    v = list(out[r][0]); 
    if r == 't468': v[5] = U['01017']['320'] * m[k]['g'] / G['01017']
    if r == 't146': v = [x * m[k]['c'] / m[r]['c'] for x in v]      # a goma leva água
    out[k] = (v, 1)
ar = lambda x, i: None if x is None else (round(x, 1) if i in (1, 4) or x < 10 else round(x))
for f in b: v, e = out[f['i']]; f['mi'] = [ar(x, i) if x is None or i not in (1, 4) else round(x, 2) for i, x in enumerate(v)]; f.pop('me', None); e and f.update(me=1)
json.dump(b, open('base.json', 'w'), ensure_ascii=False, separators=(',', ':'))
falta = [f['i'] + ' ' + f['n'] for f in b if None in f['mi']]; print(len(b), 'alimentos;', len(b) - len(falta), 'com todos os micros;', sum(1 for f in b if f.get('me')), 'com valor equivalente'); print('incompletos com uso comum:', [f['n'] for f in b if None in f['mi'] and f.get('r')])
