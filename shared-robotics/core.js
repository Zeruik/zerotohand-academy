/* Original teaching models. SI units, y-up. No hardware or network access. */
(function(root,factory){const api=factory();root.RoboticsCore=api;if(typeof module==='object')module.exports=api;})(typeof globalThis==='undefined'?window:globalThis,function(){'use strict';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),finite=(n,a,b)=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b,copy=x=>JSON.parse(JSON.stringify(x));
function ik(x,y,z,{l1=.55,l2=.45,base=.25,elbow=1}={}){if(![x,y,z,l1,l2,base].every(Number.isFinite)||l1<=0||l2<=0)return null;const r=Math.hypot(x,z),h=y-base,d=Math.hypot(r,h);if(d>l1+l2+1e-8||d<Math.abs(l1-l2)-1e-8||d<1e-8)return null;const q3=elbow*Math.acos(clamp((d*d-l1*l1-l2*l2)/(2*l1*l2),-1,1)),q2=Math.atan2(h,r)-Math.atan2(l2*Math.sin(q3),l1+l2*Math.cos(q3));return{yaw:-Math.atan2(z,x),shoulder:q2,elbow:q3};}
function fk(q,{l1=.55,l2=.45,base=.25}={}){const r=l1*Math.cos(q.shoulder)+l2*Math.cos(q.shoulder+q.elbow);return{x:r*Math.cos(q.yaw),y:base+l1*Math.sin(q.shoulder)+l2*Math.sin(q.shoulder+q.elbow),z:-r*Math.sin(q.yaw)};}
function leg(x,height,l1=.22,l2=.23){const d=Math.hypot(x,height);if(d<1e-8||d>l1+l2)return null;const knee=Math.PI-Math.acos(clamp((l1*l1+l2*l2-d*d)/(2*l1*l2),-1,1));return{hip:Math.atan2(x,height)-Math.acos(clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1)),knee};}
function gait(t,{mode='trot',stride=.16,lift=.055,period=1.2,height=.36}={}){if(!finite(t,0,1e9)||!finite(stride,0,.3)||!finite(lift,0,.12)||!finite(period,.4,5)||!finite(height,.2,.41))throw Error('GAIT_RANGE');const stance=mode==='walk'?.78:.62,offsets=mode==='walk'?[0,.5,.75,.25]:[0,.5,.5,0];return offsets.map((offset,i)=>{const phase=(t/period+offset)%1,contact=phase<stance,u=contact?phase/stance:(phase-stance)/(1-stance),smooth=u*u*(3-2*u),x=contact?stride*(.5-u):stride*(-.5+smooth),raise=contact?0:lift*Math.sin(Math.PI*u),q=leg(x,height-raise);return{id:['FL','FR','RL','RR'][i],phase,contact,x,height:height-raise,...q};});}
const armPath=[{x:.35,y:.55,z:0,grip:0},{x:.6,y:.35,z:.24,grip:0},{x:.6,y:.115,z:.24,grip:0},{x:.6,y:.115,z:.24,grip:1},{x:.6,y:.5,z:.24,grip:1},{x:.3,y:.5,z:-.45,grip:1},{x:.3,y:.115,z:-.45,grip:1},{x:.3,y:.115,z:-.45,grip:0},{x:.35,y:.55,z:0,grip:0}];
function create(kind='arm'){if(!['arm','dog','drone'].includes(kind))throw Error('UNKNOWN_ROBOT');return{schema:1,kind,time:0,running:false,status:'ready',mode:'manual',target:{x:.55,y:.4,z:.1},q:ik(.55,.4,.1,{elbow:-1}),grip:0,held:false,object:{x:.6,y:.075,z:.24},destination:{x:.3,y:.075,z:-.45},phase:0,phaseTime:0,events:[],options:{speed:1,elbow:-1,stride:.16,lift:.055,period:1.2,height:.36,gait:'trot',mass:1,wind:0,motorFault:false,reachFault:false,graspFault:false,obstacle:false},dog:{x:0,z:0,yaw:0,feet:gait(0)},drone:{x:0,y:0,z:0,vx:0,vy:0,vz:0,roll:0,pitch:0,yaw:0,wx:0,wy:0,wz:0,motors:[0,0,0,0],waypoint:0,settle:0,crashes:0}};}
function event(s,id){if(!s.events.some(x=>x.id===id))s.events.push({id,time:s.time});}
function armStep(s,dt){const route=s.pickPath||armPath;if(s.mode==='mission'){const phase=Math.min(s.phase,route.length-1),from=route[Math.max(0,phase-1)],to=route[phase];s.phaseTime+=dt;const u=clamp(s.phaseTime/1.5,0,1),f=u*u*(3-2*u);s.target={x:from.x+(to.x-from.x)*f,y:from.y+(to.y-from.y)*f,z:from.z+(to.z-from.z)*f};if(s.options.reachFault&&phase>=1)s.target.x=1.6;if(s.options.graspFault&&phase>=1&&phase<=7)s.target.y+=.2;s.grip=u>.7?to.grip:from.grip;if(u>=1){s.phaseTime=0;s.phase++;event(s,'phase-'+phase);if(s.phase>=route.length){s.running=false;s.status=Math.hypot(s.object.x-s.destination.x,s.object.z-s.destination.z)<.06&&!s.held?'complete':'grasp-missed';}}}
const q=ik(s.target.x,s.target.y,s.target.z,{elbow:s.options.elbow});if(!q){s.status='unreachable';s.running=false;return;}const elbowHeight=.25+.55*Math.sin(q.shoulder);if(s.target.y<.08||elbowHeight<.04){s.status='table-collision';s.running=false;return;}if(s.options.obstacle&&s.target.x>.35&&s.target.x<.7&&s.target.y<.45&&Math.abs(s.target.z)<.18){s.status='obstacle';s.running=false;return;}s.q=q;const tool=fk(q),dist=Math.hypot(tool.x-s.object.x,tool.y-(s.object.y+.04),tool.z-s.object.z);if(s.grip>.8&&!s.held&&dist<.045){s.held=true;event(s,'grasp');}if(s.held){s.object={x:tool.x,y:tool.y-.04,z:tool.z};if(s.grip<.2){s.held=false;s.object.y=.075;event(s,'release');}}
}
const droneWaypoints=[[0,1,0],[.85,1,.6],[1.5,1,-.5],[0,1,0],[0,.02,0]];
function droneStep(s,dt){const d=s.drone,m=s.options.mass,a=.22,max=7,gravity=9.81;let target=s.target;if(s.mode==='mission'){const w=droneWaypoints[Math.min(d.waypoint,4)];target={x:w[0],y:w[1],z:w[2]};s.target=target;}
const ax=clamp(2.6*(target.x-d.x)-2.8*d.vx,-3,3),az=clamp(2.6*(target.z-d.z)-2.8*d.vz,-3,3),desiredPitch=-Math.atan2(ax,gravity),desiredRoll=Math.atan2(az,gravity),total=clamp(m*(gravity+6*(target.y-d.y)-4*d.vy),0,4*max),tx=.025*(12*(desiredRoll-d.roll)-5*d.wx),tz=.025*(12*(desiredPitch-d.pitch)-5*d.wz),ty=.04*(-4*d.yaw-3*d.wy),points=[[a,a],[-a,a],[-a,-a],[a,-a]],spin=[1,-1,1,-1];let force=0,tauX=0,tauY=0,tauZ=0;
for(let i=0;i<4;i++){const [x,z]=points[i],f=clamp(total/4-tx*z/(4*a*a)+tz*x/(4*a*a)+ty*spin[i]/.2,0,max)*(s.options.motorFault&&i===0?0:1);d.motors[i]=Math.sqrt(f/max);force+=f;tauX-=z*f;tauZ+=x*f;tauY+=spin[i]*.05*f;}
d.wx+=tauX/.025*dt;d.wz+=tauZ/.025*dt;d.wy+=tauY/.04*dt;d.roll+=d.wx*dt;d.pitch+=d.wz*dt;d.yaw+=d.wy*dt;d.vx+=(-Math.sin(d.pitch)*force/m+.45*(s.options.wind-d.vx)/m)*dt;d.vz+=(Math.sin(d.roll)*Math.cos(d.pitch)*force/m-.45*d.vz/m)*dt;d.vy+=(Math.cos(d.roll)*Math.cos(d.pitch)*force/m-gravity-.12*d.vy/m)*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt;
if(d.y<0){if(d.vy<-.9||Math.abs(d.roll)>.65||Math.abs(d.pitch)>.65){s.status='hard-landing';s.running=false;d.crashes++;}d.y=0;d.vy=Math.max(0,d.vy);}if(Math.abs(d.roll)>1.1||Math.abs(d.pitch)>1.1||Math.abs(d.x)>4||Math.abs(d.z)>4||d.y>4){s.status='flight-envelope';s.running=false;}if(s.options.obstacle&&d.x>.55&&d.x<1.1&&Math.abs(d.z-.3)<.5&&d.y<1.5){s.status='obstacle';s.running=false;d.vx=d.vz=d.vy=0;}if(s.mode==='mission'){const error=Math.hypot(d.x-target.x,d.y-target.y,d.z-target.z),velocity=Math.hypot(d.vx,d.vy,d.vz);d.settle=error<.14&&velocity<.2?d.settle+dt:0;if(d.settle>.8){event(s,'waypoint-'+d.waypoint);d.waypoint++;d.settle=0;if(d.waypoint>=5){s.status='complete';s.running=false;d.motors=[0,0,0,0];}}}}
function step(s,dt){if(!finite(dt,0,.25))throw Error('DT_RANGE');if(!s.running)return s;const duration=dt*clamp(s.options.speed,.25,2),n=Math.max(1,Math.ceil(duration/.005)),h=duration/n;for(let i=0;i<n&&s.running;i++){s.time+=h;s.status='running';if(s.kind==='arm')armStep(s,h);else if(s.kind==='dog'){s.dog.feet=gait(s.time,{mode:s.options.gait,stride:s.options.stride,lift:s.options.lift,period:s.options.period,height:s.options.height});const goal=s.mode==='mission'?{x:2,z:0}:s.target,dx=goal.x-s.dog.x,dz=goal.z-s.dog.z,heading=Math.atan2(dz,dx),error=Math.atan2(Math.sin(heading-s.dog.yaw),Math.cos(heading-s.dog.yaw));s.dog.yaw+=clamp(error,-1.6*h,1.6*h);const speed=s.options.stride/(s.options.period*(s.options.gait==='walk'?.78:.62))*(Math.abs(error)>.7?0:1);s.dog.x+=speed*h*Math.cos(s.dog.yaw);s.dog.z+=speed*h*Math.sin(s.dog.yaw);if(Math.hypot(dx,dz)<.035){s.running=false;s.status=s.mode==='mission'?'complete':'target-reached';event(s,'walk-target');}if(s.options.obstacle&&s.dog.x>.75&&s.dog.x<1.25&&Math.abs(s.dog.z)<.45){s.status='obstacle';s.running=false;}}else droneStep(s,h);}return s;}
function target(s,x,y,z){if(![x,y,z].every(Number.isFinite)||Math.max(Math.abs(x),Math.abs(y),Math.abs(z))>5)throw Error('TARGET_RANGE');s.target={x,y,z};if(s.kind==='arm'){const running=s.running;s.running=true;armStep(s,0);s.running=running&&s.status!=='unreachable';}return s;}
function run(s,mission=false){s.mode=mission?'mission':'manual';s.status='running';s.running=true;if(s.kind==='drone'&&!mission&&s.target.y<.2)s.target.y=1;return s;}
function snapshot(s){return copy({schema:1,kind:s.kind,time:s.time,status:s.status,target:s.target,options:s.options,phase:s.phase,events:s.events,q:s.q,dog:s.dog,drone:s.drone,object:s.object,held:s.held});}
// Fixed overhead camera, affine table and synthetic parts. Coordinates are in mm until dispatch.
const marks=[[40,32],[440,32],[40,248],[440,248]];
const table=([u,v])=>[320+.86*u+.13*v,40-.16*u+1.18*v];
function register(points){
 if(points.length!==3||points.some(p=>p.length!==2||!p.every(Number.isFinite)))return null;
 const [[u,v],[x,y],[a,b]]=points,det=(x-u)*(b-v)-(y-v)*(a-u);
 if(Math.abs(det)<2000)return null;
 const [o,p,q]=marks.map(table);
 const map=([i,j])=>{
  const h=((i-u)*(b-v)-(j-v)*(a-u))/det,k=((j-v)*(x-u)-(i-u)*(y-v))/det;
  return o.map((n,m)=>n+h*(p[m]-n)+k*(q[m]-n));
 };
 const actual=table(marks[3]),estimate=map(marks[3]);
 const residuals=points.map((pos,i)=>Math.hypot(...pos.map((c,j)=>c-marks[i][j])));
 const error=Math.hypot(...actual.map((n,i)=>n-estimate[i]));
 return {map,error,valid:error<=8&&Math.max(...residuals)<=8};
}
function segment(rgba,width,height,cut){
 let n=0,x=0,y=0,red=0,lo=width,hi=-1,top=height,bottom=-1;
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const offset=(i+j*width)*4,r=rgba[offset],g=rgba[offset+1],b=rgba[offset+2];
  if(Math.max(r,g,b)-Math.min(r,g,b)<cut)continue;
  n++;x+=i+.5;y+=j+.5;red+=(r-b)/255;
  lo=Math.min(lo,i);hi=Math.max(hi,i);top=Math.min(top,j);bottom=Math.max(bottom,j);
 }
 if(n<150||n>10000)return null;
 const w=hi-lo+1,h=bottom-top+1;
 return {center:[x/n,y/n],box:[lo,top,w,h],features:[red/n,n/(w*h)],pixels:n};
}
function classify(samples,features,k){
 if(!Number.isInteger(k)||k<1||k>samples.length||k%2===0)return null;
 const neighbors=samples.map(({features:f,label})=>({label,d:Math.hypot(features[0]-f[0],(features[1]-f[1])*3)})).sort((a,b)=>a.d-b.d).slice(0,k);
 const count=neighbors.filter(n=>n.label==='A').length;
 return {label:count>k/2?'A':'B',votes:Math.max(count,k-count),neighbors};
}
function pickMission(s,real,estimate,label){
 if(s.kind!=='arm'||s.time!==0||!['A','B'].includes(label)||![real,estimate].every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<=900)))throw Error('INVALID_PICK');
 const [x,z]=estimate.map(n=>n/1000);
 s.object={x:real[0]/1000,y:.075,z:real[1]/1000};
 s.destination={x:label==='A'?.31:.53,y:.075,z:-.39};
 s.pickPath=armPath.map((p,i)=>i>=1&&i<=4?{...p,x,z}:i>=5&&i<=7?{...p,x:s.destination.x,z:s.destination.z}:p);
 return run(s,true);
}
const vision={marks,table,register,segment,classify,pickMission};

return{vision,create,step,ik,fk,leg,gait,target,run,snapshot,clamp,droneWaypoints,armPath};
});
