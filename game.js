import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];

const maps=[
 {id:'castle',name:'CASTLE COVE',sub:'WATERFALL FORTRESS',accent:'#23d6df',bg:'linear-gradient(135deg,#b4ecf4,#2f91aa)'},
 {id:'backyard',name:'BACKYARD BASH',sub:'POOL PARTY',accent:'#69d6a2',bg:'linear-gradient(135deg,#9bded5,#5fa16d)'},
 {id:'boardwalk',name:'BOARDWALK BLAST',sub:'PIER SURVIVAL',accent:'#ffb45c',bg:'linear-gradient(135deg,#f6c779,#3c91a6)'},
 {id:'lagoon',name:'TROPIC TILT',sub:'ISLAND LAGOON',accent:'#36d5be',bg:'linear-gradient(135deg,#6ce1d0,#2b8c83)'},
 {id:'waterpark',name:'WAVE WORKS',sub:'SLIDE CITY',accent:'#f56e82',bg:'linear-gradient(135deg,#ffb36d,#806ac5)'},
 {id:'toybox',name:'TOY TOWN',sub:'GIANT PLAYGROUND',accent:'#ffd85a',bg:'linear-gradient(135deg,#ffe4a3,#74b7ca)'}
];
const weapons=[
 {name:'The Spritz',sub:'QUICK & EASY',color:'#68d9e3',accent:'#c7fbff',shape:'pistol',clip:18,reserve:72,damage:1,rate:.28,spread:.018,speed:34},
 {name:'Twin Tide',sub:'DOUBLE DUTY',color:'#6f82db',accent:'#b7c5ff',shape:'dual',clip:24,reserve:96,damage:1,rate:.38,spread:.025,speed:32},
 {name:'Pressure Pro',sub:'BRIGHT & STEADY',color:'#f2a44f',accent:'#ffe08a',shape:'rifle',clip:20,reserve:80,damage:1,rate:.25,spread:.012,speed:38},
 {name:'Bubble Gatling',sub:'FULL AUTO',color:'#65b66e',accent:'#d0f08a',shape:'gatling',clip:40,reserve:160,damage:.7,rate:.09,spread:.045,speed:31},
 {name:'Longshot',sub:'PRECISION',color:'#ec6e77',accent:'#ffc1bd',shape:'sniper',clip:8,reserve:32,damage:2,rate:.72,spread:.006,speed:48},
 {name:'Wave Maker',sub:'HEAVY HITTER',color:'#8d72de',accent:'#d6bcff',shape:'cannon',clip:6,reserve:30,damage:3,rate:.9,spread:.02,speed:27}
];

let selectedMap=0, selectedWeapon=0;
let scene,camera,renderer,clock,worldGroup,water,gunGroup=null;
let bots=[], projectiles=[], keys={}, started=false, paused=false, ended=false;
let yaw=0,pitch=0,moveX=0,moveZ=0,health=100,playerScore=0,botScore=0;
let ammo, reserve, lastFire=0, reloading=false, reloadAt=0, roundEnd=180, roundStart=0;
let aimLocked=false, joy={x:0,y:0}, firing=false, touchAim={active:false,x:0,y:0}, lookBob=0;
let splashes=[],waterDroplets=[],effects=[],skyLight,sunLight;
let cameraShake=0, recoilKick=0, muzzleFlash=null, exposureTarget=1.06, footstepPhase=0, weaponDripAt=0;

function mat(color,rough=.7,metal=0){return new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal})}
function physicalMat(color,rough=.45,metal=0,opts={}){return new THREE.MeshPhysicalMaterial({color,roughness:rough,metalness:metal,clearcoat:opts.clearcoat??0.15,clearcoatRoughness:opts.clearcoatRoughness??.35,envMapIntensity:opts.envMapIntensity??.65,transmission:opts.transmission??0})}
function box(parent,x,y,z,w,h,d,material,opts={}){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);if(opts.rot)m.rotation.set(...opts.rot);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
function sphere(parent,x,y,z,r1,r2,r3,material,seg=20){const m=new THREE.Mesh(new THREE.SphereGeometry(1,seg,seg/1.5|0),material);m.position.set(x,y,z);m.scale.set(r1,r2,r3);m.castShadow=true;parent.add(m);return m}
function cylinder(parent,x,y,z,r,h,material,rot=[0,0,0],segments=24){const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,segments),material);m.position.set(x,y,z);m.rotation.set(...rot);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
function group(parent,x=0,y=0,z=0){const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);return g}

