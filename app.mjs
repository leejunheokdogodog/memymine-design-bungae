import {faceChoices,facePreset,facePixels,mergeFacePreset} from './face-presets.mjs';
import {zones,parts,baseColors,geometry,rects,footShadow,drawSkin,hex,hexAlpha,withAlpha,stampColor,cameraPreset,faceRow,wrapYaw,wheelHex,wheelValues,lookupJavaSkin,editorFaceLayout,editorFaceCell,clothesParts,transplantClothes,generationBlocker,mergeRevision} from './skin.mjs';
const $=id=>document.getElementById(id);
const atlas=document.createElement('canvas');atlas.width=atlas.height=64;
const ac=atlas.getContext('2d',{willReadFrequently:true});
const cv=$('pixels'), pc=cv.getContext('2d'), tiles=$('model'), stage=$('stage');
const image=document.createElement('canvas');
const clothesImage=document.createElement('canvas');let donorPixels=null,hasClothesPhoto=false;
let currentColor='#342930',currentAlpha=255, tones=wheelValues(currentColor), savedColors=[];
let slim=false,p={...baseColors},tool='pen',photo=false,photoURL='',glasses=false,head=0,face=0,overlay=false,show=true,showOverlay2D=true;
let history=[],stroke=null,selected=[0,0],keyFocus=false,ry=-26,rx=-10,drag=null,nodes=[],paint3D=false,paintStroke=null,solo=-1,spread=false,zoom=1,showGrid=true;
let groundShadow;
let panMode=false, panX=0, panY=0;
const hiddenParts=new Set();
const opts=(sel,values)=>values.forEach((v,i)=>sel.add(new Option(v,i)));
opts($('part'),parts);opts($('face'),zones);
const msg=t=>{$('status').textContent=t;};
const box=()=>rects(geometry(slim)[head],overlay)[face];
const gesture=e=>e.isPrimary!==false&&e.button===0;
function syncUndo(){const empty=!history.length;$('undo').disabled=empty;$('undo-3d-mobile').disabled=$('undo-3d-desktop').disabled=empty}
function push(){history.push({pixels:ac.getImageData(0,0,64,64),slim,p:{...p},glasses});if(history.length>42)history.shift();syncUndo()}
function swatches(){
 const nodes=Object.values(p).map(c=>{
  const b=document.createElement('button');b.type='button';b.className='swatch';b.style.backgroundColor=c;b.setAttribute('aria-label','스킨 색상 '+c);b.addEventListener('click',()=>selectColor(c));return b;
 });$('swatches').replaceChildren(...nodes);
}
function selectRig(){document.querySelector('input[name=rig][value='+(slim?'slim':'classic')+']').checked=true}
function build3D(){
 groundShadow=document.createElement('div');groundShadow.className='ground-shadow';groundShadow.setAttribute('aria-hidden','true');
 tiles.replaceChildren(groundShadow);nodes=[];
 geometry(slim).forEach((g,i)=>{
  const [w,h,d,x,y]=g;
  [false,true].forEach(layer=>{
   const cube=document.createElement('div');cube.className='cube';cube.dataset.part=i;
   if(layer)cube.dataset.overlay='yes';
   tiles.append(cube);
   const pad=layer?(i===0?.92:.45):0,W=(w+pad)*7,H=(h+pad)*7,D=(d+pad)*7;
   const transforms=['translateZ('+D/2+'px)','rotateY(180deg) translateZ('+D/2+'px)','rotateY(-90deg) translateZ('+W/2+'px)','rotateY(90deg) translateZ('+W/2+'px)','rotateX(90deg) translateZ('+H/2+'px)','rotateX(-90deg) translateZ('+H/2+'px)'];
   rects(g,layer).forEach(([u,v,sw,sh],s)=>{
    const plane=document.createElement('div');plane.className='plane';plane.dataset.part=i;plane.dataset.face=s;plane.dataset.layer=layer?'overlay':'base';plane.style.setProperty('--cols',sw);plane.style.setProperty('--rows',sh);
    const [pw,ph]=s<2?[W,H]:s<4?[D,H]:[W,D];
    Object.assign(plane.style,{width:pw+'px',height:ph+'px',left:-pw/2+'px',top:-ph/2+'px',transform:transforms[s]});
    const c=document.createElement('canvas');c.width=sw;c.height=sh;if(s===5)c.className='flip-bottom';plane.append(c);cube.append(plane);nodes.push([c.getContext('2d'),u,v,sw,sh,layer,cube]);
   });
  });
 });
}
const modelOffsets=[[0,-8],[0,0],[-8,0],[8,0],[-5,10],[5,10]];
function updatePartButtons(){
 const bar=$('body-parts'), on=paint3D||hiddenParts.size>0;bar.hidden=!on;$('view-scene').classList.toggle('has-part-switch',on);
 for(const button of bar.querySelectorAll('[data-visible-part]')){const i=Number(button.dataset.visiblePart),shown=!hiddenParts.has(i);button.setAttribute('aria-pressed',String(shown));button.title=parts[i]+(shown?' 숨기기':' 표시하기');}
 $('show-all-parts').disabled=hiddenParts.size===0&&solo<0;
}
function placeParts(){
 const all=geometry(slim);
 const shadow=footShadow(all,spread?modelOffsets:null,solo,hiddenParts);
 groundShadow.hidden=!shadow;
 if(shadow)Object.assign(groundShadow.style,{width:shadow.width+'px',height:shadow.depth+'px',transform:'translate3d('+shadow.x+'px,'+shadow.y+'px,0) rotateX(90deg) translate(-50%, -50%)'});
 for(const c of tiles.querySelectorAll('.cube')){
  const i=Number(c.dataset.part),g=all[i],j=spread&&solo<0?modelOffsets[i]:[0,0];
  c.style.transform='translate3d('+(g[3]*7+j[0])+'px,'+(g[4]*7+j[1])+'px,0)';
  c.hidden=(solo>=0&&i!==solo)||(solo<0&&hiddenParts.has(i))||(!show&&c.dataset.overlay==='yes');
 }
}
function orbit(){
 const g=geometry(slim)[solo], [x,y]=g?[g[3]*7,g[4]*7]:[0,0];
 tiles.style.translate=panX+'px '+panY+'px';$('pan-reset').disabled=panX===0&&panY===0;
 tiles.style.transform='scale('+zoom+') rotateX('+rx+'deg) rotateY('+ry+'deg) translate3d('+(-x)+'px,'+(-y)+'px,0)';
 const angles=[['horizontal',wrapYaw(ry)],['vertical',Math.round(rx)]];
 for(const [axis,a] of angles){const label=a<0?'−'+(-a)+'°':a+'°';$('rotate-'+axis).value=String(a);$('rotate-'+axis).setAttribute('aria-valuetext',label);$('angle-'+axis).textContent=label;}
 $('zoom-value').textContent=Math.round(zoom*100)+'%';$('zoom-out').disabled=zoom<=.65;$('zoom-in').disabled=zoom>=2.75;
}
function draw3D(){
 placeParts();orbit();updatePartButtons();
 tiles.classList.toggle('grid-on',paint3D&&showGrid);
 for(const [ctx,u,v,w,h,layer] of nodes){ctx.canvas.parentElement.classList.toggle('editable',paint3D&&layer===overlay);ctx.clearRect(0,0,w,h);ctx.drawImage(atlas,u,v,w,h,0,0,w,h);}
}
const currentFaceLayout=()=>editorFaceLayout(geometry(slim)[head],head,face);
function drawEditor(){
 const {base,outer}=currentFaceLayout(), frame=overlay?outer:base;
 const {x,y,w,h,cols,rows,dx,dy}=frame;
 const checker=showOverlay2D?outer:base;
 pc.fillStyle='#f2f3ec';pc.fillRect(0,0,324,324);
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const x0=Math.round(checker.x+i*checker.dx),x1=Math.round(checker.x+(i+1)*checker.dx);
  const y0=Math.round(checker.y+j*checker.dy),y1=Math.round(checker.y+(j+1)*checker.dy);
  pc.fillStyle=(i+j)%2?'#e2e7dc':'#f8f9f5';pc.fillRect(x0,y0,x1-x0,y1-y0);
 }
 pc.imageSmoothingEnabled=false;
 const g=geometry(slim)[head];
 pc.drawImage(atlas,...rects(g,false)[face],base.x,base.y,base.w,base.h);
 if(showOverlay2D){
  pc.drawImage(atlas,...rects(g,true)[face],outer.x,outer.y,outer.w,outer.h);
  pc.save();pc.setLineDash([3,3]);pc.strokeStyle='#48795ba8';pc.lineWidth=1;
  const ghost=overlay?base:outer;
  pc.strokeRect(ghost.x,ghost.y,ghost.w,ghost.h);pc.restore();
 }
 pc.beginPath();pc.strokeStyle='#222a2865';pc.lineWidth=1;
 for(let i=0;i<=cols;i++){const p=Math.round(x+i*dx)+.5;pc.moveTo(p,y);pc.lineTo(p,y+h);}
 for(let j=0;j<=rows;j++){const p=Math.round(y+j*dy)+.5;pc.moveTo(x,p);pc.lineTo(x+w,p);}pc.stroke();
 if(keyFocus){pc.strokeStyle='#a22652';pc.lineWidth=2;pc.strokeRect(x+selected[0]*dx+1,y+selected[1]*dy+1,dx-2,dy-2);}
}
function drawAtlas(){const out=$('atlas-canvas').getContext('2d');out.clearRect(0,0,64,64);out.drawImage(atlas,0,0)}
function update(){drawEditor();draw3D();if($('atlas-dialog').open)drawAtlas()}
function resetArt(withUndo=true){if(withUndo)push();drawSkin(ac,slim,p,'short','hoodie',glasses);build3D();swatches();update()}
function restore(){const item=history.pop();if(!item)return;({slim,p,glasses}=item);selectRig();ac.putImageData(item.pixels,0,0);syncUndo();selected=[0,0];build3D();swatches();update();msg('마지막 편집을 되돌렸습니다.')}
function setTool(t){tool=t;document.querySelectorAll('[data-tool]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.tool===t)))}
function cell(e){
 const br=cv.getBoundingClientRect(),{base,outer}=currentFaceLayout();
 if(!br.width||!br.height)return null;
 return editorFaceCell(overlay?outer:base,(e.clientX-br.left)*324/br.width,(e.clientY-br.top)*324/br.height);
}
function stamp(x,y){
 const [u,v,w,h]=box(), c=currentColor;
 if(tool==='pick'){
  const [r,g,b,a]=ac.getImageData(u+x,v+y,1,1).data;if(a){selectColor(withAlpha('#'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join(''),a),false,true);setTool('pen');}return;
 }
 if(tool==='erase'){ac.clearRect(u+x,v+y,1,1);return;}
 if(tool==='pen'){stampColor(ac,u+x,v+y,c,currentAlpha);return;}
 const d=ac.getImageData(u,v,w,h).data, at=(x,y)=>(y*w+x)*4, n=at(x,y), q=[[x,y]], visited=new Set();
 while(q.length){const [a,b]=q.pop();if(a<0||a>=w||b<0||b>=h)continue;const k=at(a,b);if(visited.has(k))continue;visited.add(k);
 if(d[k]!==d[n]||d[k+1]!==d[n+1]||d[k+2]!==d[n+2]||d[k+3]!==d[n+3])continue;
 stampColor(ac,u+a,v+b,c,currentAlpha);q.push([a+1,b],[a-1,b],[a,b+1],[a,b-1]);}
}
function line(from,to){let [x,y]=from;const [a,b]=to,dx=Math.abs(a-x),dy=-Math.abs(b-y),sx=x<a?1:-1,sy=y<b?1:-1;let er=dx+dy;while(true){stamp(x,y);if(x===a&&y===b)break;const m=er*2;if(m>=dy){er+=dy;x+=sx;}if(m<=dx){er+=dx;y+=sy;}}}
cv.addEventListener('pointerdown',e=>{const c=cell(e);if(!c||!gesture(e))return;e.preventDefault();keyFocus=false;selected=c;if(tool!=='pick')push();const hold=tool==='pen'||tool==='erase';stamp(...c);if(hold){stroke={id:e.pointerId,last:c};cv.setPointerCapture(e.pointerId)};update();});
cv.addEventListener('pointermove',e=>{const c=cell(e);$('coords').textContent=c?'X '+(c[0]+1)+' · Y '+(c[1]+1):'';if(stroke?.id===e.pointerId&&c){line(stroke.last??c,c);stroke.last=c;update();}else if(stroke)stroke.last=null;});
for(const name of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(name,()=>stroke=null);
cv.addEventListener('pointerleave',()=>{$('coords').textContent=''});
cv.addEventListener('focus',()=>{keyFocus=true;drawEditor()});cv.addEventListener('blur',()=>{keyFocus=false;drawEditor()});
cv.addEventListener('keydown',e=>{
 const [,,w,h]=box();const moves={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
 if(moves[e.key]){e.preventDefault();selected=selected.map((v,i)=>Math.max(0,Math.min((i?h:w)-1,v+moves[e.key][i])));keyFocus=true;drawEditor();}
 if(e.key===' '||e.key==='Enter'){e.preventDefault();if(tool!=='pick')push();stamp(...selected);update()}
});
for(const [id,change] of [['part',v=>head=Number(v)],['face',v=>face=Number(v)]])$(id).addEventListener('change',e=>{change(e.target.value);selected=[0,0];update()});
function show2DLayer(value){
 showOverlay2D=value;$('show-layer-2d').checked=value;
 $('layer-view-hint').textContent=value?'겉면을 기본보다 크게 표시합니다.':'기본만 표시 중입니다.';
}
function setEditLayer(value){
 overlay=value==='overlay';$('layer').value=value;$('paint-layer').value=value;
 if(overlay){show2DLayer(true);show=true;$('show-layer').checked=true;}
 stroke=null;paintStroke=null;update();
}
$('layer').addEventListener('change',e=>setEditLayer(e.target.value));
$('show-layer-2d').addEventListener('change',e=>{
 show2DLayer(e.target.checked);
 if(!showOverlay2D&&overlay)setEditLayer('base');
 else drawEditor();
});
document.querySelectorAll('[data-tool]').forEach(b=>b.addEventListener('click',()=>setTool(b.dataset.tool)));
const shortcuts={b:'pen',e:'erase',i:'pick',g:'fill'};
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||document.querySelector('dialog[open]')||e.target.closest('input,textarea,select,[contenteditable]'))return;
 const shortcut=shortcuts[e.key.toLowerCase()];if(shortcut){e.preventDefault();setTool(shortcut);}
});
for(const id of ['undo','undo-3d-mobile','undo-3d-desktop'])$(id).addEventListener('click',restore);
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==='z'&&!e.target.matches('input,select,textarea')){e.preventDefault();restore()}});
$('show-layer').addEventListener('change',e=>{show=e.target.checked;draw3D()});
$('reset').addEventListener('click',()=>{$('camera-preset').value='free';rx=-10;ry=-26;zoom=solo<0?1:1.65;panX=panY=0;orbit()});
$('zoom-in').addEventListener('click',()=>{zoom=Math.min(2.75,Math.round((zoom+.25)*100)/100);orbit()});
$('zoom-out').addEventListener('click',()=>{zoom=Math.max(.65,Math.round((zoom-.25)*100)/100);orbit()});
$('camera-preset').addEventListener('change',e=>{const preset=cameraPreset[e.target.value];if(preset){[rx,ry]=preset;orbit();}});
function rotate(dir,by=23){$('camera-preset').value='free';if(dir==='left')ry-=by;if(dir==='right')ry+=by;if(dir==='up')rx=Math.max(-90,rx-by);if(dir==='down')rx=Math.min(90,rx+by);orbit();}
for(const axis of ['horizontal','vertical'])$('rotate-'+axis).addEventListener('input',e=>{if(axis==='horizontal')ry=Number(e.target.value);else rx=Number(e.target.value);$('camera-preset').value='free';orbit();});
$('solo-part').addEventListener('change',e=>{solo=e.target.value==='all'?-1:Number(e.target.value);zoom=solo<0?1:1.65;panX=panY=0;
 if(solo>=0){head=solo;$('part').value=String(head);selected=[0,0];}
 $('spread-parts').disabled=solo>=0;update();
});
function unisolate(){
 if(solo<0)return;
 solo=-1;$('solo-part').value='all';$('spread-parts').disabled=false;zoom=1;panX=panY=0;
}
for(const button of document.querySelectorAll('[data-visible-part]'))button.addEventListener('click',()=>{
 const i=Number(button.dataset.visiblePart);
 unisolate();
 if(hiddenParts.has(i))hiddenParts.delete(i);else hiddenParts.add(i);
 draw3D();
});
$('show-all-parts').addEventListener('click',()=>{hiddenParts.clear();unisolate();draw3D();});
$('spread-parts').addEventListener('change',e=>{spread=e.target.checked;draw3D()});
$('pixel-grid').addEventListener('change',e=>{showGrid=e.target.checked;draw3D()});
$('paint-layer').addEventListener('change',e=>setEditLayer(e.target.value));
function setPanMode(on){
 panMode=on;paintStroke=null;stage.classList.toggle('panning',on);$('pan-mode').setAttribute('aria-pressed',String(on));
 $('pan-hint').textContent=on?'상하좌우로 드래그':'누른 뒤 드래그';
 $('stage-hint').textContent=on?'드래그로 화면을 상하좌우로 옮기세요.':paint3D?'픽셀을 누르면 칠해져요.':'잡고 돌려보세요';
 stage.setAttribute('aria-label',on?'3D 화면 이동. 드래그하거나 방향키로 이동':'3D 미리보기. 방향키로 회전, Shift와 방향키로 이동');
}
function moveView(x,y){
 const limitX=Math.max(90,stage.clientWidth/2)+84*zoom,limitY=Math.max(90,stage.clientHeight/2)+112*zoom;
 panX=Math.round(Math.max(-limitX,Math.min(limitX,x)));panY=Math.round(Math.max(-limitY,Math.min(limitY,y)));orbit();
}
$('pan-mode').addEventListener('click',()=>setPanMode(!panMode));
$('pan-reset').addEventListener('click',()=>moveView(0,0));
function setMode(mode){
 const wasSolo=solo>=0;
 paint3D=mode;$('paint-panel').hidden=$('view-angle').hidden=!mode;
 if(!mode){solo=-1;$('solo-part').value='all';$('spread-parts').disabled=false;if(wasSolo){zoom=1;panX=panY=0;}}
 $('mobile-paint').hidden=$('color-3d-inline').hidden=!mode;$('view-scene').classList.toggle('has-inline-picker',mode);
 tiles.classList.toggle('is-painting',mode);stage.classList.toggle('editing',mode);
 $('orbit-mode').setAttribute('aria-pressed',String(!mode));$('paint-mode').setAttribute('aria-pressed',String(mode));
 setPanMode(false);draw3D();
}
$('orbit-mode').addEventListener('click',()=>setMode(false));$('paint-mode').addEventListener('click',()=>setMode(true));
function targetPixel(e){
 const plane=e.target.closest('.plane.editable');if(!plane)return null;
 const h=Number(plane.dataset.part),f=Number(plane.dataset.face),[,,w,z]=rects(geometry(slim)[h],overlay)[f];
 if(!plane.offsetWidth||!plane.offsetHeight)return null;
 const x=Math.max(0,Math.min(w-1,Math.floor(e.offsetX*w/parseFloat(plane.style.width))));
 const y=Math.max(0,Math.min(z-1,Math.floor(e.offsetY*z/parseFloat(plane.style.height))));
 return {h,f,c:[x,faceRow(f,y,z)]};
}
function onPlane(hit){head=hit.h;face=hit.f;$('part').value=String(head);$('face').value=String(face);selected=hit.c;}
stage.addEventListener('pointerdown',e=>{
 if(!gesture(e))return;
 if(panMode||e.shiftKey){
  e.preventDefault();paintStroke=null;drag={id:e.pointerId,x:e.clientX,y:e.clientY,pan:true,a:panX,b:panY};
  stage.classList.add('dragging-view');stage.setPointerCapture(e.pointerId);return;
 }
 if(paint3D){
  const hit=targetPixel(e);if(!hit)return;e.preventDefault();onPlane(hit);
  if(tool!=='pick')push();
  const hold=['pen','erase'].includes(tool);stamp(...hit.c);if(hold)paintStroke={id:e.pointerId,hit};update();return;
 }
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,pan:false,a:rx,b:ry};stage.setPointerCapture(e.pointerId);
});
stage.addEventListener('pointermove',e=>{
 if(drag?.id===e.pointerId){
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(drag.pan){moveView(drag.a+dx,drag.b+dy);return;}
  rx=Math.max(-80,Math.min(80,drag.a-dy*.55));ry=drag.b+dx*.55;$('camera-preset').value='free';orbit();return;
 }
 if(!paint3D||e.buttons!==1||paintStroke?.id!==e.pointerId)return;
 const hit=targetPixel(e);if(!hit)return;const prev=paintStroke.hit;onPlane(hit);
 if(prev.h===hit.h&&prev.f===hit.f)line(prev.c,hit.c);else stamp(...hit.c);paintStroke.hit=hit;update();
});
for(const n of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(n,e=>{
 if(drag?.id===e.pointerId){drag=null;stage.classList.remove('dragging-view');}
 if(paintStroke?.id===e.pointerId)paintStroke=null;
});
stage.addEventListener('keydown',e=>{
 const dirs={ArrowUp:['up',0,-20],ArrowDown:['down',0,20],ArrowLeft:['left',-20,0],ArrowRight:['right',20,0]}, d=dirs[e.key];
 if(e.key==='Escape'&&panMode){setPanMode(false);return;}
 if(!d)return;e.preventDefault();
 if(panMode||e.shiftKey)moveView(panX+d[1],panY+d[2]);else rotate(d[0],10);
});
document.querySelectorAll('input[name=rig]').forEach(b=>b.addEventListener('change',()=>{push();const old=geometry(slim);const pixels=ac.getImageData(0,0,64,64), snap=document.createElement('canvas');snap.width=snap.height=64;snap.getContext('2d').putImageData(pixels,0,0);slim=b.value==='slim';for(const i of [2,3])for(const layer of [false,true]){const a=rects(old[i],layer),d=rects(geometry(slim)[i],layer);for(const [x,y,w,h] of a)ac.clearRect(x,y,w,h);ac.imageSmoothingEnabled=false;d.forEach(([x,y,w,h],n)=>ac.drawImage(snap,...a[n],x,y,w,h))}selected=[0,0];build3D();update();}));
$('export').addEventListener('click',()=>{atlas.toBlob(blob=>{if(!blob){msg('PNG 파일을 만들지 못했습니다.');return;}const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='pixel-skin-'+(slim?'slim':'classic')+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);},'image/png')});
async function bitmap(f){if(!f||f.size>12*1024*1024)throw new Error('12MB 이하 파일을 선택해 주세요.');return createImageBitmap(f)}
let loadingPlayer=false;
function mirrorLimb(source,from,to){
 const a=rects(geometry()[from]), b=rects(geometry()[to]), swap=[0,1,3,2,4,5];
 b.forEach(([x,y,w,h],i)=>{
  ac.save();ac.translate(x+w,y);ac.scale(-1,1);ac.drawImage(source,...a[swap[i]],0,0,w,h);ac.restore();
 });
}
async function loadPlayer(event,nameId,statusId){
 event.preventDefault();
 if(loadingPlayer||generating)return;
 const name=$(nameId).value.trim(), status=$(statusId);
 if(!/^[A-Za-z0-9_]{3,16}$/.test(name)){status.textContent='자바 에디션 닉네임을 확인해 주세요.';return;}
 loadingPlayer=true;walletState();status.textContent='현재 스킨을 가져오고 있습니다…';
 try{
  const skin=await lookupJavaSkin(name,undefined,AbortSignal.timeout(9500));
  const b=await bitmap(skin.file);
  try{
   if(b.width!==64||![32,64].includes(b.height))throw Error('지원하지 않는 스킨 이미지예요.');
   push();
   slim=b.height===64&&skin.model==='slim';selectRig();
   ac.clearRect(0,0,64,64);ac.imageSmoothingEnabled=false;ac.drawImage(b,0,0);
   if(b.height===32){mirrorLimb(b,2,3);mirrorLimb(b,4,5);}
   selected=[0,0];build3D();swatches();update();
   status.textContent=skin.name+' 스킨을 열었어요.';
   $('clothes-base-name').textContent='원본 · '+skin.name;
   $('base-file-name').textContent='';
   if(nameId==='player-name')showMobileResult();
  }finally{b.close();}
 }catch(err){status.textContent=err.name==='TimeoutError'?'스킨 서버 응답이 늦어요. 잠시 후 다시 시도해 주세요.':err instanceof TypeError?'스킨 조회 서비스에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.':err.message||'스킨을 가져오지 못했어요.';}
 finally{loadingPlayer=false;walletState();}
}
$('player-form').addEventListener('submit',event=>loadPlayer(event,'player-name','player-status'));
$('clothes-player-form').addEventListener('submit',event=>loadPlayer(event,'clothes-player-name','clothes-player-status'));
$('import').addEventListener('change',async e=>{try{const b=await bitmap(e.target.files[0]);if(b.width!==64||b.height!==64){b.close();throw new Error('64 × 64 PNG만 열 수 있습니다.');}push();ac.clearRect(0,0,64,64);ac.drawImage(b,0,0);b.close();update();msg('PNG를 열었습니다. 원본과 같은 팔 모양을 선택하세요.');}catch(err){msg(err.message||'PNG를 읽지 못했습니다.')}finally{e.target.value=''}});
async function readClothesPNG(file){
 if(!file||file.type!=='image/png')throw Error('64 × 64 PNG를 선택해 주세요.');
 const b=await bitmap(file);
 if(b.width!==64||b.height!==64){b.close();throw Error('가로·세로 모두 64픽셀인 스킨 PNG만 사용할 수 있어요.');}
 return b;
}
let clothesMethod='photo';
function setClothesMethod(){
 clothesMethod=document.querySelector('[name=clothes-method]:checked').value;
 const photoMode=clothesMethod==='photo';
 $('clothes-png-panel').hidden=photoMode;$('clothes-photo-panel').hidden=!photoMode;
 $('clothes-copy').hidden=photoMode;$('clothes-ai').hidden=$('clothes-ai-note').hidden=!photoMode;
 clothesMessage('');walletState();
}
document.querySelectorAll('[name=clothes-method]').forEach(x=>x.addEventListener('change',setClothesMethod));
const clothesMessage=t=>{$('clothes-status').textContent=t;};
const clothesSelection=()=>Array.from(document.querySelectorAll('[name=clothes-part]:checked')).flatMap(x=>clothesParts[x.value]??[]);
$('clothes-base').addEventListener('change',async e=>{
 const input=e.currentTarget,file=input.files[0];if(!file||generating)return;
 try{const b=await readClothesPNG(file);try{if(generating)return;push();ac.clearRect(0,0,64,64);ac.drawImage(b,0,0);update();$('clothes-base-name').textContent='원본 · '+file.name;$('base-file-name').textContent=file.name;clothesMessage('원본을 열었습니다. 팔 모양은 위에서 선택할 수 있습니다.');}finally{b.close();}}
 catch(err){clothesMessage(err.message);}finally{input.value='';}
});
$('clothes-donor').addEventListener('change',async e=>{
 const file=e.currentTarget.files[0];donorPixels=null;$('donor-file-name').textContent='';walletState();if(!file)return;
 try{const b=await readClothesPNG(file);try{const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d');ctx.drawImage(b,0,0);donorPixels=ctx.getImageData(0,0,64,64).data;}finally{b.close();}
 $('donor-file-name').textContent=file.name;clothesMessage('참조 스킨을 열었습니다. 가져올 부위를 고르세요.');}
 catch(err){clothesMessage(err.message);}finally{walletState();}
});
$('clothes-copy').addEventListener('click',()=>{
 if(clothesMethod!=='png'||!donorPixels||generating||loadingPlayer)return;
 const {pixels,count}=transplantClothes(ac.getImageData(0,0,64,64).data,donorPixels,slim,$('clothes-donor-rig').value==='slim',clothesSelection());
 if(!count){clothesMessage('선택한 부분에 복사할 겉옷이 없습니다. 기본 레이어의 피부와 옷은 덮어쓰지 않습니다.');return;}
 push();ac.putImageData(new ImageData(pixels,64,64),0,0);show=true;$('show-layer').checked=true;show2DLayer(true);update();
 clothesMessage('겉옷을 바꿨습니다. 얼굴·머리와 기본 레이어는 그대로입니다.');
});
$('clothes-photo').addEventListener('change',async e=>{
 const file=e.currentTarget.files[0];clearClothesPhoto(false);if(!file)return;
 try{const b=await bitmap(file);try{if(b.width*b.height>40e6)throw Error('참고 사진 해상도를 낮춰 주세요.');const k=Math.min(1,720/Math.max(b.width,b.height));clothesImage.width=Math.max(1,Math.round(b.width*k));clothesImage.height=Math.max(1,Math.round(b.height*k));clothesImage.getContext('2d').drawImage(b,0,0,clothesImage.width,clothesImage.height);hasClothesPhoto=true;$('clothes-photo-name').textContent=file.name;$('clothes-photo-preview').src=clothesImage.toDataURL('image/jpeg',.75);$('clothes-photo-preview').hidden=$('clothes-photo-clear').hidden=false;}finally{b.close();}}
 catch(err){clothesMessage(err.message);}finally{walletState();}
});
function clearClothesPhoto(clearFile=true){
 hasClothesPhoto=false;if(clearFile)$('clothes-photo').value='';
 $('clothes-consent').checked=false;$('clothes-photo-name').textContent='';
 $('clothes-photo-preview').hidden=$('clothes-photo-clear').hidden=true;$('clothes-photo-preview').removeAttribute('src');
 walletState();
}
$('clothes-photo-clear').addEventListener('click',()=>clearClothesPhoto());
for(const id of ['clothes-prompt','clothes-consent'])$(id).addEventListener('input',walletState);
document.querySelectorAll('[name=clothes-part]').forEach(x=>x.addEventListener('change',walletState));
const offer=[{id:'small',credits:10},{id:'medium',credits:30},{id:'large',credits:100}];
let wallet={loaded:false,loadError:false,signedIn:false,ready:false,canGenerate:false,couponPilot:false,couponConfigured:false,balance:0,packs:offer,checkoutReady:false}, generating=false,couponBusy=false;
const progressLabels={character_draft:'캐릭터 초안을 만드는 중 · 사진은 정면·양옆·뒷면',minecraft_adapt:'캐릭터를 마인크래프트 픽셀 틀에 맞추는 중',concept:'정해진 픽셀 칸에 맞춰 캐릭터를 그리는 중',mapping:'그림의 앞뒤를 찾아 64×64 스킨에 옮기는 중',quality_check:'완성된 스킨을 요청과 대조하는 중',quality_repair:'빠진 특징을 반영해 다시 만드는 중',brief:'입력한 설명에서 캐릭터의 특징을 정리하고 있습니다.',accepted:'요청과 크레딧을 확인했습니다.',reference:'사진에서 눈·귀·입과 색을 확인하고 있습니다.',texture:'마인크래프트 픽셀을 만들고 있습니다.',validated:'스킨의 면과 픽셀을 확인했습니다.'};
const generationSteps={accepted:0,brief:0,reference:0,character_draft:1,concept:1,minecraft_adapt:2,mapping:2,texture:2,quality_check:3,quality_repair:3,validated:3};
function stageProgress(percent,label,stage){
 const box=$('gen-progress');box.hidden=false;box.dataset.state=percent===100?'done':'working';
 const step=generationSteps[stage]??(percent>=68?3:percent>=39?2:percent>=25?1:0);
 if(percent<100&&box.dataset.step!==String(step))box.dataset.stepSince=String(Date.now());
 box.dataset.step=String(step);
 $('genbar').value=percent;
 $('gen-percent').textContent=percent===100?'완료':['요청 준비 중','캐릭터를 만드는 중','스킨을 만드는 중','스킨을 확인하는 중'][step];
 box.querySelectorAll('li').forEach((e,i)=>{e.classList.toggle('done',i<step||percent===100);if(i===step&&percent<100)e.setAttribute('aria-current','step');else e.removeAttribute('aria-current');});
 if($('gen-detail').textContent!==label)$('gen-detail').textContent=label;
 if(percent===100)$('gen-wait').hidden=true;
}
function progressClock(){
 const start=Date.now(), display=$('gen-elapsed'), box=$('gen-progress'),wait=$('gen-wait');
 const tick=()=>{const seconds=Math.floor((Date.now()-start)/1000);display.textContent=seconds+'초 경과';
  wait.hidden=box.dataset.state!=='working'||seconds<22||Date.now()-Number(box.dataset.stepSince||start)<19000;};
 box.dataset.stepSince=String(start);
 tick();const id=setInterval(tick,1000);
 return ()=>{clearInterval(id);wait.hidden=true;return Math.floor((Date.now()-start)/1000);};
}
async function readReceipt(ticket){
 const r=await fetch('/api/generation-result'+(ticket?'?ticket='+encodeURIComponent(ticket):''),{cache:'no-store',signal:AbortSignal.timeout(12000)});
 if(r.status===404)return null;
 if(!r.ok)throw Error('최근 결과를 확인하지 못했습니다.');
 return r.json();
}
// Reconcile a lost reply with the server before showing failure. Never resend a
// paid POST automatically. A fresh browser/tab can recover the last result by account.
const ticketSlot='memymine.pending-ticket.v1';
function tabTicket(value){try{if(value===null)sessionStorage.removeItem(ticketSlot);else if(value)sessionStorage.setItem(ticketSlot,value);return sessionStorage.getItem(ticketSlot);}catch{return null;}}
async function generateWithProgress(body,onProgress){
 const ticket=crypto.randomUUID();tabTicket(ticket);
 try{const result=await sendGeneration({...body,ticket},onProgress);tabTicket(null);return result;}
 catch(e){
  if(e.terminal){tabTicket(null);throw e;}
  let receipt;try{receipt=await readReceipt(ticket);}catch{}
  if(receipt?.status==='complete'){tabTicket(null);return receipt.skin;}
  if(receipt?.status==='failed'){tabTicket(null);throw Error('요청이 완료되지 않았습니다. 잔여 횟수를 확인해 주세요.');}
  throw Object.assign(Error('연결이 끊겨 결과를 아직 확인하지 못했습니다. 다시 생성하기 전에 ‘최근 생성 결과 PNG 받기’를 확인해 주세요.'),{unconfirmed:true});
 }
}
$('recover-last').addEventListener('click',async()=>{
 const e=$('recover-status'),b=$('recover-last');b.disabled=true;
 try{
  const wanted=tabTicket();const r=await readReceipt(wanted);
  if(r?.status==='pending'){e.textContent='요청이 아직 진행 중입니다. 잠시 뒤 다시 확인해 주세요.';return;}
  if(wanted&&r?.status!=='complete'){tabTicket(null);e.textContent='해당 요청에서 보관된 결과가 없습니다. 다시 누르면 이 계정의 최근 완료 결과를 확인합니다.';return;}
  if(r?.status!=='complete'){e.textContent='최근 24시간 내 보관된 완료 결과가 없습니다.';return;}
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  canvas.getContext('2d').putImageData(new ImageData(toRevisionPixels(r.skin,r.rig),64,64),0,0);
  const blob=await new Promise(ok=>canvas.toBlob(ok,'image/png'));if(!blob)throw Error();
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='memymine-'+r.mode+'-'+r.rig+'.png';a.click();tabTicket(null);setTimeout(()=>URL.revokeObjectURL(url),15000);
  e.textContent=r.mode==='skin'?'PNG를 저장했습니다. 현재 편집 화면은 바뀌지 않았습니다.':'생성된 픽셀 원본입니다. 기존 스킨과 합치기 전의 PNG입니다.';
 }catch{e.textContent='최근 결과를 가져오지 못했습니다. 같은 계정인지 확인해 주세요.';}finally{b.disabled=false;}
});
async function sendGeneration(body,onProgress){
 const response=await fetch('/api/generate',{method:'POST',headers:{'content-type':'application/json',Accept:'application/x-ndjson'},body:JSON.stringify(body),signal:AbortSignal.timeout(220000)});
 if(!response.ok||!response.headers.get('content-type')?.includes('application/x-ndjson')){
  const j=await response.json().catch(()=>null);
  if(!response.ok||!j)throw Object.assign(Error(j?.message||'AI 서버 응답을 받지 못했습니다.'),{code:j?.error,terminal:response.status>=400&&response.status<500});
  return j;
 }
 const reader=response.body?.getReader(), d=new TextDecoder();
 if(!reader)throw Error('진행 상태를 받아오지 못했습니다.');
 let buffer='',result=null;
 const line=s=>{
   if(!s)return;
   const j=JSON.parse(s);
   if(j.type==='progress'&&Number.isInteger(j.percent))onProgress(j.percent,progressLabels[j.stage]||'처리 중입니다.',j.stage);
   if(j.type==='result')result=j.data;
   if(j.type==='error')throw Object.assign(Error(j.message||'AI 요청에 실패했습니다.'),{stage:j.stage,code:j.code,terminal:j.code!=='reservation_unconfirmed'});
 };
 try{
  while(true){
   const {value,done}=await reader.read();
   if(done){line(buffer+d.decode());break;}
   buffer+=d.decode(value,{stream:true});
   if(buffer.length>65536)throw Error('응답이 예상보다 깁니다.');
   let i;while((i=buffer.indexOf('\n'))>=0){line(buffer.slice(0,i));buffer=buffer.slice(i+1);}
  }
 }finally{reader.releaseLock();}
 if(!result)throw Error('서버 연결이 종료돼 결과를 받지 못했습니다. 크레딧 상태를 확인한 뒤 다시 시도해 주세요.');
 return result;
}
const designText=()=>$('design-prompt').value.trim();
const requestHints={
 input:'사진을 첨부하거나 원하는 스킨을 적어 주세요.',
 wallet:'로그인과 크레딧을 확인 중입니다. 잠시 뒤 다시 눌러 주세요.',
 unavailable:'지금은 AI 생성에 연결할 수 없습니다. 직접 편집과 PNG 저장은 이용할 수 있습니다.',
 login:'AI 요청을 보내려면 먼저 ChatGPT로 로그인해 주세요.',
 coupon:'테스트 쿠폰을 등록해야 AI 요청을 보낼 수 있습니다.',
 balance:'남은 AI 크레딧이 없습니다. 크레딧에서 잔여 횟수를 확인해 주세요.',
 consent:'아래의 사진·설명 전송 동의에 체크해 주세요.'
};
function skinBlocker(){
 return generationBlocker({hasInput:photo||!!designText(),wallet,consent:$('consent').checked});
}
function walletState(){
 const hasInput=photo||!!designText();
 $('balance').textContent=wallet.unlimited?'관리자 · 생성 횟수 제한 없음':wallet.signedIn?'AI '+wallet.balance+'회 남음':'첫 생성 무료';
 $('coupon-admin').hidden=!wallet.admin;
 $('ai-signin').hidden=!wallet.ready||wallet.signedIn;
 $('consent-label').hidden=!wallet.ready||!wallet.signedIn||!hasInput;
 $('review-share-label').hidden=$('consent-label').hidden;
 $('relay-test-label').hidden=!wallet.admin||$('consent-label').hidden;
 $('recover-last').hidden=!wallet.signedIn;
 $('recover-last').title='완료된 결과를 24시간 동안 다시 받을 수 있습니다. 새 생성 횟수는 사용하지 않습니다.';
 $('ai').disabled=generating||loadingPlayer;
 const blocker=skinBlocker();
 $('request-gate').textContent=wallet.loadError&&blocker==='wallet'?'연결 상태를 확인하지 못했습니다. 요청 보내기를 눌러 다시 확인해 주세요.':(requestHints[blocker]||(wallet.unlimited?'관리자 테스트에는 크레딧을 사용하지 않습니다.':'준비됐습니다. 요청을 보내면 AI 생성 1회가 사용됩니다.'));
 $('ai-note').textContent=!wallet.ready?'서버 AI와 결제는 연결 준비 중입니다. 직접 편집과 PNG 저장은 무료입니다.':wallet.unlimited?'관리자 테스트는 크레딧 차감 없이 이용할 수 있습니다.':wallet.signedIn?'직접 편집과 PNG 저장은 무료입니다. 성공한 AI 생성만 1크레딧을 씁니다.':'첫 AI 생성은 계정당 1회 무료입니다. AI에만 로그인이 필요합니다.';
 const hasClothesInput=hasClothesPhoto||!!$('clothes-prompt').value.trim(), hasClothesTarget=clothesSelection().length>0;
 $('clothes-copy').disabled=generating||!donorPixels||!hasClothesTarget;
 $('clothes-base').disabled=generating||loadingPlayer;
 $('clothes-player-load').disabled=$('player-load').disabled=generating||loadingPlayer;
 $('clothes-consent-label').hidden=clothesMethod!=='photo'||!wallet.ready||!wallet.signedIn;
 $('clothes-review-label').hidden=$('clothes-consent-label').hidden||!hasClothesInput;
 $('clothes-ai').disabled=generating||loadingPlayer||!wallet.canGenerate||!wallet.signedIn||!hasClothesInput||!hasClothesTarget||!$('clothes-consent').checked||(!wallet.unlimited&&wallet.balance<1);
 $('clothes-ai-note').textContent=!wallet.ready?'AI 연결 준비 중입니다. 스킨 PNG에서 겉옷을 가져오는 기능은 무료입니다.':!wallet.signedIn?'AI는 로그인 후 사용할 수 있어요.':wallet.unlimited?'관리자 테스트에는 크레딧을 사용하지 않습니다.':'성공한 AI 생성에만 1크레딧을 사용합니다.';
 $('coupon-form').hidden=!(wallet.ready&&(wallet.couponConfigured||wallet.couponPilot));
 $('coupon-code').disabled=$('coupon-submit').disabled=couponBusy||!wallet.signedIn||!wallet.couponConfigured;
 if(!wallet.couponConfigured)$('coupon-status').textContent='AI 테스트가 열리면 코드를 등록할 수 있습니다.';
 else if(!wallet.signedIn)$('coupon-status').textContent='로그인한 뒤 테스트 쿠폰을 등록하세요.';
 else if(!wallet.canGenerate&&!couponBusy)$('coupon-status').textContent='테스트 쿠폰을 등록하면 AI를 사용할 수 있습니다.';
 if(wallet.ready&&wallet.signedIn&&wallet.couponPilot&&!wallet.canGenerate)$('ai-note').textContent='초대 테스트 중입니다. 위의 쿠폰 입력칸에서 등록하세요.';
 const packs=(wallet.packs?.length?wallet.packs:offer).filter(x=>Number.isInteger(x.credits)&&x.credits>0);
 $('pack-list').replaceChildren(...packs.map(o=>{const d=document.createElement('div');d.className='pack';const t=document.createElement('strong');t.textContent=o.credits+'크레딧';const sub=document.createElement('small');sub.textContent='AI 생성 '+o.credits+'회';d.append(t,sub);return d}));
}
async function getWallet(){try{const response=await fetch('/api/wallet',{cache:'no-store'});if(!response.ok)throw Error('wallet');wallet={...wallet,...await response.json(),loaded:true,loadError:false};}catch{wallet.loadError=true;}walletState()}
$('coupon-form').addEventListener('submit',async e=>{
 e.preventDefault();const field=$('coupon-code');if(field.disabled||couponBusy)return;
 const code=field.value.trim().toUpperCase();if(!/^MM-[A-F0-9]{24}$/.test(code)){$('coupon-status').textContent='쿠폰 코드를 다시 확인해 주세요.';return;}
 couponBusy=true;walletState();
 try{
  const r=await fetch('/api/coupon',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code})});
  const j=await r.json();if(!r.ok)throw Error(j.message||'쿠폰을 등록하지 못했습니다.');
  field.value='';await getWallet();$('coupon-status').textContent=j.granted?'AI 크레딧 '+(j.credits??3)+'회가 추가됐습니다.':'이미 이 계정에 등록한 쿠폰입니다.';
 }catch(err){$('coupon-status').textContent=err.message;}
 finally{couponBusy=false;$('coupon-code').disabled=$('coupon-submit').disabled=!wallet.couponConfigured||!wallet.signedIn;}
});
$('consent').addEventListener('change',walletState);
$('design-prompt').addEventListener('input',walletState);
$('credit-packs').addEventListener('click',()=>{$('credit-dialog').showModal();loadTestPacks();});
$('credit-close').addEventListener('click',()=>$('credit-dialog').close());
const won=new Intl.NumberFormat('ko-KR',{style:'currency',currency:'KRW'});
let checkoutSdk,checkoutBusy=false,orderRequest=null;
const checkoutNote=t=>{$('checkout-note').textContent=t;};
async function checkoutPost(path,body){
 const resp=await fetch('/api/checkout/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
 const j=await resp.json();
 if(!resp.ok||j.test!==true)throw Error(j?.message||'테스트 결제에 연결하지 못했습니다.');
 return j;
}
async function loadTestPacks(){
 if(checkoutBusy)return;
 try{
  const r=await fetch('/api/checkout/config',{cache:'no-store'}),v=await r.json();
  if(!r.ok||v.checkoutReady!==true||v.testOnly!==true)return;
  const list=v.packs.filter(p=>/^(small|medium|large)$/.test(p.id)&&Number.isSafeInteger(p.amountKRW)&&p.amountKRW>=1000&&Number.isSafeInteger(p.credits));
  if(!list.length)return;
  $('test-checkout-packs').replaceChildren(...list.map(p=>{
   const b=document.createElement('button');b.className='pack';b.type='button';b.textContent=p.credits+'크레딧 · '+won.format(p.amountKRW);b.addEventListener('click',()=>prepareTestPayment(p.id));return b;
  }));
  $('test-checkout').hidden=false;checkoutNote('테스트 묶음을 고르세요. 실제 청구나 사용 가능한 크레딧 지급은 없습니다.');
 }catch{}
}
function loadToss(){
 if(typeof window.TossPayments==='function')return Promise.resolve(window.TossPayments);
 if(!checkoutSdk)checkoutSdk=new Promise((resolve,reject)=>{
  const s=document.createElement('script');s.src='https://js.tosspayments.com/v2/standard';s.async=true;
  s.onload=()=>typeof window.TossPayments==='function'?resolve(window.TossPayments):reject(Error('결제 화면을 열지 못했습니다.'));
  s.onerror=()=>reject(Error('결제 화면을 불러오지 못했습니다.'));document.head.append(s);
 }).catch(e=>{checkoutSdk=null;throw e;});
 return checkoutSdk;
}
async function prepareTestPayment(packId){
 if(checkoutBusy||orderRequest)return;checkoutBusy=true;checkoutNote('테스트 주문을 준비하고 있습니다.');
 try{
  const o=await checkoutPost('start',{packId});
  if(!/^test_(?:g)?ck[_a-zA-Z0-9]+$/.test(o.clientKey)||!Number.isSafeInteger(o.amount)||o.amount<1000)throw Error('테스트 주문 설정이 맞지 않습니다.');
  const safeReturn=(url,result)=>{const u=new URL(url,location.origin);if(u.origin!==location.origin||u.pathname!=='/'||u.searchParams.get('checkout')!==result)throw Error('안전하지 않은 결제 복귀 주소');return u.href;};
  const params={orderId:o.orderId,orderName:o.orderName,successUrl:safeReturn(o.successUrl,'success'),failUrl:safeReturn(o.failUrl,'fail')};
  const amount={currency:'KRW',value:o.amount};
  const toss=(await loadToss())(o.clientKey);
  if(/^test_gck/.test(o.clientKey)){
   const widgets=toss.widgets({customerKey:o.customerKey});
   await widgets.setAmount(amount);
   await Promise.all([widgets.renderPaymentMethods({selector:'#test-payment-method',variantKey:'DEFAULT'}),widgets.renderAgreement({selector:'#test-payment-agreement',variantKey:'AGREEMENT'})]);
   orderRequest=()=>widgets.requestPayment(params);
  }else {
   const payment=toss.payment({customerKey:o.customerKey});
   orderRequest=()=>payment.requestPayment({method:'CARD',amount,...params});
  }
  $('test-checkout-pay').hidden=false;checkoutNote('테스트 결제 준비 완료 · '+won.format(o.amount)+' (실제 청구 없음)');
 }catch(err){checkoutNote(err.message||'테스트 결제를 준비하지 못했습니다.');}
 finally{checkoutBusy=false;}
}
$('test-checkout-pay').addEventListener('click',async()=>{
 if(!orderRequest||checkoutBusy)return;
 checkoutBusy=true;$('test-checkout-pay').disabled=true;
 try{await orderRequest();}catch{checkoutNote('테스트 결제가 완료되지 않았습니다.');}
 finally{checkoutBusy=false;$('test-checkout-pay').disabled=false;}
});
async function handleTestCheckoutReturn(){
 const u=new URL(location.href), state=u.searchParams.get('checkout');if(!['success','fail'].includes(state))return;
 const data={orderId:u.searchParams.get('orderId'),paymentKey:u.searchParams.get('paymentKey'),amount:Number(u.searchParams.get('amount'))};
 for(const k of ['checkout','orderId','paymentKey','amount','code','message'])u.searchParams.delete(k);
 window.history.replaceState(null,'',u.pathname+u.search+u.hash);
 $('credit-dialog').showModal();await loadTestPacks();
 if(state!=='success'){checkoutNote('테스트 결제가 완료되지 않았습니다.');return;}
 try{const r=await checkoutPost('confirm',data);checkoutNote('테스트 승인 확인 · 테스트용 '+r.testCredits+'크레딧 (실제 사용 불가)');}
 catch(e){checkoutNote(e.message);}
}
$('atlas-open').addEventListener('click',()=>{drawAtlas();$('atlas-dialog').showModal()});
$('atlas-close').addEventListener('click',()=>$('atlas-dialog').close());
$('save-skin-3d').addEventListener('click',()=>$('export').click());
$('atlas-save').addEventListener('click',()=>$('export').click());
const colorStorageKey='memymine.saved-colors.v1';
const fullColor=()=>withAlpha(currentColor,currentAlpha);
function syncColor(){
 const value=fullColor(), transparency=100-Math.round(currentAlpha/255*100);
 for(const control of document.querySelectorAll('[data-transparency]')){
  control.value=String(transparency);
  const label=control.closest('.opacity-control');
  label.querySelector('output').value=transparency+'%';
  label.style.setProperty('--solid-color',currentColor);
 }

 for(const id of ['open-color-2d','open-color-3d','open-color-sidebar','color-sample'])$(id).style.setProperty('--selected-color',value);
 for(const id of ['hex','wheel-hex'])$(id).value=currentColor;
 const [h,s,v]=tones, rad=h*Math.PI/180;
 const wheel=$('color-wheel');wheel.style.setProperty('--wheel-dim',String(1-v/100));
 $('color-wheel-dot').style.left=(50+Math.sin(rad)*s*.46)+'%';
 $('color-wheel-dot').style.top=(50-Math.cos(rad)*s*.46)+'%';
 $('color-wheel-dot').style.backgroundColor=currentColor;
 for(const [axis,n,suffix] of [['hue',Math.round(h)%360,'°'],['sat',Math.round(s),'%'],['light',Math.round(v),'%']]){
  $('tone-'+axis).value=String(n);$('tone-'+axis+'-value').value=n+suffix;
 }
 for(const picker of document.querySelectorAll('[data-inline-picker]')){
  picker.style.setProperty('--selected-color',value);
  picker.style.setProperty('--pure-hue',wheelHex(h,100,100));
  picker.style.setProperty('--ring-x',50+Math.sin(rad)*45+'%');
  picker.style.setProperty('--ring-y',50-Math.cos(rad)*45+'%');
  picker.style.setProperty('--shade-x',s+'%');
  picker.style.setProperty('--shade-y',100-v+'%');
  picker.querySelector('[role=slider]').setAttribute('aria-valuenow',String(Math.round(h)%360));
  picker.querySelector('.inline-picker-meta output').value=value.toUpperCase();
 }
 $('remove-color').hidden=!savedColors.includes(fullColor());
 $('save-color').disabled=savedColors.includes(fullColor())||savedColors.length>=24;
 for(const count of document.querySelectorAll('[data-saved-count]'))count.value=savedColors.length+'/24';
 for(const add of document.querySelectorAll('[data-add-swatch]'))add.setAttribute('aria-disabled',String(savedColors.includes(fullColor())));
 for(const btn of document.querySelectorAll('[data-inline-remove]'))btn.hidden=!savedColors.includes(fullColor());
 for(const chip of document.querySelectorAll('[data-color]'))chip.setAttribute('aria-pressed',String(chip.dataset.color===value));
}
function selectColor(c,fromWheel=false,fromSaved=false){
 if(!hexAlpha(c))return;
 currentColor=c.slice(0,7).toLowerCase();
 if(c.length===9)currentAlpha=parseInt(c.slice(7),16);else if(fromSaved)currentAlpha=255;
 if(!fromWheel)tones=wheelValues(currentColor,tones[0]);syncColor();
}
for(const control of document.querySelectorAll('[data-transparency]'))control.addEventListener('input',e=>{currentAlpha=Math.round((100-Number(e.target.value))*255/100);syncColor();});
function renderSaved(){
 for(const id of ['saved-colors','saved-colors-quick','saved-colors-3d']){
  const panel=$(id);panel.replaceChildren();
  if(id==='saved-colors'&&!savedColors.length){const empty=document.createElement('span');empty.className='empty-colors';empty.textContent='저장한 색이 여기에 표시됩니다.';panel.append(empty);}
  for(const c of savedColors){
   const btn=document.createElement('button');btn.type='button';btn.className='saved-chip';btn.dataset.color=c;btn.style.setProperty('--selected-color',c);btn.title=c.toUpperCase();btn.setAttribute('aria-label','저장한 색 '+c.toUpperCase());btn.addEventListener('click',()=>selectColor(c,false,true));panel.append(btn);
  }
  if(panel.classList.contains('favorite-slots')){
   const slots=Math.min(24,Math.max(10,Math.ceil((savedColors.length+1)/5)*5));
   for(let i=savedColors.length;i<slots;i++){
    if(i!==savedColors.length){const empty=document.createElement('span');empty.className='favorite-empty';empty.setAttribute('aria-hidden','true');panel.append(empty);continue;}
    const add=document.createElement('button');add.type='button';add.className='favorite-add';add.dataset.addSwatch='';add.textContent='+';add.title='현재 색 저장';add.setAttribute('aria-label','현재 색을 팔레트에 저장');
    add.addEventListener('click',()=>{const color=fullColor();saveColor();if(savedColors.includes(color))panel.querySelector('[data-color="'+color+'"]')?.focus({preventScroll:true});});panel.append(add);
   }
  }
 }
 syncColor();
}
function paletteNotice(message){$('palette-status').textContent=message;$('color-message').textContent=message;}
function writeSaved(next,notice){
 try{localStorage.setItem(colorStorageKey,JSON.stringify(next));}
 catch{paletteNotice('이 브라우저에서는 다음 방문까지 색을 저장할 수 없습니다.');return;}
 savedColors=next;renderSaved();paletteNotice(notice);
}
try{const old=JSON.parse(localStorage.getItem(colorStorageKey)??'[]');if(Array.isArray(old))savedColors=[...new Set(old.filter(c=>typeof c==='string'&&hexAlpha(c)).map(c=>c.toLowerCase()))].slice(0,24);}catch{}
function saveColor(){
 if(savedColors.includes(fullColor()))return;
 if(savedColors.length>=24){paletteNotice('최대 24색까지 저장할 수 있어요. 먼저 색 하나를 삭제해 주세요.');return;}
 writeSaved([...savedColors,fullColor()],fullColor().toUpperCase()+' 색을 저장했습니다.');
}
for(const id of ['open-color-2d','open-color-3d','open-color-sidebar'])$(id).addEventListener('click',()=>{$('color-dialog').showModal();$('tone-hue').focus();});
$('close-color').addEventListener('click',()=>$('color-dialog').close());
$('save-color').addEventListener('click',saveColor);
for(const btn of document.querySelectorAll('[data-inline-remove]'))btn.addEventListener('click',()=>{
 const panel=btn.closest('.favorite-tray');writeSaved(savedColors.filter(c=>c!==fullColor()),'저장한 색을 삭제했습니다.');panel.querySelector('[data-add-swatch]')?.focus({preventScroll:true});
});
$('remove-color').addEventListener('click',()=>writeSaved(savedColors.filter(c=>c!==fullColor()),'저장한 색을 삭제했습니다.'));
for(const [i,axis] of ['hue','sat','light'].entries())$('tone-'+axis).addEventListener('input',e=>{tones[i]=Number(e.target.value);selectColor(wheelHex(...tones),true);});
for(const [id,delta] of [['tone-darker',-5],['tone-lighter',5]])$(id).addEventListener('click',()=>{tones[2]=Math.max(0,Math.min(100,tones[2]+delta));selectColor(wheelHex(...tones),true);});
let wheelPointer=null;
function readWheel(e){
 const b=$('color-wheel').getBoundingClientRect(), dx=e.clientX-b.left-b.width/2,dy=e.clientY-b.top-b.height/2;
 if(Math.hypot(dx,dy)>.2)tones[0]=(Math.atan2(dx,-dy)*180/Math.PI+360)%360;
 tones[1]=Math.min(100,Math.hypot(dx,dy)*200/b.width);
 if(tones[2]===0)tones[2]=100;
 selectColor(wheelHex(...tones),true);
}
$('color-wheel').addEventListener('pointerdown',e=>{if(!gesture(e))return;wheelPointer=e.pointerId;$('color-wheel').setPointerCapture(e.pointerId);readWheel(e);});
$('color-wheel').addEventListener('pointermove',e=>{if(e.pointerId===wheelPointer)readWheel(e);});
for(const evt of ['pointerup','pointercancel','lostpointercapture'])$('color-wheel').addEventListener(evt,()=>{wheelPointer=null;});
const percent=n=>Math.max(0,Math.min(100,n));
for(const picker of document.querySelectorAll('[data-inline-picker]')){
 const hue=picker.querySelector('.hue-track'), shade=picker.querySelector('.shade-square');
 function bindPointer(el,read){
  let id=null;
  const sample=e=>{const b=el.getBoundingClientRect();if(b.width&&b.height){read((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height);selectColor(wheelHex(...tones),true);}};
  el.addEventListener('pointerdown',e=>{if(!gesture(e))return;id=e.pointerId;el.setPointerCapture(id);sample(e);});
  el.addEventListener('pointermove',e=>{if(e.pointerId===id)sample(e);});
  for(const evt of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(evt,()=>id=null);
 }
 bindPointer(hue,(x,y)=>{if(Math.hypot(x-.5,y-.5)>=.18){tones[0]=(Math.atan2(x-.5,.5-y)*180/Math.PI+360)%360;if(!tones[1]||!tones[2]){tones[1]=100;tones[2]=100;}}});
 bindPointer(shade,(x,y)=>{tones[1]=percent(x*100);tones[2]=percent((1-y)*100);});
 hue.addEventListener('keydown',e=>{
  const step={ArrowLeft:-1,ArrowRight:1,ArrowDown:-1,ArrowUp:1}[e.key];
  if(!step&&!['Home','End'].includes(e.key))return;e.preventDefault();
  tones[0]=step?(tones[0]+step*(e.shiftKey?10:1)+360)%360:e.key==='Home'?0:359;
  if(!tones[1]||!tones[2]){tones[1]=100;tones[2]=100;}
  selectColor(wheelHex(...tones),true);
 });
 shade.addEventListener('keydown',e=>{
  const dir={ArrowLeft:[1,-1],ArrowRight:[1,1],ArrowDown:[2,-1],ArrowUp:[2,1]}[e.key];if(!dir)return;e.preventDefault();
  tones[dir[0]]=percent(tones[dir[0]]+dir[1]*(e.shiftKey?10:1));selectColor(wheelHex(...tones),true);
 });
}
function hsl(h,s,l){const a=(s/100)*Math.min(l/100,1-l/100),f=n=>{const k=(n+h/30)%12;return Math.round(255*(l/100-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0')};return '#'+f(0)+f(8)+f(4)}
function initPalette(){
 const colors=[];for(let n=0;n<12;n++){const v=Math.round(255*(1-n/11)).toString(16).padStart(2,'0');colors.push('#'+v.repeat(3));}
 for(const l of [91,80,66,52,42,32,22,12])for(let h=0;h<360;h+=30)colors.push(hsl(h,l===12?65:88,l));
 for(const c of colors){const b=document.createElement('button');b.className='color-chip';b.type='button';b.dataset.color=c;b.style.backgroundColor=c;b.setAttribute('aria-label','팔레트 색상 '+c);b.title=c;b.addEventListener('click',()=>selectColor(c));$('color-grid').append(b);}
 selectColor(currentColor);
}
for(const id of ['hex','wheel-hex']){
 $(id).addEventListener('change',e=>{const v=e.target.value.trim(),c=v.startsWith('#')?v:'#'+v;if(hex(c))selectColor(c);else e.target.value=currentColor;});
 $(id).addEventListener('keydown',e=>{if(e.key==='Enter')e.currentTarget.blur();});
}
$('photo').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{const b=await bitmap(f);if(b.width*b.height>40e6){b.close();throw new Error('사진 해상도를 낮춘 뒤 다시 열어 주세요.');}const k=Math.min(1,720/Math.max(b.width,b.height));image.width=Math.max(1,Math.round(b.width*k));image.height=Math.max(1,Math.round(b.height*k));image.getContext('2d').drawImage(b,0,0,image.width,image.height);b.close();if(photoURL)URL.revokeObjectURL(photoURL);photoURL=URL.createObjectURL(f);$('photo-preview').src=photoURL;$('attached-photo').hidden=false;$('filename').textContent=f.name;photo=true;$('consent').checked=false;msg('정면에서 머리와 상의가 잘 보이는 사진이 가장 좋습니다.');walletState();}catch(err){msg(err.message||'사진을 열 수 없습니다.')}finally{e.target.value=''}});
$('photo-remove').addEventListener('click',()=>{
 if(photoURL){URL.revokeObjectURL(photoURL);photoURL='';}
 photo=false;image.width=image.height=0;$('photo-preview').removeAttribute('src');$('attached-photo').hidden=true;$('filename').textContent='';
 $('photo').value='';$('consent').checked=false;walletState();
});
function showMobileResult(){if(matchMedia('(max-width: 650px)').matches)$('preview-title').scrollIntoView({block:'start'});}
function applyGenerated(payload,clothes=null){
 const group=geometry(slim), pal=payload.palette;
 if(!Array.isArray(pal)||!pal.length||!pal.every(hex)||!Array.isArray(payload.faces)||payload.faces.length!==6)throw new Error('스킨 데이터 형식이 맞지 않습니다.');
 for(const [i,g] of group.entries()){
  const sub=payload.faces[i];if(!Array.isArray(sub)||sub.length!==6)throw new Error('스킨의 면 수가 맞지 않습니다.');
  rects(g).forEach(([,,w,h],f)=>{const faceData=sub[f];if(!Array.isArray(faceData)||faceData.length!==w*h||faceData.some(n=>!Number.isInteger(n)||n<0||n>=pal.length))throw new Error('스킨 픽셀 길이가 맞지 않습니다.');});
 }
 push();const before=ac.getImageData(0,0,64,64).data;
 if(!clothes)ac.clearRect(0,0,64,64);
 for(const [i,g] of group.entries()){
  if(clothes&&!clothes.includes(i))continue;
  const faces=rects(g,!!clothes);
  const hasMask=clothes&&faces.some(([x,y,w,h])=>Array.from({length:h},(_,dy)=>Array.from({length:w},(_,dx)=>before[((y+dy)*64+x+dx)*4+3]).some(Boolean)).some(Boolean));
  faces.forEach(([x,y,w,h],f)=>{for(let j=0;j<w*h;j++){
   const xx=x+j%w,yy=y+Math.floor(j/w);
   if(hasMask&&!before[(yy*64+xx)*4+3])continue;
   ac.fillStyle=pal[payload.faces[i][f][j]];ac.fillRect(xx,yy,1,1);
  }});
 }
 if(!clothes&&Array.isArray(payload.outer)){
  for(const [i,g] of group.entries())rects(g,true).forEach(([x,y,w,h],f)=>{
   const layer=payload.outer[i]?.[f];if(!Array.isArray(layer)||layer.length!==w*h)return;
   for(let j=0;j<layer.length;j++){const n=layer[j];if(!Number.isInteger(n)||n<0||n>=pal.length)continue;ac.fillStyle=pal[n];ac.fillRect(x+j%w,y+(j/w|0),1,1);}
  });
 }
 show=true;$('show-layer').checked=true;show2DLayer(true);
 const after=ac.getImageData(0,0,64,64).data;let changed=0;for(let i=0;i<after.length;i+=4)if(after[i]!==before[i]||after[i+1]!==before[i+1]||after[i+2]!==before[i+2]||after[i+3]!==before[i+3])changed++;
 if(!clothes)Object.keys(p).forEach((k,i)=>{if(pal[i])p[k]=pal[i]});swatches();update();return changed;
}
$('ai').addEventListener('click',async()=>{
 const prompt=designText();
 if(generating||loadingPlayer)return;
 const why=skinBlocker();
 if(why){
  walletState();
  if(why==='input')$('design-prompt').focus();
  if(why==='login')$('ai-signin').focus();
  if(why==='consent')$('consent').focus();
  if(why==='coupon')$('coupon-code').focus();
  if(why==='balance')$('credit-packs').click();
  if(why==='wallet')await getWallet();
  return;
 }

 generating=true;$('player-load').disabled=true;$('design').disabled=$('photo').disabled=true;for(const r of document.querySelectorAll('[name=rig]'))r.disabled=true;walletState();stageProgress(5,'사진과 입력을 준비하고 있습니다.');
 const stopClock=progressClock();let finalStatus='failed', failureTitle='생성 실패';
 try{
  const image64=photo?image.toDataURL('image/jpeg',.84):undefined;
  const result=await generateWithProgress({image:image64,rig:slim?'slim':'classic',consent:true,review:$('review-share').checked,relayTest:!!wallet.admin&&$('relay-test').checked,prompt,subject:$('subject').value,hair:$('ai-hair').value,gender:$('gender').value},stageProgress);
  const changed=applyGenerated(result);
  if(solo>=0||hiddenParts.size)unisolate();
  finalStatus=result.draft===true?'draft':'done';
  $('preview-draft').hidden=result.draft!==true;
  stageProgress(100,result.draft===true?draftGenerationCopy(result.draftReason):'완료 · 바뀐 픽셀 '+changed.toLocaleString()+'개');
  $('revise-launch').hidden=false;
  if(Number.isFinite(result.balance))wallet.balance=result.balance;
  if(result.relayStored===true)msg('내 테스트 이미지를 알프레도가 볼 수 있게 저장했어요.');
  if(result.relayStored===false)msg('스킨은 만들었지만 테스트 이미지 공유는 저장하지 못했어요.');
  showMobileResult();
 }catch(err){
  if(err.unconfirmed)finalStatus='unknown';
  failureTitle=({
   image_request_blocked:'이미지 요청 거절',
   photo_concept:'사진에서 캐릭터 만들기 실패',
   concept_unavailable:'캐릭터 그림 생성 실패',
   concept_mapping:'스킨 픽셀 변환 실패',
   quality_mismatch:'요청한 특징이 반영되지 않음',
   flat_skin:'얼굴·무늬 표현 부족',
  })[err.code]||'생성 실패';
  stageProgress(Number($('genbar').value)||0,err.name==='TimeoutError'?'서버 응답 시간이 초과됐습니다. 크레딧 상태를 확인한 뒤 다시 시도해 주세요.':err.message||'AI 생성에 실패했습니다.');}
 finally{const seconds=stopClock();const box=$('gen-progress');box.dataset.state=finalStatus;
  $('gen-percent').textContent=finalStatus==='draft'?'초안 생성됨':finalStatus==='done'?'생성 완료':finalStatus==='unknown'?'결과 확인 필요':failureTitle;
  $('gen-elapsed').textContent=seconds+'초 소요';
  if(finalStatus==='failed')box.querySelectorAll('[aria-current]').forEach(e=>e.removeAttribute('aria-current'));
  generating=false;$('player-load').disabled=false;$('design').disabled=$('photo').disabled=false;for(const r of document.querySelectorAll('[name=rig]'))r.disabled=false;getWallet();}
});
$('clothes-ai').addEventListener('click',async()=>{
 if(clothesMethod!=='photo'||$('clothes-ai').disabled||generating)return;
 const prompt=$('clothes-prompt').value.trim(),clothes=clothesSelection(),rig=slim?'slim':'classic';
 const image=hasClothesPhoto?clothesImage.toDataURL('image/jpeg',.82):undefined;
 generating=true;$('player-load').disabled=true;for(const r of document.querySelectorAll('[name=rig]'))r.disabled=true;walletState();
 clothesMessage('참고 자료를 보고 겉옷을 만들고 있습니다…');
 try{
  const result=await generateWithProgress({image,rig,consent:true,review:$('clothes-review').checked,prompt,mode:'outfit'},(p,hint)=>clothesMessage(p+'% · '+hint));
  applyGenerated(result,clothes);
  clothesMessage('겉옷만 바꿨습니다. 원본의 얼굴·머리와 기본 레이어는 그대로입니다.');
 }catch(err){clothesMessage(err.message);}
 finally{generating=false;$('player-load').disabled=false;for(const r of document.querySelectorAll('[name=rig]'))r.disabled=false;getWallet();}
});
const revisions=$('revise-dialog'), revisionChecks=()=>[...document.querySelectorAll('[name=revise-part]')];
function revisePlate(rig,source=atlas){
 const view=document.createElement('canvas');view.width=view.height=512;
 const ctx=view.getContext('2d');ctx.fillStyle='#ecefe9';ctx.fillRect(0,0,512,512);ctx.imageSmoothingEnabled=false;
 const positions=[[4,0],[4,8],[rig==='slim'?1:0,8],[12,8],[4,20],[8,20]], ratio=11;
 for(let f=0;f<2;f++)geometry(rig==='slim').forEach((g,i)=>{
  const [x,y]=positions[i],[w,h]=g, left=f?16-x-w:x;
  for(const layer of [false,true]){
   const [u,v,sw,sh]=rects(g,layer)[f];
   ctx.drawImage(source,u,v,sw,sh,40+248*f+left*ratio,72+y*ratio,w*ratio,h*ratio);
  }
 });
 return view.toDataURL('image/jpeg',.88);
}
function toRevisionPixels(payload,rig){
 const temp=document.createElement('canvas');temp.width=temp.height=64;
 const g=temp.getContext('2d'), pal=payload.palette;
 if(!Array.isArray(pal)||!pal.every(hex)||!Array.isArray(payload.faces))throw Error('스킨 형식을 확인할 수 없습니다.');
 for(const [i,part] of geometry(rig==='slim').entries())for(const layer of [false,true]){
  rects(part,layer).forEach(([x,y,w,h],f)=>{
   const data=(layer?payload.outer:payload.faces)?.[i]?.[f];
   if(layer&&!data)return;
   if(!Array.isArray(data)||data.length!==w*h)throw Error('수정 결과의 픽셀 수가 맞지 않습니다.');
   data.forEach((n,k)=>{
    if(layer&&n===-1)return;
    if(!Number.isInteger(n)||n<0||n>=pal.length)throw Error('수정 결과의 색상에 문제가 있습니다.');
    g.fillStyle=pal[n];g.fillRect(x+k%w,y+(k/w|0),1,1);
   });
  });
 }
 return g.getImageData(0,0,64,64).data;
}
let pendingRevision=null;
function syncRevisionControls(){
 const list=revisionChecks();
 $('revise-send').disabled=generating||!list.some(box=>box.checked)||!!pendingRevision;
 $('revise-all').textContent=list.every(box=>box.checked)?'전체 해제':'전체 선택';
}
function clearRevisionDraft(){
 pendingRevision=null;$('revise-draft').hidden=true;
 for(const id of ['revise-draft-image','revise-original-image'])$(id).removeAttribute('src');
 syncRevisionControls();
}
function applyRevision(pixels,selected){
 push();
 ac.putImageData(new ImageData(pixels,64,64),0,0);
 show=true;$('show-layer').checked=true;show2DLayer(true);update();
 clearRevisionDraft();revisions.close();msg(selected.length===6?'스킨을 수정했습니다.':'선택한 부위를 수정했습니다. 나머지는 그대로입니다.');showMobileResult();
}
$('revise-apply-draft').onclick=()=>{if(pendingRevision&&!generating){const {pixels,selected}=pendingRevision;applyRevision(pixels,selected);}};
$('revise-discard').onclick=()=>{clearRevisionDraft();$('revise-status').textContent='현재 스킨을 그대로 유지했습니다.';$('revise-send').focus();};
revisions.addEventListener('close',clearRevisionDraft);
$('revise-parts').addEventListener('change',syncRevisionControls);
$('revise-launch').onclick=()=>{
 $('revise-form').reset();$('revise-progress').hidden=true;$('revise-status').textContent='';
 clearRevisionDraft();revisions.showModal();
};
$('revise-close').onclick=()=>revisions.close();
$('revise-all').onclick=()=>{const list=revisionChecks(), next=!list.every(b=>b.checked);for(const b of list)b.checked=next;syncRevisionControls();};
$('revise-form').addEventListener('submit',async e=>{
 e.preventDefault();if(generating||pendingRevision)return;
 const prompt=$('revise-prompt').value.trim(),selected=revisionChecks().filter(b=>b.checked).map(b=>Number(b.value)),m=$('revise-status'),bar=$('revise-progress');
 if(!selected.length){m.textContent='고칠 부위를 골라 주세요.';revisionChecks()[0]?.focus();return;}
 if(!prompt){m.textContent='바꾸고 싶은 내용을 적어 주세요.';return;}
 if(!wallet.canGenerate||(!wallet.unlimited&&wallet.balance<1)){m.textContent='로그인과 남은 크레딧을 먼저 확인해 주세요.';return;}
 const rig=slim?'slim':'classic',original=ac.getImageData(0,0,64,64).data,originalPreview=revisePlate(rig);
 clearRevisionDraft();generating=true;$('revise-send').disabled=true;$('revise-close').disabled=true;walletState();
 bar.hidden=false;bar.value=5;m.textContent='5% · 현재 스킨을 준비하고 있습니다.';
 try{
  const data=await generateWithProgress({mode:'revise',image:originalPreview,rig,selected,consent:true,review:$('revise-review').checked,prompt},(p,hint)=>{bar.value=p;m.textContent=p+'% · '+hint;});
  const merged=mergeRevision(original,toRevisionPixels(data,rig),rig==='slim',selected);
  if(Number.isFinite(data.balance))wallet.balance=data.balance;
  bar.value=100;
  let changed=0;
  for(let i=0;i<merged.length;i+=4)if([0,1,2,3].some(c=>merged[i+c]!==original[i+c]))changed++;
  if(!changed){m.textContent=data.draft?'선택한 부위에서 달라진 픽셀이 없습니다. 크레딧은 차감되지 않았습니다.':'선택한 부위에서 달라진 픽셀이 없습니다.';return;}
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  canvas.getContext('2d').putImageData(new ImageData(merged,64,64),0,0);
  pendingRevision={pixels:merged,selected};
  $('revise-original-image').src=originalPreview;$('revise-draft-image').src=revisePlate(rig,canvas);
  $('revise-count').textContent='선택한 부위에서 '+changed.toLocaleString()+'픽셀이 바뀝니다.';
  $('revise-draft').hidden=false;
  m.textContent=data.draft?'자동 검수를 통과하지 못한 초안입니다. 크레딧은 차감되지 않았습니다.':'결과를 보고 적용하세요. 아직 현재 스킨은 그대로입니다.';
  $('revise-apply-draft').focus();
 }catch(err){m.textContent=err.message;}
 finally{generating=false;$('revise-close').disabled=false;syncRevisionControls();getWallet();}
});
revisions.addEventListener('cancel',e=>{if(generating)e.preventDefault();});
initPalette();renderSaved();resetArt(false);setMode(true);getWallet();handleTestCheckoutReturn();

const welcome=$('welcome');
const welcomeKey='memymine-welcome-v1';
welcome.addEventListener('close',()=>{try{localStorage.setItem(welcomeKey,'seen');}catch{}});
$('welcome-ai').addEventListener('click',()=>welcome.close('ai'));
try{if(!location.hash&&!location.search&&!localStorage.getItem(welcomeKey))welcome.showModal();}catch{}

const mobileMaker=window.matchMedia('(max-width:850px),(hover:none) and (pointer:coarse) and (max-width:1100px)');
function arrangeMaker(){
 const mobile=mobileMaker.matches, mobileSlot=$('mobile-ai-slot'), target=mobile?mobileSlot:$('desktop-ai-slot'), entry=$('ai-entry');
 if(entry.parentElement!==target)target.append(entry);
 mobileSlot.hidden=!mobile;
}
arrangeMaker();
mobileMaker.addEventListener('change',arrangeMaker);

// One anonymous view per visible document load. No cookies or visitor IDs are sent.
function countVisibleView(){
 if(document.visibilityState!=='visible')return;
 document.removeEventListener('visibilitychange',countVisibleView);
 fetch('/api/traffic/view',{method:'POST',credentials:'omit',keepalive:true}).catch(()=>{});
}
if(document.visibilityState==='visible')countVisibleView();
else document.addEventListener('visibilitychange',countVisibleView);

// Human presets are opt-in, local, undoable edits of only the base front face.
const faceDialog=$('face-studio'), faceSelectors=['eye','brow','mouth','nose','blush','hair'].map(s=>$('face-studio-'+s));
faceChoices.forEach((values,i)=>values.forEach(([id,name])=>faceSelectors[i].add(new Option(i===0?id+' · '+name:name,id))));
let faceDraft=null;
const faceLayerCanvas=document.createElement('canvas');faceLayerCanvas.width=faceLayerCanvas.height=8;
const faceLayer=faceLayerCanvas.getContext('2d');
function drawFaceStudio(){
 faceDraft=facePreset(faceSelectors.map(sel=>sel.value));
 const [u,v]=rects(geometry(slim)[0],false)[0], [ou,ov]=rects(geometry(slim)[0],true)[0];
 const before=$('face-studio-before').getContext('2d'), after=$('face-studio-after').getContext('2d');
 before.putImageData(ac.getImageData(u,v,8,8),0,0);
 after.clearRect(0,0,8,8);
 const valid=!!faceDraft?.grid;
 if(valid)after.putImageData(new ImageData(facePixels(faceDraft.grid),8,8),0,0);
 if($('face-studio-show-overlay').checked){
  faceLayer.putImageData(ac.getImageData(ou,ov,8,8),0,0);
  before.drawImage(faceLayerCanvas,0,0);
  if(valid)after.drawImage(faceLayerCanvas,0,0);
 }
 $('face-studio-apply').disabled=!valid;
 $('face-studio-message').textContent=faceDraft?.error??(valid?'':'프리셋을 다시 선택해 주세요.');
}
for(const id of ['face-studio-3d','face-studio-2d'])$(id).addEventListener('click',()=>{drawFaceStudio();faceDialog.showModal()});
for(const field of [...faceSelectors,$('face-studio-show-overlay')])field.addEventListener('change',drawFaceStudio);
$('face-studio-close').addEventListener('click',()=>faceDialog.close());
$('face-studio-apply').addEventListener('click',()=>{
 if(!faceDraft?.grid)return;
 const before=ac.getImageData(0,0,64,64), next=mergeFacePreset(before.data,faceDraft.grid,slim);
 if(!next.every((v,i)=>v===before.data[i])){push();ac.putImageData(new ImageData(next,64,64),0,0);}
 head=0;face=0;selected=[0,0];$('part').value='0';$('face').value='0';
 setEditLayer('base');
 faceDialog.close();
 msg('머리 앞면에 프리셋을 적용했습니다. 실행취소로 되돌릴 수 있어요.');
});


function draftGenerationCopy(reason){
 if(reason==='side_not_visible')return '사진만으로 양쪽 옆면을 모두 확인할 수 없어 편집용 초안으로 만들었습니다. 크레딧은 차감하지 않았습니다.';
 if(reason==='review_unavailable')return '스킨은 생성됐지만 자동 검수를 완료하지 못했습니다. 초안은 확인·편집할 수 있고, 크레딧은 차감되지 않았습니다.';
 return '일부 특징이 덜 반영된 편집용 초안입니다. 크레딧은 차감하지 않았습니다.';
}
