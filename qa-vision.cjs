'use strict';
const A=require('node:assert/strict'),G=require('./vision/geometry'),L=require('./vision/annotations'),D=require('./vision/detector.cjs'),H=require('./vision/vision-host.cjs');
for(const mode of ['fixed','wrist']){
 const {rows,current}=G.example(mode),result=G.handEye(rows,mode);
 A.ok(result.valid);const [x,z]=G.ray(result,[320,240],[800,800,320,240,0],current);
 A.ok(Math.hypot(x-520,z-140)<.001);
 rows.at(-1)[6]+=25;A.ok(!G.handEye(rows,mode).valid);
 A.throws(()=>G.handEye(Array(7).fill(rows[0]),mode));
}
const fit=G.plane([[0,0,300,0],[200,0,500,0],[200,200,500,200],[0,200,300,200],[100,100,400,100]]);
A.ok(fit.valid);A.throws(()=>fit.map([300,150]));
const b=L.box([.2,.25],[.8,.75],'part');A.equal(L.parse(L.yolo([b],['part']),['part'])[0].name,'part');
A.throws(()=>L.parse('0 0.95 0.5 0.6 0.6',['part']));
A.throws(()=>L.validateTicket({}));A.equal(D.labels.length,80);
const wc={getURL:()=> 'file:///test',isDestroyed:()=>false},ticket={wc,entry:wc.getURL(),until:Date.now()+10000};
for(const [types,main,expected] of [[['video'],true,true],[['audio'],true,false],[['video','audio'],true,false],[['video'],false,false]])A.equal(H.eligible(wc,'media',{isMainFrame:main,mediaTypes:types},ticket),expected);
console.log('PASS geometry, hand-eye, labels, camera scope');