function init(){
  scene=new THREE.Scene();scene.background=new THREE.Color(0x87bfcf);scene.fog=new THREE.FogExp2(0x9ac8cf,.0064);
  camera=new THREE.PerspectiveCamera(72,innerWidth/innerHeight,.05,220);camera.position.set(0,1.7,20);camera.rotation.order='YXZ';
  renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<900?1.35:1.75));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;renderer.outputColorSpace=THREE.SRGBColorSpace;$('#game').appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xd7eff5,0x58704e,1.55));sunLight=new THREE.DirectionalLight(0xfff4d6,4.8);sunLight.position.set(-24,42,28);sunLight.castShadow=true;sunLight.shadow.mapSize.set(innerWidth<900?1024:2048,innerWidth<900?1024:2048);sunLight.shadow.camera.left=sunLight.shadow.camera.bottom=-42;sunLight.shadow.camera.right=sunLight.shadow.camera.top=42;sunLight.shadow.bias=-.00012;sunLight.shadow.normalBias=.018;sunLight.shadow.radius=2;scene.add(sunLight);
  const warmFill=new THREE.DirectionalLight(0x9ed9e6,.45);warmFill.position.set(18,8,-20);scene.add(warmFill);
  addResize();buildMenu();buildWorld();bindEvents();clock=new THREE.Clock();animate();
}

function addResize(){addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<900?1.5:2));renderer.setSize(innerWidth,innerHeight)})}

function weaponSVG(w){return `<svg viewBox="0 0 100 44" aria-hidden="true"><path d="M17 23h44l12-8h16v10H72l-8 7H35l-6 9H19l8-13H17z" fill="${w.color}" stroke="${w.accent}" stroke-width="3"/><path d="M34 31h16l-5 10H28z" fill="#17394a"/><circle cx="75" cy="19" r="8" fill="${w.accent}" opacity=".9"/></svg>`}

function buildMenu(){
  $('#map-grid').innerHTML=maps.map((m,i)=>{const icon=['♜','⌂','≋','◉','◢','◆'][i];return `<button class="map-card ${i===selectedMap?'active':''}" data-map="${i}" style="background:${m.bg}"><span class="map-preview">${icon}</span><span class="map-title">${m.name}</span><span class="map-subtitle">${m.sub}</span></button>`}).join('');
  $$('#map-grid .map-card').forEach(b=>b.onclick=()=>{selectedMap=+b.dataset.map;buildMenu();buildWorld()});
  $('#weapon-row').innerHTML=weapons.map((w,i)=>`<button class="weapon-card ${i===selectedWeapon?'active':''}" data-weapon="${i}"><span class="weapon-icon">${weaponSVG(w)}</span><span class="weapon-name">${w.name}</span><span class="weapon-stat">${w.sub}</span></button>`).join('');
  $$('#weapon-row .weapon-card').forEach(b=>b.onclick=()=>{selectedWeapon=+b.dataset.weapon;buildMenu();if(gunGroup)buildGun()});
  $('#top-map').textContent=maps[selectedMap].name;
}

function buildWorld(){
  if(worldGroup){scene.remove(worldGroup);worldGroup.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material&&!Array.isArray(o.material))o.material.dispose()})}
  worldGroup=new THREE.Group();scene.add(worldGroup);bots=[];
  const base=cylinder(worldGroup,0,-.58,0,48,.9,physicalMat(selectedMap===3?0x2c9388:selectedMap===1?0xcbbd80:0x55aab7,.72,.03),[0,0,0],64);base.receiveShadow=true;
  water=new THREE.Mesh(new THREE.CircleGeometry(55,96),new THREE.MeshPhysicalMaterial({color:selectedMap===1?0x72bfae:0x2aa5bd,roughness:.16,metalness:.08,transparent:true,opacity:.82,clearcoat:1,clearcoatRoughness:.12,transmission:.12,envMapIntensity:1.15}));water.rotation.x=-Math.PI/2;water.position.y=-.105;worldGroup.add(water);
  box(worldGroup,0,.04,0,48,.14,48,physicalMat(selectedMap===1?0xd9ca8c:selectedMap===4?0x7eb4c3:0xaeb39e,.72,.02));
  addEnvironmentDetails();buildArena();spawnBots();
}

