"""Build monthly maps and statistics from the locally cropped JRC Monthly History GeoTIFFs."""
from pathlib import Path
import subprocess,math,json,csv
from PIL import Image
import numpy as np
p=Path(__file__).resolve().parents[1]; dest=p/'data/monthly-web';dest.mkdir(exist_ok=True)
W,E,S,N=115.75,116.12,38.73,38.99; width,height=1480,1040; step=.00025
R=6378137.0;e2=.0066943799901413165;e=math.sqrt(e2)
def integral(lat):
 s=math.sin(math.radians(lat));return s/(2*(1-e2*s*s))+math.atanh(e*s)/(2*e)
area=np.array([R**2*(1-e2)*math.radians(step)*(integral(N-i*step)-integral(N-(i+1)*step))/1e6 for i in range(height)])
x=lambda d:R*math.radians(d);y=lambda d:R*math.log(math.tan(math.pi/4+math.radians(d)/2))
bounds=[x(W),y(S),x(E),y(N)]
pal=np.zeros((256,4),dtype=np.uint8)
pal[:]=[194,197,191,255];pal[0]=[194,197,191,255];pal[1]=[235,236,229,255];pal[2]=[24,101,148,255]
rows=[]
for tif in sorted((p/'data/monthly').glob('*.tif')):
 m=tif.stem;a=np.asarray(Image.open(tif),dtype=np.uint8);assert a.shape==(height,width) and set(np.unique(a))<={0,1,2}
 # Lossless 8-bit grayscale numeric data, keep source values as 0/1/2.
 Image.fromarray(a).save(dest/(m+'-values.png'),optimize=True)
 tmp=dest/(m+'-merc.tif');subprocess.run(['gdalwarp','-q','-overwrite','-t_srs','EPSG:3857','-te',*map(str,bounds),'-ts','1480','1335','-r','near',str(tif),str(tmp)],check=True)
 merc=np.asarray(Image.open(tmp),dtype=np.uint8);tmp.unlink();Image.fromarray(pal[merc],'RGBA').save(dest/(m+'.png'),optimize=True)
 areas=[float(((a==k).sum(axis=1)*area).sum()) for k in (0,1,2)]
 total=float(width*area.sum());valid=areas[1]+areas[2]
 rows.append({'month':m,'water':round(areas[2],6) if valid>0 else None,'valid':round(valid,6),'unknown':round(areas[0],6),'coverage':round(valid/total*100,5)})
meta={'months':rows,'rowArea':area.tolist(),'width':width,'height':height,'totalArea':round(width*float(area.sum()),6)}
(p/'data/monthly-statistics.json').write_text(json.dumps(meta,separators=(',',':')))
with (p/'data/monthly-statistics.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.writer(f);w.writerow(['month','detected_water_km2','valid_observation_km2','unobserved_km2','coverage_percent']);w.writerows([[r['month'],r['water'],r['valid'],r['unknown'],r['coverage']] for r in rows])
print(len(rows),'months; valid months',sum(r['water'] is not None for r in rows),'images',len(list(dest.glob('*.png'))))
