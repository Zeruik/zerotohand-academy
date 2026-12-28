'use strict';
// Desktop worker only. No network, model choice or files from the renderer.
const {parentPort}=require('node:worker_threads');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
const labels='person|bicycle|car|motorcycle|airplane|bus|train|truck|boat|traffic light|fire hydrant|stop sign|parking meter|bench|bird|cat|dog|horse|sheep|cow|elephant|bear|zebra|giraffe|backpack|umbrella|handbag|tie|suitcase|frisbee|skis|snowboard|sports ball|kite|baseball bat|baseball glove|skateboard|surfboard|tennis racket|bottle|wine glass|cup|fork|knife|spoon|bowl|banana|apple|sandwich|orange|broccoli|carrot|hot dog|pizza|donut|cake|chair|couch|potted plant|bed|dining table|toilet|tv|laptop|mouse|remote|keyboard|cell phone|microwave|oven|toaster|sink|refrigerator|book|clock|vase|scissors|teddy bear|hair drier|toothbrush'.split('|');
const side=640,N=side*side,clip=x=>Math.min(1,Math.max(0,x));
function overlap(a,b){
 const w=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x);
 const h=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);
 const area=Math.max(0,w)*Math.max(0,h);
 return area/(a.w*a.h+b.w*b.h-area);
}
function decode(out,width,height){
 if(out.length!==8400*85||![width,height].every(n=>Number.isInteger(n)&&n>0&&n<=side))throw Error('MODEL_LAYOUT');
 const list=[];let off=0;
 for(const stride of [8,16,32]){
  const dim=side/stride;
  for(let j=0;j<dim;j++)for(let i=0;i<dim;i++,off+=85){
   if(out[off+4]<.05)continue;
   let id=0;for(let n=1;n<80;n++)if(out[off+5+n]>out[off+5+id])id=n;
   const score=out[off+4]*out[off+5+id];
   if(!(score>=.05&&score<=1))continue;
   const cx=(i+out[off])*stride/width,cy=(j+out[off+1])*stride/height;
   const w=Math.exp(out[off+2])*stride/width,h=Math.exp(out[off+3])*stride/height;
   const x=clip(cx-w/2),y=clip(cy-h/2),right=clip(cx+w/2),bottom=clip(cy+h/2);
   if(cx>=0&&cx<=1&&cy>=0&&cy<=1&&right-x>.001&&bottom-y>.001)
    list.push({x,y,w:right-x,h:bottom-y,id,name:labels[id],score});
  }
 }
 const keep=[];
 for(const box of list.sort((a,b)=>b.score-a.score)){
  if(!keep.some(k=>k.id===box.id&&overlap(k,box)>.45))keep.push(box);
  if(keep.length===100)break;
 }
 return keep;
}
let session,ort;
async function predict({pixels,width,height}){
 if(!(pixels instanceof Uint8Array)||pixels.length!==N*4)throw Error('FRAME');
 if(!session){
  const model=fs.readFileSync(path.join(__dirname,'yolox.onnx'));
  if(crypto.createHash('sha256').update(model).digest('hex')!=='c5c2d13e59ae883e6af3b45daea64af4833a4951c92d116ec270d9ddbe998063')throw Error('MODEL_HASH');
  ort=require('./ort.wasm.min.js');
  ort.env.wasm.numThreads=1;
  ort.env.wasm.wasmPaths=pathToFileURL(__dirname+path.sep).href;
  session=await ort.InferenceSession.create(model,{executionProviders:['wasm']});
 }
 const data=new Float32Array(N*3);
 for(let i=0;i<N;i++){data[i]=pixels[4*i];data[N+i]=pixels[4*i+1];data[2*N+i]=pixels[4*i+2];}
 const tensor=new ort.Tensor('float32',data,[1,3,side,side]);
 let out;
 try{
  out=(await session.run({images:tensor})).output;
  return decode(out.data,width,height);
 }finally{tensor.dispose();out?.dispose();}
}
if(parentPort)parentPort.on('message',async input=>{
 try{parentPort.postMessage({boxes:await predict(input)});}
 catch(err){parentPort.postMessage({error:err.message==='MODEL_HASH'?'MODEL_HASH':'MODEL_RUNTIME'});}
});
module.exports={decode,overlap,labels,predict};