function addEnvironmentDetails(){
  const trunk=physicalMat(0x73543a,.82),leaf=physicalMat(0x4f8350,.78);
  for(const [x,z,s] of [[-34,-25,1.1],[34,-25,.9],[-36,25,.85],[36,22,1.15]]){
    cylinder(worldGroup,x,2,z,.35*s,4*s,trunk,[0,0,0],10);
    for(let i=0;i<3;i++){sphere(worldGroup,x+(i-1)*.45,4.6+i*.35,z+(i%2)*.25,1.15*s,1.05*s,.9*s,leaf,12)}
  }
  for(let i=0;i<18;i++){
    const x=-42+i*5,z=-30+(i%3)*2;
    sphere(worldGroup,x,.22,z,.12,.09,.12,physicalMat(i%2?0xe6e0cc:0xf2c45a,.6),8);
  }
}

function buildArena(){
  if(selectedMap===0){
    for(const x of [-20,20])for(const z of [-18,18]){
      const g=group(worldGroup,x,0,z);box(g,0,2.2,0,7,4.4,7,physicalMat(0xbda67e,.88));
      for(let row=0;row<4;row++)for(let col=-3;col<=3;col+=3)box(g,col,1+row*.9,-3.52,.018,.012,.018,physicalMat(0x7d6b50,.95));
      for(const dx of [-2.8,2.8]){cylinder(g,dx,5,0,.45,5,physicalMat(0xe0c997,.78),[0,0,0],16);cylinder(g,dx,7.55,0,.62,.25,physicalMat(0x6aa9a7,.5),[0,0,0],16)}
      box(g,0,7.2,0,8,1.1,8,physicalMat(0xe3cca1,.78));box(g,0,8.05,0,6.8,.45,6.8,physicalMat(0xf0dfba,.7));
    }
    box(worldGroup,0,1,-20,42,2,2,physicalMat(0xe1bb67,.7));box(worldGroup,0,3,-21,44,1,1,physicalMat(0x69b9ce,.35));
    for(let i=-18;i<=18;i+=6){cylinder(worldGroup,i,.55,-21,.13,1.1,physicalMat(0xf1eee0,.45),[0,0,0],12);for(let j=0;j<6;j++){const a=j*Math.PI/3;sphere(worldGroup,i+Math.cos(a)*.22,1.18,-21+Math.sin(a)*.22,.07,.12,.07,physicalMat(0x8ce2ee,.3),8)}}
  }else if(selectedMap===1){
    box(worldGroup,0,.08,0,38,.12,28,physicalMat(0xe4d69f,.78));box(worldGroup,0,-.02,0,31,.28,21,physicalMat(0x5fbfd1,.22,.02,{clearcoat:.8}));
    for(const x of [-15,15])for(const z of [-10,10]){box(worldGroup,x,.65,z,3,1.3,3,physicalMat(0xf3eee0,.72));box(worldGroup,x,1.32,z,2.2,.08,2.2,physicalMat(0xd2ede4,.5))}
    for(let i=-9;i<=9;i+=6){box(worldGroup,i,1.2,-14,.8,2.4,.8,physicalMat(0x4f9b6a,.7));sphere(worldGroup,i,2.55,-14,.9,.55,.9,physicalMat(0x61b96e,.65),12)}
    box(worldGroup,0,.1,14,14,.22,3,physicalMat(0xe89c72,.7));for(let i=-5;i<=5;i+=5)cylinder(worldGroup,i,1.05,14,.7,.12,physicalMat(0xf7eee1,.5),[0,0,0],18);
  }else if(selectedMap===2){
    box(worldGroup,0,.3,0,44,.7,14,physicalMat(0x7e6041,.82));for(let z=-6;z<=6;z+=2)box(worldGroup,0,.68,z,44,.09,.05,physicalMat(0xe9d4a7,.75));
    box(worldGroup,0,1.1,-8,44,.2,1,physicalMat(0xe8ddd0,.7));for(let i=-18;i<=18;i+=6){cylinder(worldGroup,i,2.4,-2,.8,4,physicalMat(0x3e7f91,.68),[0,0,0],16);box(worldGroup,i,4.55,-2,1.8,.12,.15,physicalMat(0xf4eee2,.6))}
    for(const z of [-11,11])for(let i=-20;i<=20;i+=8)cylinder(worldGroup,i,.8,z,.12,1.6,physicalMat(0x263f48,.5),[0,0,0],12);
  }else if(selectedMap===3){
    cylinder(worldGroup,-12,.4,-5,7,.7,physicalMat(0x72ad76,.82));cylinder(worldGroup,13,.4,8,5,.7,physicalMat(0x91c27d,.82));
    for(let i=-2;i<3;i++)box(worldGroup,i*7,1.5,0,4,3,4,physicalMat(0xb99a64,.78));
    for(const [x,z,s] of [[-18,12,1.7],[18,-10,2.1],[-2,17,1.25],[7,-15,1.5]]){sphere(worldGroup,x,.8,z,s,1.2*s,s,physicalMat(0x6f9b70,.85),12);sphere(worldGroup,x+s*.35,2,z,s*.35,.7*s,s*.35,physicalMat(0x78a95e,.7),10)}
  }else if(selectedMap===4){
    for(let i=-15;i<=15;i+=10){const c=i%20?0xf08a6e:0x75b9d1;box(worldGroup,i,2,-8,3.5,4,3.5,physicalMat(c,.38,.03));for(let y=1;y<4;y++)box(worldGroup,i,y,-10.2,4,.35,1,physicalMat(0xeff7ed,.52));cylinder(worldGroup,i,4.2,-8,1.8,.3,physicalMat(c,.35),[0,0,0],18)}
    box(worldGroup,0,.25,12,38,.5,6,physicalMat(0xeabd72,.7));for(let i=-16;i<=16;i+=8)cylinder(worldGroup,i,.45,12,1.2,.28,physicalMat(i%16?0x77b9d2:0xf0c66c,.35),[0,0,0],18);
  }else{
    for(let i=-18;i<=18;i+=9){cylinder(worldGroup,i,1.5,0,2.5,3,physicalMat(i%18?0xf1cf64:0x74a9d5,.58,.02));box(worldGroup,i,3,0,5,.8,5,physicalMat(0xf4ece0,.66));sphere(worldGroup,i,3.55,0,1.15,.7,1.15,physicalMat(i%18?0xe66d72:0x65bfc8,.55),14)}
    box(worldGroup,0,.5,-16,30,1,4,physicalMat(0xf3a2a1,.7));for(let i=-12;i<=12;i+=6)box(worldGroup,i,1.05,-16,3,.12,2.2,physicalMat(0xffe7ad,.55));
  }
}

