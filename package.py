"""Build self-contained HTML and a runnable, structured Visual Studio Code package."""
from pathlib import Path
import base64,json,re,zipfile
p=Path(__file__).parent;d=p/'dist';out=d/'downloads';out.mkdir(exist_ok=True)
styles=['style.css','experience.css','workflow.css','journey.css','value-ui.css','documents.css','studio.css','ux/style.css']
(d/'style-data.js').write_text('window.APP_CSS='+json.dumps('\n'.join((d/f).read_text() for f in styles))+';')
# Build source ZIP first: it contains no generated ZIPs, user data, Git metadata or credentials.
with zipfile.ZipFile(out/'zyfra-project-source.zip','w',zipfile.ZIP_DEFLATED) as z:
 for f in sorted(d.rglob('*')):
  if f.is_file() and 'downloads' not in f.relative_to(d).parts:z.write(f,f.relative_to(p))
 for f in sorted([*p.glob('verify_*.cjs'),p/'check.cjs',p/'package.py',p/'README.md',p/'PROJECT_IMPLEMENTATION.md',p/'UX_REBUILD_PLAN.md',p/'scripts/import_food_catalog.py']):
  if f.exists():z.write(f,f.relative_to(p))
 z.writestr('START_WINDOWS.bat','@echo off\r\ncd /d "%~dp0"\r\npython -m http.server 8000 --directory dist\r\npause\r\n')
 z.writestr('.vscode/tasks.json',json.dumps({'version':'2.0.0','tasks':[{'label':'Открыть локальный сайт','type':'shell','command':'python -m http.server 8000 --directory dist','isBackground':True,'problemMatcher':[]}]},ensure_ascii=False,indent=2))
index=(d/'index.html').read_text()
html=re.sub(r'<link rel="stylesheet" href="([^"]+)">',lambda m:'<style>'+(d/m[1]).read_text()+'</style>',index)
html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>'+(d/m[1]).read_text().replace('</script','<\\/script')+'</script>',html)
for name in ['zyfra-official-light.svg','zyfra-official-dark.svg']:
 html=html.replace('../brand/'+name,'data:image/svg+xml;base64,'+base64.b64encode((d/'brand'/name).read_bytes()).decode())
 html=html.replace('brand/'+name,'data:image/svg+xml;base64,'+base64.b64encode((d/'brand'/name).read_bytes()).decode())
for font in (d/'brand/fonts').glob('*.ttf'):
 html=html.replace('../brand/fonts/'+font.name,'data:font/ttf;base64,'+base64.b64encode(font.read_bytes()).decode())
guide=d/'guide/zyfra-user-guide.docx'
if guide.exists():
 html=html.replace('href="guide/zyfra-user-guide.docx"','href="data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,'+base64.b64encode(guide.read_bytes()).decode()+'"')
# The offline workspace can also download its structured source without a network connection.
html=html.replace('href="downloads/zyfra-project-source.zip"','href="data:application/zip;base64,'+base64.b64encode((out/'zyfra-project-source.zip').read_bytes()).decode()+'"')
html=html.replace('href="downloads/zyfra-project-studio.zip"','href="zyfra-project-studio.zip"')
(out/'zyfra-project-studio.html').write_text(html)
with zipfile.ZipFile(out/'zyfra-project-studio.zip','w',zipfile.ZIP_DEFLATED) as z:
 z.write(out/'zyfra-project-studio.html','zyfra-project-studio.html');z.write(d/'madanir.bpmn','madanir.bpmn')
 z.writestr('START.txt','Откройте zyfra-project-studio.html в браузере. Интернет не нужен. Проекты сохраняются в этом браузере; для переноса скачайте файл проекта. Шаги: процессы, метрики, настройка, драйверы, внедрение, экономика, эффекты, документы. ТКП и презентация формируются автоматически, PDF сохраняется через печать. Сравнения независимы. Исходники для Visual Studio Code доступны по ссылке на главной странице.')
print('HTML:',len(html),'bytes; offline ZIP:',(out/'zyfra-project-studio.zip').stat().st_size,'bytes; source ZIP:',(out/'zyfra-project-source.zip').stat().st_size,'bytes')
