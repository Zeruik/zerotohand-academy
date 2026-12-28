/* Pixel boxes normalized to the original raster, never to the CSS viewport. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ZthLabels=api;})(globalThis,function(){
'use strict';
const clean=s=>typeof s==='string'&&/^[\p{L}\p{N} _.-]{1,40}$/u.test(s)&&!['.','..','__proto__','prototype','constructor'].includes(s)&&!!s.trim();
const clip=x=>Math.max(0,Math.min(1,x));
function box(a,b,name){
 const x=clip(Math.min(a[0],b[0])),y=clip(Math.min(a[1],b[1])),w=clip(Math.max(a[0],b[0]))-x,h=clip(Math.max(a[1],b[1]))-y;
 if(![x,y,w,h].every(Number.isFinite)||w<.002||h<.002||!clean(name))throw Error('BOX');
 return {name,x,y,w,h,source:'manual',score:null};
}
function parse(text,names){
 if(typeof text!=='string'||text.length>50000||!Array.isArray(names)||!names.length||names.length>128||!names.every(clean)||new Set(names).size!==names.length)throw Error('LABELS');
 const lines=text.trim().split(/\r?\n/).filter(x=>x.trim());if(lines.length>100)throw Error('LABELS');
 return lines.map(raw=>{
  const f=raw.trim().split(/\s+/),[id,cx,cy,w,h]=f.map(Number);
  if(f.length!==5||!/^\d+$/.test(f[0])||!names[id]||!f.slice(1).every(x=>/^(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(x))||
    ![cx,cy,w,h].every(Number.isFinite)||w<=0||h<=0||cx-w/2< -1e-6||cy-h/2< -1e-6||cx+w/2>1.000001||cy+h/2>1.000001)throw Error('LABELS');
  return {...box([cx-w/2,cy-h/2],[cx+w/2,cy+h/2],names[id]),source:'import'};
 });
}
function yolo(boxes,names){
 // Round end points first, then take half-pixel averages to keep edge boxes valid.
 const round=x=>Math.round(x*1e7)/1e7;
 return boxes.map(({name,x,y,w,h})=>{
  const id=names.indexOf(name);if(id<0)throw Error('LABELS');
  const u=round(x),v=round(y),r=round(x+w),b=round(y+h);
  return id+' '+[(u+r)/2,(v+b)/2,r-u,b-v].map(n=>n.toFixed(8)).join(' ');
 }).join('\n')+(boxes.length?'\n':'');
}
function records(frames){
 if(!frames.length||frames.length>24||frames.some(f=>!['train','val','test'].includes(f.split)||!f.reviewed))throw Error('REVIEW');
 const names=[...new Set(frames.flatMap(f=>f.boxes.map(b=>b.name)))].sort();
 if(!names.length||names.length>128||!names.every(clean))throw Error('LABELS');
 const files={'classes.txt':names.join('\n')+'\n'};
 const splits=new Set(frames.map(f=>f.split));
 files['data.yaml']='path: .\n'+[...splits].map(s=>s+': images/'+s).join('\n')+'\nnames: '+JSON.stringify(names)+'\n';
 files['README.txt']='YOLO detection • class cx cy width height, normalized. Class IDs follow classes.txt.\nCheck independent train and val sets before training. Set path in data.yaml to the extracted directory. Images may contain private details.\n训练前核对独立的训练集和验证集，将 data.yaml 中的 path 设为解压目录。图片可能包含个人信息。\n';
 if(frames.some(f=>f.sample))files['README.txt']+='Includes resized Banana-Single.jpg by Evan-Amos, CC BY-SA 3.0 https://creativecommons.org/licenses/by-sa/3.0/ • https://commons.wikimedia.org/wiki/File:Banana-Single.jpg\n';
 frames.forEach((f,i)=>{
  const name=f.split+'/frame_'+String(i+1).padStart(3,'0');
  files['images/'+name+'.jpg']=f.jpeg;
  files['labels/'+name+'.txt']=yolo(f.boxes,names);
 });
 return files;
}
// Stored ZIP with constant names and DOS timestamps. No original filenames, paths or EXIF.
function zip(files){
 const enc=new TextEncoder(),chunks=[],directory=[];let offset=0;
 const table=Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0xedb88320:0);return i>>>0;});
 const u16=n=>[n&255,n>>>8&255],u32=n=>[...u16(n),...u16(n>>>16)];
 for(const [name,value] of Object.entries(files)){
  const data=typeof value==='string'?enc.encode(value):value,key=enc.encode(name);
  let crc=-1;for(const b of data)crc=table[(crc^b)&255]^(crc>>>8);crc=~crc;
  const fields=[...u16(20),...u16(2048),...u16(0),...u16(0),...u16(33),...u32(crc),...u32(data.length),...u32(data.length),...u16(key.length),0,0];
  const hdr=Uint8Array.from([...u32(0x04034b50),...fields,...key]);
  chunks.push(hdr,data);
  directory.push(Uint8Array.from([...u32(0x02014b50),...u16(20),...fields,...Array(10).fill(0),...u32(offset),...key]));
  offset+=hdr.length+data.length;
 }
 const n=directory.length;
 return new Blob([...chunks,...directory,Uint8Array.from([...u32(0x06054b50),0,0,0,0,...u16(n),...u16(n),...u32(directory.reduce((n,a)=>n+a.length,0)),...u32(offset),0,0])],{type:'application/zip'});
}
function validateTicket(r){
 if(!r||r.format!=='zth-pick'||r.version!==1||!['fixed','wrist','plane'].includes(r.mode)||!['A','B'].includes(r.bin)||
  !['manual','import','yolox'].includes(r.source)||!clean(r.name)||typeof r.practice!=='boolean'||
  !Array.isArray(r.target)||r.target.length!==2||!r.target.every(n=>Number.isFinite(n)&&Math.abs(n)<=900)||
  !Number.isFinite(r.error)||r.error<0||r.error>5||!Number.isFinite(r.angle)||r.angle<0||r.angle>1||
  (r.source==='yolox'?!(Number.isFinite(r.score)&&r.score>=.05&&r.score<=1):r.score!==null))throw Error('TICKET');
 const [x,z]=r.target;
 if(x<160||z< -80||z>610||Math.hypot(x,z)<230||Math.hypot(x,z)>870)throw Error('OUTSIDE');
 return {format:'zth-pick',version:1,source:r.source,name:r.name,score:r.score,mode:r.mode,practice:r.practice,bin:r.bin,target:[x,z],error:r.error,angle:r.angle};
}
return {clean,box,parse,yolo,records,zip,validateTicket};
});