function spawnBots(){
  bots=[];const names=['PIPER','MILO','SKY','JAX','RORY'],spots=[[-25,0,-17],[25,0,-17],[-24,0,15],[23,0,13],[0,0,-24]];
  for(let i=0;i<spots.length;i++){
    const r=group(worldGroup,...spots[i]);r.userData={health:4,alive:true,respawn:0,fireAt:1+Math.random()*2,phase:Math.random()*6,name:names[i],home:new THREE.Vector3(...spots[i])};
    const color=mat([0xf0695e,0x48bfd2,0x956ddd,0xf3a13e,0x49b77d][i],.6),skin=mat([0xd89a70,0xf1c08f,0x98684f,0xe3a879,0xc98d69][i],.75),dark=mat(0x244354,.5);
    const cloth=new THREE.MeshPhysicalMaterial({color:color.color,roughness:.78,metalness:.02,clearcoat:.04});
    box(r,0,.86,0,.72,.96,.46,cloth);box(r,0,.88,-.02,.78,.98,.50,cloth);
    box(r,0,1.05,-.31,.52,.22,.08,mat(0x6c7a74,.72));
    sphere(r,0,1.55,0,.39,.44,.37,skin,20);sphere(r,0,1.87,-.015,.41,.22,.39,dark,16);
    for(const sx of [-.27,.27])sphere(r,sx,1.56,.37,.035,.045,.025,mat(0x17252b,.38),8);
    box(r,0,1.38,.36,.19,.035,.04,mat(0x9f6a50,.8));
    box(r,-.22,.19,0,.27,.48,.3,dark);box(r,.22,.19,0,.27,.48,.3,dark);box(r,-.51,.91,.04,.24,.68,.29,skin);box(r,.51,.94,.06,.24,.7,.29,skin);
    cylinder(r,-.51,.48,.05,.105,.62,skin,[0,0,.16],12);cylinder(r,.51,.48,.05,.105,.62,skin,[0,0,-.16],12);
    box(r,.55,1.02,.42,.54,.19,.23,mat(0x2c4a55,.42,.18));cylinder(r,.84,1.02,.42,.055,.46,mat(water?0x88dded:.55,.3),[Math.PI/2,0,0],12);
    r.traverse(o=>{if(o.isMesh)o.userData.bot=r});bots.push(r);
  }
}

