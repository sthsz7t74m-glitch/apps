import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import R from 'https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.17.3/+esm';
const $=id=>document.getElementById(id), v=(x=0,y=0,z=0)=>({x,y,z});
const specs=[['gap','バー内幅 m',.16,.08,.30,.01],['radius','バー半径 m',.016,.008,.035,.002],['friction','バー摩擦',.65,.05,1.5,.05],['width','箱幅 m',.19,.08,.30,.01],['height','箱厚 m',.105,.05,.22,.005],['depth','箱奥行 m',.26,.10,.38,.01],['mass','質量 kg',.35,.08,1.2,.01],['left','左トルク N·m',.13,.01,.8,.01],['right','右トルク N·m',.13,.01,.8,.01],['length','アーム長 m',.17,.10,.24,.01],['opening','開口角 rad',.85,.35,1.2,.05],['claw','爪摩擦',.8,.1,1.5,.05],['speed','移動速度 m/s',.22,.08,.5,.02],['down','下降速度 m/s',.14,.05,.3,.01],['up','上昇速度 m/s',.18,.05,.35,.01],['low','最低アーム高さ m',.40,.30,.55,.01],['hold','上昇時パワー倍率',.8,.1,1.5,.05],['fee','仮想料金 円',100,100,200,100]];
const defaults=Object.fromEntries(specs.map(([k,l,d])=>[k,d]));Object.assign(defaults,{stage:'normal',mode:'practice',com:'center'});
function clean(o){const c={...defaults};for(const [k,l,d,min,max] of specs){const n=Number(o[k]);if(Number.isFinite(n))c[k]=Math.max(min,Math.min(max,n))}for(const [k,choices] of Object.entries({stage:['normal','vertical','horizontal','diagonal','angled'],mode:['practice','real','free'],com:['center','front','back','left','right','bottom']}))if(choices.includes(o[k]))c[k]=o[k];return c}
let cfg={...defaults};try{cfg=clean(JSON.parse(localStorage.getItem('crane-lab-v1')||'{}'))}catch{}
for(const [k,l,d,min,max,step] of specs){const label=document.createElement('label');label.textContent=l;const input=document.createElement('input');Object.assign(input,{type:'number',name:k,min,max,step,required:true});label.append(input);$('fields').append(label)}
function fill(c){for(const [k,val] of Object.entries(c))$('config').elements[k].value=val}
let scene,renderer,camera,world,prize,carrier,arms=[],items=[],marker,aim,rail,phase='loading',held=false,t=0,plays=0,wins=0,history=[],start,peak=0,won=false,guide=true,slow=false,view='angle',pos=v(-.30,.78,.29),angle=0.8,elev=.35,zoom=1.1,ready=false;
const dt=1/120, home=v(-.30,.78,.29), barY=.24;
const mat=c=>new T.MeshStandardMaterial({color:c,roughness:.58,metalness:.15});
function boxMesh(w,h,d,c){return new T.Mesh(new T.BoxGeometry(w,h,d),mat(c))}
function meshBody(desc,collider,mesh){const b=world.createRigidBody(desc);world.createCollider(collider,b);scene.add(mesh);items.push({b,mesh});return b}
function fixed(w,h,d,x,y,z,color,rot=0,fr=.6){const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),rot);return meshBody(R.RigidBodyDesc.fixed().setTranslation(x,y,z).setRotation(q),R.ColliderDesc.cuboid(w/2,h/2,d/2).setFriction(fr),boxMesh(w,h,d,color))}
function bar(z,rot){const q=new T.Quaternion().setFromEuler(new T.Euler(0,rot,Math.PI/2,'YXZ'));const m=new T.Mesh(new T.CylinderGeometry(cfg.radius,cfg.radius,.78,24),mat(0x667b83));return meshBody(R.RigidBodyDesc.fixed().setTranslation(0,barY,z).setRotation(q),R.ColliderDesc.cylinder(.39,cfg.radius).setFriction(cfg.friction),m)}
function clearScene(){if(world)world.free();if(scene){scene.traverse(o=>{o.geometry?.dispose();if(o.material){const m=Array.isArray(o.material)?o.material:[o.material];m.forEach(x=>x.dispose())}})}}
function build(snapshot=null){clearScene();scene=new T.Scene();scene.background=new T.Color(0xdce8ec);scene.add(new T.HemisphereLight(0xffffff,0x657580,2.2));const light=new T.DirectionalLight(0xffffff,2);light.position.set(1,2,1);scene.add(light);world=new R.World(v(0,-9.81,0));world.timestep=dt;world.numSolverIterations=12;items=[];arms=[];pos={...home};won=false;held=false;
const edge=cfg.gap/2+cfg.radius;bar(-edge,cfg.stage==='angled'?.12:0);bar(edge,cfg.stage==='angled'?-.12:0);
fixed(.85,.05,.10,0,.025,-.39,0x56717a);fixed(.08,.05,.68,-.43,.025,0,0x56717a);fixed(.08,.05,.68,.43,.025,0,0x56717a);fixed(.85,.05,.10,0,.025,.39,0x56717a);
fixed(.92,.025,.88,0,-.17,0,0x263b44);fixed(.025,.22,.86,-.47,.12,0,0x9eb9c2);fixed(.025,.22,.86,.47,.12,0,0x9eb9c2);fixed(.92,.22,.025,0,.12,-.43,0x9eb9c2);
const w=cfg.width,h=cfg.height,d=cfg.depth;let yaw=cfg.stage==='horizontal'?Math.PI/2:cfg.stage==='diagonal'?.55:0;let tilt=cfg.stage==='vertical'?.32:0;let q=new T.Quaternion().setFromEuler(new T.Euler(tilt,yaw,0));let p=v(0,barY+cfg.radius+h/2+.008,cfg.stage==='vertical'?.05:0);if(snapshot){p=snapshot.p;q=new T.Quaternion(snapshot.q.x,snapshot.q.y,snapshot.q.z,snapshot.q.w)}
const com=v(cfg.com==='left'?-w*.23:cfg.com==='right'?w*.23:0,cfg.com==='bottom'?-h*.24:0,cfg.com==='front'?d*.23:cfg.com==='back'?-d*.23:0);
const desc=R.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z).setRotation(q).setCcdEnabled(true).setLinearDamping(.15).setAngularDamping(.25).setAdditionalMassProperties(cfg.mass,com,v(cfg.mass*(h*h+d*d)/12,cfg.mass*(w*w+d*d)/12,cfg.mass*(w*w+h*h)/12),{x:0,y:0,z:0,w:1});
const pm=boxMesh(w,h,d,0xf1b94e);const edges=new T.LineSegments(new T.EdgesGeometry(pm.geometry),new T.LineBasicMaterial({color:0x9a5924}));pm.add(edges);const stripe=boxMesh(w*.86,.002,d*.18,0x174e64);stripe.position.set(0,h/2+.001,d*.22);pm.add(stripe);
prize=meshBody(desc,R.ColliderDesc.cuboid(w/2,h/2,d/2).setDensity(0).setFriction(.55).setRestitution(.02),pm);if(snapshot){prize.setLinvel(snapshot.vel,true);prize.setAngvel(snapshot.ang,true);won=snapshot.won}
marker=new T.Mesh(new T.SphereGeometry(.009,12,12),new T.MeshBasicMaterial({color:0xff3355,depthTest:false}));marker.position.copy(com);pm.add(marker);
carrier=meshBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(pos.x,pos.y,pos.z),R.ColliderDesc.cuboid(.042,.032,.033),boxMesh(.084,.064,.066,0x187f86));
for(const sign of [-1,1]){const L=cfg.length,hinge=sign*.034;const b=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(pos.x+hinge,pos.y-L/2,pos.z).setCcdEnabled(true).setGravityScale(0).setLinearDamping(.2).setAngularDamping(.5));const m=new T.Group();const seg=boxMesh(.022,L,.027,0xc6d5d9);m.add(seg);world.createCollider(R.ColliderDesc.cuboid(.011,L/2,.0135).setDensity(900).setFriction(cfg.claw),b);
const toe=boxMesh(.053,.014,.042,0x35545d);toe.position.set(-sign*.019,-L/2+.007,0);m.add(toe);world.createCollider(R.ColliderDesc.cuboid(.0265,.007,.021).setTranslation(-sign*.019,-L/2+.007,0).setDensity(900).setFriction(cfg.claw),b);
scene.add(m);items.push({b,mesh:m});const j=world.createImpulseJoint(R.JointData.revolute(v(hinge,0,0),v(0,L/2,0),v(0,0,1)),carrier,b,true);j.setContactsEnabled(false);j.setLimits(-1.35,1.35);arms.push({j,sign})}
aim=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(0,-.75,0)]),new T.LineBasicMaterial({color:0xe34c62,depthTest:false}));scene.add(aim);rail=boxMesh(.9,.018,.025,0x8199a4);rail.position.set(0,.88,pos.z);scene.add(rail);phase='settle';t=0;updateUI();}
function snapshot(){return {p:{...prize.translation()},q:{...prize.rotation()},vel:{...prize.linvel()},ang:{...prize.angvel()},won,plays,wins}}
function updateUI(){const names={loading:'読込中',settle:'準備中',x:'① 横移動を長押し',z:'② 奥行きを長押し',free:'画面をタップして狙う',descend:'下降中',close:'アーム閉鎖',rise:'上昇中',return:'搬送中',release:'開放中',finish:'景品の動きを確認中',win:'景品獲得！'};$('status').textContent=names[phase]||phase;$('x').disabled=!['x','free'].includes(phase);$('z').disabled=!['z','free'].includes(phase);$('x').textContent=cfg.mode==='free'?'位置確定・下降':'① 横移動';$('z').textContent=cfg.mode==='free'?'位置確定・下降':'② 奥行き';$('undo').disabled=!history.length||!['x','free','win'].includes(phase);$('settings').disabled=!['x','free','win'].includes(phase);$('stats').textContent=plays+' プレイ · '+(plays*cfg.fee).toLocaleString()+' 円（仮想） · 獲得 '+wins+(start&&['x','free','win'].includes(phase)?' · 移動 '+Math.round(Math.hypot(prize.translation().x-start.p.x,prize.translation().y-start.p.y,prize.translation().z-start.p.z)*1000)+' mm · 最大上昇 '+Math.round(peak*1000)+' mm':'');}
function setPhase(p){phase=p;t=0;held=false;updateUI()}
function begin(){start=snapshot();history.push(start);plays++;peak=0;setPhase('descend')}
const approach=(a,b,s)=>a<b?Math.min(b,a+s):Math.max(b,a-s);
function tick(){t+=dt;let open=!['close','rise','return'].includes(phase);
if(phase==='settle'&&t>1.2)setPhase(won?'win':cfg.mode==='free'?'free':'x');
if(phase==='x'&&held)pos.x=Math.min(.31,pos.x+cfg.speed*dt);
if(phase==='z'&&held)pos.z=Math.max(-.30,pos.z-cfg.speed*dt);
if(phase==='descend'){pos.y=Math.max(cfg.low,pos.y-cfg.down*dt);if(pos.y<=cfg.low)setPhase('close')}
if(phase==='close'&&t>.85)setPhase('rise');
if(phase==='rise'){pos.y=Math.min(home.y,pos.y+cfg.up*dt);if(pos.y>=home.y)setPhase('return')}
if(phase==='return'){pos.x=approach(pos.x,home.x,cfg.speed*dt);pos.z=approach(pos.z,home.z,cfg.speed*dt);if(pos.x===home.x&&pos.z===home.z)setPhase('release')}
if(phase==='release'&&t>.65)setPhase('finish');
if(phase==='finish'&&t>1.5)setPhase(won?'win':cfg.mode==='free'?'free':'x');
carrier.setNextKinematicTranslation(pos);
for(const {j,sign} of arms){const power=(sign<0?cfg.left:cfg.right)*(['rise','return'].includes(phase)?cfg.hold:1);j.configureMotorPosition(sign*(open?cfg.opening:-.15),2,.12);j.setMotorMaxForce(open?.35:power)}
world.step();const p=prize.translation();if(start)peak=Math.max(peak,p.y-start.p.y);if(!won&&p.y<.06&&Math.abs(p.x)<.39&&Math.abs(p.z)<.33){won=true;wins++;updateUI()}
}
function cameraUpdate(){const target=new T.Vector3(0,.38,0);const dist=1.38*zoom;const dirs={front:[0,.48,1.55],side:[1.55,.48,0],angle:[1,.78,1.28],top:[0,1.8,.001]};if(view==='free')camera.position.set(Math.sin(angle)*Math.cos(elev)*dist,.38+Math.sin(elev)*dist,Math.cos(angle)*Math.cos(elev)*dist);else camera.position.set(...dirs[view].map(x=>x*zoom));camera.lookAt(target)}
function resize(){const el=$('view');renderer.setSize(el.clientWidth,el.clientHeight,false);camera.aspect=el.clientWidth/Math.max(1,el.clientHeight);camera.updateProjectionMatrix()}
let last=0,acc=0;function frame(now){requestAnimationFrame(frame);if(!ready)return;const elapsed=Math.min(.05,(now-last)/1000||0);last=now;if(document.hidden){acc=0;return}acc+=elapsed*(slow?.25:1);while(acc>=dt){tick();acc-=dt}for(const {b,mesh} of items){mesh.position.copy(b.translation());mesh.quaternion.copy(b.rotation())}const show=guide&&cfg.mode!=='real';marker.visible=show;aim.visible=show;aim.position.copy(pos);rail.position.z=pos.z;cameraUpdate();renderer.render(scene,camera)}
function press(id){if(phase===id)held=true}
function release(id){if(phase!==id||!held)return;held=false;if(id==='x')setPhase('z');else begin()}
for(const id of ['x','z']){const el=$(id);el.addEventListener('pointerdown',e=>{e.preventDefault();if(phase==='free'){begin();return}el.setPointerCapture(e.pointerId);press(id)});el.addEventListener('pointerup',()=>release(id));el.addEventListener('pointercancel',()=>{held=false});el.addEventListener('lostpointercapture',()=>{held=false})}
window.addEventListener('keydown',e=>{if(!ready||$('panel').open||e.repeat)return;const id=e.code==='ArrowRight'?'x':e.code==='ArrowUp'?'z':null;if(id){e.preventDefault();press(id)}if(e.code==='Space'&&phase==='free'){e.preventDefault();begin()}});
window.addEventListener('keyup',e=>{if(e.code==='ArrowRight')release('x');if(e.code==='ArrowUp')release('z')});window.addEventListener('blur',()=>{held=false});
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{if(cfg.mode==='real'&&['top','free'].includes(b.dataset.view))return;view=b.dataset.view;document.querySelectorAll('[data-view]').forEach(x=>x.classList.toggle('active',x===b))});
let drag=null;const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-barY);
$('view').addEventListener('pointerdown',e=>{if(!ready)return;$('view').setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY};if(phase==='free'&&view!=='free'){const r=$('view').getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);const point=new T.Vector3();if(ray.ray.intersectPlane(plane,point)){pos.x=T.MathUtils.clamp(point.x,-.31,.31);pos.z=T.MathUtils.clamp(point.z,-.30,.30)}}});
$('view').addEventListener('pointermove',e=>{if(!drag||view!=='free')return;angle-=(e.clientX-drag.x)*.012;elev=T.MathUtils.clamp(elev+(e.clientY-drag.y)*.012,.05,1.48);drag={x:e.clientX,y:e.clientY}});for(const event of ['pointerup','pointercancel'])$('view').addEventListener(event,()=>drag=null);$('view').addEventListener('wheel',e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom+e.deltaY*.001,.65,1.7)},{passive:false});
$('guide').onclick=()=>{guide=!guide;$('guide').textContent='補助線 '+(guide?'ON':'OFF')};$('slow').onclick=()=>{slow=!slow;$('slow').textContent=slow?'0.25倍速':'等速'};
function reset(){history=[];plays=0;wins=0;start=null;peak=0;build()}
$('reset').onclick=()=>{if(ready&&confirm('初期配置に戻しますか？'))reset()};$('undo').onclick=()=>{if(!history.length)return;const s=history.pop();plays=s.plays;wins=s.wins;start=null;peak=0;build(s)};
$('settings').onclick=()=>{fill(cfg);$('panel').showModal()};$('close').onclick=()=>$('panel').close();$('config').onsubmit=e=>{e.preventDefault();cfg=clean(Object.fromEntries(new FormData(e.target)));try{localStorage.setItem('crane-lab-v1',JSON.stringify(cfg))}catch{}if(cfg.mode==='real'&&['top','free'].includes(view))view='front';$('panel').close();reset()};
$('export').onclick=async()=>{const s=JSON.stringify(clean(Object.fromEntries(new FormData($('config')))),null,2);try{await navigator.clipboard.writeText(s);alert('コピーしました')}catch{prompt('設定JSON',s)}};
$('import').onclick=()=>{const s=prompt('設定JSONを貼り付け');if(s)try{fill(clean(JSON.parse(s)))}catch{alert('JSONが不正です')}};
try{await R.init();renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));$('view').prepend(renderer.domElement);camera=new T.PerspectiveCamera(42,1,.01,10);build();resize();new ResizeObserver(resize).observe($('view'));ready=true;requestAnimationFrame(frame)}catch(e){$('status').textContent='初期化失敗';$('error').textContent=String(e);console.error(e)}
