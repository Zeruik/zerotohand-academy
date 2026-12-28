/* ZTH Vision Station • local frames, no automatic capture, no robot I/O. */
(function(root){
'use strict';
const G=root.ZthGeometry,L=root.ZthLabels;
const escape=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const clamp=x=>Math.max(0,Math.min(x,1));
const round=n=>Math.round(n*1000)/1000;
const cn={banana:'香蕉',apple:'苹果',orange:'橙子',bottle:'瓶子',cup:'杯子',mouse:'鼠标',keyboard:'键盘',book:'书',scissors:'剪刀',person:'人','cell phone':'手机',laptop:'笔记本电脑',clock:'时钟',bowl:'碗',fork:'叉子',spoon:'勺子',remote:'遥控器',car:'汽车','sports ball':'球',vase:'花瓶'};
function create({language='zh',dispatch=null,launch=null}={}){
 const t=(z,e)=>language==='en'?e:z;
 const bridge=root.zthVision;
 const dlg=document.createElement('dialog');dlg.className='zv';dlg.dataset.preserveText='true';dlg.setAttribute('aria-label',t('视觉工作站','Vision station'));
 const $=s=>dlg.querySelector(s),all=s=>Array.from(dlg.querySelectorAll(s));
 const button=(code,z,e,cls='')=>`<button type="button" class="${cls}" data-zv="${code}">${t(z,e)}</button>`;
 const steps=[['采集','Capture'],['识别与标注','Detect & label'],['手眼标定','Calibrate'],['抓取交接','Pick & send']];
 dlg.innerHTML=`<div class="zv-wrap"><header class="zv-head">
 <div><small>ZTH / VISION &nbsp; • &nbsp; YOLOX</small><h2>${t('视觉工作站','Vision station')}</h2></div>
 <div class="zv-actions"><span class="zv-source"></span>${button('guide','新手指南','Quick tour')}${button('close','关闭 ×','Close ×')}</div></header>
 <nav class="zv-steps">${steps.map(([z,e],i)=>button('step'+i,'0'+(i+1)+'　'+z,'0'+(i+1)+'　'+e)).join('')}</nav>
 <div class="zv-message" aria-live="polite" role="status"></div>
 <details class="zv-guide"><summary>${t('从零完成第一次分拣 · 约 5 分钟','Your first pick in five minutes')}</summary>
 <ol><li>${t('点「示例照片」，或打开摄像头对准桌面的杯子，等画面清楚后拍一帧。第一次请避开人脸、文件和反光。','Load the sample photo or aim at a cup and capture one clear frame. Avoid faces, personal documents and reflections.')}</li>
 <li>${t('点「识别当前帧」。彩色虚线是模型建议，点击一个结果采纳。无结果时切换画框，按住左上角拖到右下角，给框取名。','Run YOLOX and accept a dashed suggestion. If empty, choose Draw, drag from one corner to the opposite and give the box a name.')}</li>
 <li>${t('先点「演示点位」。四个角拟合桌面投影，第五点只验算。自己测量时按顺序点图，填写同一位置的机器人 X、Z 毫米数。','Try reference points first. Four corners fit the plane, the fifth tests it. For measured data click each point and enter its actual robot X and Z in mm.')}</li>
 <li>${t('检查十字位置和毫米读数。框中心可能落在空隙，点「选抓取点」改到零件上。确认仅在仿真里运行，或导出交接单给 Screen Studio。','Check the crosshair and millimetres. A box centre may be empty. Set a point on the part, then simulate or export a ticket to Screen Studio.')}</li>
 </ol><p>${t('画框只生成训练数据，不会在线重训模型。误识别时补同类在不同光线下的照片，整段拍摄放进同一划分，避免验证泄漏。','Drawing produces training labels, not a model update. Collect varied examples and keep one capture session in one split to avoid leakage.')}</p></details>
 <div class="zv-main"><section class="zv-left">
 <div class="zv-cam"><video muted playsinline hidden></video><canvas width="800" height="500" aria-label="${t('取景与标注画布','Camera and labels')}"></canvas>
 <div class="zv-empty"><b>⌖</b><strong>${t('先选一张图','Choose a frame')}</strong><p>${t('无需摄像头也能完成全部练习','You can finish the exercise without a camera')}</p>${button('sample','载入示例照片','Load example','zv-primary')}</div></div>
 <div class="zv-format"><span class="zv-size">—</span><span class="zv-xy">U / V · px</span></div>
 <div class="zv-actions zv-transport">${button('snap','拍一帧并关闭','Capture & stop','zv-primary')}${button('scan','连续识别','Live detection')}${button('stop','关闭相机','Stop camera')}</div>
 <div class="zv-frames"></div>
 <div class="zv-actions zv-tools">${button('draw','＋ 画框','＋ Draw')}${button('edit','移动 / 缩放','Edit box')}${button('pin','选抓取点','Set pick point')}${button('undo','撤销','Undo')}${button('remove','删除框','Delete box')}</div>
 <div class="zv-read"></div></section>
 <section class="zv-side">
 <section data-page="0"><h3>${t('获取原始画面','Get a source image')}</h3>
 <p>${t('摄像头只在本次授权后取景。关闭、切走或拍摄后停止。只请求视频，不请求麦克风。','Camera preview requires permission for this session. Capture, hide or close to stop. Video only, no microphone.')}</p>
 <div class="zv-actions">${button('camera','开启摄像头','Start camera','zv-primary')}${button('files','本地图片','Open images')}${button('sample','示例照片','Sample photo')}</div>
 <select aria-label="Camera" class="zv-camera" hidden></select>
 <p>${t('支持 JPG、PNG、WebP，每张 ≤ 16 MiB。长边超过 2048 px 自动缩小。标注坐标对应处理后的画布。','JPG, PNG or WebP up to 16 MiB each. Long edges above 2048 px are resized. Use the resulting dimensions for calibration.')}</p>
 <details><summary>${t('识别不到摄像头？','Camera unavailable?')}</summary><p>${t('检查系统相机权限、物理遮挡开关和正在占用相机的会议软件。重新开启后选择镜头。镜头位置、裁切或分辨率变化都需要重新标定。','Check OS permission, the privacy shutter and other video apps. Restart preview and choose a lens. Recalibrate if the camera, crop or resolution changes.')}</p></details>
 <div class="zv-note">${t('图像仅保存在本次工作站内。离开实验前请导出需要的标注。示例照片为 Evan-Amos 的 Banana-Single.jpg，CC BY-SA 3.0。','Frames stay in this workspace session. Export before leaving. Banana-Single.jpg by Evan-Amos, CC BY-SA 3.0.')}</div>
 <div class="zv-actions">${button('drop','移除当前帧','Remove frame')}${button('clear','清空工作站','Clear all')}</div></section>
 <section data-page="1"><h3>${t('检测与复核','Detect & review')}</h3>
 <div class="zv-actions">${button('detect','识别当前帧','Run YOLOX','zv-primary')}${button('acceptAll','采纳可见框','Accept visible')}</div>
 <label>${t('最低置信度','Confidence threshold')} <output class="zv-score">40%</output><input class="zv-thr" type="range" min="5" max="95" value="40"></label>
 <p>${t('离线 COCO 80 类，适合杯子、香蕉和鼠标等日常物品。专用零件需手动标注。分数不是抓取成功率。','Offline COCO 80 classes such as cup, banana and mouse. Label custom parts by hand. Confidence is not pick success.')}</p>
 <div class="zv-suggestions"></div>
 <h4>${t('已标注','Labels')}</h4><div class="zv-boxes"></div>
 <label>${t('类别名 · 新画框也用此名称','Class · also used for new boxes')}<input type="text" class="zv-class" maxlength="40" value="part" autocomplete="off"></label>
 <div class="zv-actions">${button('rename','应用类别','Apply class')}${button('readLabels','导入标签','Import TXT')}${button('labels','查看 YOLO 文本','View YOLO')}</div>
 <pre hidden class="zv-txt"></pre>
 <details class="zv-batch"><summary>${t('训练数据集 · 分组与导出','Dataset · split & export')}</summary>
 <label>${t('当前帧用途','Current split')}<select class="zv-split"><option value="train">train</option><option value="val">val</option><option value="test">test</option></select></label>
 <label class="zv-check"><input type="checkbox" class="zv-review">${t('已复核本帧所有目标（无框为负样本）','All objects checked (empty means a negative)')}</label>
 <p class="zv-count"></p>${button('dataset','导出图片与标签 ZIP','Export images & labels ZIP')}
 <p>${t('导出包含图片，可能暴露私人内容。使用统一类别表，按 train / val / test 分目录。请先复核每一帧。','Images may contain private content. One class list covers all splits. Review every frame before export.')}</p></details></section>
 <section data-page="2"><h3>${t('像素 → 机器人基座','Pixels → robot base')}</h3>
 <select class="zv-mode" aria-label="Calibration mode"><option value="plane">${t('入门 · 固定台面五点法','Starter · five plane points')}</option><option value="fixed">${t('手眼 · 眼在手外','Hand–eye · fixed camera')}</option><option value="wrist">${t('手眼 · 眼在手上','Hand–eye · wrist camera')}</option></select>
 <div class="zv-actions">${button('example','演示点位','Practice data')}${button('restart','重新采点','Clear pairs')}</div>
 <div class="zv-plane"><p>${t('按左上、右上、右下、左下、内部检查点的顺序点图，输入每个点的 X、Z。仅适用同一平面。','Click TL, TR, BR, BL, then an inner check point. Enter the X and Z of each point. Coplanar objects only.')}</p>
 <div class="zv-table"></div></div>
 <div class="zv-hand" hidden>
 <p class="zv-method"></p>
 <details><summary>${t('如何准备 6D 位姿？','Preparing 6D poses')}</summary><p>${t('每行 12 个数。前六个是工具到基座，后六个是标定板到相机（如 solvePnP）。各为 x,y,z,rx,ry,rz，平移用 mm，旋转向量用度，方向是旋转轴，长度是角度。不能直接填欧拉角或弧度。','12 numbers per line. Tool to base, then board to camera (e.g. solvePnP). Each is x,y,z,rx,ry,rz in mm and rotation-vector degrees. Vector direction is the axis, length is the angle. Do not use Euler angles or radians.')}</p>
 <p>${t('同一时刻配对，至少 5 组，建议 10 组以上，绕不同轴改变姿态。最后一行独立验算。使用已去畸变图像；与控制器不同的坐标约定须先转换到右手系、Y 向上。','Pair readings at the same instant. Use 5–48 poses, preferably 10+ with different axes. Last row is held out. Use rectified images and right-handed, Y-up base coordinates.')}</p></details>
 <label>${t('位姿对 · 每行一组','Pose pairs · one per line')}<textarea rows="5" class="zv-poses" spellcheck="false" maxlength="60000"></textarea></label>
 ${button('csv','载入 CSV','Load CSV')}
 <label>fx, fy, cx, cy (px), ${t('平面 Y (mm)','plane Y (mm)')}<input class="zv-k"></label>
 <label class="zv-now">${t('拍摄时工具到基座的位姿','Tool to base at exposure')}<input class="zv-current"></label>
 </div>
 <div class="zv-actions">${button('solve','计算与验算','Solve & check','zv-primary')}${button('calOut','保存标定','Save calibration')}${button('calIn','读入标定','Load calibration')}</div>
 <pre class="zv-results"></pre></section>
 <section data-page="3"><h3>${t('抓取前检查','Before picking')}</h3>
 <p>${t('将抓取点射线与台面相交。单张图不能测出物体高度，虚拟夹具使用固定高度。结果只用于离线三维演示。','Intersect the pick ray with the table. One image does not give object height. The virtual gripper works at a fixed height, for simulation only.')}</p>
 <div class="zv-queue"></div>
 <label>${t('放到哪个料箱？','Place into bin')}<select class="zv-bin"><option>A</option><option>B</option></select></label>
 <label>${t('仿真工具偏移 X / mm','Simulated tool offset X / mm')} <output class="zv-shift">0</output><input type="range" class="zv-offset" min="-80" max="80" step="5" value="0"></label>
 <div class="zv-ticket"></div>
 <label class="zv-check"><input class="zv-confirm" type="checkbox">${t('已核对坐标、点位与料箱，仅作仿真','Coordinates, pick and bin reviewed. Simulation only.')}</label>
 <div class="zv-actions">${dispatch?button('send','送入三维抓取 ↗','Run in 3D ↗','zv-primary'):''}${button('export','导出交接单','Export ticket',dispatch?'':'zv-primary')}${button('import','读取交接单','Read ticket')}</div>
 <p>${t('交接单含类别、分数和标定摘要，不含原图。另存的标定文件包含几何数据，请自行保管。','Tickets include a class, score and calibration summary without imagery. Keep separate calibration files private.')}</p></section>
 </section></div>
 <footer class="zv-foot">${button('prev','← 上一步','← Back')}<span>${t('本地处理 · 无电机输出','Local processing · No motor output')}</span>${button('next','下一步 →','Next →','zv-primary')}</footer></div>`;
 document.body.append(dlg);
 const canvas=$('canvas'),ctx=canvas.getContext('2d'),video=$('video');
 const state={frames:[],index:-1,selection:-1,tool:'edit',step:0,cal:null,rows:[],practice:false,mode:'plane',imported:null};
 const frame=()=>state.frames[state.index],selected=()=>frame()?.boxes[state.selection];
 const actions=k=>all('[data-zv="'+k+'"]'),disable=(key,value)=>actions(key).forEach(el=>el.disabled=!!value);
 const msg=(s='',bad=false)=>{const el=$('.zv-message');el.textContent=s;el.classList.toggle('zv-error',bad);};
 const caption=name=>language!=='en'&&Object.hasOwn(cn,name)?cn[name]+' · '+name:name;
 const labels=()=>[...new Set(state.frames.flatMap(f=>f.boxes.map(b=>b.name)))].sort();
 const visible=()=>frame()?.predictions.filter(b=>b.score>=+$('.zv-thr').value/100)||[];
 const rewrite=()=>{$('.zv-confirm').checked=false;state.imported=null;$('.zv-txt').hidden=true;};
 let stream=null,pending=false,disposed=false,busy=false,serial=0,scanning=false,drag=null,activeId=-1,liveTimer=0;
 const hints={
  BOX:t('框太小或类别无效。用文字、数字、空格、句点、短横线或下划线。','Box too small or invalid class. Use letters, digits, spaces, dots, dashes or underscores.'),
  FORMAT:t('请检查数字、列数和单位。不要包含表头或空字段。','Check numerical columns and units. Omit headers and blank fields.'),
  POINTS:t('先采集四角和第五个检查点，并填写全部毫米坐标。','Enter all four corners, the check point and their coordinates in mm.'),
  POSE:t('需要 5–48 组姿态，每行 12 个值，旋转向量单位为度。','Provide 5–48 rows of 12 values using rotation-vector degrees.'),
  INTRINSICS:t('请核对内参和图像分辨率。','Check intrinsics and image resolution.'),
  DEGENERATE:t('几何条件不足。检查四角顺序或增加不同旋转轴的姿态。','Degenerate geometry. Check corner order or vary the rotation axes.'),
  CHECK_POINT:t('检查点要在四边形内，留出的姿态不能与训练姿态重复。','Use an inner check point or a distinct holdout pose.'),
  DEPTH:t('标定板必须在镜头前，射线需要能与前方台面相交。','Board must be in front of the camera and the ray must hit the table.'),
  OUTSIDE:t('目标在标定区域或仿真工作空间之外。请重新选点。','Outside calibration or simulation workspace. Select another point.'),
  LABELS:t('类别表与 YOLO 检测框不匹配或框越界。','Check class list, YOLO detection rows and bounds.'),
  REVIEW:t('请逐帧复核并至少标一个目标。','Review each frame and label at least one object.'),
  TICKET:t('交接单无效或版本不匹配。','Invalid or incompatible ticket.'),
  CAL:t('请重新核对同一个镜头、分辨率、标定值和独立检查点。','Verify the same camera, dimensions, calibration and holdout.'),
  LIMIT:t('最多 24 帧或合计 2400 万像素。请分批处理。','Limit: 24 frames or 24 MP combined. Split into batches.'),
  FILE:t('无法读取，请确认格式、大小和内容。','Cannot read file. Check format, size and content.'),
  NATIVE:t('离线 YOLOX 和样例照片需使用已安装的桌面版。可先导入本机图片手动标注。','YOLOX and the example require the installed app. Import a local frame for manual labels.'),
  CAMERA:t('未获得视频。请检查权限、相机选择或占用情况。','No video. Check permissions, device choice and availability.'),
  PREDICT:t('识别未完成。请稍后重试或检查安装包。','Detection did not finish. Retry or check the installation.')
 };
 function fail(e){msg(hints[e.message]||hints.FILE,true);}

 function select(i){
  state.selection=i;rewrite();if(selected())$('.zv-class').value=selected().name;
 }
 function view(n){
  drag=null;
  if(n!==0)stop();
  state.step=n;state.tool=n===2&&state.rows.length<5&&state.mode==='plane'?'points':n===3?'pin':'edit';
  msg([t('添加一张照片，或选择摄像头。','Add an image or start a camera.'),t('虚线为建议，实线为可编辑标注。','Dashed predictions, solid editable labels.'),t('先查看演示点位，再替换为自己的数据。','Try practice points, then use your own data.'),t('选择一个框，检查十字是否落在物体上。','Pick a box and verify the crosshair.')][n]);
  refresh();$('.zv-wrap').scrollTop=0;
 }
 function snapshot(){
  const f=frame();if(!f)return;
  f.history.push(JSON.stringify(f.boxes));if(f.history.length>32)f.history.shift();
  f.reviewed=false;f.dirty=true;rewrite();
 }
 function invalidate(){
  state.cal=null;rewrite();$('.zv-results').textContent='';$('.zv-results').classList.remove('zv-error');
 }
 function showFrame(i){
  stop();state.index=i;drag=null;
  state.rows=[];activeId=-1;state.practice=false;invalidate();$('.zv-poses').value='';$('.zv-k').value='';$('.zv-current').value='';
  const f=frame();
  select(f?.boxes.length?0:-1);
  if(f){canvas.width=f.w;canvas.height=f.h;}
  table();refresh();
 }
 function overlay(box,label,color,dashed){
  const scale=Math.max(1,canvas.width/720),w=canvas.width,h=canvas.height;
  ctx.save();ctx.lineWidth=2.6*scale;ctx.strokeStyle=color;ctx.fillStyle=color;
  ctx.setLineDash(dashed?[6*scale,4*scale]:[]);
  ctx.strokeRect(box.x*w,box.y*h,box.w*w,box.h*h);
  if(label){
   ctx.font='bold '+14*scale+'px system-ui';
   const length=ctx.measureText(label).width+10*scale,left=Math.max(0,Math.min(box.x*w,w-length)),top=Math.max(0,box.y*h-23*scale);
   ctx.fillRect(left,top,length,22*scale);ctx.fillStyle='#10252b';ctx.fillText(label,left+5*scale,top+16*scale);
  }
  ctx.restore();
 }
 function mark(x,y,text,color){
  ctx.save();ctx.translate(x,y);ctx.scale(Math.max(1,canvas.width/720),Math.max(1,canvas.width/720));
  ctx.lineWidth=2;ctx.strokeStyle='#10242c';ctx.fillStyle=color;
  ctx.beginPath();ctx.arc(0,0,10,0,2*Math.PI);ctx.fill();ctx.stroke();ctx.fillStyle='#10242c';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 14px system-ui';ctx.fillText(text,0,0);ctx.restore();
 }
 function paint(){
  if(stream||!frame())return;
  const f=frame(),w=f.w,h=f.h;
  ctx.drawImage(f.image,0,0,w,h);
  if(state.step===1)for(const b of visible())overlay(b,Math.round(b.score*100)+'% '+b.name,'#ffd477',true);
  f.boxes.forEach((b,i)=>{
   const active=i===state.selection;
   overlay(b,(i+1)+' • '+b.name,active?'#4dffce':'#84caff',false);
   if(active){
    if(state.tool==='edit'){const r=Math.max(4,w/130);ctx.fillStyle='#0a3431';ctx.strokeStyle='#4dffce';ctx.lineWidth=2;ctx.fillRect((b.x+b.w)*w-r,(b.y+b.h)*h-r,r*2,r*2);ctx.strokeRect((b.x+b.w)*w-r,(b.y+b.h)*h-r,r*2,r*2);}
    const [x,y]=b.pin||[b.x+b.w/2,b.y+b.h/2];mark(x*w,y*h,'+','#62f1cf');
   }
  });
  if(drag?.preview)overlay(drag.preview,'','#ffffff',false);
  if(state.mode==='plane'&&state.step>=2){
   const rows=state.rows;
   if(rows.length>1){
    ctx.save();ctx.lineWidth=Math.max(2,w/360);ctx.strokeStyle='#ff965f';
    ctx.beginPath();rows.slice(0,4).forEach(([u,v])=>ctx.lineTo(u,v));if(rows.length>=4)ctx.closePath();ctx.stroke();ctx.restore();
   }
   rows.forEach(([x,y],i)=>mark(x,y,String(i+1),i===4?'#f5d876':'#ffa678'));
  }
 }
 function table(){
  $('.zv-table').innerHTML=`<div><b>U, V</b><b>X mm</b><b>Z mm</b></div>`+state.rows.map(([x,y,u,v],i)=>`<div><button data-point="${i}">${i+1} · ${Math.round(x)},${Math.round(y)}</button>${[u,v].map((n,j)=>`<input type="number" aria-label="${i+1} ${j?'Z':'X'}" data-row="${i}" data-col="${j+2}" step="any" value="${n??''}">`).join('')}</div>`).join('');
 }
 function config(){
  return {format:'zth-calibration',version:1,w:frame().w,h:frame().h,mode:state.mode,practice:state.practice,
   rows:state.mode==='plane'?state.rows:G.parseRows($('.zv-poses').value,12),
   K:state.mode==='plane'?null:G.parseRows($('.zv-k').value,5)[0],current:state.mode==='wrist'?G.parseRows($('.zv-current').value,6)[0]:null};
 }
 function compute(cfg){
  if(!cfg||cfg.format!=='zth-calibration'||cfg.version!==1||typeof cfg.practice!=='boolean'||cfg.w!==frame().w||cfg.h!==frame().h)throw Error('CAL');
  if(cfg.mode==='plane'){
   const p=G.plane(cfg.rows);if(cfg.rows.some(([x,y])=>x<0||x>cfg.w||y<0||y>cfg.h))throw Error('POINTS');return p;
  }
  const r=G.handEye(cfg.rows,cfg.mode);
  if(!Array.isArray(cfg.K)||cfg.K.length!==5||!cfg.K.every(Number.isFinite)||cfg.K[0]<=0||cfg.K[1]<=0||cfg.K[2]<0||cfg.K[3]<0||cfg.K[2]>cfg.w||cfg.K[3]>cfg.h||Math.abs(cfg.K[4])>10000)throw Error('INTRINSICS');
  if(cfg.mode==='wrist')G.pose(cfg.current);
  return {...r,map:p=>G.ray(r,p,cfg.K,cfg.current)};
 }
 function solve(cfg=config()){
  const r=compute(cfg);
  invalidate();state.cal=r;
  $('.zv-results').textContent=(state.practice?t('演示数据 · ','Practice · '):'')+
   (r.valid?t('通过','Passed'):t('未通过','Failed'))+' · '+t('留出误差 ','Holdout ')+round(r.error)+' mm'+
   (r.pose?' / '+round(r.angle)+'°\n'+t('最大闭合误差 ','Max closure ')+round(r.max[0])+' mm / '+round(r.max[1])+'°\n'+(state.mode==='fixed'?'Base ← Camera':'Tool ← Camera')+'\n'+r.pose.map(round).join(', ')+'\n'+r.errors.map(([d,a],i)=>`#${i+1}　${round(d)} mm · ${round(a)}°`).join('\n'):'\nH\n'+[0,3,6].map(i=>r.h.slice(i,i+3).map(x=>+x.toPrecision(6)).join('  ')).join('\n'))+
   '\n'+t('教学门限 ≤ 5 mm，姿态误差 ≤ 1°。','Lab limits ≤ 5 mm and ≤ 1° for poses.');
  $('.zv-results').classList.toggle('zv-error',!r.valid);
  msg(r.valid?t('验算通过。请检查目标和坐标。','Check passed. Verify the target and coordinates.'):hints.CAL,!r.valid);
  if(r.valid)state.tool='edit';refresh();
 }
 function resetCal(){
  invalidate();state.practice=false;state.rows=[];state.mode=$('.zv-mode').value;state.tool=state.mode==='plane'?'points':'edit';activeId=-1;
  for(const s of ['.zv-poses','.zv-k','.zv-current'])$(s).value='';
  table();refresh();
 }
 function practice(){
  resetCal();const {w,h}=frame();state.practice=true;
  if(state.mode==='plane'){
   state.rows=[[.08*w,.08*h,320,20],[.92*w,.08*h,720,20],[.92*w,.92*h,720,340],[.08*w,.92*h,320,340],[w/2,h/2,520,180]];
   table();
  }else{
   const e=G.example(state.mode);
   $('.zv-poses').value=e.rows.map(a=>a.join(',')).join('\n');$('.zv-k').value=[w*1.6,w*1.6,w/2,h/2,0].join(',');$('.zv-current').value=e.current.join(',');
  }
  solve();
 }
 function ticket(){
  if(state.imported)return state.imported;
  const b=selected(),f=frame(),r=state.cal;
  if(!b||!f||!r?.valid)throw Error('CAL');
  const [u,v]=b.pin||[b.x+b.w/2,b.y+b.h/2],target=r.map([u*f.w,v*f.h]).map(round);
  return L.validateTicket({format:'zth-pick',version:1,name:b.name,source:b.source,score:b.score,mode:state.mode,practice:state.practice,
   target,error:round(r.max?.[0]??r.error),angle:round(r.max?.[1]??0),bin:$('.zv-bin').value});
 }
 function output(){
  const out=$('.zv-ticket');let ready=false,valid=false;
  try{
   const r=ticket(),[x,z]=r.target,delta=+$('.zv-offset').value;
   valid=true;ready=G.checkTarget([x+delta,z]);
   out.innerHTML=`<strong>${escape(caption(r.name))} → ${r.bin}</strong>
    <div>X ${x.toFixed(1)} · Z ${z.toFixed(1)} mm</div><small>${r.source.toUpperCase()} ${r.score===null?'':Math.round(r.score*100)+'%'} / ${r.mode} / ${r.error} mm / ${r.angle}°</small>
    <p>${r.practice?t('演示标定 · 无实物精度含义','Practice geometry only'):t('用户提供的几何数据 · 未经实机验证','User geometry · unverified on hardware')}</p>
    ${delta?`<p>${t('仅仿真加偏移，交接单保留原坐标。','Offset applies to simulation only. Ticket retains the original coordinates.')}</p>`:''}${!ready?escape(hints.OUTSIDE):''}`;
  }catch(e){out.textContent=!selected()?t('请采纳或手动画一个框，或直接读取交接单。','Accept or draw a box, or load a ticket.'):(hints[e.message]||hints.CAL);}
  disable('send',!ready||!$('.zv-confirm').checked);disable('export',!valid);
 }
 function refresh(){
  const f=frame(),b=selected(),n=state.step;
  $('.zv-source').textContent=stream?t('● 相机开启','● Live video'):state.imported?t('交接单','Ticket'):f?(f.sample?t('示例','Example'):t('本地','Local'))+' · '+(state.index+1)+' / '+state.frames.length:t('本机离线','Offline');
  all('[data-page]').forEach(el=>el.hidden=+el.dataset.page!==n);
  all('.zv-steps button').forEach((el,i)=>el.setAttribute('aria-selected',n===i));
  $('.zv-transport').hidden=!stream;video.hidden=!stream||scanning;canvas.hidden=!scanning&&(!f||!!stream);
  $('.zv-empty').hidden=!!f||!!stream;
  $('.zv-camera').hidden=!stream;
  $('.zv-tools').hidden=!f||!!stream||!n||!!state.imported;
  $('.zv-size').textContent=stream?video.videoWidth+' × '+video.videoHeight:f?f.w+' × '+f.h+' px':'—';
  $('.zv-frames').innerHTML=state.frames.map((a,i)=>`<button data-frame="${i}" aria-pressed="${i===state.index}">${String(i+1).padStart(2,'0')} ${a.split} ${a.reviewed?'✓':a.dirty?'•':''}</button>`).join('');
  const count=s=>state.frames.filter(x=>x.split===s).length;
  $('.zv-count').textContent=`train ${count('train')}  /  val ${count('val')}  /  test ${count('test')}　·　${state.frames.filter(x=>x.reviewed).length}/${state.frames.length} ✓`;
  $('.zv-review').checked=!!f?.reviewed;$('.zv-split').value=f?.split||'train';
  $('.zv-review').disabled=$('.zv-split').disabled=!f;
  $('.zv-read').textContent=state.imported?t('交接单不含原图。切换帧即可返回标注。','Ticket contains no image. Select a frame to return.'):
   state.tool==='points'&&f?t('点击点位 '+(activeId>=0?activeId+1:state.rows.length+1)+' · 手动采点后输入毫米坐标。','Click point '+(activeId>=0?activeId+1:state.rows.length+1)+' and enter its coordinates in mm.'):
   state.tool==='draw'?t('从一个角拖到对角画框。','Drag diagonally to draw a box.'):
   state.tool==='pin'?t('在选中框内单击，调整十字标记。','Click inside the selected box to set the pick point.'):
   b?t('拖动框可移动，拖右下角可缩放。','Drag inside to move or drag the bottom right to resize.'):'';
  $('.zv-suggestions').innerHTML=visible().map((p,i)=>`<button data-accept="${i}">＋ ${escape(caption(p.name))}　${Math.round(p.score*100)}%</button>`).join('')||(!f?.ran?'':t('没有超过阈值的框。试试降低阈值。','No detections above the threshold. Try lowering it.'));
  const boxes=f?.boxes.map((p,i)=>`<button aria-pressed="${i===state.selection}" data-box="${i}">${i+1} · ${escape(caption(p.name))}　${Math.round(p.w*f.w)} × ${Math.round(p.h*f.h)}</button>`).join('')||'—';
  $('.zv-boxes').innerHTML=boxes;$('.zv-queue').innerHTML=state.imported?'':boxes;
  $('.zv-bin').disabled=!!state.imported;
  $('.zv-hand').hidden=state.mode==='plane';$('.zv-plane').hidden=state.mode!=='plane';$('.zv-now').hidden=state.mode!=='wrist';
  $('.zv-method').textContent=state.mode==='fixed'?t('相机固定，标定板随工具移动。求相机到基座变换。','Camera fixed, board on tool. Solve camera to base.'):t('相机随工具移动，标定板固定。求相机到工具变换。','Camera on tool, board fixed. Solve camera to tool.');
  actions('scan')[0].textContent=scanning?t('暂停识别','Pause inference'):t('连续识别','Live detection');
  for(const k of ['draw','edit','pin'])actions(k)[0].setAttribute('aria-pressed',state.tool===k);
  for(const k of ['sample','files','camera','drop','detect','readLabels','example','restart','solve','calIn','labels'])disable(k,busy||pending||!!stream||(!f&&!['files','sample','camera'].includes(k)));
  for(const k of ['pin','remove','rename'])disable(k,!b);
  disable('calOut',!state.cal?.valid);disable('undo',!f?.history.length);
  disable('acceptAll',!visible().length);disable('prev',!n);disable('next',n===3||!f||!!stream);
  output();paint();
 }

 function addFrame(source,w,h,sample=false){
  const k=Math.min(1,2048/Math.max(w,h)),width=Math.round(w*k),height=Math.round(h*k);
  if(width<24||height<24||!Number.isFinite(width+height))throw Error('FILE');
  if(state.frames.length>=24||state.frames.reduce((n,a)=>n+a.w*a.h,width*height)>24000000)throw Error('LIMIT');
  const image=document.createElement('canvas');image.width=width;image.height=height;
  const g=image.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,width,height);g.drawImage(source,0,0,width,height);
  state.frames.push({image,w:width,h:height,sample,boxes:[],history:[],predictions:[],split:'train',reviewed:false,dirty:false,ran:false});
  showFrame(state.frames.length-1);
 }
 async function addFile(file,sample=false){
  if(file.size>16*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('FILE');
  const raw=await file.slice(0,16).arrayBuffer(),b=new Uint8Array(raw);
  if(!((b[0]===255&&b[1]===216)||(b[0]===137&&b[1]===80)||(b[0]===82&&b[8]===87)))throw Error('FILE');
  const bitmap=await createImageBitmap(file);
  try{if(!disposed&&dlg.open)addFrame(bitmap,bitmap.width,bitmap.height,sample);}finally{bitmap.close();}
 }
 function stop(){
  serial++;pending=false;clearTimeout(liveTimer);scanning=false;
  if(stream)stream.getTracks().forEach(track=>track.stop());
  stream=null;video.srcObject=null;
  if(frame()){canvas.width=frame().w;canvas.height=frame().h;}
  if(!disposed)refresh();
 }
 async function start(id){
  stop();pending=true;refresh();const request=serial;
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('CAMERA');
   if(bridge&&!await bridge.camera(true)){msg(t('相机保持关闭。','Camera remains off.'));return;}
   if(request!==serial||disposed||!dlg.open||document.hidden){if(bridge)await bridge.camera(false);return;}
   const feed=await navigator.mediaDevices.getUserMedia({audio:false,video:{width:{ideal:1280},height:{ideal:720},...(id?{deviceId:{exact:id}}:{})}});
   if(request!==serial||disposed||!dlg.open||document.hidden){feed.getTracks().forEach(x=>x.stop());return;}
   stream=feed;video.srcObject=feed;video.muted=true;await video.play();
   const track=feed.getVideoTracks()[0],devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput');
   if(request!==serial)return;
   track.onended=()=>{if(feed===stream){stop();msg(hints.CAMERA,true);}};
   $('.zv-camera').replaceChildren(...devices.map((d,i)=>new Option(d.label||'Camera '+(i+1),d.deviceId)));
   $('.zv-camera').value=track.getSettings().deviceId||'';
   msg(t('视频开启 · 拍一帧后再复核标注。','Video on. Capture a frame to review labels.'));
  }catch{if(request===serial){stop();msg(hints.CAMERA,true);}}
  finally{if(request===serial){pending=false;refresh();}if(bridge&&request===serial)void bridge.camera(false).catch(()=>{});}
 }
 function jpeg(f){
  return new Promise((resolve,reject)=>f.image.toBlob(b=>b?resolve(b):reject(Error('FILE')),'image/jpeg',.95));
 }
 async function predict(image){
  if(!bridge)throw Error('NATIVE');
  const pad=document.createElement('canvas');pad.width=pad.height=640;
  const ratio=640/Math.max(image.width,image.height),width=Math.max(1,Math.floor(image.width*ratio+.00001)),height=Math.max(1,Math.floor(image.height*ratio+.00001));
  const g=pad.getContext('2d');g.fillStyle='#727272';g.fillRect(0,0,640,640);g.drawImage(image,0,0,width,height);
  const pixels=new Uint8Array(g.getImageData(0,0,640,640).data.buffer);
  try{return await bridge.detect({pixels,width,height});}catch{throw Error('PREDICT');}
 }
 async function scan(token){
  if(!stream||!scanning||serial!==token)return;
  if(busy){liveTimer=setTimeout(()=>scan(token),300);return;}
  const image=document.createElement('canvas');image.width=video.videoWidth;image.height=video.videoHeight;
  image.getContext('2d').drawImage(video,0,0);busy=true;
  try{
   const start=performance.now(),found=await predict(image);if(serial!==token||!stream||!scanning)return;
   canvas.width=image.width;canvas.height=image.height;ctx.drawImage(image,0,0);
   const visible=found.filter(x=>x.score>=+$('.zv-thr').value/100);
   for(const b of visible)overlay(b,caption(b.name)+' '+Math.round(b.score*100)+'%','#87fcd4',false);
   msg(t('抽帧识别 · ','Sampled video · ')+visible.length+'　/　'+Math.round(performance.now()-start)+' ms　'+t('拍摄时会取最新一帧','Capture takes a fresh frame'));
   liveTimer=setTimeout(()=>scan(token),300);
  }catch(e){if(serial===token){scanning=false;fail(e);}}finally{busy=false;if(!disposed)refresh();}
 }
 async function detect(){
  const f=frame();if(!f||busy)return;
  busy=true;refresh();msg(t('YOLOX 正在本机识别…','Running YOLOX locally…'));const start=performance.now();
  try{
   const boxes=await predict(f.image);
   if(!state.frames.includes(f))return;
   f.predictions=boxes.map(b=>({...b,source:'yolox'}));f.ran=true;
   if(f===frame())msg(`YOLOX · ${visible().length} ${t('个可见框','visible boxes')} · ${Math.round(performance.now()-start)} ms`);
  }finally{busy=false;if(!disposed)refresh();}
 }
 function accept(items){
  const f=frame(),newBoxes=items.filter(b=>!f.boxes.some(a=>a.name===b.name&&Math.abs(a.x-b.x)+Math.abs(a.y-b.y)+Math.abs(a.w-b.w)+Math.abs(a.h-b.h)<.001));
  if(newBoxes.length+f.boxes.length>100)throw Error('LABELS');
  if(newBoxes.length){snapshot();f.boxes.push(...newBoxes.map(b=>({...b})));select(f.boxes.length-1);state.tool='edit';refresh();}
  else msg(t('当前框已经采纳。','Already accepted.'));
 }
 function pos(e){
  const r=canvas.getBoundingClientRect();return [clamp((e.clientX-r.left)/r.width),clamp((e.clientY-r.top)/r.height)];
 }
 function contains(b,[x,y]){return x>=b.x&&y>=b.y&&x<=b.x+b.w&&y<=b.y+b.h;}
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||stream||!frame()||!state.step||state.imported)return;
  const p=pos(e),f=frame(),b=selected();canvas.setPointerCapture(e.pointerId);
  if(state.tool==='points'&&state.step===2){
   const i=activeId>=0?activeId:state.rows.length;
   if(i<5){
    state.rows[i]=[round(p[0]*f.w),round(p[1]*f.h),...(state.rows[i]?.slice(2)||[null,null])];activeId=-1;
    invalidate();table();if(state.rows.length===5)state.tool='edit';refresh();
   }return;
  }
  if(state.tool==='pin'&&b){
   if(!contains(b,p)){msg(t('请点在选中框内。','Click inside the selected box.'),true);return;}
   snapshot();b.pin=p;refresh();return;
  }
  if(state.tool==='draw'){drag={type:'draw',p};return;}
  const rect=canvas.getBoundingClientRect(),resize=b&&Math.hypot((p[0]-b.x-b.w)*rect.width,(p[1]-b.y-b.h)*rect.height)<16;
  const index=resize?state.selection:f.boxes.findLastIndex(q=>contains(q,p));
  if(index<0)return;
  select(index);drag={type:resize?'resize':'move',p,old:{...selected()}};refresh();
 });
 canvas.addEventListener('pointermove',e=>{
  if(!frame()||stream)return;
  const [u,v]=pos(e);$('.zv-xy').textContent=`U ${Math.round(u*frame().w)} · V ${Math.round(v*frame().h)} px`;
  if(!drag||!e.isPrimary)return;
  const {old,p,type}=drag;drag.preview=null;
  try{
   if(type==='draw')drag.preview=L.box(p,[u,v],$('.zv-class').value.trim());
   if(type==='resize'&&u>old.x&&v>old.y)drag.preview=L.box([old.x,old.y],[u,v],old.name);
   if(type==='move'){
    const x=Math.min(1-old.w,clamp(old.x+u-p[0])),y=Math.min(1-old.h,clamp(old.y+v-p[1]));
    if(Math.abs(x-old.x)+Math.abs(y-old.y)>.0001)drag.preview={...old,x,y,pin:null,score:null,source:'manual'};
   }
  }catch{}
  paint();
 });
 canvas.addEventListener('pointerup',e=>{
  if(!drag||!e.isPrimary||!frame())return;
  const {preview,type}=drag;drag=null;
  if(preview&&frame().boxes.length<100+(type==='draw'?0:1)){
   snapshot();if(type==='draw'){frame().boxes.push(preview);select(frame().boxes.length-1);}else frame().boxes[state.selection]=preview;
   state.tool='edit';refresh();
  }else if(type!=='move'){msg(hints.BOX,true);paint();}
 });
 canvas.onpointercancel=()=>{drag=null;paint();};
 function save(name,data){
  const a=document.createElement('a'),blob=data instanceof Blob?data:new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  a.href=URL.createObjectURL(blob);a.download=name;dlg.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 }
 function file(accept,multiple,callback){
  const input=document.createElement('input');input.type='file';input.accept=accept;input.multiple=multiple;
  input.onchange=async()=>{if(!input.files.length||disposed||!dlg.open)return;
   try{await callback([...input.files]);}catch(e){fail(e);}
  };input.click();
 }
 async function read(f){
  if(!f||f.size>180000)throw Error('FILE');
  return (await f.text()).replace(/^\uFEFF/,'');
 }
 async function execute(k){
  if(k==='close'){close();return;}
  if(k==='guide'){$('.zv-guide').open=!$('.zv-guide').open;$('.zv-wrap').scrollTop=0;return;}
  if(k==='prev'||k==='next'||k.startsWith('step')){view(k==='prev'?state.step-1:k==='next'?state.step+1:+k.slice(-1));return;}
  const f=frame();
  if(k==='camera')return start();
  if(k==='stop'){stop();msg(t('相机已关闭。','Camera stopped.'));return;}
  if(k==='snap'&&stream){addFrame(video,video.videoWidth,video.videoHeight);view(1);return;}
  if(k==='scan'){
   scanning=!scanning;clearTimeout(liveTimer);serial++;
   if(scanning){canvas.width=video.videoWidth;canvas.height=video.videoHeight;ctx.drawImage(video,0,0);msg(t('正在识别视频帧…','Detecting frames…'));void scan(serial);}
   else msg(t('连续识别已暂停，相机仍在预览。','Inference paused. Camera still on.'));
   refresh();return;
  }
  if(k==='sample'){
   if(!bridge)throw Error('NATIVE');
   busy=true;refresh();try{await addFile(new Blob([await bridge.sample()],{type:'image/jpeg'}),true);if(!disposed)view(1);}finally{busy=false;refresh();}return;
  }
  if(k==='files')return file('image/jpeg,image/webp,image/png',true,async files=>{
   if(files.length+state.frames.length>24)throw Error('LIMIT');
   busy=true;refresh();try{for(const f of files)await addFile(f);view(1);}finally{busy=false;refresh();}
  });
  if(k==='drop'||k==='clear'){
   if(!confirm(t('移除后未导出的图片、标注和标定将丢失，继续吗？','Remove frames, annotations and calibration that have not been exported?')))return;
   stop();if(k==='clear'){state.frames=[];$('.zv-offset').value=0;$('.zv-shift').value=0;$('.zv-thr').value=40;$('.zv-score').value='40%';$('.zv-bin').value='A';$('.zv-class').value='part';}
   else state.frames.splice(state.index,1);showFrame(state.frames.length-1);view(0);return;
  }
  if(k==='detect')return detect();
  if(k==='acceptAll')return accept(visible());
  if(['pin','draw','edit'].includes(k)){state.tool=k;activeId=-1;refresh();return;}
  if(k==='undo'&&f.history.length){f.boxes=JSON.parse(f.history.pop());f.reviewed=false;f.dirty=true;select(f.boxes.length-1);}
  if(k==='remove'&&selected()){snapshot();f.boxes.splice(state.selection,1);select(f.boxes.length-1);}
  if(k==='rename'&&selected()){
   const name=$('.zv-class').value.trim();if(!L.clean(name))throw Error('BOX');
   snapshot();Object.assign(selected(),{name,source:'manual',score:null});
  }
  if(k==='labels'){
   const names=labels(),out=$('.zv-txt');out.hidden=!out.hidden;
   out.textContent=names.map((s,i)=>i+' = '+s).join('\n')+'\n\n'+L.yolo(f.boxes,names);
  }
  if(k==='readLabels')return file('.txt',true,async files=>{
   const namesFile=files.find(a=>a.name.toLowerCase()==='classes.txt'),txt=files.filter(x=>x!==namesFile);
   if(txt.length!==1)throw Error('LABELS');
   const names=namesFile?(await read(namesFile)).trim().split(/\r?\n/).map(x=>x.trim()):[$('.zv-class').value.trim()];
   const boxes=L.parse(await read(txt[0]),names);
   if(f.boxes.length&&!confirm(t('替换本帧标注？可撤销。','Replace these labels? Undo is available.')))return;
   snapshot();f.boxes=boxes;select(boxes.length-1);refresh();
  });
  if(k==='dataset'){
   if(!state.frames.length||state.frames.some(x=>!x.reviewed))throw Error('REVIEW');
   if(!confirm(t('包含本次所有原始画面内容（转为 JPEG）与标签。已确认无隐私内容并导出？','Export all frame content as JPEG with labels? Check for private content first.')))return;
   const batch=state.frames.map(x=>({...x,boxes:structuredClone(x.boxes)}));
   for(const f of batch)f.jpeg=new Uint8Array(await (await jpeg(f)).arrayBuffer());
   save('ZTH-detection.zip',L.zip(L.records(batch)));
   msg(t('已请求下载。关闭前请核对保存位置。','Download requested. Verify the saved location before leaving.'));
  }
  if(k==='restart')resetCal();
  if(k==='example')practice();
  if(k==='solve')solve();
  if(k==='csv')return file('.csv,.txt',false,async ([f])=>{const raw=await read(f);G.parseRows(raw,12);invalidate();state.practice=false;$('.zv-poses').value=raw;refresh();});
  if(k==='calOut')save('ZTH-calibration.json',config());
  if(k==='calIn')return file('.json',false,async ([f])=>{
   const cfg=JSON.parse(await read(f));compute(cfg);
   if(!confirm(t('仅可用于同一安装位置、镜头、裁切和分辨率。确认一致？','Same mount, lens, crop and resolution?')))return;
   $('.zv-mode').value=cfg.mode;resetCal();state.practice=cfg.practice;
   if(cfg.mode==='plane'){state.rows=cfg.rows;table();}else{
    $('.zv-poses').value=cfg.rows.map(x=>x.join(',')).join('\n');$('.zv-k').value=cfg.K.join(',');$('.zv-current').value=cfg.current?.join(',')||'';
   }
   solve();
  });
  if(k==='export')save('ZTH-pick.json',ticket());
  if(k==='import')return file('.json',false,async ([f])=>{
   const r=L.validateTicket(JSON.parse(await read(f)));rewrite();state.imported=r;$('.zv-bin').value=r.bin;refresh();
   msg(t('已载入交接单。未载入图片。','Ticket loaded without image.'));
  });
  if(k==='send'&&dispatch&&$('.zv-confirm').checked){
   const r=ticket(),offset=+$('.zv-offset').value;
   if(!G.checkTarget([r.target[0]+offset,r.target[1]]))throw Error('OUTSIDE');
   dispatch(r,offset);close();return;
  }
  refresh();
 }
 dlg.addEventListener('input',e=>{
  const el=e.target;
  if(el.matches('.zv-thr')){$('.zv-score').value=el.value+'%';refresh();}
  if(el.matches('.zv-offset')){$('.zv-shift').value=el.value;$('.zv-confirm').checked=false;output();}
  if(el.matches('.zv-poses,.zv-current,.zv-k,[data-row]')){
   if(el.hasAttribute('data-row'))state.rows[+el.dataset.row][+el.dataset.col]=el.value===''?null:Number(el.value);
   invalidate();output();disable('calOut',true);
  }
 });
 dlg.addEventListener('change',e=>{
  const el=e.target;
  if(el.matches('.zv-mode'))resetCal();
  if(el.matches('.zv-camera'))void start(el.value);
  if(el.matches('.zv-bin')){$('.zv-confirm').checked=false;output();}
  if(el.matches('.zv-confirm'))output();
  if(el.matches('.zv-split')){frame().split=el.value;frame().dirty=true;refresh();}
  if(el.matches('.zv-review')){frame().reviewed=el.checked;refresh();}
 });
 dlg.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  e.stopPropagation();const d=b.dataset;
  try{
   if(d.zv)void execute(d.zv).catch(fail);
   if(d.frame!==undefined&&+d.frame!==state.index)showFrame(+d.frame);
   else if(d.frame!==undefined&&state.imported){rewrite();refresh();}
   if(d.point!==undefined){state.tool='points';activeId=+d.point;refresh();}
   if(d.box!==undefined){select(+d.box);state.tool=state.step===3?'pin':'edit';refresh();}
   if(d.accept!==undefined)accept([visible()[+d.accept]]);
  }catch(err){fail(err);}
 });
 function close(){stop();dlg.close();launch?.focus({preventScroll:true});}
 function hidden(){if(document.hidden&&(stream||pending)){stop();msg(t('已停止后台视频。','Background video stopped.'));}}
 dlg.addEventListener('cancel',e=>{e.preventDefault();close();});
 dlg.addEventListener('close',()=>{if(stream||pending)stop();});
 document.addEventListener('visibilitychange',hidden);root.addEventListener('pagehide',stop);
 function dispose(){
  disposed=true;stop();state.frames=[];document.removeEventListener('visibilitychange',hidden);root.removeEventListener('pagehide',stop);
  dlg.remove();
 }
 const open=()=>{if(!dlg.open)dlg.showModal();refresh();if(!frame()&&!state.imported)view(0);};
 return {open,dispose,close};
}
root.ZthStation={create};
})(window);