function buildGun(){
  if(gunGroup)camera.remove(gunGroup);
  gunGroup=new THREE.Group();camera.add(gunGroup);gunGroup.position.set(.46,-.37,-.72);gunGroup.rotation.set(-.035,-.035,0);
  const w=weapons[selectedWeapon],shell=mat(w.color,.31,.12),shine=mat(w.accent,.27,.14),rubber=mat(0x1d3440,.56);
  const piece=(x,y,z,a,b,c,m=shell)=>{const o=box(gunGroup,x,y,z,a,b,c,m);return o};
  piece(0,0,0,.36,.26,.49);piece(.02,-.17,.13,.28,.36,.22,rubber);piece(0,.16,.02,.27,.14,.32,shine);
  const barrelLen=w.shape==='sniper'?1.38:w.shape==='cannon'?1.05:w.shape==='rifle'?.92:.67;
  const tube=cylinder(gunGroup,0,.01,-.33-barrelLen*.55,.09,barrelLen,shine,[Math.PI/2,0,0],16);tube.scale.z=.9;
  cylinder(gunGroup,0,.01,-.34-barrelLen*1.04,.052,.016,rubber,[Math.PI/2,0,0],16);
  cylinder(gunGroup,0,.25,.02,.19,.36,mat(w.accent,.18),[0,0,0],18);cylinder(gunGroup,-.19,-.27,-.28,.13,.18,mat(0xead19d,.8),[0,0,0],14);
  if(w.shape==='dual')piece(-.25,.06,.06,.15,.18,.28,shine);
  if(w.shape==='gatling')for(let i=-1;i<=1;i++)cylinder(gunGroup,i*.11,.01,-.72,.045,.95,i%2?shell:shine,[Math.PI/2,0,0],10);
  if(w.shape==='cannon')cylinder(gunGroup,0,.02,-.88,.25,.36,shine,[Math.PI/2,0,0],18);
  // Fine surface and damp details make the viewed-in-hand geometry hold up under recoil.
  for(const z of [-.08,.05,.18])box(gunGroup,.185,.14,z,.018,.025,.035,mat(0x132832,.32,.38));
  box(gunGroup,.19,-.14,-.02,.025,.07,.22,mat(0x0b1b22,.6,.12));
  buildHudWeapon();
}

function buildHudWeapon(){const w=weapons[selectedWeapon];$('#weapon-mini').innerHTML=weaponSVG(w);$('#hud-weapon').textContent=w.name.toUpperCase();$('#ammo-total').textContent=reserve??w.reserve;$('#weapon-switch').innerHTML=weapons.map((it,i)=>`<button class="${i===selectedWeapon?'active':''}" data-slot="${i}">${i+1}</button>`).join('');$$('#weapon-switch button').forEach(b=>b.onclick=()=>switchWeapon(+b.dataset.slot));}

