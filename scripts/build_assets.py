"""Generate map assets from the archived local JRC GeoTIFF subset. Requires Pillow, numpy, GDAL CLI."""
from pathlib import Path
import json, math, subprocess
import numpy as np
from PIL import Image
root=Path(__file__).resolve().parents[1]
native=root/'data/native'; out=root/'data/rasters'; out.mkdir(exist_ok=True)
W,E,S,N=115.75,116.12,38.73,38.99
R=6378137.0
x=lambda d:R*math.radians(d)
y=lambda d:R*math.log(math.tan(math.pi/4+math.radians(d)/2))
bounds=[x(W),y(S),x(E),y(N)]
def rgba(s):
 s=s.lstrip('#');return tuple(int(s[i:i+2],16) for i in (0,2,4))+(255,)
bg=rgba('#ebece5');nodata=rgba('#b7b9b6')
def palette(items,default=bg):
 a=np.tile(np.array(default,dtype=np.uint8),(256,1))
 for codes,col in items:
  a[list(codes)]=rgba(col)
 return a
occ_bins=[(range(1,21),'#e0f0eb'),(range(21,41),'#b8dbce'),(range(41,61),'#7fbab2'),(range(61,81),'#4399a0'),(range(81,96),'#23758d'),(range(96,101),'#153f69')]
sea_bins=[(range(1,3),'#dae9d9'),(range(3,5),'#b2d3ba'),(range(5,7),'#86b6a6'),(range(7,10),'#589aa0'),(range(10,12),'#2c7587'),([12],'#143f67')]
chg_bins=[(range(0,26),'#984129'),(range(26,61),'#c77d44'),(range(61,91),'#e5b988'),(range(91,111),'#efeee2'),(range(111,141),'#9bc5db'),(range(141,176),'#4b91be'),(range(176,201),'#23528e')]
tran_colors={1:'#184c78',2:'#1d826e',3:'#b6543b',4:'#6aa9c7',5:'#9bc885',6:'#dbaa75',7:'#367f91',8:'#c97a4a',9:'#9986ad',10:'#c1b1d0'}
palettes={'occurrence':palette(occ_bins+[([255],'#b7b9b6')]),'seasonality':palette(sea_bins+[([255],'#b7b9b6')]),'change':palette(chg_bins+[([254,255],'#b7b9b6')]),'transitions':palette([([k],v) for k,v in tran_colors.items()]+[([255],'#b7b9b6')])}
layers={}
e2=0.0066943799901413165; e=math.sqrt(e2)
def integral(lat):
 s=math.sin(math.radians(lat));return s/(2*(1-e2*s*s))+math.atanh(e*s)/(2*e)
pixel_area=np.array([R**2*(1-e2)*math.radians(.00025)*(integral(N-i*.00025)-integral(N-(i+1)*.00025))/1e6 for i in range(1040)])
def area(mask): return round(float((mask.sum(axis=1)*pixel_area).sum()),3)
for k in palettes:
 arr=np.array(Image.open(native/(k+'.tif')),dtype=np.uint8)
 Image.fromarray(arr).save(out/(k+'-values.png'),optimize=True)
 # render map in Web Mercator using nearest neighbour; statistics use original grid
 tmp=out/(k+'-merc.tif')
 subprocess.run(['gdalwarp','-q','-overwrite','-t_srs','EPSG:3857','-te',*map(str,bounds),'-ts','1480','1335','-r','near','-co','COMPRESS=DEFLATE',str(native/(k+'.tif')),str(tmp)],check=True)
 merc=np.array(Image.open(tmp),dtype=np.uint8);tmp.unlink()
 Image.fromarray(palettes[k][merc],'RGBA').save(out/(k+'.png'),optimize=True)
 uniq=np.unique(arr)
 layers[k]={'areas':{str(i):area(arr==i) for i in uniq},'counts':{str(i):int((arr==i).sum()) for i in uniq}}
 if k=='transitions':
  early=np.zeros(256,dtype=np.uint8);late=early.copy()
  early[[1,3,8]]=2;early[[4,6,7]]=1;late[[1,2,7]]=2;late[[4,5,8]]=1;early[255]=late[255]=255
  ep=palette([([1],'#81b9c8'),([2],'#174f78'),([255],'#b7b9b6')])
  for name,lookup in [('early',early),('late',late)]:
   Image.fromarray(ep[lookup[merc]],'RGBA').save(out/(name+'.png'),optimize=True)
   aa=lookup[arr];layers[name]={'areas':{str(i):area(aa==i) for i in [0,1,2,255]},'counts':{str(i):int((aa==i).sum()) for i in [0,1,2,255]}}
meta={'bounds':[[S,W],[N,E]],'width':1480,'height':1040,'resolution':0.00025,'regionArea':area(np.ones((1040,1480),dtype=bool)),'layers':layers}
(root/'data/summary.json').write_text(json.dumps(meta,ensure_ascii=False,separators=(',',':')))
print('Region area',meta['regionArea'])
for k in ['early','late','seasonality','transitions']:
 print(k,layers[k]['areas'])
