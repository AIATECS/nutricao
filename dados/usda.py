import csv,sys,re,json
D=sys.argv[1]
des={}
for l in open(D+'FOOD_DES.txt',encoding='latin-1'):
    c=[x.strip('~') for x in l.rstrip('\n').split('^')]; des[c[0]]=c[2]
want={'208':'k','203':'p','204':'g','205':'c','291':'f','307':'na','255':'um'}
nut={}
for l in open(D+'NUT_DATA.txt',encoding='latin-1'):
    c=[x.strip('~') for x in l.split('^')[:3]]
    if c[1] in want: nut.setdefault(c[0],{})[want[c[1]]]=float(c[2])
if __name__=='__main__':
    for q in sys.argv[1:]:
        ts=[t.lower() for t in q.split()]
        print('##',q); n=0
        for i,d in des.items():
            dl=d.lower()
            if all(t in dl for t in ts):
                x=nut.get(i,{}); print(' ',i,d[:95],'|',x.get('k'),'P',x.get('p'),'C',x.get('c'),'G',x.get('g'),'F',x.get('f'),'Na',x.get('na')); n+=1
                if n>=14: break