function bindEvents(){
  $('#play-button').onclick=startGame;$('#pause-button').onclick=togglePause;$('#resume-button').onclick=togglePause;$('#quit-button').onclick=showMenu;$('#end-menu-button').onclick=showMenu;$('#rematch-button').onclick=()=>startGame(true);$('#sound-toggle').onclick=e=>e.currentTarget.classList.toggle('muted');
  addEventListener('keydown',onKeyDown);addEventListener('keyup',e=>keys[e.code]=false);addEventListener('mousemove',onMouseMove);renderer.domElement.addEventListener('mousedown',e=>{if(e.button===0)fire()});
  addEventListener('contextmenu',e=>e.preventDefault());
  const joyEl=$('#joystick'),knob=$('.joy-knob');let joyTouchId=null;
  const updateJoy=e=>{const r=joyEl.getBoundingClientRect();const t=[...e.touches].find(x=>x.identifier===joyTouchId)||e.touches[0];if(!t)return;let dx=t.clientX-(r.left+r.width/2),dy=t.clientY-(r.top+r.height/2);const d=Math.hypot(dx,dy)||1,m=Math.min(38,d/2);dx=dx/d*m;dy=dy/d*m;knob.style.transform=`translate(${dx}px,${dy}px)`;joy.x=dx/38;joy.y=dy/38};
  joyEl.addEventListener('touchstart',e=>{e.preventDefault();joyTouchId=e.changedTouches[0].identifier;updateJoy(e)},{passive:false});joyEl.addEventListener('touchmove',e=>{e.preventDefault();updateJoy(e)},{passive:false});joyEl.addEventListener('touchend',e=>{if([...e.changedTouches].some(t=>t.identifier===joyTouchId)){joyTouchId=null;joy.x=joy.y=0;knob.style.transform=''}},{passive:true});joyEl.addEventListener('touchcancel',()=>{joyTouchId=null;joy.x=joy.y=0;knob.style.transform=''},{passive:true});
  const fireButton=$('#mobile-fire');fireButton.addEventListener('touchstart',e=>{e.preventDefault();firing=true;fire()},{passive:false});fireButton.addEventListener('touchend',()=>firing=false,{passive:true});fireButton.addEventListener('touchcancel',()=>firing=false,{passive:true});$('#mobile-reload').onclick=reload;
  let aimTouchId=null;
  renderer.domElement.addEventListener('touchstart',e=>{if(!started||paused)return;for(const t of e.changedTouches){if(t.clientX>innerWidth*.32){aimTouchId=t.identifier;touchAim.active=true;touchAim.x=t.clientX;touchAim.y=t.clientY;break}}},{passive:true});
  renderer.domElement.addEventListener('touchmove',e=>{if(!touchAim.active)return;e.preventDefault();for(const t of e.changedTouches){if(t.identifier===aimTouchId){const dx=t.clientX-touchAim.x,dy=t.clientY-touchAim.y;touchAim.x=t.clientX;touchAim.y=t.clientY;yaw-=dx*.0042;pitch-=dy*.0042;pitch=Math.max(-1.25,Math.min(1.25,pitch));camera.rotation.set(pitch,yaw,0)}}},{passive:false});
  renderer.domElement.addEventListener('touchend',e=>{if([...e.changedTouches].some(t=>t.identifier===aimTouchId)){aimTouchId=null;touchAim.active=false}},{passive:true});
}

function startGame(rematch=false){
  if(!rematch||ended){ammo=weapons[selectedWeapon].clip;reserve=weapons[selectedWeapon].reserve;health=100;playerScore=0;botScore=0}
  else{ammo=weapons[selectedWeapon].clip;reserve=weapons[selectedWeapon].reserve}
  roundEnd=180;roundStart=performance.now()/1000;ended=false;paused=false;started=true;
  $('#menu').classList.add('leaving');setTimeout(()=>$('#menu').classList.add('hidden'),380);$('#hud').classList.remove('hidden');$('#pause-overlay').classList.add('hidden');$('#end-overlay').classList.add('hidden');
  camera.position.set(0,1.7,20);yaw=0;pitch=0;camera.rotation.set(0,0,0);buildGun();buildWorld();updateHud();
  renderer.domElement.requestPointerLock?.();
}

function showMenu(){started=false;paused=false;ended=false;$('#end-overlay').classList.add('hidden');$('#pause-overlay').classList.add('hidden');$('#hud').classList.add('hidden');$('#menu').classList.remove('hidden','leaving');document.exitPointerLock?.();buildWorld()}

function togglePause(){if(!started||ended)return;paused=!paused;$('#pause-overlay').classList.toggle('hidden',!paused);if(!paused)renderer.domElement.requestPointerLock?.();else document.exitPointerLock?.()}

function onMouseMove(e){if(!started||paused||document.pointerLockElement!==renderer.domElement)return;yaw-=e.movementX*.0022;pitch-=e.movementY*.0022;pitch=Math.max(-1.25,Math.min(1.25,pitch));camera.rotation.set(pitch,yaw,0)}
function onKeyDown(e){keys[e.code]=true;if(e.code==='KeyR')reload();if(/^Digit[1-6]$/.test(e.code))switchWeapon(+e.code.slice(5)-1);if(e.code==='Escape')togglePause();}

function switchWeapon(i){if(i<0||i>=weapons.length)return;selectedWeapon=i;const w=weapons[i];ammo=w.clip;reserve=w.reserve;reloading=false;buildGun();updateHud()}

function reload(){if(!started||paused||reloading)return;const w=weapons[selectedWeapon];if(ammo>=w.clip||reserve<=0)return;reloading=true;reloadAt=performance.now()+1400;$('#reload-label').textContent='REFILLING';}

