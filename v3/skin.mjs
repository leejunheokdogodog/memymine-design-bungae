export const zones = ['앞','뒤','오른쪽','왼쪽','위','아래'];
export const parts = ['머리','몸통','오른팔','왼팔','오른다리','왼다리'];
export const baseColors = {skin:'#dbac84',hair:'#382e33',eyes:'#444257',shirt:'#47634e',accent:'#b0c58a',pants:'#333a4b',shoes:'#28282e'};
export function geometry(slim = false) {
 const a=slim?3:4;
 return [
 [8,8,8,0,-12,0,0,32,0],
 [8,12,4,0,-2,16,16,16,32],
 [a,12,4,-(8+a)/2,-2,40,16,40,32],
 [a,12,4,(8+a)/2,-2,32,48,48,48],
 [4,12,4,-2,10,0,16,0,32],
 [4,12,4,2,10,16,48,0,48]
 ];
}
// Ground follows the displayed feet in model space, including when parts are spread.
export function footShadow(g,offsets,solo,hidden){
 if(solo>=0)return null;
 const feet=[4,5].filter(i=>!hidden.has(i)).map(i=>{
  const [w,h,d,x,y]=g[i], [dx,dy]=offsets?.[i]??[0,0];
  return {x:x*7+dx,y:(y+h/2)*7+dy,r:w*3.5,d};
 });
 if(!feet.length)return null;
 const lo=Math.min(...feet.map(f=>f.x-f.r)),hi=Math.max(...feet.map(f=>f.x+f.r));
 return {x:(lo+hi)/2,y:Math.max(...feet.map(f=>f.y))+1,width:hi-lo+24,depth:Math.max(...feet.map(f=>f.d))*7+24};
}
export function rects(g, overlay=false) {
 const [w,h,d,,,bu,bv,ou,ov]=g,u=overlay?ou:bu,v=overlay?ov:bv;
 return [[u+d,v+d,w,h],[u+2*d+w,v+d,w,h],[u,v+d,d,h],[u+d+w,v+d,d,h],[u+d,v,w,d],[u+d+w,v,w,d]];
}
export const clothesParts={jacket:[1],sleeves:[2,3],pants:[4,5]};
export function transplantClothes(base,reference,baseSlim,donorSlim,selected){
 if(base.length!==16384||reference.length!==16384)throw Error('64 × 64 PNG만 사용할 수 있어요.');
 const out=new Uint8ClampedArray(base),to=geometry(baseSlim),from=geometry(donorSlim);
 const offset=(x,y)=>(y*64+x)*4;
 let count=0;
 for(const part of new Set(selected)){
  if(![1,2,3,4,5].includes(part))continue;
  const src=rects(from[part],true), dst=rects(to[part],true);
  if(!src.some(([x,y,w,h])=>Array.from({length:h},(_,j)=>Array.from({length:w},(_,i)=>reference[offset(x+i,y+j)+3]).some(Boolean)).some(Boolean)))continue;
  count++;
  dst.forEach(([x,y,w,h],f)=>{
   const [sx,sy,sw,sh]=src[f];
   for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const a=offset(sx+Math.floor((i+.5)*sw/w),sy+Math.floor((j+.5)*sh/h)),b=offset(x+i,y+j);
    out.set(reference.subarray(a,a+4),b);
   }
  });
 }
 return {pixels:out,count};
}
// The atlas rectangles do not change; only the projected editor footprints do.
export function editorFaceLayout(g,part,face){
 const [,,cols,rows]=rects(g)[face], pad=part===0?1:.5;
 const unit=Math.floor(300/(Math.max(cols,rows)+pad));
 const frame=extra=>{
  const w=(cols+extra)*unit,h=(rows+extra)*unit;
  return {x:(324-w)/2,y:(324-h)/2,w,h,cols,rows,dx:w/cols,dy:h/rows};
 };
 return {base:frame(0),outer:frame(pad)};
}
export function editorFaceCell(frame,x,y){
 const {cols,rows,dx,dy}=frame;
 const col=Math.floor((x-frame.x)/dx),row=Math.floor((y-frame.y)/dy);
 return col<0||row<0||col>=cols||row>=rows?null:[col,row];
}
// Java skin bottom-face rows are reversed relative to the outside viewport.
export const cameraPreset={
 front:[0,0],right:[0,90],left:[0,-90],back:[0,180],top:[-90,0],bottom:[90,0]
};
export function wrapYaw(value){
 const angle=((Math.round(value)+180)%360+360)%360-180;
 return angle===-180&&value>0?180:angle;
}
export const faceRow=(face,row,height)=>face===5?height-1-row:row;
export const hex = x => /^#[0-9a-f]{6}$/i.test(x || '');
export const hexAlpha = x => /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(x || '');
export const withAlpha = (color,alpha)=>alpha===255?color:color+alpha.toString(16).padStart(2,'0');
export function stampColor(ctx,x,y,color,alpha){
 ctx.clearRect(x,y,1,1);
 if(alpha===0)return;
 ctx.fillStyle=withAlpha(color,alpha);
 ctx.fillRect(x,y,1,1);
}

