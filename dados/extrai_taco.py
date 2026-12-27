import sys
# Extrai a TACO 4a ed. da planilha oficial do NEPA/Unicamp
import xlrd, json, re
wb=xlrd.open_workbook(sys.argv[1])
s=wb.sheet_by_index(0)
def num(v):
    if isinstance(v,(int,float)): return float(v)
    t=str(v).strip()
    if t=='Tr': return 0.0
    if t in('','NA','*'): return None
    try: return float(t.replace(',','.'))
    except: return None
cat=None; out=[]; cats=[]
for r in range(3,s.nrows):
    v=s.row_values(r); a=v[0]
    if isinstance(a,str) and a.strip() and not str(v[1]).strip():
        t=a.strip()
        if t not in('Número do','Alimento') and not t.startswith('*') and len(t)<60: cat=t; cats.append(t)
        continue
    if isinstance(a,float) and str(v[1]).strip():
        out.append(dict(id=int(a),nome=str(v[1]).strip(),cat=cat,um=num(v[2]),k=num(v[3]),p=num(v[5]),g=num(v[6]),col=num(v[7]),c=num(v[8]),f=num(v[9]),cz=num(v[10]),ca=num(v[11]),mg=num(v[12]),fe=num(v[16]),na=num(v[17]),kk=num(v[18]),vc=num(v[28]),raw=[str(x)[:7] for x in v[2:11]]))
print(len(out), cats)
json.dump(out,open('taco_bruto.json','w'),ensure_ascii=False,indent=0)
falt=[(o['id'],o['nome'],o['raw']) for o in out if None in(o['k'],o['p'],o['g'],o['c'])]
print('faltantes',len(falt)); [print(x) for x in falt]
# conferência com a segunda cópia
t=json.load(open(sys.argv[2]))
m={x['id']:x for x in t}; dif=0
for o in out:
    x=m.get(o['id']); 
    if not x: print('sem',o['id']); continue
    for a,b in(('k','energy_kcal'),('p','protein_g'),('g','lipid_g'),('c','carbohydrate_g'),('f','fiber_g')):
        y=num(x[b]); 
        if (o[a] is None)!=(y is None) or (y is not None and abs(o[a]-y)>0.01): dif+=1; print('dif',o['id'],o['nome'],a,o[a],x[b])
print('divergências entre cópias',dif)
# coerência energética
for o in out:
    if None in(o['k'],o['p'],o['g'],o['c']): continue
    e=4*o['p']+4*o['c']+9*o['g']
    if o['k']>25 and abs(e-o['k'])/o['k']>0.16: print('Atwater',o['id'],o['nome'],round(o['k']),round(e),round(o['p'],1),round(o['c'],1),round(o['g'],1),'fib',o['f'])
