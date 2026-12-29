import * as THREE from 'three';

const maps = [
  {name:'Blackwater Port',flavor:'Salt air. Floodlights. No clean way out.',sky:0x111d22,fog:0x18272a,ground:0x3e4740,accent:0xb78a52,kind:'port'},
  {name:'Redline Refinery',flavor:'A maze of steel, smoke, and open sightlines.',sky:0x281d18,fog:0x38271d,ground:0x574a39,accent:0xe67835,kind:'refinery'},
  {name:'Frostline Outpost',flavor:'Whiteout conditions. Sound carries for miles.',sky:0x8aa0a4,fog:0x8fa8ae,ground:0xa6b7b2,accent:0x84b7c2,kind:'snow'},
  {name:'Old Town',flavor:'Tight alleys. Broken concrete. Watch the windows.',sky:0x26302d,fog:0x39413b,ground:0x625e52,accent:0xd9a54c,kind:'urban'},
  {name:'Sunburn Basin',flavor:'The heat is brutal. The locals are worse.',sky:0x9a6c45,fog:0x9a704e,ground:0x9a764c,accent:0xedb34c,kind:'desert'},
  {name:'Ghostwood',flavor:'The canopy hides them. The dark hides you.',sky:0x101b18,fog:0x192a22,ground:0x353d31,accent:0x9daf55,kind:'forest'},
];
const weapons = [
  {name:'Ranger AR',short:'RANGER',damage:26,rate:145,mag:30,reserve:150,spread:.012,reload:1.55,color:0x65705d,flavor:'Reliable all-rounder · 26 damage'},
  {name:'Viper SMG',short:'VIPER',damage:17,rate:75,mag:42,reserve:210,spread:.023,reload:1.35,color:0x485c50,flavor:'Close-quarters storm · 17 damage'},
  {name:'Breacher 12G',short:'BREACHER',damage:11,rate:610,mag:8,reserve:48,spread:.075,pellets:8,reload:1.9,color:0x61564b,flavor:'Eight-pellet door kicker · 88 max'},
  {name:'Longshot DMR',short:'LONGSHOT',damage:78,rate:580,mag:12,reserve:60,spread:.002,reload:1.7,color:0x5b625b,flavor:'Precision from a distance · 78 damage'},
  {name:'Mako LMG',short:'MAKO',damage:23,rate:115,mag:75,reserve:225,spread:.021,reload:2.5,color:0x514f43,flavor:'Heavy support, heavy commitment · 23 damage'},
  {name:'Sidekick 9',short:'SIDEKICK',damage:33,rate:255,mag:15,reserve:90,spread:.009,reload:1.2,color:0x363c39,flavor:'Always there when it counts · 33 damage'},
];
const mapSelect=document.querySelector('#mapSelect'), weaponSelect=document.querySelector('#weaponSelect');
maps.forEach((m,i)=>mapSelect.add(new Option(`${String(i+1).padStart(2,'0')}  /  ${m.name}`,i)));
weapons.forEach((w,i)=>weaponSelect.add(new Option(`${String(i+1).padStart(2,'0')}  /  ${w.name}`,i)));
const mapFlavor=document.querySelector('#mapFlavor'),weaponFlavor=document.querySelector('#weaponFlavor');
mapFlavor.textContent=maps[0].flavor;weaponFlavor.textContent=weapons[0].flavor;
mapSelect.addEventListener('change',()=>{mapFlavor.textContent=maps[+mapSelect.value].flavor;if(!running)buildWorld(+mapSelect.value)});
weaponSelect.addEventListener('change',()=>{weaponFlavor.textContent=weapons[+weaponSelect.value].flavor;if(!running)equip(+weaponSelect.value)});

