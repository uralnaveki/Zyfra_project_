from pathlib import Path
import openpyxl,json,collections,re,sys
if len(sys.argv)!=2: raise SystemExit('Usage: python scripts/import_food_catalog.py catalog.xlsx')
src=Path(sys.argv[1])
w=openpyxl.load_workbook(src,read_only=True,data_only=True)
def table(name):
 rows=list(w[name].iter_rows(values_only=True));keys=list(rows[5])[1:];return [{k:(r[j+1] if j+1<len(r) else None) for j,k in enumerate(keys)} for r in rows[6:] if len(r)>1 and r[1]]
excluded={'Корпусная мебель','Гофроупаковка','Сухие строительные смеси','Литьё пластмасс','Бетонные тротуарные плиты','Жидкие моющие средства'}
metrics=[r for r in table('Метрики') if r['Направление'] not in excluded];ids={r['ID'] for r in metrics}
stages=[r for r in table('Этапы') if r['Направление'] not in excluded];stids={r['ID'] for r in stages}
norms=[r for r in table('Нормы') if r['Показатель ID'] in ids]
equipment=[r for r in table('Оборудование') if r['Этап ID'] in stids]
routes=[]
for r in table('Маршруты'):
 stageids=re.findall(r'^([A-Z]+\d+)\b',r['Последовательность этапов'] or '',re.M)
 if stageids and all(x in stids for x in stageids):routes.append({**r,'stageIds':stageids})
sourceids=set()
for r in metrics+norms+stages+equipment+routes:
 sourceids.update(re.findall(r'S\d+',str(r.get('Источники') or '')))
sources=[r for r in table('Источники') if r['ID'] in sourceids]
result={'name':src.name,'version':'2026-12-10','metrics':metrics,'norms':norms,'stages':stages,'equipment':equipment,'routes':routes,'sources':sources,'implementation':[r for r in table('Внедрение') if r['ID метрики'] in ids], 'sectors':dict(collections.Counter(r['Направление'] for r in metrics)), 'excluded':sorted(excluded)}
Path('dist/data/food-catalog.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')))
Path('dist/food-catalog.js').write_text('window.FOOD_CATALOG='+json.dumps(result,ensure_ascii=False,separators=(',',':'))+';\n')
print(json.dumps({k:len(result[k]) for k in ['metrics','norms','stages','equipment','routes','sources']},ensure_ascii=False));print(result['sectors'])
