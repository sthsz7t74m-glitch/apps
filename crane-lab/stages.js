// Shared stage geometry in metres; values are simulator assumptions.
export const additions={offset:['非対称バー','左右非対称の間隔','bridge'],step:['高低差橋渡し','高さの異なる支持バー','bridge'],sideDrop:['横落とし','台の横端から落とす','floor'],dRing:['Dリング付き箱','直線部のあるリング（近似）','special']};
export const isRing=k=>k==='ring'||k==='dRing';
export const recommended=k=>isRing(k)?'side': ['normal','vertical','horizontal','diagonal'].includes(k)?'front':'angle';
export function stageGeometry(k,c){
const r=c.radius??.016, gap=c.gap??.16, edge=gap/2+r,w=c.width??.19,h=k==='sphere'?w:c.height??.105,d=k==='sphere'?w:c.depth??.26;
const floor=['ledge','flat','spikes','sphere','ring','dRing','sideDrop'].includes(k);
const bars=[],plates=[];
let p=[0,r+Math.abs(Math.cos(k==='vertical'?.32:0))*h/2+Math.abs(Math.sin(k==='vertical'?.32:0))*d/2+.003,k==='vertical'?.05:0],rotation=[k==='vertical'?.32:0,k==='horizontal'?Math.PI/2:k==='diagonal'?.55:0,0];
if(floor){const depth=k==='ledge'?.25:k==='sphere'?.46:.40;const side=k==='sideDrop';plates.push({size:[side?.39:.78,.025,depth],pos:[side?-.195:0,-.0125,-.32+depth/2],color:0x69818a});p=[side?-.19:0,h/2+(k==='spikes'?.027:.003),k==='ledge'?-.19:-.12];rotation=[0,0,0];if(k==='spikes')for(let x=-.34;x<=.35;x+=.055)for(let z=-.29;z<=.055;z+=.055)plates.push({size:[.022,.024,.022],pos:[x,.012,z],color:0x405f59,spike:true})}
else{const a=k==='wide'?Math.max(.15,c.barAngle||0):k==='angled'?.12:c.barAngle||0;bars.push({z:-edge,angle:a,y:0},{z:edge,angle:k==='angled'?a:-a,y:k==='step'?.025:0});if(k==='offset')bars[1].angle=.15;if(k==='threebar'||k==='fourbar')bars.push({z:-edge-.09,angle:0,y:0});if(k==='fourbar')bars.push({z:edge+.09,angle:0,y:0});if(k==='step'){rotation[0]=Math.atan2(-.025,2*edge);p[1]+=.025}}
const ring=[];if(isRing(k)){// Ring lies in YZ plane, normal along the two-arm closing axis X.
const rad=c.ringRadius??.045,th=c.ringThickness??.006,center=h/2+rad-th/2,points=[];
if(k==='dRing'){for(let i=0;i<=16;i++){const a=-Math.PI/2+i*Math.PI/16*2;points.push([0,center+rad*Math.sin(a),Math.max(-rad*.55,rad*Math.cos(a))])}}else for(let i=0;i<=24;i++){const a=i*Math.PI/12;points.push([0,center+rad*Math.sin(a),rad*Math.cos(a)])}
for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];if(Math.hypot(b[1]-a[1],b[2]-a[2])>1e-6)ring.push({a,b,th})}}
return {floor,bars,plates,w,h,d,p,rotation,ring,sphere:k==='sphere'};
}
export function checks(k,c){const g=stageGeometry(k,c),issues=[];if(isRing(k)){const diameter=2*(c.ringRadius??.045)-(c.ringThickness??.006);if(diameter<=Math.hypot(c.toeWidth??.035,c.toeThickness??.003))issues.push('リング内径不足');const top=(c.barHeight??.24)+g.p[1]+g.h/2+2*(c.ringRadius??.045);const reach=(c.low??.45)-.98*(c.length??.23)*Math.cos(c.opening??.85);if(reach>top)issues.push('開爪時の到達高さ不足の可能性');if(c.machine==='triple')issues.push('3本アームの進入は未検証')}return issues.length?issues.join(' / '):'簡易寸法チェック：明白な不足なし（攻略成功は未保証）'}