const canvas=document.querySelector('#game');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(76,innerWidth/innerHeight,.08,180);camera.rotation.order='YXZ';
scene.add(camera);
const world=new THREE.Group();scene.add(world);
const clock=new THREE.Clock();
const raycaster=new THREE.Raycaster();
const player={pos:new THREE.Vector3(0,1.68,34),yaw:Math.PI,pitch:0,vel:new THREE.Vector3(),health:100,armor:60,grounded:true};
let activeMap=0,weaponIndex=0,ammo=30,reserve=150,reloading=false,reloadEnd=0,lastShot=0,mouseDown=false,running=false,paused=false,gameOver=false,kills=0,escapeOpen=false,gameTime=0,hitFlash=0;
let bots=[],pickups=[],effects=[],beacon,beaconRing,weaponModel,gunLight,weaponKick=0,enemyCount=6,fireHeld=false;
const mapSelectEl=document.querySelector('#mapSelect');
function mat(color,roughness=.85,metalness=.06,extra={}){return new THREE.MeshStandardMaterial({color,roughness,metalness,...extra})}
function addMesh(parent,geometry,material,x,y,z,rx=0,ry=0,rz=0){const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,rz);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh}
function box(parent,x,y,z,sx,sy,sz,color,rough=.86,metal=.08){return addMesh(parent,new THREE.BoxGeometry(sx,sy,sz),mat(color,rough,metal),x,y,z)}
function cylinder(parent,x,y,z,r1,r2,h,color,segments=12){return addMesh(parent,new THREE.CylinderGeometry(r1,r2,h,segments),mat(color,.9,.03),x,y,z)}
function clearWorld(){while(world.children.length){const o=world.children.pop();o.traverse?.(n=>{n.geometry?.dispose();if(Array.isArray(n.material))n.material.forEach(m=>m.dispose());else n.material?.dispose()})}bots=[];pickups=[];effects=[];}
function seeded(seed){let t=seed>>>0;return ()=>{t+=0x6D2B79F5;let r=t;r=Math.imul(r^r>>>15,r|1);r^=r+Math.imul(r^r>>>7,r|61);return((r^r>>>14)>>>0)/4294967296}}
function buildWorld(index){activeMap=index;clearWorld();const data=maps[index];scene.background=new THREE.Color(data.sky);scene.fog=new THREE.Fog(data.fog,27,105);
 const hemi=new THREE.HemisphereLight(data.sky===0x8aa0a4?0xe8f5f4:0x829589,0x35342a,data.kind==='snow'?2.15:1.15);scene.add(hemi);
 const sun=new THREE.DirectionalLight(data.kind==='snow'?0xeaf7ff:0xf4ddbd,data.kind==='snow'?2.3:2.7);sun.position.set(-23,34,-18);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-55;sun.shadow.camera.right=55;sun.shadow.camera.top=55;sun.shadow.camera.bottom=-55;sun.shadow.bias=-.0002;scene.add(sun);
 const ground=addMesh(world,new THREE.PlaneGeometry(110,110),mat(data.ground,.94,.02),0,-.12,0,-Math.PI/2);ground.castShadow=false;
 // faded lane markings and concrete pads add scale and useful visual anchors
 for(const z of [-38,-20,0,20,38]){const pad=addMesh(world,new THREE.PlaneGeometry(1.7,6),mat(data.kind==='snow'?0xe2e8de:0x77776b,.96,0),0,-.105,z,-Math.PI/2);pad.castShadow=false;}
 for(const x of [-50,50])box(world,x,2,0,2,5,106,data.kind==='snow'?0x657a7a:0x303935);
 const rng=seeded(901+index*337);
 // silhouette landmarks: structures remain readable through the haze
 if(data.kind==='port'){
  box(world,-20,3,-8,17,6,13,0x344442);box(world,19,4,-21,14,8,12,0x34413d);box(world,-22,2,22,10,4,8,0x485149);
  for(const [x,z,c] of [[-25,-18,0xc45c38],[-14,-28,0xb98542],[22,-4,0x436d70],[27,20,0x8e573d]])container(x,z,c);
  for(const x of [-31,31]){box(world,x,9,-14,.45,18,.45,0x4b5148);box(world,x,17,-14,11,.35,.35,0x687267);box(world,x,13,-14,.25,7,.25,0x657267);}
 } else if(data.kind==='refinery'){
  box(world,-23,5,-12,16,10,17,0x51483a);box(world,20,4,-24,14,8,12,0x544939);box(world,23,1,13,17,2,6,0x514638);
  for(const [x,z,h] of [[-30,-26,14],[-16,1,17],[14,-7,11],[29,-28,20]]){cylinder(world,x,h/2,z,1.35,1.8,h,0x5b5c51,16);cylinder(world,x,h+.2,z,1.48,1.48,.5,0xa36c36,16);box(world,x,h+3,z,.18,6,.18,0x8c4d2e);}
  for(const [x,z] of [[-31,20],[-7,-23],[5,18],[31,2]]){cylinder(world,x,1.3,z,3.8,3.8,2.6,0x66614f,20);cylinder(world,x,2.65,z,3.6,3.6,.18,0x9a6a37,20);}
 } else if(data.kind==='snow'){
  box(world,-23,2,-14,20,4,15,0x74878a);box(world,20,3,-24,17,6,13,0x687b7e);box(world,-23,2,21,13,4,12,0x728283);
  for(const [x,z] of [[-31,-28],[-18,-35],[15,-37],[31,-14],[-34,11],[30,25]]){cylinder(world,x,1.8,z,.8,1.4,3.6,0x6b7978);addMesh(world,new THREE.ConeGeometry(1.1,2.2,6),mat(0xe4eeea,.92),x,4.4,z);}
  for(let i=0;i<20;i++){const x=(rng()-.5)*88,z=(rng()-.5)*88;const rock=addMesh(world,new THREE.DodecahedronGeometry(.4+rng()*1.7,0),mat(0xc4d0c8,.96),x,.35,z);rock.scale.y=.5;}
 } else if(data.kind==='urban'){
  for(const [x,z,h,w,d] of [[-24,-18,12,18,14],[21,-25,17,18,14],[-24,22,8,18,13],[25,15,11,18,13],[-5,-38,11,13,8]]){box(world,x,h/2,z,w,h,d,0x5c5a50);for(let y=2;y<h-1;y+=3)for(let q=-1;q<=1;q++)box(world,x+q*w*.27,y,z+d/2+.03,1,.95,.1,0x323d3b);}
  for(const [x,z] of [[-10,-9],[12,-12],[-10,16],[11,22]]){box(world,x,.8,z,4,1.6,2.4,0x56574f);box(world,x,.22,z,3.6,.25,2.2,0xb29362);}
 } else if(data.kind==='desert'){
  for(const [x,z,r] of [[-27,-17,6],[24,-25,7],[-26,22,6],[31,13,5]]){const rock=addMesh(world,new THREE.DodecahedronGeometry(r,1),mat(0x887151,.97),x,r*.42,z);rock.scale.y=.45;}
  for(const [x,z] of [[-18,-26],[21,-9],[18,26],[-29,3]]){box(world,x,1.8,z,8,3.6,7,0x8e6d48);box(world,x,3.8,z,9,.5,8,0x554638);box(world,x,1,z+3.6,1.5,2,.1,0x2d3029);}
  for(let i=0;i<17;i++){const x=(rng()-.5)*82,z=(rng()-.5)*84;const trunk=cylinder(world,x,.9,z,.12,.17,1.8,0x665338,7);trunk.rotation.z=(rng()-.5)*.24;addMesh(world,new THREE.ConeGeometry(.9,2.2,7),mat(0x667349,.96),x,2.5,z);}
 } else {
  for(let i=0;i<40;i++){const x=(rng()-.5)*92,z=(rng()-.5)*92;if(Math.abs(x)<8&&z>10)continue;const h=5+rng()*9,r=.3+rng()*.7;cylinder(world,x,h/2,z,r*.7,r,h,0x40382e,8);for(let j=0;j<3;j++){const cone=addMesh(world,new THREE.ConeGeometry(1.4+rng()*.9,3.2+rng()*2,7),mat(j===0?0x344534:0x3d4a39,.97),x,h*.55+j*1.5,z);cone.scale.set(1,1.3,1);}}
  box(world,-23,1.6,-21,11,3.2,8,0x45473c);box(world,24,2.1,-28,12,4.2,9,0x3b453a);box(world,24,1.2,15,10,2.4,7,0x4b4539);
 }
 // Scattered cover, barrel stacks, cable coils and tactical lights
 for(let i=0;i<25;i++){const x=(rng()-.5)*78,z=(rng()-.5)*75;if(Math.abs(x)<6&&z>13)continue;const type=Math.floor(rng()*4);if(type===0){const w=1.4+rng()*2;box(world,x,.62,z,w,1.24,1.1,0x4b5148);box(world,x,.18,z, w+.12,.2,1.18,0x75694e);}else if(type===1){const barrel=cylinder(world,x,.67,z,.48,.48,1.3,[0x485351,0x675543,0x5e493a][i%3],12);barrel.rotation.z=.03;}else if(type===2){const c=addMesh(world,new THREE.DodecahedronGeometry(.85+rng()*.5),mat(data.kind==='snow'?0x929f9a:0x5c5a4d,.95),x,.4,z);c.scale.y=.55;}else{box(world,x,.38,z,2,.75,.9,0x55584c);box(world,x,.82,z,.24,.15,.96,0x9a875e);}}
 // warm practicals and metal poles
 for(const [x,z] of [[-34,-31],[34,-25],[-34,28],[35,31]]){cylinder(world,x,5,z,.12,.16,10,0x4b514b,8);const lamp=addMesh(world,new THREE.BoxGeometry(.8,.22,.35),new THREE.MeshStandardMaterial({color:0xffe6a1,emissive:0xffa74d,emissiveIntensity:2}),x,9.7,z);const point=new THREE.PointLight(0xffbb75,18,17,2);point.position.set(x,8.9,z);world.add(point);}
 // Extraction zone and beacon
 beacon=new THREE.Group();beacon.position.set(0,0,-42);world.add(beacon);
 const pad=addMesh(beacon,new THREE.CylinderGeometry(4.4,4.8,.22,48),mat(0x303c35,.8,.2),0,.03,0);pad.castShadow=false;
 beaconRing=addMesh(beacon,new THREE.TorusGeometry(4.15,.095,8,56),new THREE.MeshStandardMaterial({color:0xe5edb2,emissive:0x93bd32,emissiveIntensity:2.2,metalness:.25,roughness:.36}),0,.18,0,Math.PI/2);beaconRing.castShadow=false;
 cylinder(beacon,0,1.25,0,.2,.3,2.2,0x576450,12);const beaconCore=addMesh(beacon,new THREE.OctahedronGeometry(.5),new THREE.MeshStandardMaterial({color:0xd9ef52,emissive:0x9fcc29,emissiveIntensity:3,roughness:.22}),0,2.5,0);beaconCore.castShadow=false;const bLight=new THREE.PointLight(0xc8f15a,35,18,2);bLight.position.set(0,3,-42);beacon.add(bLight);
 beacon.userData.core=beaconCore;beacon.userData.light=bLight;
 if(running)spawnEnemies();player.pos.set(0,1.68,34);camera.position.copy(player.pos);camera.rotation.set(0,Math.PI,0,'YXZ');
}
function container(x,z,color){box(world,x,1.45,z,11,2.9,3.8,color,.65,.3);for(let q=-4.5;q<=4.5;q+=1.3)box(world,x+q,1.45,z+1.93,.06,2.6,.05,0x252f2c,.7,.25);box(world,x,2.96,z,11,.1,3.9,0x35423e,.65,.3);}
