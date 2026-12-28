(function(root){'use strict';const C=root.RoboticsCore,Content=root.RoboticsCourses,E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function mount(host,{language='zh',kind='arm',onReport,onAnswer,initialLesson=0}={}){const en=language==='en',tr=(z,e)=>en?e:z,pair=x=>x[en?1:0];let s=C.create(kind),lessonIndex=initialLesson,view,raf=0,last=0,disposed=false,readAt=0,notes='',samples=[],attempts=[];const title=k=>({arm:tr('机械臂','Robot arm'),dog:tr('机械狗','Quadruped'),drone:tr('无人机','Quadrotor')})[k];const q=x=>host.querySelector(x);
host.innerHTML=`<section class="robotics-head"><div><span class="robotics-eyebrow">ROBOTICS · LEARN / CONTROL / VERIFY</span><h1>${tr('把机器人原理，变成可操作的过程。','Turn robot principles into an inspectable process.')}</h1><p>${tr('原创教学模型 · 米/秒/弧度 · Y向上 · 软件暂停不等于真实急停','Original teaching models · metres/seconds/radians · Y-up · pause is not a physical emergency stop')}</p></div><div class="robotics-kinds">${['arm','dog','drone'].map(k=>`<button data-robot-kind="${k}" aria-pressed="${s.kind===k}">${title(k)}</button>`).join('')}</div></section><div class="zv-launch"><div><small>VISION / 01</small><strong>${tr('从摄像头到三维抓取','Camera to 3D picking')}</strong></div><button data-station>${tr('打开视觉工作站 ↗','Open vision station ↗')}</button></div><details class="vision52"></details><div class="robotics-workspace"><section class="robotics-stage-card"><div class="robotics-stage" role="region" aria-label="${tr('三维操作空间','3D work area')}"></div><div class="rt-quick"><span>◉</span><input type="range" aria-label="${tr('模型下方回放','Model timeline')}" min="0" max="0" value="0"><output>0 s</output><button data-tape="live">${tr('现场','Live')}</button></div><div class="robotics-toolbar"><button data-robot-action="play">${tr('开始 / 暂停','Play / pause')}</button><button data-robot-action="step">${tr('单步 0.02 s','Step 0.02 s')}</button><button data-robot-action="reset">${tr('复位模型','Reset model')}</button><button data-robot-action="home">${tr('恢复视角','Reset camera')}</button><button data-robot-action="follow" aria-pressed="true">${tr('跟随视角：开','Follow camera: on')}</button><button data-robot-action="mission" class="primary">${tr('执行成品任务','Run project mission')}</button></div><p class="robotics-pointer-hint">${tr('拖动背景旋转，滚轮缩放；点击台面或拖动目标球设置目标。高度使用右侧Y滑块。暂停后也能检查视角。','Drag background to orbit, wheel to zoom; click the surface or drag the target ball. Set height with Y. You can inspect while paused.')}</p><div class="robotics-telemetry" aria-live="polite"></div><section class="rt-tape"></section><div class="robotics-events"></div></section><aside class="robotics-controls"></aside></div><section class="robotics-learning"><header><div><span class="robotics-eyebrow">ZERO → ONE</span><h2>${tr('按顺序学，再用证据说明结果','Learn in sequence and explain results with evidence')}</h2></div><select id="robot-lesson" aria-label="${tr('课程步骤','Lesson step')}"></select></header><div class="robotics-reading"></div><div class="robotics-evidence"><label>${tr('你的观察、条件与下一步实测计划（私有）','Your observations, conditions and physical-test plan (private)')}<textarea id="robot-note" maxlength="10000" rows="5"></textarea></label><div class="robotics-toolbar"><button data-robot-action="record" class="primary">${tr('保存课程与仿真记录','Save lesson and simulation record')}</button><button data-robot-action="download">${tr('下载私有 JSON 报告','Download private JSON report')}</button></div><p id="robot-feedback" role="status"></p></div></section>`;
// Session-local, bounded capture. Looking back never changes the live controller or evidence.
let cursor=-1, reference=null;
const tape=q('.rt-tape');
tape.innerHTML=`<header><b>${tr('运动回放','Motion review')}</b><span class="rt-clock"></span><button data-tape="pin">${tr('保留为对照','Pin run')}</button><button data-tape="live">${tr('回到现场','Live')}</button></header>
<svg viewBox="0 0 480 74" role="img" aria-label="${tr('实线为本次运动，虚线为对照','Solid current run, dashed reference')}"><path d="M0 12H480M0 37H480M0 62H480" stroke="#ffffff25"/><path class="rt-old" stroke="#ffbd71" stroke-dasharray="4 4"/><path class="rt-line" stroke="#70e5c0"/><path class="rt-marker" stroke="#fff"/></svg>
<input type="range" data-tape="seek" min="0" max="0" value="0" aria-label="${tr('拖动回看模型','Scrub the model')}"><div class="rt-info"></div><footer><button data-tape="base">${tr('① 标准任务','① Baseline')}</button><button data-tape="test"></button><button data-tape="clear">${tr('清除对照','Clear reference')}</button></footer><div class="rt-guide"></div>`;
const rt=k=>tape.querySelector(k), seek=rt('input'),quick=q('.rt-quick input');
function measure(a){
 if(a.kind==='arm')return C.fk(a.q).y;
 if(a.kind==='dog')return a.dog.feet.filter(f=>f.contact).length;
 return a.drone.y;
}
function capture(){
 const prev=samples.at(-1);
 if(prev&&s.time-prev.time<.048&&s.running)return;
 if(prev&&s.time===prev.time)samples.pop();
 samples.push(JSON.parse(JSON.stringify(s)));
 if(samples.length>1200)samples.shift();
}
function showTape(){
 const a=samples[cursor]||s, dog=a.kind==='dog', arm=a.kind==='arm';
 const unit=dog?'':' m',dec=dog?0:3;
 const label=dog?tr('支撑足数','Stance feet'):arm?tr('末端高度','Tool Y'):tr('飞行高度','Altitude');
 const old=reference?.kind===a.kind?reference:null;
 const start=samples[0]?.time||0, end=Math.max(.1,s.time,old?.end||0), max=dog?4:Math.max(.5,...samples.map(measure),old?.peak||0);
 const x=t=>480*t/end, y=v=>68-62*Math.max(0,v)/max;
 function path(arr){return arr.map(([t,v],i)=>(i?'L':'M')+x(t).toFixed(1)+' '+y(v).toFixed(1)).join(' ');}
 rt('.rt-line').setAttribute('d',path(samples.map(f=>[f.time,measure(f)])));
 rt('.rt-old').setAttribute('d',path(old?.points||[]));
 rt('.rt-marker').setAttribute('d','M'+Math.min(479,x(a.time))+' 2v70');
 seek.max=Math.max(0,samples.length-1);seek.value=cursor<0?seek.max:cursor;seek.disabled=samples.length<2;quick.max=seek.max;quick.value=seek.value;quick.disabled=seek.disabled;q('.rt-quick output').textContent=(cursor>=0?tr('回看 ','Review '):'')+a.time.toFixed(2)+' s';
 rt('[data-tape=pin]').disabled=samples.length<2;rt('[data-tape=clear]').disabled=!old;
 rt('.rt-clock').textContent=(cursor<0?(s.running?'● LIVE ':tr('现场 ','Live ')):tr('回看 ','Review '))+a.time.toFixed(2)+' s';
 const pair=old?.points.reduce((best,p)=>Math.abs(p[0]-a.time)<Math.abs(best[0]-a.time)?p:best);
 const delta=pair&&Math.abs(pair[0]-a.time)<.11&&a.time<=old.end+.001?tr(' · 差值约 ',' · Δ ≈ ')+(measure(a)-pair[1]).toFixed(dec)+unit:'';
 rt('.rt-info').textContent=label+' '+measure(a).toFixed(dec)+unit+' · '+start.toFixed(1)+'–'+end.toFixed(1)+' s'+(old?tr(' · 橙色对照 ',' · Amber reference ')+old.end.toFixed(2)+' s'+delta:'')+(arm?(a.held?tr(' · 已夹住',' · Attached'):tr(' · 未夹持',' · Open / free')):dog?' · X '+a.dog.x.toFixed(2)+' m':' · '+tr('已过航点 ','Waypoints ')+a.drone.waypoint);
 rt('[data-tape=test]').textContent=arm?tr('② 抓取偏高','② High grasp'):dog?tr('② 改为慢走','② Walk gait'):tr('② 增加载荷','② Add mass');
 rt('.rt-guide').textContent=cursor>=0?tr('正在回看。控制、记录和报告使用现场状态，继续操作会回到现场。','Review only. Controls and reports use the live state. Continuing returns to live.'):arm?tr('先跑①，再跑②。回看闭爪时刻，末端高了 20 cm，物块还跟着走吗？','Run ① then ②. Scrub to closure. Does the block follow when the tool is 20 cm higher?'):dog?tr('先跑①，再跑②。对比同一时刻的支撑足数和 2 m 用时。步长和周期保持一致。','Run ① then ②. Compare stance count and 2 m time at fixed stride and period.'):tr('先跑①，再跑②。质量从 1 kg 改为 1.6 kg，比较爬升曲线和电机输出。','Run ① then ②. Compare climb and motor output at 1 kg and 1.6 kg.');
}
function pin(){
 if(samples.length>1)reference={kind:s.kind,end:s.time,peak:Math.max(...samples.map(measure)),points:samples.map(f=>[f.time,measure(f)])};
}
function experiment(key){
 if(key==='base'||key==='test'){
  if(key==='test'&&!reference)pin();
  if(key==='base')reference=null;
  reset();
  if(key==='test'){if(s.kind==='arm')s.options.graspFault=true;else if(s.kind==='dog')s.options.gait='walk';else s.options.mass=1.6;}
  void action('mission');return;
 }
 if(key==='clear')reference=null;
 if(key==='pin')pin();
 if(key==='live'){cursor=-1;telemetry();}
 showTape();schedule();
}


function options(){const input=(id,label,value,min,max,step)=>`<label>${label}<input data-robot-option="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"><output data-robot-value="${id}">${value}</output></label>`,check=(id,label)=>`<label class="robotics-check"><input type="checkbox" data-robot-fault="${id}" ${s.options[id]?'checked':''}>${label}</label>`;let html=`<h2>${title(s.kind)} · ${tr('控制台','Controls')}</h2>`;if(s.kind==='arm')html+=['x','y','z'].map((axis,i)=>input('target-'+axis,tr('手动目标 ','Manual target ')+axis.toUpperCase()+' / m',s.target[axis],i===1?.08:-1.3,i===1?1.3:1.3,.01)).join('')+input('grip',tr('夹爪闭合量','Gripper closure'),s.grip,0,1,.05)+`<label>${tr('逆解分支','IK branch')}<select data-robot-select="elbow"><option value="-1">${tr('肘上','Elbow up')}</option><option value="1">${tr('肘下','Elbow down')}</option></select></label>`+check('reachFault',tr('注入不可达目标','Inject unreachable target'))+check('graspFault',tr('注入抓取高度偏差','Inject grasp-height error'));
if(s.kind==='dog')html+=`<label>${tr('步态','Gait')}<select data-robot-select="gait"><option value="trot">Trot</option><option value="walk">Walk</option></select></label>`+input('stride',tr('步长 / m','Stride / m'),s.options.stride,.02,.3,.01)+input('period',tr('周期 / s','Period / s'),s.options.period,.4,3,.1)+input('height',tr('机身高度 / m','Torso height / m'),s.options.height,.2,.41,.01)+input('lift',tr('步高 / m','Foot lift / m'),s.options.lift,.01,.12,.005)+`<p>${tr('在地面点击目标。绿色足端为计划支撑相，黄色为摆动相；不是实测接触力。','Click a ground target. Green feet indicate scheduled stance, yellow swing; these are not measured contact forces.')}</p>`;
if(s.kind==='drone')html+=['x','y','z'].map((axis,i)=>input('target-'+axis,tr('目标 ','Target ')+axis.toUpperCase()+' / m',s.target[axis],i===1?0:-2,i===1?2.5:2,.05)).join('')+input('mass',tr('质量 / kg','Mass / kg'),s.options.mass,.6,2,.1)+input('wind',tr('水平风扰 / m·s⁻¹','Horizontal disturbance / m·s⁻¹'),s.options.wind,-2,2,.2)+check('motorFault',tr('一号电机失效','Motor 1 failure'));
html+=input('speed',tr('仿真播放倍率','Simulation speed'),s.options.speed,.25,2,.25)+check('obstacle',tr('加入路径障碍','Add a path obstacle'))+`<p class="robotics-limit">${tr('模型边界：机械臂为几何/附着状态；机械狗为平地运动学步态；无人机为简化刚体/PD/推力分配。均不是厂商数字孪生或可直接部署的控制器。','Limits: arm geometry/attachment; flat-ground gait kinematics; simplified drone rigid-body/PD/allocation. These are not vendor digital twins or deployable controllers.')}</p>`;q('.robotics-controls').innerHTML=html;for(const x of host.querySelectorAll('[data-robot-select]'))x.value=String(s.options[x.dataset.robotSelect]);}
function lesson(){const list=Content.courses[s.kind],entry=list[lessonIndex];q('#robot-lesson').innerHTML=list.map((x,i)=>`<option value="${i}" ${i===lessonIndex?'selected':''}>${i+1}. ${E(pair(x.title))}</option>`).join('');q('.robotics-reading').innerHTML=`<div class="robotics-goal"><b>${tr('本节目标','This lesson')}</b><p>${E(pair(entry.goal))}</p><small>${tr('先修：','Prerequisite: ')}${lessonIndex?E(pair(list[lessonIndex-1].title)):tr('不需要先会编程；先认识各部分与控制按钮。','No programming required; first identify parts and controls.')}</small></div><div class="robotics-sections">${entry.sections.map((x,i)=>`<article><span>0${i+1}</span><h3>${E(x[en?1:0])}</h3><p>${E(x[en?3:2])}</p></article>`).join('')}</div><div class="robotics-example"><h3>${tr('推导与示例','Worked example')}</h3><p>${E(pair(entry.example))}</p></div><div class="robotics-task"><h3>${tr('动手任务与证据','Task and evidence')}</h3><p>${E(pair(entry.task))}</p></div><fieldset><legend>${E(pair(entry.quiz))}</legend>${entry.choices.map((x,i)=>`<label class="robotics-check"><input type="radio" name="robot-choice" value="${i}">${E(pair(x))}</label>`).join('')}<button data-robot-action="answer">${tr('检查并记录答案','Check and record answer')}</button><p class="robotics-answer" role="status"></p></fieldset><div class="robotics-toolbar"><button data-robot-action="previous" ${lessonIndex===0?'disabled':''}>← ${tr('上一节','Previous')}</button><button data-robot-action="next" ${lessonIndex===list.length-1?'disabled':''}>${tr('下一节','Next')} →</button><a href="${E(Content.refs[s.kind])}" target="_blank" rel="noreferrer">${tr('官方延伸资料','Official reference')} ↗</a></div>`;}
const statusText=()=>({ready:tr('待开始','Ready'),running:tr('运行中','Running'),complete:tr('软件任务达到判据','Software mission criteria met'),'target-reached':tr('已到达手动目标','Manual goal reached'),unreachable:tr('目标不可达，保留上次姿态','Unreachable; last valid pose held'),'table-collision':tr('几何检查：碰到台面','Geometry check: table collision'),obstacle:tr('障碍触发停止','Obstacle stop'),'grasp-missed':tr('没有完成抓放','Pick/place incomplete'),'hard-landing':tr('硬着陆终止','Hard landing'),'flight-envelope':tr('超出教学飞行包线','Outside teaching flight envelope')})[s.status]||s.status;
function telemetry(){if(cursor<0)capture();showTape();const liveState=s;{const s=samples[cursor]||liveState;const d=s.drone,feet=s.dog.feet,tool=C.fk(s.q);let details=s.kind==='arm'?`TCP: ${tool.x.toFixed(3)}, ${tool.y.toFixed(3)}, ${tool.z.toFixed(3)} m · ${tr('夹持','Attached')}: ${s.held?'✓':'—'} · ${tr('阶段','Phase')} ${Math.min(s.phase+1,9)}/9`:s.kind==='dog'?`X=${s.dog.x.toFixed(3)} m · Z=${s.dog.z.toFixed(3)} m · ${feet.map(x=>x.id+':'+(x.contact?tr('支撑','stance'):tr('摆动','swing'))).join(' · ')}`:`XYZ=${d.x.toFixed(2)}, ${d.y.toFixed(2)}, ${d.z.toFixed(2)} m · V=${Math.hypot(d.vx,d.vy,d.vz).toFixed(2)} m/s · ${tr('电机','Motors')} ${d.motors.map(x=>(100*x).toFixed(0)+'%').join(' / ')}`;q('.robotics-telemetry').innerHTML=`<strong>${E(cursor>=0?tr('回看','Review'):!s.running&&s.status==='running'?tr('已暂停','Paused'):statusText())}</strong><span>t=${s.time.toFixed(2)} s</span><p>${E(details)}</p>`;}q('[data-robot-action="play"]').textContent=s.running?tr('暂停仿真','Pause simulation'):tr('开始 / 继续','Play / resume');q('.robotics-events').textContent=(s.ticket?s.ticket.source.toUpperCase()+' · '+s.ticket.name+' → '+s.ticket.bin+' · X/Z '+s.ticket.target.join(', ')+' mm · ΔX '+s.ticket.offset+' mm | ':'')+(s.visionRun?tr('预测料区 ','Predicted bin ')+s.visionRun.prediction.label+(s.status==='complete'?(s.visionRun.expected===s.visionRun.prediction.label?tr(' · 分拣正确',' · Correct bin'):tr(' · 抓放完成但分错料区',' · Placed in wrong bin')):'')+' | ':'')+s.events.map(x=>x.id+' @ '+x.time.toFixed(2)+'s').join(' → ');}
function schedule(){if(disposed||raf)return;raf=requestAnimationFrame(frame);}function frame(stamp){raf=0;if(disposed)return;const dt=Math.max(0,Math.min((stamp-last)/1000,.2));last=stamp;if(s.running){C.step(s,dt);capture();}view?.draw();if(stamp-readAt>150||!s.running){telemetry();readAt=stamp;}if(s.running)schedule();}
function setTarget(p){delete s.ticket;delete s.visionRun;delete s.pickPath;cursor=-1;s.running=false;s.mode='manual';s.status='ready';const extent=s.kind==='arm'?1.3:s.kind==='dog'?4:2;C.target(s,C.clamp(p.x,-extent,extent),C.clamp(p.y,s.kind==='arm'?.08:0,s.kind==='arm'?1.3:2.5),C.clamp(p.z,-extent,extent));for(const axis of ['x','y','z']){const field=q('[data-robot-option="target-'+axis+'"]');if(field){field.value=s.target[axis];q('[data-robot-value="target-'+axis+'"]')?.replaceChildren(String(s.target[axis].toFixed(2)));}}telemetry();schedule();}
function reset(){const previous=s.kind;s=C.create(previous);cursor=-1;samples=[];options();telemetry();schedule();}
function switchKind(next){notes=q('#robot-note').value;s=C.create(next);panel.hidden=next!=='arm';launch.parentElement.hidden=next!=='arm';cursor=-1;samples=[];reference=null;lessonIndex=0;options();lesson();q('#robot-note').value=notes;host.querySelectorAll('[data-robot-kind]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.robotKind===next)));telemetry();schedule();}
function report(){return{format:'zth-robotics-report',version:1,at:new Date().toISOString(),modelScope:'original teaching approximation; no physical acceptance',lessonId:'robotics13-'+s.kind+'-'+Content.courses[s.kind][lessonIndex].id,lessonTitle:pair(Content.courses[s.kind][lessonIndex].title),simulation:C.snapshot(s),ticket:s.ticket,vision:s.visionRun?{...s.visionRun,correctBin:s.status==='complete'?s.visionRun.prediction.label===s.visionRun.expected:null}:undefined,attempts:attempts.slice(-100),notes:q('#robot-note').value};}
async function action(name){if(['play','step','mission'].includes(name))cursor=-1;if(name==='follow'){view.setFollow(!view.stats().follow);q('[data-robot-action=follow]').textContent=view.stats().follow?tr('跟随视角：开','Follow camera: on'):tr('跟随视角：关','Follow camera: off');q('[data-robot-action=follow]').setAttribute('aria-pressed',String(view.stats().follow));return;}if(name==='play'){s.running? s.running=false:C.run(s,s.mode==='mission');last=performance.now();schedule();}if(name==='step'){s.running=true;C.step(s,.02);s.running=false;schedule();}if(name==='reset')reset();if(name==='home'){view.home();schedule();}if(name==='mission'){const settings={...s.options};reset();Object.assign(s.options,settings);options();C.run(s,true);last=performance.now();schedule();}if(name==='previous'||name==='next'){lessonIndex=C.clamp(lessonIndex+(name==='next'?1:-1),0,5);lesson();}if(name==='record'){const payload=report();q('#robot-feedback').textContent=tr('正在保存…','Saving…');try{if(!onReport)throw Error(tr('请使用下载报告按钮保留记录。','Use Download report to keep a record.'));await onReport(payload);q('#robot-feedback').textContent=tr('私有记录已保存；真实硬件验收仍需另行记录。','Private record saved; hardware acceptance remains separate.');}catch(e){if(!disposed)q('#robot-feedback').textContent=tr('保存未完成：','Save incomplete: ')+e.message;}}
if(name==='download'){const bytes=JSON.stringify(report(),null,2),url=URL.createObjectURL(new Blob([bytes],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='robotics-'+s.kind+'-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}if(name==='answer'){const selected=q('input[name="robot-choice"]:checked');if(!selected){q('.robotics-answer').textContent=tr('先选择答案，再检查。','Choose an answer first.');return;}const unit=Content.courses[s.kind][lessonIndex],correct=+selected.value===unit.answer,attempt={lessonId:'robotics13-'+s.kind+'-'+unit.id,questionId:'concept',answer:+selected.value,correct,at:new Date().toISOString()};attempts.push(attempt);try{await onAnswer?.({...attempt,options:unit.choices.map(pair),feedback:pair(unit.why)});q('.robotics-answer').textContent=(correct?tr('正确。','Correct.'):tr('再比较模型与解释。','Compare the model and explanation again.'))+' '+pair(unit.why);}catch(e){q('.robotics-answer').textContent=tr('答题记录未保存：','Answer was not saved: ')+e.message;}}telemetry();}
host.addEventListener('click',click);function click(e){const b=e.target.closest('button');if(!b)return;if(b.dataset.tape){experiment(b.dataset.tape);return;}if(b.dataset.robotKind){switchKind(b.dataset.robotKind);return;}if(b.dataset.robotAction)void action(b.dataset.robotAction);}
host.addEventListener('input',input);function input(e){if(e.target===seek||e.target===quick){s.running=false;cursor=+e.target.value;telemetry();schedule();return;}const id=e.target.dataset.robotOption;if(!id)return;cursor=-1;const n=Number(e.target.value);s.running=false;if(id.startsWith('target-'))setTarget({...s.target,[id.slice(7)]:n});else if(id==='grip'){delete s.ticket;delete s.visionRun;delete s.pickPath;s.mode='manual';s.status='ready';s.grip=n;C.target(s,s.target.x,s.target.y,s.target.z);}else s.options[id]=n;q('[data-robot-value="'+id+'"]')?.replaceChildren(String(n));if(s.kind==='dog')s.dog.feet=C.gait(s.time,{mode:s.options.gait,stride:s.options.stride,lift:s.options.lift,period:s.options.period,height:s.options.height});telemetry();schedule();}
host.addEventListener('change',change);function change(e){if(e.target.id==='robot-lesson'){lessonIndex=+e.target.value;lesson();return;}const id=e.target.dataset.robotFault,select=e.target.dataset.robotSelect;if(id)s.options[id]=e.target.checked;if(select)s.options[select]=select==='elbow'?+e.target.value:e.target.value;if(id||select){cursor=-1;s.running=false;telemetry();schedule();}}
const V=C.vision,panel=q('.vision52'),t=tr;
let points=[],training=[],pick=null;
panel.innerHTML=`<summary><b>VISION / 3D</b>　${t('视觉抓取实验室 · 标定、训练与分拣','Vision picking · calibrate, train and sort')}</summary>
<div class="vp-grid"><div>
<div class="vp-row"><b>01　${t('俯视相机','Overhead camera')}</b><button data-v="auto">${t('示范标定','Use reference points')}</button><button data-v="redo">${t('重新选点','Clear points')}</button></div>
<canvas width="480" height="280" aria-label="${t('标定与零件定位','Calibration and part position')}"></canvas>
<div class="vp-cal"></div>
<p>${t('依次点击 1、2、3 的十字中心，用三个点求像素到台面 X/Z 的仿射变换。第 4 点只作独立检查。标定后点击网格可移动工件。','Click crosses 1, 2, 3 in order. Fit pixel → X/Z by three points. Reserve point 4 for validation. Then click the grid to move the part.')}</p>
<div class="vp-row"><button data-v="A">${t('橙色方件','Orange square')}</button><button data-v="B">${t('蓝色圆件','Blue disc')}</button><button data-v="mix">${t('反例 · 橙色圆件','Challenge · orange disc')}</button></div>
${[['cut',t('分割阈值','Color spread'),1,255,70],['light',t('照明 %','Light %'),20,100,90],['bias',t('工具 X 偏移 / mm','Tool X offset / mm'),-70,70,0]].map(([id,label,min,max,val])=>`<label>${label}<input type="range" data-vr="${id}" min="${min}" max="${max}" value="${val}"><output>${val}</output></label>`).join('')}
</div><div>
<b>02　${t('训练一个近邻分类器','Train a nearest-neighbor classifier')}</b>
<p>${t('按形状分拣，方件归 A、圆件归 B。把当前图像标成 A 或 B，切换工件后继续标注。也可以载入六个示例。横轴为红蓝差，纵轴为填充率。','Sort by shape. Label squares A and discs B. Switch parts and collect examples, or load six samples. X is red minus blue, Y is box fill.')}</p>
<div class="vp-row"><button data-v="seed">${t('载入示例','Load examples')}</button><button data-v="addA">＋ A</button><button data-v="addB">＋ B</button><button data-v="undo">${t('撤销','Undo')}</button><select aria-label="k"><option>1</option><option selected>3</option><option>5</option></select></div>
<svg viewBox="0 0 360 130" role="img" aria-label="KNN"></svg>
<div class="vp-read" role="status"></div>
<p>${t('白圈是本次观测。连线显示最近的 k 个样本，按多数票决定料区。试试橙色圆件，补充不同亮度的 B 样本，再用未标注的亮度复测。票数不代表准确率。','The white ring is the observation. Lines connect k neighbors. Majority vote picks the bin. Try an orange disc, add B examples at different light levels and retest at an unseen level. Votes are not accuracy.')}</p>
<div class="vp-row"><button class="vp-go" data-v="run">03　${t('送入三维抓取','Run in 3D')} ↘</button><button data-v="clear">${t('全部复位','Reset all')}</button></div>
<p>${t('再把工具偏移设为 60 mm，观察抓空。下方可暂停、回放、保存报告。合成图像和固定高度教学模型，不连接真实设备。','Try a 60 mm tool offset to miss the pick. Pause, scrub and save below. Synthetic frames, fixed height, no hardware.')}</p></div></div>`;
const vp=sel=>panel.querySelector(sel),cam=vp('canvas'),ctx=cam.getContext('2d',{willReadFrequently:true}),field=id=>+vp('[data-vr='+id+']').value;
let u=240,v=148,part='A';
function paintPart(type,light,threshold){
 ctx.fillStyle='#232323';ctx.fillRect(0,0,480,280);
 ctx.strokeStyle='#383838';ctx.lineWidth=1;
 for(let i=0;i<=480;i+=20){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,280);ctx.moveTo(0,i);ctx.lineTo(480,i);ctx.stroke()}
 ctx.fillStyle='rgb('+(type==='B'?[50,165,244]:[251,147,53]).map(n=>Math.round(n*light/100)).join(',')+')';
 if(type==='A')ctx.fillRect(u-28,v-28,56,56);
 else{ctx.beginPath();ctx.arc(u,v,28,0,Math.PI*2);ctx.fill()}
 return V.segment(ctx.getImageData(0,0,480,280).data,480,280,threshold);
}
function inspect(){
 if(!ctx||!ctx.getImageData(0,0,1,1)?.data){panel.hidden=true;return;}const obs=paintPart(part,field('light'),field('cut')),cal=V.register(points),k=+vp('select').value;
 const prediction=obs&&V.classify(training,obs.features,k),target=obs&&cal?.map(obs.center);
 if(target)target[0]+=field('bias');
 const ready=cal?.valid&&prediction&&new Set(training.map(r=>r.label)).size===2;
 ctx.font='bold 17px system-ui';
 V.marks.forEach(([x,y],i)=>{
  ctx.strokeStyle=ctx.fillStyle=i===3?'#ffca80':'#ddedf3';
  ctx.beginPath();ctx.moveTo(x-10,y);ctx.lineTo(x+10,y);ctx.moveTo(x,y-10);ctx.lineTo(x,y+10);ctx.stroke();ctx.fillText(i+1,x+14,y+5);
  if(points[i]){ctx.strokeStyle='#70edcb';ctx.beginPath();ctx.arc(...points[i],9,0,Math.PI*2);ctx.stroke()}
 });
 if(obs){ctx.strokeStyle='#76ffd3';ctx.lineWidth=2;ctx.strokeRect(...obs.box);ctx.fillStyle='#fff';ctx.fillRect(obs.center[0]-3,obs.center[1]-3,6,6)}
 vp('.vp-cal').textContent=points.length<3?t('点击标记 ','Select mark ')+(points.length+1):!cal?t('三点共线，请重新选点','Degenerate points. Clear and retry.'):t('检查点偏差 ','Check error ')+cal.error.toFixed(1)+' mm · '+(cal.valid?t('通过','Pass'):t('请重选，检查点须 ≤8 mm，各点 ≤8 px','Retry. Check ≤8 mm and each point ≤8 px'));
 const xy=f=>[180+f[0]*150,110-(f[1]-.65)*240];
 const here=obs&&xy(obs.features);
 const nearest=training.map(r=>({...r,d:obs?Math.hypot(r.features[0]-obs.features[0],3*(r.features[1]-obs.features[1])):0})).sort((a,b)=>a.d-b.d).slice(0,k);
 vp('svg').innerHTML='<path d="M12 110H348M180 10V120" stroke="#507781"/>'+
 (obs?nearest.map(n=>`<path d="M${here} L${xy(n.features)}" stroke="#9ab7ba" stroke-dasharray="4 3"/>`).join(''):'')+
 training.map(r=>{const [x,y]=xy(r.features);return r.label==='A'?`<rect x="${x-4}" y="${y-4}" width="8" height="8" fill="#ffba72"/>`:`<circle cx="${x}" cy="${y}" r="4" fill="#68cafa"/>`}).join('')+
 (obs?`<circle cx="${here[0]}" cy="${here[1]}" r="9" stroke="white" stroke-width="2" fill="none"/>`:'');
 const count=training.filter(x=>x.label==='A').length;
 vp('.vp-read').textContent='A × '+count+'  /  B × '+(training.length-count)+' · k = '+k+'\n'+(!obs?t('未检出零件，降低阈值或提高照明','No part. Lower threshold or raise light.'):
 'UV '+obs.center.map(Math.round).join(', ')+' px'+(target?' → XZ '+target.map(Math.round).join(', ')+' mm':'')+'\n'+
 (prediction&&count&&count<training.length?t('预测 ','Predicted ')+prediction.label+' · '+prediction.votes+'/'+k+t(' 票',' votes'):t('至少需要两类且样本数 ≥ k','Need both classes and at least k samples')));
 vp('[data-v=run]').disabled=!ready;
 for(const b of panel.querySelectorAll('[data-v^=add]'))b.disabled=!obs||training.length>=60;
 vp('[data-v=undo]').disabled=!training.length;
 pick=ready?{source:part,points:points.map(p=>p.slice()),error:cal.error,threshold:field('cut'),light:field('light'),offset:field('bias'),obs,k,training:training.slice(),prediction,target,truth:V.table([u,v]),expected:part==='A'?'A':'B'}:null;
}
cam.onclick=e=>{
 const r=cam.getBoundingClientRect(),x=Math.round((e.clientX-r.left)*480/r.width),y=Math.round((e.clientY-r.top)*280/r.height);
 if(points.length<3)points.push([x,y]);else{u=C.clamp(x,85,395);v=C.clamp(y,65,215)}
 inspect();
};
panel.oninput=e=>{if(e.target.matches('input'))e.target.nextElementSibling.textContent=e.target.value;inspect()};
vp('select').onchange=inspect;
panel.onclick=e=>{
 const op=e.target.dataset.v;if(!op)return;
 if(op==='auto')points=V.marks.slice(0,3).map(p=>p.slice());
 if(op==='redo')points=[];
 if(op==='clear'){points=[];training=[];u=240;v=148;part='A';vp('select').value='3';for(const r of panel.querySelectorAll('input')){r.value=r.defaultValue;r.nextElementSibling.textContent=r.value}reset();reference=null;telemetry()}
 if(['A','B','mix'].includes(op))part=op;
 if(op==='seed'){training=[];for(const label of ['A','B'])for(const light of [48,71,98])training.push({label,features:paintPart(label,light,55).features})}
 if(op==='undo')training.pop();
 if(op==='addA'||op==='addB'){const obs=paintPart(part,field('light'),field('cut'));if(obs&&training.length<60)training.push({label:op.at(-1),features:obs.features})}
 inspect();
 if(op==='run'&&pick&&s.kind==='arm'){
  reset();s.visionRun=pick;V.pickMission(s,pick.truth,pick.target,pick.prediction.label);
  last=performance.now();options();telemetry();schedule();q('.robotics-stage').scrollIntoView({block:'start'});
 }
};

let station;
const launch=q('[data-station]');
launch.parentElement.hidden=s.kind!=='arm';
launch.onclick=()=>{
 s.running=false;telemetry();
 station??=root.ZthStation.create({language,launch,dispatch(ticket,offset){
  const [x,z]=ticket.target;
  if(s.kind!=='arm'||disposed)throw Error('OUTSIDE');
  reset();s.ticket={...ticket,offset};
  V.pickMission(s,[x,z],[x+offset,z],ticket.bin);
  last=performance.now();options();telemetry();schedule();
  requestAnimationFrame(()=>q('.robotics-stage')?.scrollIntoView({block:'center'}));
 }});
 station.open();
};
panel.hidden=s.kind!=='arm';inspect();


options();lesson();try{view=root.RoboticsViewport.create(q('.robotics-stage'),{getState:()=>samples[cursor]||s,onTarget:setTarget,onInvalidate:schedule,language});}catch(e){q('.robotics-stage').textContent=tr('无法启动三维教学场景：','Cannot start the 3D teaching scene: ')+e.message;throw e;}telemetry();last=performance.now();schedule();const api={getState:()=>({...C.snapshot(s),running:s.running}),stats:()=>view.stats(),projectPoint:p=>view.projectPoint(p),setKind:switchKind,setTarget,runMission:()=>action('mission'),pause:()=>{s.running=false;telemetry();},reset,step:dt=>{cursor=-1;const old=s.running;s.running=true;C.step(s,dt);s.running=old&&s.running;telemetry();schedule();},setOption:(key,value)=>{if(!Object.hasOwn(s.options,key))throw Error('UNKNOWN_OPTION');s.options[key]=value;options();schedule();},lesson:i=>{lessonIndex=C.clamp(i,0,5);lesson();},report,dispose(){if(disposed)return;disposed=true;station?.dispose();cancelAnimationFrame(raf);view?.dispose();host.removeEventListener('click',click);host.removeEventListener('input',input);host.removeEventListener('change',change);}};host.roboticsAPI=api;return api;}
root.RoboticsStudio={mount};
})(window);
