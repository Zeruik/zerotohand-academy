/* ZTH Vision • right-handed coordinates, millimetres. No motion commands. */
(function(root,factory){
 const api=factory(); if(typeof module==='object')module.exports=api;else root.ZthGeometry=api;
})(globalThis,function(){
'use strict';
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
const norm=a=>Math.hypot(...a),plus=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s);
const matrix=(n,m,fn)=>Array.from({length:n},(_,i)=>Array.from({length:m},(_,j)=>fn(i,j)));
const eye=n=>matrix(n,n,(i,j)=>+(i===j)),transpose=A=>matrix(A[0].length,A.length,(i,j)=>A[j][i]);
const mv=(A,x)=>A.map(a=>dot(a,x)),mm=(A,B)=>A.map(a=>mv(transpose(B),a));
const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
const finite=(p,n,lim=1e5)=>Array.isArray(p)&&p.length===n&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<=lim);
function solve(A,b){
 const M=A.map((r,i)=>[...r,b[i]]),n=b.length;
 for(let j=0;j<n;j++){
  let k=j;
  for(let i=j+1;i<n;i++)if(Math.abs(M[i][j])>Math.abs(M[k][j]))k=i;
  if(Math.abs(M[k][j])<1e-9)throw Error('DEGENERATE');
  [M[k],M[j]]=[M[j],M[k]]; M[j]=mul(M[j],1/M[j][j]);
  for(let i=0;i<n;i++)if(i!==j)M[i]=sub(M[i],mul(M[j],M[i][j]));
 }
 return M.map(r=>r[n]);
}
const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function inside(p,poly){
 const signs=poly.map((a,i)=>turn(a,poly[(i+1)%poly.length],p));
 return signs.every(x=>x>=-1e-7)||signs.every(x=>x<=1e-7);
}
function plane(rows){
 // The fifth observation is held out. Four correspondences solve h33=1.
 if(!Array.isArray(rows)||rows.length!==5||!rows.every(r=>finite(r,4)))throw Error('POINTS');
 const A=[],b=[],src=rows.slice(0,4).map(r=>r.slice(0,2)),dst=rows.slice(0,4).map(r=>r.slice(2));
 for(const P of [src,dst]){
  const signs=P.map((a,i)=>turn(a,P[(i+1)%4],P[(i+2)%4]));
  if(!signs.every(x=>x>120)&&!signs.every(x=>x< -120))throw Error('DEGENERATE');
 }
 if(!inside(rows[4],src)||src.some((p,i)=>Math.abs(turn(p,src[(i+1)%4],rows[4]))/norm(sub(p,src[(i+1)%4]))<4))throw Error('CHECK_POINT');
 for(const [u,v,x,z] of rows.slice(0,4)){
  A.push([u,v,1,0,0,0,-u*x,-v*x],[0,0,0,u,v,1,-u*z,-v*z]); b.push(x,z);
 }
 const h=solve(A,b);
 const map=p=>{
  if(!finite(p,2)||!inside(p,src))throw Error('OUTSIDE');
  const [u,v]=p,w=h[6]*u+h[7]*v+1;
  if(Math.abs(w)<1e-7)throw Error('DEGENERATE');
  const projected=[(h[0]*u+h[1]*v+h[2])/w,(h[3]*u+h[4]*v+h[5])/w];
  if(!finite(projected,2))throw Error('DEGENERATE');
  return projected;
 };
 const error=norm(sub(map(rows[4].slice(0,2)),rows[4].slice(2)));
 return {h:[...h,1],map,error,valid:error<=5};
}
// Unit quaternions [w,x,y,z]. A pose maps the child coordinates into its parent.
const rad=Math.PI/180;
function product([w,...v],[s,...u]){return [w*s-dot(v,u),...plus(plus(mul(v,s),mul(u,w)),cross(v,u))]}
const conjugate=([w,x,y,z])=>[w,-x,-y,-z];
const rotate=(q,x)=>product(product(q,[0,...x]),conjugate(q)).slice(1);
const transform=(a,b)=>({q:product(a.q,b.q),t:plus(rotate(a.q,b.t),a.t)});
const inverse=a=>({q:conjugate(a.q),t:rotate(conjugate(a.q),mul(a.t,-1))});
const rotmat=q=>transpose(eye(3).map(v=>rotate(q,v)));
function pose(v){
 if(!finite(v,6)||norm(v.slice(3))>360.0001)throw Error('POSE');
 const axis=v.slice(3),angle=norm(axis),half=angle*rad/2;
 return {q:[Math.cos(half),...mul(axis,angle?Math.sin(half)/angle:0)],t:v.slice(0,3)};
}
function vector(a){
 const q=a.q[0]<0?mul(a.q,-1):a.q,v=q.slice(1),n=norm(v);
 return [...a.t,...mul(v,n?2*Math.atan2(n,q[0])/rad/n:0)];
}
// Symmetric Jacobi diagonalization of a 4x4 normal matrix.
function smallest(A){
 let V=eye(4);
 for(let it=0;it<80;it++){
  let p=0,q=1;
  for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)if(Math.abs(A[i][j])>Math.abs(A[p][q])){p=i;q=j;}
  if(Math.abs(A[p][q])<1e-12)break;
  const t=.5*Math.atan2(2*A[p][q],A[q][q]-A[p][p]),c=Math.cos(t),s=Math.sin(t),J=eye(4);
  J[p][p]=J[q][q]=c; J[p][q]=s; J[q][p]=-s;
  A=mm(mm(transpose(J),A),J);V=mm(V,J);
 }
 const ids=[0,1,2,3].sort((i,j)=>A[i][i]-A[j][j]);
 if(A[ids[1]][ids[1]]<1e-5||A[ids[1]][ids[1]]<A[ids[3]][ids[3]]*.005)throw Error('DEGENERATE');
 return V.map(r=>r[ids[0]]);
}
const positive=q=>q[0]<0?mul(q,-1):q;
function parseRows(text,columns){
 if(typeof text!=='string'||text.length>60000)throw Error('FORMAT');
 return text.trim().split(/\r?\n/).map(line=>{
  const words=line.trim().split(/\s*[,，]\s*|\s+/);
  if(words.length!==columns||words.some(w=>!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(w)))throw Error('FORMAT');
  const row=words.map(Number);if(!finite(row,columns))throw Error('FORMAT');
  return row;
 });
}
function handEye(rows,mode='fixed'){
 // Wrist: G_i X C_i is constant. Fixed camera: inv(G_i) X C_i is constant.
 // G = base<-tool, C = camera<-board, X = tool<-camera or base<-camera.
 if(!['fixed','wrist'].includes(mode)||!Array.isArray(rows)||rows.length<5||rows.length>48||!rows.every(r=>finite(r,12)))throw Error('POSE');
 const pairs=rows.map(r=>{
  const g=pose(r.slice(0,6)),c=pose(r.slice(6));
  if(c.t[2]<=0)throw Error('DEPTH');
  return {g:mode==='fixed'?inverse(g):g,c};
 });
 const train=pairs.slice(0,-1),M=[],motions=[];
 if(train.some(p=>norm(sub(p.g.t,pairs.at(-1).g.t))<.001&&norm(vector(transform(inverse(p.g),pairs.at(-1).g)).slice(3))<.01))throw Error('CHECK_POINT');
 for(let i=0;i<train.length;i++)for(let j=0;j<i;j++){
  const a=transform(inverse(train[j].g),train[i].g),b=transform(train[j].c,inverse(train[i].c));
  a.q=positive(a.q);b.q=positive(b.q);
  if(Math.min(a.q[0],b.q[0])<1e-4)continue;
  M.push(...transpose(eye(4).map(v=>sub(product(a.q,v),product(v,b.q)))));
  motions.push({a,b});
 }
 if(!M.length)throw Error('DEGENERATE');
 const q=smallest(mm(transpose(M),M)),L=[],rhs=[];
 for(const {a,b} of motions){
  L.push(...rotmat(a.q).map((r,i)=>sub(r,eye(3)[i])));
  rhs.push(...sub(rotate(q,b.t),a.t));
 }
 const t=solve(mm(transpose(L),L),mv(transpose(L),rhs)),X={q,t};
 const closure=pairs.map(({g,c})=>transform(transform(g,X),c));
 const errors=closure.map(f=>{const delta=vector(transform(inverse(closure[0]),f));return [norm(delta.slice(0,3)),norm(delta.slice(3))]});
 const [error,angle]=errors.at(-1);
 const max=errors.reduce((a,e)=>a.map((x,i)=>Math.max(x,e[i])),[0,0]);
 return {mode,X,pose:vector(X),errors,error,angle,max,valid:finite(t,3)&&max[0]<=5&&max[1]<=1};
}
function ray(result,uv,K,current){
 if(!result.valid||!finite(uv,2)||!finite(K,5)||K[0]<=0||K[1]<=0)throw Error('INTRINSICS');
 const base=result.mode==='fixed'?result.X:transform(pose(current),result.X);
 const [fx,fy,cx,cy,y]=K,dir=rotate(base.q,[(uv[0]-cx)/fx,(uv[1]-cy)/fy,1]);
 const d=(y-base.t[1])/dir[1];
 if(!Number.isFinite(d)||d<=0||Math.abs(dir[1])<.03)throw Error('DEPTH');
 const [x,,z]=plus(base.t,mul(dir,d));return [x,z];
}
function example(mode){
 const fixed=mode==='fixed',X=pose(fixed?[520,780,140,90,0,0]:[30,0,65,0,0,0]);
 const constant=pose(fixed?[0,45,0,0,0,0]:[500,0,150,90,0,0]);
 const current=[490,845,140,90,0,0];
 const rows=[[0,0,0],[18,0,8],[-6,22,0],[0,-15,24],[18,16,0],[-10,-5,5],[12,-8,-20]].map((v,i)=>{
  const g=transform(pose(fixed?[490,100,140,0,0,0]:current),pose([i*15-40,22*Math.sin(i),i*6,...v]));
  const c=transform(inverse(X),transform(fixed?g:inverse(g),constant));
  return [...vector(g),...vector(c)].map(x=>+x.toFixed(6));
 });
 return {rows,current};
}
function checkTarget([x,z]){
 return finite([x,z],2,900)&&x>=160&&z>=-80&&z<=610&&Math.hypot(x,z)>=230&&Math.hypot(x,z)<=870;
}
return {plane,handEye,ray,parseRows,example,pose,vector,inverse,transform,checkTarget};
});
