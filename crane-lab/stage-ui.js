import {additions} from './stages.js?v=1.8.0';
export const layouts={...additions,normal:['橋渡し','2本バーの間へ落とす','bridge'],wide:['末広がり','広い側へ移動','bridge'],angled:['斜めバー','平行な斜め支持バー','bridge'],threebar:['3本バー','3本の支持バー','bridge'],fourbar:['4本バー','4本の支持バー','bridge'],ledge:['乗せ橋','支持台から前落とし','floor'],flat:['平置き','平面から押し出す','floor'],spikes:['剣山','突起と摩擦を利用','floor'],ring:['Oリング付き箱','輪に爪を掛ける（近似）','special'],sphere:['球体キャッチ','球体を把持・転がす','special']};
export const placements={normal:'標準',vertical:'縦ハメ途中',horizontal:'横ハメ途中',diagonal:'斜め配置'};
export function illustration(key,c={}){
const w=c.width||.19,d=c.depth||.26,h=c.height||.105,r=c.radius||.016,gap=c.gap||.16;
const project=(x,y,z)=>[90+145*x+67*z,62+45*z-145*y];
const point=(x,y,z)=>project(x,y,z).join(',');
const polygon=(p,fill)=>'<polygon points="'+p.map(a=>point(...a)).join(' ')+'" fill="'+fill+'" stroke="#24343e" stroke-width=".65"/>';
const line=(a,b,color,width)=>'<line x1="'+project(...a)[0]+'" y1="'+project(...a)[1]+'" x2="'+project(...b)[0]+'" y2="'+project(...b)[1]+'" stroke="'+color+'" stroke-width="'+width+'" stroke-linecap="round"/>';
let out=polygon([[-.43,-.17,-.4],[.43,-.17,-.4],[.43,-.17,.4],[-.43,-.17,.4]],'#203945');
const floor=['ledge','flat','spikes','sphere','ring'].includes(key);
let y=r,z=0;
if(floor){let depth=key==='ledge'?.25:key==='sphere'?.46:.40;out+=polygon([[-.39,0,-.32],[.39,0,-.32],[.39,0,-.32+depth],[-.39,0,-.32+depth]],'#748f99');z=key==='ledge'?-.19:-.12;y=0;if(key==='spikes'){for(let i=-.33;i<.35;i+=.055)for(let j=-.29;j<.055;j+=.055)out+=line([i,0,j],[i,.024,j],'#b0d0bb',3);y=.024}}
else{const edge=gap/2+r,angle=key==='wide'?Math.max(.15,c.barAngle||0):key==='angled'?.12:c.barAngle||0;let bars=[[-edge,angle],[edge,-angle]];if(key==='threebar'||key==='fourbar')bars.push([-edge-.09,0]);if(key==='fourbar')bars.push([edge+.09,0]);for(const [zz,a] of bars)out+=line([-.39*Math.cos(a),0,zz+.39*Math.sin(a)],[.39*Math.cos(a),0,zz-.39*Math.sin(a)],'#a2b8c3',Math.max(3,r*290))}
if(key==='sphere'){const [cx,cy]=project(0,y+w/2,z);out+='<circle cx="'+cx+'" cy="'+cy+'" r="'+w*72.5+'" fill="#d6ae72" stroke="#efd0a0"/>'}
else{const yaw=key==='horizontal'?Math.PI/2:key==='diagonal'?.55:0,tilt=key==='vertical'?.32:0,cy=y+Math.cos(tilt)*h/2+Math.abs(Math.sin(tilt))*d/2+.003;const p=(x,yy,zz)=>{const Y=yy*Math.cos(tilt)-zz*Math.sin(tilt),Z=yy*Math.sin(tilt)+zz*Math.cos(tilt);return [x*Math.cos(yaw)+Z*Math.sin(yaw),cy+Y,z+Z*Math.cos(yaw)-x*Math.sin(yaw)]};const a=p(-w/2,h/2,-d/2),b=p(w/2,h/2,-d/2),cc=p(w/2,h/2,d/2),dd=p(-w/2,h/2,d/2);out+=polygon([dd,cc,p(w/2,-h/2,d/2),p(-w/2,-h/2,d/2)],'#ba945c')+polygon([b,cc,p(w/2,-h/2,d/2),p(w/2,-h/2,-d/2)],'#927447')+polygon([a,b,cc,dd],'#e1bb80');if(key==='ring'){const [x,yy]=project(0,cy+h/2+.035,z);out+='<ellipse cx="'+x+'" cy="'+yy+'" rx="5.5" ry="6" fill="none" stroke="#dce7eb" stroke-width="2.3"/>'}}
return '<svg viewBox="0 0 180 105" aria-hidden="true">'+out+'</svg>';
}
export function armArt(key){const n=key==='triple'?3:2,L=key==='mini'?23:34;let out='<rect x="37" y="8" width="26" height="15" rx="4" fill="#508c92"/>';for(let i=0;i<n;i++){const a=n===3?i*2*Math.PI/3:Math.PI*i,x=Math.cos(a),z=Math.sin(a),px=50+x*11,py=23+z*5;out+='<path d="M'+px+' '+py+' L'+(50+x*L)+' '+(44+z*12)+' L'+(50+x*L*.85)+' '+(60+z*12)+' l'+(-x*9)+' '+(-z*4-3)+'" fill="none" stroke="#b8cbd4" stroke-width="5" stroke-linejoin="round"/>'}return '<svg viewBox="0 0 100 78" aria-hidden="true">'+out+'</svg>'}
