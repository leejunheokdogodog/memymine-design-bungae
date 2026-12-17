import bank from './face-presets-data.mjs';
import {geometry,rects} from './skin.mjs';
export const faceChoices=bank.choices;
export function facePreset(ids){
 if(!Array.isArray(ids)||ids.length!==faceChoices.length)return null;
 let i=0;
 for(let j=0;j<ids.length;j++){
  const k=faceChoices[j].findIndex(([id])=>ids[j]===id);
  if(k<0)return null;
  i=i*faceChoices[j].length+k;
 }
 const v=bank.rows[i];
 if(typeof v==='number')return {error:bank.messages[v]};
 if(typeof v!=='string'||v.length!==64)return null;
 return {grid:v};
}
export function facePixels(grid){
 if(typeof grid!=='string'||grid.length!==64)throw new Error('Invalid preset grid');
 const out=new Uint8ClampedArray(256);
 for(let i=0;i<64;i++){
  const color=bank.colors[grid[i]];
  if(!color)throw new Error('Invalid preset color');
  const n=Number.parseInt(color.slice(1),16);
  out.set([n>>16,(n>>8)&255,n&255,255],i*4);
 }
 return out;
}
export function mergeFacePreset(source,grid,slim){
 if(source.length!==16384)throw new Error('Invalid skin atlas');
 const [u,v,w,h]=rects(geometry(slim)[0],false)[0];
 if(w!==8||h!==8)throw new Error('Invalid face coordinates');
 const out=new Uint8ClampedArray(source), colors=facePixels(grid);
 for(let y=0;y<8;y++) out.set(colors.subarray(y*32,y*32+32),((v+y)*64+u)*4);
 return out;
}
