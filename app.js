'use strict';
const $=x=>document.getElementById(x), fmt=v=>Number(v).toFixed(1), B=[[38.73,115.75],[38.99,116.12]], width=1480,height=1040;
const T={0:'未识别为水体',1:'始末均为永久水体',2:'新增永久水体',3:'永久水体消失',4:'始末均为季节水体',5:'新增季节水体',6:'季节水体消失',7:'季节性转为永久',8:'永久转为季节性',9:'期间短暂永久水体',10:'期间短暂季节水体',255:'无数据'};
const rules={
 seasonality:{title:'2024 年水体季节性',year:'2024',stats:'水体持续时间分布',desc:'以水体被识别的月数表示季节性。12 表示源数据的永久水体类别。',bins:[[1,2,'1–2 月','#dae9d9'],[3,4,'3–4 月','#b2d3ba'],[5,6,'5–6 月','#86b6a6'],[7,9,'7–9 月','#589aa0'],[10,11,'10–11 月','#2c7587'],[12,12,'12 月（永久）','#143f67']]},
 occurrence:{title:'1984—2024 年水体出现频率',year:'1984—2024',stats:'不同出现频率的水域面积',desc:'长时期内有效遥感观测的水体出现概率，按月归一化；频率高不等于每一年均为永久水体。',bins:[[1,20,'1–20%','#e0f0eb'],[21,40,'21–40%','#b8dbce'],[41,60,'41–60%','#7fbab2'],[61,80,'61–80%','#4399a0'],[81,95,'81–95%','#23758d'],[96,100,'96–100%','#153f69']]},
 transitions:{title:'早期代表年与 2024 年水体转变',year:'1984—2024',stats:'各类转变面积',desc:'比较每个像元的首个代表年与末期水体类别；首年随像元而异，期间的变化不能由始末状态完全推断。',bins:[[1,1,T[1],'#184c78'],[2,2,T[2],'#1d826e'],[3,3,T[3],'#b6543b'],[4,4,T[4],'#6aa9c7'],[5,5,T[5],'#9bc885'],[6,6,T[6],'#dbaa75'],[7,7,T[7],'#367f91'],[8,8,T[8],'#c97a4a'],[9,9,T[9],'#9986ad'],[10,10,T[10],'#c1b1d0']]},
 change:{title:'两个时期的水体出现频率变化',year:'1984–1999 / 2000–2024',stats:'变化指数各区间面积',desc:'归一化变化指数，值域 −100 至 +100；正为出现频率增加，负为下降。不是面积增长百分比。',bins:[[0,25,'−100 至 −75','#984129'],[26,60,'−74 至 −40','#c77d44'],[61,90,'−39 至 −10','#e5b988'],[91,110,'−9 至 +10','#efeee2'],[111,140,'+11 至 +40','#9bc5db'],[141,175,'+41 至 +75','#4b91be'],[176,200,'+76 至 +100','#23528e']]},
 compare:{title:'早期代表年 / 2024 年卷帘对比',year:'早期 / 2024',stats:'两时期水体面积对比',desc:'拖动滑块对比 JRC 转变类型推导的始末水体分布。早期是像元各自的首个代表年，不是统一年份。',bins:[[1,1,'季节水体','#81b9c8'],[2,2,'永久水体','#174f78']]}
};
const source={summary:'data/summary.json',monthly:'data/monthly-statistics.json',image:k=>'data/rasters/'+k+'.png',values:k=>'data/rasters/'+k+'-values.png',monthImage:m=>'data/monthly-web/'+m+'.png',monthValues:m=>'data/monthly-web/'+m+'-values.png'};
let summary=null, mode='monthly', layers=[], raster={}, point=null, marker=null, first=null,second=null;
const map=L.map('map',{minZoom:9,maxZoom:16,zoomSnap:.25,zoomDelta:.5,maxBounds:[[38.65,115.65],[39.07,116.22]],maxBoundsViscosity:.8});
map.attributionControl.setPrefix('Leaflet'); map.attributionControl.addAttribution('EC JRC / Google · GSW v1.5 (1984–2024)');
L.control.scale({imperial:false,position:'bottomleft',maxWidth:120}).addTo(map);
const home=()=>map.fitBounds(B,{padding:[7,7]});home();
const outline=L.rectangle(B,{color:'#9baea3',weight:1,fill:false,interactive:false,dashArray:'4 4'}).addTo(map);
const grid=L.layerGroup().addTo(map);
for(let i=0;i<=3;i++){let lon=115.8+i*.1;L.polyline([[38.73,lon],[38.99,lon]],{weight:.7,color:'#6d8580',opacity:.5,dashArray:'2 5',interactive:false}).addTo(grid);L.marker([38.986,lon],{interactive:false,icon:L.divIcon({className:'coord-marker',html:lon.toFixed(1)+'°E',iconSize:[45,16],iconAnchor:[22,0]})}).addTo(grid);}
for(let i=0;i<3;i++){let lat=38.75+i*.1;L.polyline([[lat,115.75],[lat,116.12]],{weight:.7,color:'#6d8580',opacity:.5,dashArray:'2 5',interactive:false}).addTo(grid);L.marker([lat,115.753],{interactive:false,icon:L.divIcon({className:'coord-marker',html:lat.toFixed(2)+'°N',iconSize:[49,16],iconAnchor:[0,8]})}).addTo(grid);}
function overlay(k){return L.imageOverlay(source.image(k),B,{interactive:false,opacity:1}).addTo(map);}
const area=(k,v)=>summary.layers[k].areas[String(v)]||0;
function sum(k,a,b){let v=0;for(let i=a;i<=b;i++)v+=area(k,i);return v;}
function showLayer(k){if(!summary||!monthMeta)return;if(k==='monthly'){renderMonthly();return;}stopPlay();mode=k;filterBin=null;$('monthlyControls').hidden=true;layers.forEach(l=>map.removeLayer(l));layers=[];first=second=null;if(k==='compare'){first=overlay('early');second=overlay('late');layers=[first,second];second.on('load pointermove',clip);requestAnimationFrame(clip);}else{layers=[overlay(k)];}
raiseOverlays();
document.querySelectorAll('.tabs button').forEach(b=>{b.classList.toggle('active',b.dataset.layer===k);b.setAttribute('aria-pressed',b.dataset.layer===k)});
$('mapTitle').textContent=rules[k].title;$('statPeriod').textContent=rules[k].year;$('statTitle').textContent=rules[k].stats;$('layerDesc').textContent=rules[k].desc;
setSwipe(k==='compare','早期代表年','2024');$('legend').innerHTML='<strong>图例</strong>'+rules[k].bins.map(b=>'<span><i style="background:'+b[3]+'"></i>'+b[2]+'</span>').join('')+'<span><i style="background:#ebece5"></i>未识别为水体</span><span><i style="background:#b7b9b6"></i>无数据 / 不可计算</span>';stats();updateOpacity();}
function clip(){if(!second)return;let img=second.getElement();if(!img)return;$('swipe-line').style.left=Number($('swipe').value)+'%';let mr=map.getContainer().getBoundingClientRect(),ir=img.getBoundingClientRect(),line=mr.left+mr.width*Number($('swipe').value)/100;let pct=Math.max(0,Math.min(100,(line-ir.left)/Math.max(1,ir.width)*100));img.style.clipPath='inset(0 0 0 '+pct+'%)';}
map.on('move zoom resize viewreset',clip);$('swipe').oninput=clip;
const swipeLine=$('swipe-line');let draggingSwipe=false;
function dragSwipe(e){const b=map.getContainer().getBoundingClientRect();$('swipe').value=Math.max(0,Math.min(100,(e.clientX-b.left)/b.width*100));clip();}
swipeLine.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();draggingSwipe=true;swipeLine.setPointerCapture(e.pointerId);dragSwipe(e);});
swipeLine.addEventListener('pointermove',e=>{if(draggingSwipe)dragSwipe(e);});
swipeLine.addEventListener('pointerup',e=>{draggingSwipe=false;});
swipeLine.addEventListener('pointercancel',()=>{draggingSwipe=false;});
function stats(){let data;if(mode==='compare'){data=[['早期 · 季节水体',area('early',1),'#81b9c8'],['早期 · 永久水体',area('early',2),'#174f78'],['2024 · 季节水体',area('late',1),'#81b9c8'],['2024 · 永久水体',area('late',2),'#174f78']];}else data=rules[mode].bins.map(b=>[b[2],sum(mode,b[0],b[1]),b[3]]);let mx=Math.max(1,...data.map(d=>d[1]));$('statsNote').textContent='整幅研究窗口 '+fmt(summary.regionArea)+' km²；框选区域的逐月统计见上方曲线。';$('bars').innerHTML=data.map(d=>'<div class="bar-row"><span>'+d[0]+'</span><span class="track"><i style="width:'+d[1]/mx*100+'%;background:'+d[2]+'"></i></span><span class="value">'+fmt(d[1])+' km²</span></div>').join('');}
async function loadValues(k){let im=new Image();im.src=source.values(k);await im.decode();let canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;let ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);raster[k]=ctx.getImageData(0,0,width,height).data;}
function get(k,i){return raster[k]?raster[k][4*i]:null;}
function query(latlng){if(!summary)return;let {lat,lng}=latlng;let row=Math.floor((38.99-lat)/.00025),col=Math.floor((lng-115.75)/.00025);if(row<0||row>=height||col<0||col>=width){$('pixelTag').textContent='研究窗口外';return;}
point=latlng;pixelIdx=row*width+col;let idx=row*width+col,o=get('occurrence',idx),s=get('seasonality',idx),t=get('transitions',idx),c=get('change',idx);let pct=o==null||o===255?'无数据':o+'%';let mo=s==null||s===255?'无数据':s+' 月';let change=c==null||c===255?'无数据':c===253?'非水体':c===254?'不可计算':(c>100?'+':'')+(c-100);
if(marker)map.removeLayer(marker);marker=L.circleMarker(latlng,{radius:7,color:'#203a3b',weight:2,fillColor:'#fff',fillOpacity:.15}).addTo(map);
$('pixelTag').textContent='已选像元';$('pixelTitle').textContent='遥感像元属性';$('coord').textContent=lng.toFixed(5)+'° E · '+lat.toFixed(5)+'° N';$('pxOcc').textContent=pct;$('pxSea').textContent=mo;$('pxTran').textContent=T[t]||'无数据';$('pxChange').textContent=change;$('pixelNote').textContent='原始栅格行 '+(row+1)+' / 列 '+(col+1)+'。水体分类反映遥感识别结果，不能直接解释水深、营养盐或污染浓度。';updatePixelMonth();}
map.on('click',e=>{if(drawing)drawClick(e.latlng);else query(e.latlng);});$('home').onclick=home;document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>showLayer(b.dataset.layer));$('compareBtn').onclick=()=>showLayer('compare');
async function init(){try{[summary,monthMeta]=await Promise.all([source.summary,source.monthly].map(u=>fetch(u).then(r=>{if(!r.ok)throw Error(u+' '+r.status);return r.json();})));await Promise.all(['occurrence','seasonality','transitions','change'].map(loadValues));regionSeries=monthMeta.months.map(r=>({...r}));$('baseMonth').innerHTML=monthMeta.months.map((r,i)=>'<option value="'+i+'">'+r.month+'</option>').join('');$('baseMonth').value=3;let early=area('early',1)+area('early',2),late=area('late',1)+area('late',2);$('finding').textContent='按转变图层推导，早期代表年识别水体约 '+fmt(early)+' km²，2024 年约 '+fmt(late)+' km²。两期的首末状态存在明显差异，但早期代表年并非同一时点，不能据此估计统一年份间的增长率。';renderMonthly();query(L.latLng(38.87,116.04));$('downloadCSV').disabled=false;}catch(e){$('pixelTitle').textContent='数据加载失败';console.error(e);}}


