from pathlib import Path
from base64 import b64encode
D=Path("public")
data=lambda name:b64encode((D/name).read_bytes()).decode()
s=Path('game.html').read_text()
s=s.replace('<link rel="preload" href="wild-photo.webp" as="image">','')
for file,typ in [('nunito.woff','font/woff'),('harbour.webp','image/webp'),('logo.webp','image/webp')]:
 s=s.replace(file,'data:'+typ+';base64,'+data(file))
js=(D/'wild3.js').read_text()
assert '</script' not in js
s=s.replace('<script src="wild3.js" defer></script>',"""<script>window.WILD_PHOTO='data:image/webp;base64,"""+data('wild-photo.webp')+"""';window.WILD_DATA='"""+data('bust.bin')+"""';</script><script>"""+js+"</script>")
s=s.replace('</head>','<!--\n'+(D/'OFL.txt').read_text()+'\n-->\n</head>')
out=Path('/mnt/data');out.mkdir(exist_ok=True,parents=True)
(out/'Wild-Sydney.html').write_text(s)