function fire(){
  if(!started||paused||reloading||ended)return;const now=performance.now(),w=weapons[selectedWeapon];if(now-lastFire<w.rate*1000)return;if(ammo<=0){reload();return}lastFire=now;ammo--;updateHud();
  const dir=new THREE.Vector3();camera.getWorldDirection(dir);const origin=camera.position.clone().add(dir.clone().multiplyScalar(.9)).add(new THREE.Vector3(.12,-.05,0).applyEuler(camera.rotation));
  for(let i=0;i<(w.shape==='dual'?2:1);i++){const d=dir.clone();d.x+=(Math.random()-.5)*w.spread;d.y+=(Math.random()-.5)*w.spread;d.z+=(Math.random()-.5)*w.spread;d.normalize();const b=new THREE.Mesh(new THREE.SphereGeometry(w.shape==='cannon'?0.13:.055,8,6),new THREE.MeshBasicMaterial({color:i?0xd6ffff:0x7ef5ff}));b.position.copy(origin);b.userData={vel:d.multiplyScalar(w.speed),life:1.4,damage:w.damage,player:true};scene.add(b);projectiles.push(b)}
  recoilKick=Math.min(.09,recoilKick+.024+w.damage*.008);cameraShake=Math.min(.028,cameraShake+.006+w.damage*.002);exposureTarget=.82+Math.random()*.08;
  if(gunGroup){gunGroup.position.z+=.09;gunGroup.rotation.x-=.018}
  spawnMuzzleEffect(origin,dir,w.color);
  setTimeout(()=>{if(gunGroup){gunGroup.position.z-=.09;gunGroup.rotation.x+=.018}},55);
}

function updateHud(){const w=weapons[selectedWeapon];$('#ammo-current').textContent=ammo;$('#ammo-total').textContent=reserve;$('#health-value').textContent=Math.ceil(health)+'%';$('#health-bar').style.width=Math.max(0,health)+'%';$('#player-score').textContent=String(playerScore).padStart(2,'0');$('#bot-score').textContent=String(botScore).padStart(2,'0');$('#hud-map').textContent=maps[selectedMap].name}

function damagePlayer(amount){if(!started||paused||ended)return;health-=amount;updateHud();$('#damage-overlay').classList.add('flash');setTimeout(()=>$('#damage-overlay').classList.remove('flash'),180);if(health<=0){health=100;botScore++;updateHud();camera.position.set(0,1.7,20);yaw=0;pitch=0;toast('WASHED OUT!');}}

function toast(text){const t=$('#toast');t.textContent=text;t.classList.add('show');clearTimeout(t._timer);t._timer=setTimeout(()=>t.classList.remove('show'),1300)}

function spawnMuzzleEffect(origin,dir,color){
  for(let i=0;i<7;i++){
    const p=new THREE.Mesh(new THREE.SphereGeometry(.018+Math.random()*.018,5,4),new THREE.MeshBasicMaterial({color:i%3?0xbffcff:0xffffff,transparent:true,opacity:.82,depthWrite:false}));
    p.position.copy(origin).add(dir.clone().multiplyScalar(.12));p.userData={vel:dir.clone().multiplyScalar(7+Math.random()*5).add(new THREE.Vector3((Math.random()-.5)*2,(Math.random()-.5)*1.3,(Math.random()-.5)*2)),life:.14+Math.random()*.12,decay:true};effects.push(p);scene.add(p);
  }
}

function spawnSplash(position,scale=.8,big=false){
  for(let i=0;i<(big?18:9);i++){
    const m=new THREE.Mesh(new THREE.SphereGeometry(.018*scale*(.7+Math.random()),5,4),new THREE.MeshPhysicalMaterial({color:0xb9f7ff,roughness:.08,transparent:true,opacity:.72,transmission:.22,depthWrite:false}));
    m.position.copy(position);const a=Math.random()*Math.PI*2,s=1.5+Math.random()*3;m.userData={vel:new THREE.Vector3(Math.cos(a)*s,(2+Math.random()*4)*scale,Math.sin(a)*s),life:.55+Math.random()*.55,gravity:7,splash:true};effects.push(m);scene.add(m);
  }
}

function botUpdate(bot,dt,t){const u=bot.userData;if(!u.alive){u.respawn-=dt;if(u.respawn<=0){u.alive=true;u.health=4;bot.visible=true;bot.position.copy(u.home)}return}
  const to=camera.position.clone().sub(bot.position);to.y=0;const dist=to.length();const dir=to.normalize();const orbit=Math.sin(t*.7+u.phase)*.5;if(dist>12||dist<4){bot.position.addScaledVector(dir,(dist>12?1:-1)*dt*1.5)}bot.position.x+=Math.cos(t*.5+u.phase)*dt*.18;
  bot.lookAt(camera.position.x,bot.position.y,camera.position.z);u.fireAt-=dt;if(u.fireAt<=0&&dist<38){u.fireAt=.8+Math.random()*1.8;if(Math.random()<.72)botShoot(bot,dir)}}

