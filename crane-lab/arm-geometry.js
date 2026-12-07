// Canonical radial arm in local +X, mirrored for the left arm.
export function armParts(c,sign=1){const L=c.length,a=c.toeAngle??.2,l=c.toeLength??.047;const points=[[0,L/2],[.018,L*.22],[.025,-L*.18],[.010,-L*.48],[.010-l*Math.cos(a),-L*.48-l*Math.sin(a)]];const sizes=[[.018,.030,0xbfcdd2,950],[.015,.026,0xbfcdd2,950],[.012,.024,0xa7bbc1,950],[c.toeThickness??.003,c.toeWidth??.035,0x536771,7800]];return sizes.map((s,i)=>({a:[sign*points[i][0],points[i][1]],b:[sign*points[i+1][0],points[i+1][1]],size:s}))}
export function armFrame(count,index){const sign=count===3?1:index===0?-1:1,yaw=count===3?index*2*Math.PI/3:0;return {sign,yaw,axis:[Math.sin(yaw),0,Math.cos(yaw)]}}
export function tipAt(c,a){const p=armParts(c)[3].b,x=p[0],y=p[1]-c.length/2;return [c.hingeGap/2+x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]}
export function closedAngle(c){for(let a=0;a<c.opening;a+=.005)if(tipAt(c,a)[0]>=(c.toeThickness??.003)/2+.003)return a;return c.opening}