// 2022–2024 Monthly History: 0 = no observation, 1 = non-water, 2 = water.
let monthMeta=null,monthIndex=27,regionSeries=[],region=null,regionBox=null,drawing=false,corner=null,previewBox=null;
let pixelIdx=null,playTimer=null,roiRevision=0,analysisPending=false,monthArrays=new Map(),pendingMonths=new Map(),singleMonthToken=0,filterBin=null;
const PRESETS={north:[[38.90,115.86],[38.99,116.10]],central:[[38.82,115.87],[38.90,116.10]],south:[[38.73,115.87],[38.82,116.10]]};
const monthName=m=>m.slice(0,4)+' 年 '+Number(m.slice(5))+' 月';
const displayWater=r=>r&&r.water!=null?fmt(r.water):'无观测';
const pct=v=>Number(v).toFixed(1)+'%';
const whole=()=>({r0:0,r1:height,c0:0,c1:width,name:'完整研究区',area:monthMeta.totalArea});
const currentRegion=()=>region||whole();
function raiseOverlays(){outline.bringToFront();for(const l of grid.getLayers())if(l.bringToFront)l.bringToFront();if(regionBox)regionBox.bringToFront();if(marker)marker.bringToFront();}
function updateOpacity(){let value=+$('opacity').value/100;layers.forEach(l=>l.setOpacity(value));}
$('opacity').oninput=updateOpacity;
$('gridBtn').onclick=()=>{if(map.hasLayer(grid)){map.removeLayer(grid);$('gridBtn').setAttribute('aria-pressed','false');}else{grid.addTo(map);$('gridBtn').setAttribute('aria-pressed','true');raiseOverlays();}};
function setSwipe(visible,left,right){$('slider').hidden=!visible;$('swipe-labels').hidden=!visible;$('swipe-line').hidden=!visible;if(visible){$('swipeLeft').textContent=left;$('swipeRight').textContent=right;$('swipeTextLeft').textContent=left;$('swipeTextRight').textContent=right;}}
function overlayMonth(idx){return L.imageOverlay(source.monthImage(monthMeta.months[idx].month),B,{interactive:false,opacity:+$('opacity').value/100}).addTo(map);}
function renderMonthly(){
 if(!monthMeta)return;mode='monthly';filterBin=null;
 layers.forEach(l=>map.removeLayer(l));layers=[];first=second=null;
 const all=monthMeta.months[monthIndex],base=+$('baseMonth').value,compare=$('compareMonth').checked;
 if(compare){first=overlayMonth(base);second=overlayMonth(monthIndex);layers=[first,second];second.on('load',clip);requestAnimationFrame(clip);setSwipe(true,monthMeta.months[base].month,all.month);}
 else{layers=[overlayMonth(monthIndex)];setSwipe(false);}
 raiseOverlays();
 document.querySelectorAll('.tabs button').forEach(b=>{b.classList.toggle('active',b.dataset.layer==='monthly');b.setAttribute('aria-pressed',b.dataset.layer==='monthly');});
 $('monthlyControls').hidden=false;$('monthCompareControls').hidden=!compare;$('mapTitle').textContent=compare?monthMeta.months[base].month+' / '+all.month+' 双月水域对比':monthName(all.month)+' 水体分布';
 $('statPeriod').textContent=all.month;$('statTitle').textContent='当前月份观测分类面积';$('legend').innerHTML='<strong>图例</strong><span><i style="background:#186594"></i>识别为水体</span><span><i style="background:#ebece5"></i>有效观测 · 非水体</span><span><i style="background:#c2c5bf"></i>无有效观测</span>';
 $('layerDesc').textContent='逐月水体识别面积受有效影像覆盖范围影响；灰色表示未知状态，不能视为无水。';
 $('monthRange').value=monthIndex;$('dateLabel').textContent=monthName(all.month);
 refreshRegionUI();updatePixelMonth();updateOpacity();
 // Small lazy prefetch of the next map frame.
 if(monthIndex<35){let im=new Image();im.src=source.monthImage(monthMeta.months[monthIndex+1].month);}
}
function refreshRegionUI(){
 const r=regionSeries[monthIndex];if(!r)return;const reg=currentRegion(),pending=analysisPending;
 $('areaBadge').textContent=reg.name;$('heroLabel1').textContent='当月识别水域';$('heroLabel2').textContent='有效观测覆盖率';$('heroLabel3').textContent='分析区域面积';$('heroHint1').textContent='km² · '+monthMeta.months[monthIndex].month;$('heroHint2').textContent='有效像元面积占比';$('heroHint3').textContent='km² · WGS84 椭球';$('ever').textContent=pending?'计算中':displayWater(r);$('now').textContent=pending?'—':pct(r.coverage);$('permanent').textContent=fmt(reg.area);
 $('trendWater').textContent=pending?'计算中':r.water==null?'无观测':fmt(r.water)+' km²';$('trendCoverage').textContent=pending?'—':pct(r.coverage);
 $('areaStatus').textContent=pending?'正在读取 36 个月原始像元并统计框选区域…':reg.name+' · '+fmt(reg.area)+' km² · '+regionSeries.filter(d=>d.water!=null).length+' / 36 个月有有效观测';
 $('downloadCSV').disabled=pending;
 let notice=$('monthNotice');notice.classList.toggle('low',r.coverage<80);notice.textContent=pending?'区域统计计算中…':r.water==null?'此月分析区无有效观测，不计算水域面积。':r.coverage<80?'有效覆盖仅 '+pct(r.coverage)+'，识别面积偏低可能与缺测有关，不宜直接和高覆盖月份比较。':'有效观测覆盖 '+pct(r.coverage)+'；识别水域 '+fmt(r.water)+' km²。面积仅统计被识别为水体的有效像元。';
 if(!pending&&mode==='monthly'){
  $('statsNote').textContent=reg.name+'，按原始 WGS84 像元面积计算。';
  let items=[['水体',r.water??0,'#186594'],['非水体',Math.max(0,r.valid-(r.water??0)),'#b5cbb9'],['无有效观测',r.unknown,'#c2c5bf']];
  $('bars').innerHTML=items.map(d=>'<div class="bar-row"><span>'+d[0]+'</span><span class="track"><i style="width:'+d[1]/reg.area*100+'%;background:'+d[2]+'"></i></span><span class="value">'+(d[0]==='水体'&&r.water==null?'—':fmt(d[1])+' km²')+'</span></div>').join('');
  if($('compareMonth').checked){const q=regionSeries[+$('baseMonth').value];$('bars').innerHTML+='<p class="muted">左侧 '+q.month+'：'+(q.water==null?'无观测':fmt(q.water)+' km²')+'（覆盖 '+pct(q.coverage)+'）；右侧 '+r.month+'：'+(r.water==null?'无观测':fmt(r.water)+' km²')+'（覆盖 '+pct(r.coverage)+'）。</p>';}
 }else if(pending&&mode==='monthly'){$('bars').textContent='计算中…';}
 $('trendChart').classList.toggle('calculating',pending);
 if(!pending)drawTrend();
}
function setMonth(i){if(!monthMeta)return;monthIndex=Math.max(0,Math.min(monthMeta.months.length-1,Number(i)));if(mode!=='monthly')renderMonthly();else renderMonthly();}
$('monthRange').oninput=e=>setMonth(e.target.value);$('prev').onclick=()=>setMonth(monthIndex-1);$('next').onclick=()=>setMonth(monthIndex+1);
$('compareMonth').onchange=()=>renderMonthly();$('baseMonth').onchange=()=>renderMonthly();
function stopPlay(){if(playTimer){clearInterval(playTimer);playTimer=null;}$('play').textContent='▶ 播放';}
function startPlay(){stopPlay();if(monthIndex===35)setMonth(0);$('play').textContent='Ⅱ 暂停';playTimer=setInterval(()=>{if(monthIndex>=35){stopPlay();return;}setMonth(monthIndex+1);},+$('speed').value);}
$('play').onclick=()=>playTimer?stopPlay():startPlay();$('speed').onchange=()=>{if(playTimer)startPlay();};
function drawTrend(){
 if(!regionSeries.length)return;const W=380,H=180,L=37,R=23,T=13,Bt=27,pw=W-L-R,ph=H-T-Bt,dx=pw/35;
 const max=Math.max(.001,...regionSeries.map(r=>r.water??0)),top=Math.ceil(max/Math.pow(10,Math.floor(Math.log10(max))))*Math.pow(10,Math.floor(Math.log10(max))),x=i=>L+i*dx,y=v=>T+ph*(1-v/top),yc=v=>T+ph*(1-v/100);
 let grid='',coverage='',line='',points='',ticks='',started=false;
 for(let j=0;j<=3;j++){let v=top*j/3,yy=y(v);grid+='<line class="chart-guide" x1="'+L+'" y1="'+yy+'" x2="'+(W-R)+'" y2="'+yy+'"/><text class="chart-axis" x="'+(L-5)+'" y="'+(yy+3)+'" text-anchor="end">'+(top<0.1?v.toFixed(3):top<10?v.toFixed(1):Math.round(v))+'</text>';}
 regionSeries.forEach((r,i)=>{let xx=x(i);coverage+='<rect x="'+(xx-3)+'" y="'+yc(r.coverage)+'" width="6" height="'+(T+ph-yc(r.coverage))+'" fill="#a6bbac" opacity=".48"/>';
  if(r.water==null){started=false;}else{line+=(started?' L':' M')+xx.toFixed(2)+','+y(r.water).toFixed(2);started=true;points+='<circle cx="'+xx+'" cy="'+y(r.water)+'" r="'+(i===monthIndex?4.6:2.5)+'" fill="'+(r.coverage<80?'#bf8249':'#236f90')+'" stroke="white" stroke-width=".6"/>';}
  if(i%12===0||i===35)ticks+='<text class="chart-axis" x="'+xx+'" y="'+(H-7)+'" text-anchor="'+(i===0?'start':i===35?'end':'middle')+'">'+(i===35?'12月':r.month.slice(0,4))+'</text>';
 });
 let hit=regionSeries.map((r,i)=>'<rect tabindex="0" role="button" aria-label="'+r.month+' '+(r.water==null?'无观测':fmt(r.water)+'平方公里')+'" class="chart-point" data-index="'+i+'" x="'+(x(i)-dx/2)+'" y="'+T+'" width="'+dx+'" height="'+ph+'" fill="transparent"><title>'+r.month+' · '+(r.water==null?'无有效观测':fmt(r.water)+' km²')+' · 覆盖率 '+pct(r.coverage)+'</title></rect>').join('');
 $('trendChart').innerHTML='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="36个月水域识别面积与有效观测覆盖率"><text class="chart-axis" x="1" y="10">km²</text>'+grid+coverage+'<text class="chart-axis" x="'+(W-2)+'" y="'+(T+3)+'" text-anchor="end">100%</text><text class="chart-axis" x="'+(W-2)+'" y="'+(T+ph+3)+'" text-anchor="end">0%</text><line class="chart-selected" x1="'+x(monthIndex)+'" x2="'+x(monthIndex)+'" y1="'+T+'" y2="'+(T+ph)+'"/><path d="'+line+'" fill="none" stroke="#236f90" stroke-width="2" stroke-linejoin="round"/>'+points+ticks+hit+'</svg>';
 $('trendChart').querySelectorAll('.chart-point').forEach(el=>{const click=()=>{stopPlay();setMonth(+el.dataset.index);};el.onclick=click;el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();click();}};});
}
async function getMonthArray(i){
 if(monthArrays.has(i))return monthArrays.get(i);
 if(pendingMonths.has(i))return pendingMonths.get(i);
 const p=(async()=>{const im=new Image();im.src=source.monthValues(monthMeta.months[i].month);await im.decode();const c=document.createElement('canvas');c.width=width;c.height=height;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);const rgba=ctx.getImageData(0,0,width,height).data;const codes=new Uint8Array(width*height);for(let j=0;j<codes.length;j++)codes[j]=rgba[j*4];monthArrays.set(i,codes);return codes;})();
 pendingMonths.set(i,p);try{return await p;}finally{pendingMonths.delete(i);}
}
function updatePixelMonth(){
 if(pixelIdx==null||!monthMeta)return;
 const token=++singleMonthToken,idx=pixelIdx,i=monthIndex;
 $('pxMonth').textContent='读取中…';
 getMonthArray(i).then(a=>{if(token===singleMonthToken)$('pxMonth').textContent=monthMeta.months[i].month+' · '+(['无有效观测','非水体','水体'][a[idx]]??'未知');}).catch(()=>{if(token===singleMonthToken)$('pxMonth').textContent='读取失败';});
}
function stopDrawing(){drawing=false;corner=null;$('selectArea').classList.remove('active');$('selectArea').textContent='▧ 框选分析区';$('drawHint').hidden=true;map.getContainer().classList.remove('area-draw');if(previewBox){map.removeLayer(previewBox);previewBox=null;}}
function inside(ll){return ll.lat>=B[0][0]&&ll.lat<=B[1][0]&&ll.lng>=B[0][1]&&ll.lng<=B[1][1];}
$('selectArea').onclick=()=>{if(!monthMeta)return;if(drawing){stopDrawing();return;}drawing=true;corner=null;$('selectArea').classList.add('active');$('selectArea').textContent='取消框选';$('drawHint').hidden=false;$('drawHint').textContent='点击矩形范围的第一个角点，再点击对角点。';map.getContainer().classList.add('area-draw');stopPlay();};
function drawClick(ll){if(!inside(ll)){$('drawHint').textContent='请选择研究窗口内的点。';return;}if(!corner){corner=ll;$('drawHint').textContent='已选第一个角点，请点击对角点完成框选。';previewBox=L.rectangle([corner,corner],{color:'#236e70',weight:2,dashArray:'5 4',fillOpacity:.08,interactive:false}).addTo(map);return;}let a=corner;stopDrawing();setRegion([a,ll],'自定义框选');$('preset').value='custom';}
map.on('mousemove',e=>{if(drawing&&corner&&previewBox){let p=L.latLng(Math.max(B[0][0],Math.min(B[1][0],e.latlng.lat)),Math.max(B[0][1],Math.min(B[1][1],e.latlng.lng)));previewBox.setBounds([corner,p]);}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&drawing)stopDrawing();});
function setRegion(bounds,name){
 if(!monthMeta)return;stopPlay();stopDrawing();
 const bb=L.latLngBounds(bounds),north=Math.min(38.99,bb.getNorth()),south=Math.max(38.73,bb.getSouth()),west=Math.max(115.75,bb.getWest()),east=Math.min(116.12,bb.getEast());
 let r0=Math.max(0,Math.floor((38.99-north)/.00025+1e-8)),r1=Math.min(height,Math.ceil((38.99-south)/.00025-1e-8)),c0=Math.max(0,Math.floor((west-115.75)/.00025+1e-8)),c1=Math.min(width,Math.ceil((east-115.75)/.00025-1e-8));
 if(r1<=r0||c1<=c0){$('areaStatus').textContent='框选太小，请选择更大的区域。';return;}
 let total=0;for(let r=r0;r<r1;r++)total+=monthMeta.rowArea[r]*(c1-c0);region={r0,r1,c0,c1,name,area:total};
 const snapped=[[38.99-r1*.00025,115.75+c0*.00025],[38.99-r0*.00025,115.75+c1*.00025]];if(regionBox)map.removeLayer(regionBox);regionBox=L.rectangle(snapped,{color:'#dc8951',weight:2,fill:false,dashArray:'6 3',interactive:false,className:'area-rect'}).addTo(map);$('clearArea').disabled=false;$('zoomArea').disabled=false;regionBox.bringToFront();
 analyzeRegion();if(mode!=='monthly')renderMonthly();
}
function resetRegion(){if(!monthMeta)return;stopDrawing();roiRevision++;analysisPending=false;region=null;if(regionBox){map.removeLayer(regionBox);regionBox=null;}$('preset').value='all';$('clearArea').disabled=true;$('zoomArea').disabled=true;regionSeries=monthMeta.months.map(r=>({...r}));refreshRegionUI();}
$('clearArea').onclick=resetRegion;$('zoomArea').onclick=()=>{if(regionBox)map.fitBounds(regionBox.getBounds(),{padding:[18,18],maxZoom:13});};
$('preset').onchange=e=>{let v=e.target.value;if(v==='all')resetRegion();else if(v==='custom')$('selectArea').click();else setRegion(PRESETS[v],{north:'北部区域',central:'中部区域',south:'南部区域'}[v]);};
async function analyzeRegion(){
 const serial=++roiRevision,reg={...region};analysisPending=true;refreshRegionUI();
 try{let results=[];for(let i=0;i<36;i++){let a=await getMonthArray(i);if(serial!==roiRevision)return;let water=0,valid=0;
  for(let r=reg.r0;r<reg.r1;r++){let w=0,v=0;for(let c=reg.c0;c<reg.c1;c++){let k=a[r*width+c];if(k>0){v++;if(k===2)w++;}}let s=monthMeta.rowArea[r];water+=w*s;valid+=v*s;}
  results.push({month:monthMeta.months[i].month,water:valid>0?water:null,valid,unknown:Math.max(0,reg.area-valid),coverage:valid/reg.area*100});
  if(i%6===5){$('areaStatus').textContent='正在统计 '+(i+1)+' / 36 个月…';await new Promise(resolve=>setTimeout(resolve,0));}
 }if(serial!==roiRevision)return;regionSeries=results;analysisPending=false;refreshRegionUI();}
 catch(e){if(serial===roiRevision){analysisPending=false;$('areaStatus').textContent='区域统计失败，请重新框选。';$('downloadCSV').disabled=true;console.error(e);}}
}
$('downloadCSV').onclick=()=>{if(analysisPending||!regionSeries.length)return;const reg=currentRegion(),header='month,detected_water_km2,valid_observation_km2,unobserved_km2,coverage_percent,west,south,east,north';const coords=[115.75+reg.c0*.00025,38.99-reg.r1*.00025,115.75+reg.c1*.00025,38.99-reg.r0*.00025].map(v=>v.toFixed(5)).join(',');const rows=regionSeries.map(r=>[r.month,r.water==null?'':r.water.toFixed(6),r.valid.toFixed(6),r.unknown.toFixed(6),r.coverage.toFixed(4),coords].join(','));const blob=new Blob(['\ufeff'+[header,...rows].join('\r\n')],{type:'text/csv;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='baiyangdian-monthly-area.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
init();