function botShoot(bot,dir){const b=new THREE.Mesh(new THREE.SphereGeometry(.06,7,5),new THREE.MeshBasicMaterial({color:0xff776f}));b.position.copy(bot.position).add(new THREE.Vector3(0,1.15,.5));b.userData={vel:dir.multiplyScalar(18+Math.random()*4),life:1.6,damage:4,player:false};scene.add(b);projectiles.push(b)}

function animate(){requestAnimationFrame(animate);const dt=Math.min(clock?.getDelta?.()||.016,.05),t=clock?.elapsedTime||performance.now()/1000;if(started&&!paused&&!ended){
  if(firing)fire();
  let fx=(keys.KeyD?1:0)-(keys.KeyA?1:0)+joy.x,fz=(keys.KeyS?1:0)-(keys.KeyW?1:0)+joy.y;
  const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw)),right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));camera.position.addScaledVector(forward,-fz*dt*7).addScaledVector(right,fx*dt*7);camera.position.x=Math.max(-22,Math.min(22,camera.position.x));camera.position.z=Math.max(-22,Math.min(22,camera.position.z));
  if(keys.Space&&camera.position.y<=1.71)camera.position.y=2.15;else if(camera.position.y>1.7)camera.position.y=Math.max(1.7,camera.position.y-dt*4);
  for(const bot of bots)botUpdate(bot,dt,t);
  if(reloading&&performance.now()>=reloadAt){const w=weapons[selectedWeapon],need=w.clip-ammo,take=Math.min(need,reserve);ammo+=take;reserve-=take;reloading=false;$('#reload-label').textContent='';updateHud()}
  const remain=Math.max(0,roundEnd-(performance.now()/1000-roundStart));const sec=Math.ceil(remain);$('#round-clock').textContent=`${String(Math.floor(sec/60)).padStart(2,'0')}:${String(sec%60).padStart(2,'0')}`;if(remain<=0)endGame();
 }
 if(water)water.position.y=-.08+Math.sin(t*1.2)*.018;
 for(let i=projectiles.length-1;i>=0;i--){const b=projectiles[i];b.position.addScaledVector(b.userData.vel,dt);b.userData.life-=dt;
   if(b.userData.player){const ray=new THREE.Raycaster(b.position,b.userData.vel.clone().normalize(),0,.35);for(const bot of bots){if(!bot.userData.alive)continue;const hits=ray.intersectObjects(bot.children,true);if(hits.length){bot.userData.health-=b.userData.damage;playerScore++;updateHud();showHit();spawnSplash(hits[0].point,.72,true);if(bot.userData.health<=0){bot.userData.alive=false;bot.userData.respawn=3;bot.visible=false}b.userData.life=0;break}}}
   else if(b.position.distanceTo(camera.position)<.55){damagePlayer(b.userData.damage);b.userData.life=0}
   if(b.userData.life<=0||Math.abs(b.position.x)>30||Math.abs(b.position.z)>30){scene.remove(b);projectiles.splice(i,1)}
 }
 if(gunGroup){gunGroup.position.x=.46+Math.sin(t*7)*.002;gunGroup.position.y=-.37+Math.sin(t*4)*.004}
 renderer.render(scene,camera);
}

function showHit(){const h=$('#hit-marker');h.classList.add('show');setTimeout(()=>h.classList.remove('show'),120)}
function endGame(){if(ended)return;ended=true;paused=true;$('#end-kicker').textContent=playerScore>=botScore?'ROUND COMPLETE':'RIVALS TAKE IT';$('#end-title').innerHTML=playerScore>botScore?'YOU\'RE THE<br><em>BIG SPLASH.</em>':playerScore===botScore?'A PERFECT<br><em>SOAK.</em>':'THEY GOT<br><em>YOU WET.</em>';$('#end-copy').textContent=playerScore>botScore?'The pool belongs to you. For now.':'The tide turned. Run it back and claim the crown.';$('#end-player-score').textContent=String(playerScore).padStart(2,'0');$('#end-bot-score').textContent=String(botScore).padStart(2,'0');$('#end-overlay').classList.remove('hidden');document.exitPointerLock?.()}

init();