const PROFILE_ROOT='https://whiscey.net';
export async function lookupJavaSkin(name,fetcher=(...args)=>fetch(...args),signal){
 if(!/^[A-Za-z0-9_]{3,16}$/.test(name))throw Error('자바 에디션 닉네임을 확인해 주세요.');
 const options={signal,mode:'cors',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'};
 const p=await fetcher(PROFILE_ROOT+'/api/player/'+encodeURIComponent(name),options);
 if(p.status===404)throw Error('해당 자바 에디션 닉네임을 찾지 못했어요.');
 if(p.status===429)throw Error('조회가 많아 잠시 제한됐어요. 조금 뒤 다시 시도해 주세요.');
 if(!p.ok)throw Error('스킨 조회 서비스에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.');
 const info=await p.json();
 if(info?.edition!=='java'||typeof info?.name!=='string'||info.name.toLowerCase()!==name.toLowerCase()||typeof info?.uuid_raw!=='string'||!/^([a-f0-9]{32})$/i.test(info.uuid_raw))throw Error('닉네임과 일치하는 자바 프로필을 확인하지 못했어요.');
 if(info.skin?.default===true||!info.skin?.url)throw Error('이 계정에 별도로 설정한 공개 스킨이 없어요.');
 if(!/^https:\/\/textures\.minecraft\.net\/texture\/[a-f0-9]{32,64}$/i.test(info.skin.url)||!['slim','wide','classic'].includes(info.skin.model))throw Error('이 계정의 스킨 형식을 확인하지 못했어요.');
 const png=await fetcher(PROFILE_ROOT+'/render/skin/'+info.uuid_raw+'/skin',options);
 if(!png.ok||!/^image\/png(?:;|$)/i.test(png.headers.get('content-type')??''))throw Error('공개 스킨 PNG를 가져오지 못했어요.');
 const file=await png.blob();
 if(file.size>128*1024||file.size<33)throw Error('지원하지 않는 스킨 이미지예요.');
 return {file,name:info.name,model:info.skin.model==='slim'?'slim':'classic'};
}
const unit=v=>Math.max(0,Math.min(100,v))/100;
export function wheelHex(h,s,v){
 const a=((h%360)+360)%360/60, S=unit(s), V=unit(v), C=V*S, X=C*(1-Math.abs(a%2-1)), m=V-C;
 const rgb=[[C,X,0],[X,C,0],[0,C,X],[0,X,C],[X,0,C],[C,0,X]][Math.floor(a)];
 return '#'+rgb.map(c=>Math.round((c+m)*255).toString(16).padStart(2,'0')).join('');
}
export function wheelValues(c,previousHue=0){
 const [r,g,b]=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255), max=Math.max(r,g,b), delta=max-Math.min(r,g,b);
 let h=previousHue;
 if(delta)h=(max===r?(g-b)/delta:max===g?2+(b-r)/delta:4+(r-g)/delta)*60;
 return [((h%360)+360)%360,max?delta/max*100:0,max*100];
}
const mix=(c,n)=>'#'+[1,3,5].map(k=>Math.max(0,Math.min(255,parseInt(c.slice(k,k+2),16)+n)).toString(16).padStart(2,'0')).join('');
export function drawSkin(ctx, slim, p, hair, outfit, glasses=false) {
 ctx.clearRect(0,0,64,64);
 const paint=(x,y,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,1,1)};
 geometry(slim).forEach((g, i)=>{
  rects(g).forEach(([u,v,w,h],s)=>{
   const tint=[0,-8,-15,-8,12,-19][s];
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let c=p.skin;
    if(i===0){
     if(s===0){
      const fringe=hair==='part' ? (x<3?2:1) : 2;
      if(y<fringe||((x===0||x===7)&&y<(hair==='long'?8:4))) c=p.hair;
      if(y===4&&(x===1||x===6))c='#eee9db';
      if(y===4&&(x===2||x===5))c=p.eyes;
      if(y===6&&(x===3||x===4))c=mix(p.skin,-22);
     }else if(s===2||s===3){
      // Each side's atlas strip faces a different direction when wrapped onto the cube.
      const fromFront=s===2?w-1-x:x;
      const hairDepth=[4,4,3,3,4,5,6,7][fromFront];
      if(hair==='long'||y<hairDepth)c=p.hair;
     }else if(s===1||s===4)c=p.hair;
    } else if(i===1){
     c=p.shirt;
     if(s===0&&y===0&&(x===3||x===4))c=p.skin;
     if(s===0&&outfit==='hoodie'&&y>=2&&y<=5&&(x===2||x===5))c=p.accent;
     if(s===0&&outfit==='hoodie'&&y===9&&x>=2&&x<=5)c=mix(p.shirt,-20);
     if(s===0&&outfit==='jacket'&&x===4)c=p.accent;
     if(y===h-1)c=mix(c,-15);
    } else if(i===2||i===3){
     c=y<(outfit==='tee'?4:9)?p.shirt:p.skin;
     if(outfit!=='tee'&&y===8)c=mix(p.shirt,-20);
    } else {
     c=y>=10?p.shoes:p.pants;
     if(y===11)c=mix(c,21);
    }
    paint(u+x,v+y,mix(c,tint+((x*11+y*17+i*3)%6-3)));
   }
  });
  rects(g,true).forEach(([u,v,w,h],s)=>{
   if(i!==0)return;
   if(hair==='hood') {
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(s!==0&&s!==5||s===0&&(x===0||x===7||y===0))paint(u+x,v+y,mix(p.shirt,s===4?12:-5));
   }else if(s===0){
    for(let x=0;x<w;x++)if(x!==3||hair!=='part')paint(u+x,v,mix(p.hair,x%3===0?15:4));
    if(hair==='long'){for(let y=2;y<8;y++){paint(u,v+y,p.hair);paint(u+7,v+y,p.hair);}}
   }
   if(s===0&&glasses)for(let x=0;x<8;x++){if(x!==0&&x!==7)paint(u+x,v+3,p.eyes);if(x===1||x===6)paint(u+x,v+4,p.eyes);}
  });
 });
}

export function generationBlocker({hasInput,wallet,consent}){
 if(!hasInput)return 'input';
 if(!wallet.loaded||wallet.loadError)return 'wallet';
 if(!wallet.ready)return 'unavailable';
 if(!wallet.signedIn)return 'login';
 if(!wallet.canGenerate)return wallet.couponPilot&&wallet.couponConfigured?'coupon':'unavailable';
 if(!wallet.unlimited&&wallet.balance<1)return 'balance';
 if(!consent)return 'consent';
 return null;
}

export function mergeRevision(original,generated,slim,selected){
 if(original.length!==16384||generated.length!==16384)throw Error('64×64 RGBA 필요');
 const out=new Uint8ClampedArray(original), g=geometry(slim);
 for(const i of new Set(selected)){
  if(!Number.isInteger(i)||i<0||i>=g.length)throw Error('편집 부위 오류');
  for(const layer of [false,true])for(const [x,y,w,h] of rects(g[i],layer)){
   for(let r=0;r<h;r++){
    const start=((y+r)*64+x)*4;
    // Transmission and alpha are both replaced for the selected region.
    out.set(generated.subarray(start,start+w*4),start);
   }
  }
 }
 return out;
}
