'use strict';
const {Worker}=require('node:worker_threads'),path=require('node:path'),fs=require('node:fs/promises');
const clean=url=>String(url||'').split('#')[0];
function eligible(wc,permission,details,ticket,check=false){
 if(permission!=='media'||!ticket||ticket.until<Date.now()||!wc||wc.isDestroyed()||ticket.wc!==wc||
    clean(wc.getURL())!==ticket.entry||details?.isMainFrame!==true||
    (details.requestingUrl&&clean(details.requestingUrl)!==ticket.entry))return false;
 return check?details.mediaType==='video':Array.isArray(details.mediaTypes)&&details.mediaTypes.length===1&&details.mediaTypes[0]==='video';
}
function install({session,ipcMain,app,dialog,BrowserWindow}){
 const allowed=new Map(),tickets=new Map();
 function authorize(win,entry){
  const wc=win.webContents;
  allowed.set(wc,entry);
  wc.once('destroyed',()=>{allowed.delete(wc);tickets.delete(wc);});
 }
 function guard(e){
  const wc=e.sender,entry=allowed.get(wc);
  if(!entry||wc.isDestroyed()||e.senderFrame!==wc.mainFrame||clean(e.senderFrame.url)!==entry)throw Error('VISION_ORIGIN');
  return entry;
 }
 session.defaultSession.setPermissionCheckHandler((wc,p,origin,d)=>eligible(wc,p,d,tickets.get(wc),true));
 session.defaultSession.setPermissionRequestHandler((wc,p,reply,d)=>{
  const ok=eligible(wc,p,d,tickets.get(wc));
  if(ok)tickets.delete(wc);
  reply(ok);
 });
 ipcMain.handle('vision:camera',async(event,request)=>{
  const entry=guard(event),wc=event.sender;
  tickets.delete(wc);
  if(request!==true)return false;
  const owner=BrowserWindow.fromWebContents(wc);
  if(!owner||owner.isDestroyed()||!owner.isVisible())return false;
  const result=await dialog.showMessageBox(owner,{type:'question',buttons:['取消 / Cancel','开启视频 / Start video'],defaultId:0,cancelId:0,noLink:true,
   message:'允许本次相机预览？ / Allow this camera preview?',
   detail:'只请求视频。图像在本机处理，拍摄后停止相机。仅在主动导出图片或数据集时写出图像。请移走画面中的个人资料。\nVideo only. Processing stays local. Capture stops the camera. Images are written only with explicit image or dataset exports. Keep personal information out of view.'});
  if(result.response!==1||wc.isDestroyed()||clean(wc.getURL())!==entry)return false;
  tickets.set(wc,{wc,entry,until:Date.now()+30000});return true;
 });
 ipcMain.handle('vision:sample',async e=>{guard(e);return fs.readFile(path.join(__dirname,'Banana-Single.jpg'));});
 let worker=null,busy=false,timer;
 function drop(){if(worker){void worker.terminate();worker=null;}clearTimeout(timer);}
 app.once('before-quit',drop);
 ipcMain.handle('vision:detect',async(event,input)=>{
  guard(event);
  if(busy)throw Error('VISION_BUSY');
  if(!input||!(input.pixels instanceof Uint8Array)||input.pixels.byteLength!==640*640*4||
    ![input.width,input.height].every(v=>Number.isInteger(v)&&v>0&&v<=640)||Math.max(input.width,input.height)!==640)throw Error('VISION_FRAME');
  clearTimeout(timer);busy=true;
  try{
   if(!worker)worker=new Worker(path.join(__dirname,'detector.cjs'),{env:{},stdout:true,stderr:true});
   const w=worker;
   const result=await new Promise((resolve,reject)=>{
    const fail=()=>finish(null),done=m=>finish(m);
    const timeout=setTimeout(fail,90000);
    function finish(m){
     clearTimeout(timeout);w.off('error',fail);w.off('exit',fail);w.off('message',done);
     if(m?.boxes)resolve(m.boxes);else reject(Error('VISION_RUNTIME'));
    }
    w.once('error',fail);w.once('exit',fail);w.once('message',done);
    w.postMessage({pixels:input.pixels,width:input.width,height:input.height});
   });
   guard(event);
   timer=setTimeout(drop,90000);timer.unref();return result;
  }catch{drop();throw Error('VISION_RUNTIME');}finally{busy=false;}
 });
 return {authorize};
}
module.exports={install,eligible};

