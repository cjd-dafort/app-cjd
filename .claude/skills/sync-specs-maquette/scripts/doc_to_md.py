#!/usr/bin/env python3
"""Convertit les lectures de la Doc (fichiers de résultat de read, dans l'ordre) en Markdown sur stdout.

Usage : doc_to_md.py <lecture1.txt> [<lecture2.txt> ...]
Chaque fichier est le JSON [{type,text}] sauvegardé par l'outil read du connecteur Claude Docs (ou le texte brut).
"""
import json,sys,re,xml.etree.ElementTree as ET
def load(f):
    t=open(f).read()
    if t.lstrip().startswith('['):
        t=''.join(x.get('text','') for x in json.loads(t))
    i=t.index('{');x,_=json.JSONDecoder().raw_decode(t[i:]);return x['data']['xml']
def inline(e):
    s=''
    if e.tag=='text': 
        s=e.text or ''
        for c in e:
            s+=inline(c)+(c.tail or '')
        return s
    if e.tag=='bold': return '**'+''.join([e.text or '']+[inline(c)+(c.tail or '') for c in e])+'**'
    if e.tag=='italic': return '*'+''.join([e.text or '']+[inline(c)+(c.tail or '') for c in e])+'*'
    if e.tag=='code': return '`'+''.join([e.text or '']+[inline(c)+(c.tail or '') for c in e])+'`'
    if e.tag=='hardBreak': return '<br>'
    if e.tag=='link': return '['+''.join(inline(c) for c in e)+']('+e.get('href','')+')'
    if e.tag=='date': return e.get('value','')
    if e.tag=='mention': return 'Fodiye Camara'
    return (e.text or '')+''.join(inline(c)+(c.tail or '') for c in e)
def para(e): return ''.join(inline(c) for c in e).strip()
def block(e,ind=''):
    out=[]
    if e.tag=='paragraph':
        h=e.get('heading'); p=para(e)
        out.append(('#'*int(h)+' '+p) if h else p); out.append('')
    elif e.tag=='list':
        n=0
        for li in e:
            n+=1; mark='1. ' if e.get('kind')=='ordered' else '- '
            mark=f'{n}. ' if e.get('kind')=='ordered' else '- '
            first=True
            for c in li:
                if c.tag=='paragraph':
                    out.append((ind+mark if first else ind+'  ')+para(c)); first=False
                else:
                    out+= [l for l in block(c,ind+'  ') if l!='']
        out.append('')
    elif e.tag=='table':
        rows=[[para(p) if p.tag=='paragraph' else '' for cell in r for p in [ (list(cell) or [ET.Element('paragraph')])[0] ]] for r in e]
        rows=[[ ' <br> '.join(para(p) for p in cell if p.tag=='paragraph').replace('|','\\|') for cell in r] for r in e]
        out.append('| '+' | '.join(rows[0])+' |'); out.append('|'+'---|'*len(rows[0]))
        for r in rows[1:]: out.append('| '+' | '.join(r)+' |')
        out.append('')
    elif e.tag=='codeBlock':
        out+=['```',''.join(e.itertext()),'```','']
    return out
lines=[]
for f in sys.argv[1:]:
    root=ET.fromstring(load(f))
    for e in root:
        if e.tag!='gap': lines+=block(e)
print(re.sub(r'\n{3,}','\n\n','\n'.join(lines)))
