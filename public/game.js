import * as THREE from "/vendor/three.module.js";
let socket = null;
const selectedServer = "1";
const lobby = document.getElementById("lobby");
const $=id=>document.getElementById(id);
const emulatorButton=document.getElementById("emulatorMode");
const emulatorSaved=(()=>{try{return localStorage.getItem("br-emulator-mode")==="on";}catch{return false;}})();
const androidDesktop=/Android/i.test(navigator.userAgent)&&((navigator.maxTouchPoints>0&&innerWidth>=700)||matchMedia("(hover:hover) and (pointer:fine)").matches);
function setEmulatorMode(enabled){
 document.documentElement.classList.toggle("emulator-mode",enabled);
 if(emulatorButton){emulatorButton.setAttribute("aria-pressed",String(enabled));emulatorButton.textContent=enabled?"🎮 MODO EMULADOR ATIVADO":"🎮 ATIVAR MODO EMULADOR";}
 try{localStorage.setItem("br-emulator-mode",enabled?"on":"off");}catch{}
}
setEmulatorMode(emulatorSaved||androidDesktop);
emulatorButton?.addEventListener("click",()=>setEmulatorMode(!document.documentElement.classList.contains("emulator-mode")));

async function refreshServerCounts(){
  try{
    const started=performance.now();
    const response=await fetch("/api/servers",{cache:"no-store"});
    if(!response.ok)throw new Error("status "+response.status);
    $("serverPing").textContent=Math.round(performance.now()-started)+" ms";
    const servers=await response.json();
    const server=servers[0];
    if(server){$("players-1").textContent=server.players+" online";}
  }catch{$("serverPing").textContent="—";$("lobbyStatus").textContent="Não foi possível atualizar o servidor agora.";}
}
refreshServerCounts();setInterval(refreshServerCounts,15000);
function bindSocketEvents(s){
  s.on("world:init",list=>list.forEach(p=>{if(p.id!==s.id)makeOther(p);}));
  s.on("player:join",p=>makeOther(p));
  s.on("player:move",p=>{const g=others.get(p.id);if(g){g.position.set(p.x,0,p.z);g.rotation.y=p.rotation;}});
  s.on("player:leave",id=>{const g=others.get(id);if(g){scene.remove(g);others.delete(id);}});
  s.on("connect",()=>{$("status").textContent="Online · Servidor Brasil "+s.io.opts.auth.serverId+" · "+s.id.slice(0,5);$("lobbyStatus").textContent="Conectado! Entrando na cidade...";lobby.hidden=true;});
  s.on("disconnect",()=>{$("status").textContent="Reconectando...";});
  s.on("connect_error",err=>{$("lobbyStatus").textContent="Falha na conexão: "+(err.message||"tente novamente");$("lobbyPlay").disabled=false;$("lobbyPlay").textContent="TENTAR NOVAMENTE";});
  s.on("chat:message",m=>{const d=document.createElement("div");d.textContent=m.name+": "+m.text;messages.append(d);while(messages.children.length>6)messages.firstChild.remove();});
}
function connectToSelectedServer(){
  $("lobbyPlay").disabled=true;$("lobbyPlay").textContent="CONECTANDO...";
  $("lobbyStatus").textContent="Conectando ao servidor Brasil "+selectedServer+"...";
  if(socket){socket.removeAllListeners();socket.disconnect();}
  const nickname=($("profileName")?.value||"Visitante").trim().slice(0,20)||"Visitante";
  try{localStorage.setItem("brasil-realidade-profile",JSON.stringify({name:nickname,shirt:player.userData.shirtColor??2700920}));}catch{}
  socket=io({auth:{serverId:selectedServer,name:nickname},reconnection:true,reconnectionAttempts:8,timeout:15000});
  bindSocketEvents(socket);
}
$("lobbyPlay").addEventListener("click",connectToSelectedServer);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9db7c2);
scene.fog = new THREE.Fog(0x9db7c2, 75, 220);
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, .1, 210);
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "low-power" });
renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth<700 ? .82 : 1.05));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
document.body.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xdce8ff, 0x514638, 1.65));
const sun = new THREE.DirectionalLight(0xffe0ad, 1.35);
sun.position.set(-30, 60, 20);
scene.add(sun);
// Visual urbano original inspirado em jogos de mundo aberto da era PS2.
const mat = color => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.88, metalness: 0.015 });
// Texturas procedurais originais: asfalto granulado, concreto, grama e reboco.
function makeSurfaceTexture(base, speckle, count=2600, size=256){
  const canvas=document.createElement("canvas");canvas.width=canvas.height=size;
  const c=canvas.getContext("2d");c.fillStyle=base;c.fillRect(0,0,size,size);
  // Ruído em várias escalas, manchas e marcas para superfícies urbanas menos artificiais.
  for(let i=0;i<count;i++){
    const v=Math.floor(Math.random()*110),alpha=.035+Math.random()*.20;
    c.fillStyle=`rgba(${v},${v},${v},${alpha})`;
    const w=1+Math.random()*(speckle==="asphalt"?4:7);
    c.fillRect(Math.random()*size,Math.random()*size,w,w*(.5+Math.random()));
  }
  for(let i=0;i<90;i++){
    const x=Math.random()*size,y=Math.random()*size,r=2+Math.random()*15;
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,speckle==="grass"?"rgba(35,65,28,.16)":"rgba(25,24,22,.10)");
    g.addColorStop(1,"rgba(0,0,0,0)");
    c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  if(speckle==="asphalt"){
    c.strokeStyle="rgba(12,14,16,.32)";c.lineWidth=1;
    for(let i=0;i<30;i++){let x=Math.random()*size,y=Math.random()*size;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.random()*22,y+Math.random()*12);c.stroke();}
    c.fillStyle="rgba(10,12,13,.18)";
    for(let i=0;i<18;i++){c.beginPath();c.ellipse(Math.random()*size,Math.random()*size,2+Math.random()*7,1+Math.random()*3,Math.random(),0,Math.PI*2);c.fill();}
  }else if(speckle==="concrete"){
    c.strokeStyle="rgba(255,255,255,.18)";c.lineWidth=1;
    for(let i=0;i<38;i++){let x=Math.random()*size,y=Math.random()*size;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.random()*28,y+Math.random()*25);c.stroke();}
    c.strokeStyle="rgba(55,52,46,.13)";
    for(let y=0;y<size;y+=64){c.beginPath();c.moveTo(0,y+Math.random()*5);c.lineTo(size,y+Math.random()*5);c.stroke();}
  }else if(speckle==="grass"){
    for(let i=0;i<700;i++){
      const x=Math.random()*size,y=Math.random()*size;
      c.strokeStyle=Math.random()>.5?"rgba(32,65,25,.28)":"rgba(174,166,91,.22)";
      c.lineWidth=1;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.random()*3-1,y-2-Math.random()*5);c.stroke();
    }
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=2;return texture;
}
// Materiais PBR leves: superfícies foscas com resposta de luz mais natural, sem sombras caras no mobile.
const asphaltTexture=makeSurfaceTexture("#343638","asphalt",4200);
const grassTexture=makeSurfaceTexture("#61764a","grass",3600);
const concreteTexture=makeSurfaceTexture("#aaa69d","concrete",2200);
const facadeTexture=makeSurfaceTexture("#b7afa2","concrete",1800);
function textured(color,texture,repeatX=1,repeatY=1){
  const map=texture.clone();map.repeat.set(repeatX,repeatY);map.needsUpdate=true;
  return new THREE.MeshStandardMaterial({color,map,roughness:0.92,metalness:0.01});
}

const windowMat = new THREE.MeshLambertMaterial({ color: 0x344653, emissive: 0x18242c });
const trimMat = mat(0x766b5c);
// Mapa original de mundo aberto: centro, bairros, zona industrial, morros, litoral e aeroporto.
const ground = new THREE.Mesh(new THREE.PlaneGeometry(2500,2500),textured(0xffffff,grassTexture,58,58));
ground.rotation.x=-Math.PI/2;scene.add(ground);
const roadMat=textured(0xffffff,asphaltTexture,5,5),sidewalk=textured(0xffffff,concreteTexture,4,4),lineMat=mat(0xd6c99c);
const lampMat=new THREE.MeshBasicMaterial({color:0xffd99a});
const unitBox=new THREE.BoxGeometry(1,1,1);
function road(x,z,w,d){
 const m=new THREE.Mesh(new THREE.BoxGeometry(w,.12,d),roadMat);m.position.set(x,.06,z);scene.add(m);
 const s=new THREE.Mesh(new THREE.BoxGeometry(w,.16,d+3),sidewalk);s.position.set(x,-.02,z);scene.add(s);
 if(w>d)for(let i=-Math.floor(w/24);i<=Math.floor(w/24);i++){const l=new THREE.Mesh(new THREE.BoxGeometry(.14,.02,2.4),lineMat);l.position.set(x+i*24,.13,z);scene.add(l);}
}
for(let i=-10;i<=10;i++){road(i*120,0,14,2500);road(0,i*120,2500,14);}
// Faixas de pedestres nas principais esquinas; InstancedMesh mantém poucas chamadas de desenho.
{
 const stripeGeometry=new THREE.BoxGeometry(12,.025,.62);
 const stripeMaterial=new THREE.MeshBasicMaterial({color:0xe7e5dc});
 const verticalCrossings=new THREE.InstancedMesh(stripeGeometry,stripeMaterial,21*21*2*5);
 const horizontalGeometry=new THREE.BoxGeometry(.62,.025,12);
 const horizontalCrossings=new THREE.InstancedMesh(horizontalGeometry,stripeMaterial,21*21*2*5);
 const dummy=new THREE.Object3D();let vi=0,hi=0;
 for(let gx=-10;gx<=10;gx++)for(let gz=-10;gz<=10;gz++){
  for(const side of [-1,1]){
   for(let stripe=0;stripe<5;stripe++){
    dummy.position.set(gx*120,.155,gz*120+side*(10.5+stripe*.82));
    dummy.rotation.set(0,0,0);dummy.updateMatrix();verticalCrossings.setMatrixAt(vi++,dummy.matrix);
    dummy.position.set(gx*120+side*(10.5+stripe*.82),.155,gz*120);
    dummy.updateMatrix();horizontalCrossings.setMatrixAt(hi++,dummy.matrix);
   }
  }
 }
 verticalCrossings.instanceMatrix.needsUpdate=true;
 horizontalCrossings.instanceMatrix.needsUpdate=true;
 scene.add(verticalCrossings,horizontalCrossings);
}
road(0,-1235,2500,18);road(0,1235,2500,18);road(-1235,0,18,2500);road(1235,0,18,2500);
// Rio largo atravessando o mapa de leste a oeste, com margens e pontes nas avenidas.
const riverMaterial=new THREE.MeshLambertMaterial({color:0x246f91,transparent:true,opacity:.94});
const river=new THREE.Mesh(new THREE.PlaneGeometry(2500,82),riverMaterial);
river.rotation.x=-Math.PI/2;river.position.set(0,.13,30);scene.add(river);
const bankMaterial=mat(0x8b8874),bridgeDeckMaterial=mat(0x55595b),bridgeRailMaterial=mat(0x343a3d);
for(const z of [-13,73]){
 const bank=new THREE.Mesh(new THREE.BoxGeometry(2500,.22,5),bankMaterial);
 bank.position.set(0,.04,z);scene.add(bank);
}
for(let x=-1200;x<=1200;x+=120){
 const deck=new THREE.Mesh(new THREE.BoxGeometry(19,.42,98),bridgeDeckMaterial);
 deck.position.set(x,.36,30);scene.add(deck);
 for(const side of [-1,1]){
  const rail=new THREE.Mesh(new THREE.BoxGeometry(.32,1.05,98),bridgeRailMaterial);
  rail.position.set(x+side*9.2,1.08,30);scene.add(rail);
  for(let z=-15;z<=75;z+=15){
   const post=new THREE.Mesh(new THREE.BoxGeometry(.42,1.35,.42),bridgeRailMaterial);
   post.position.set(x+side*9.2,1.18,z);scene.add(post);
  }
 }
}
function districtAt(x,z){
 if(x < -190)return "industrial";
 if(z < -190)return "hills";
 if(x > 190 && z > 150)return "airport";
 if(z > 350)return "coast";
 if(x > 190)return "business";
 return "residential";
}
const buildingMats=[0xc8b9a1,0xb5c0c4,0xd0c7b4,0x9faeaa,0xd4b8a0,0xb9a58e,0x8f9b9e,0xd1c5aa].map(color=>textured(color,facadeTexture,2,3));
const balconyMat=mat(0x5c6263),roofMat=mat(0x766b5c),glassMat=new THREE.MeshLambertMaterial({color:0x526b78,emissive:0x101a20});
let buildingCount=0;
const buildingColliders=[];
for(let x=-1200;x<=1200;x+=38){
 for(let z=-1200;z<=1200;z+=38){
  if(buildingCount>=280)break;
  if(Math.abs(x-Math.round(x/120)*120)<23||Math.abs(z-Math.round(z/120)*120)<23)continue;
  const district=districtAt(x,z);
  if(district==="coast"||district==="airport"||Math.sin(x*12.31+z*7.17)>.82)continue;
  const h=district==="business"?18+Math.random()*48:district==="industrial"?7+Math.random()*15:district==="hills"?5+Math.random()*12:6+Math.random()*24;
  const w=district==="industrial"?12+Math.random()*9:8+Math.random()*7,d=district==="industrial"?12+Math.random()*8:8+Math.random()*7;
  const b=new THREE.Mesh(unitBox,buildingMats[Math.floor(Math.random()*buildingMats.length)]);
  b.scale.set(w,h,d);b.position.set(x,h/2,z);scene.add(b);buildingColliders.push({x,z,halfW:w/2+.9,halfD:d/2+.9,height:h});buildingCount++;
  const floors=Math.min(8,Math.floor(h/3.5));
  for(let yy=2.2;yy<h-1;yy+=Math.max(3.2,h/floors))for(let xx=-w/2+1.5;xx<w/2-1;xx+=3.1){
   const win=new THREE.Mesh(new THREE.BoxGeometry(1.15,1.35,.08),glassMat);win.position.set(x+xx,yy,z-d/2-.06);scene.add(win);
  }
  const roof=new THREE.Mesh(new THREE.BoxGeometry(w+.25,.22,d+.25),roofMat);roof.position.set(x,h+.1,z);scene.add(roof);
  // Detalhes arquitetônicos extras, com geometria simples para manter bom desempenho mobile.
  const floorsDetail=Math.max(1,Math.min(6,Math.floor(h/4.2)));
  for(let floor=0;floor<floorsDetail;floor++){
   const yy=2.1+floor* Math.max(3.1,(h-2)/floorsDetail);
   if(yy>h-1)continue;
   for(const side of [-1,1]){
    const winSide=new THREE.Mesh(new THREE.BoxGeometry(1.05,1.25,.07),glassMat);
    winSide.position.set(x+side*(w/2+.045),yy,z);winSide.rotation.y=Math.PI/2;scene.add(winSide);
    if(d>10&&floor%2===0){
     const sideWindow=new THREE.Mesh(new THREE.BoxGeometry(1.05,1.2,.07),glassMat);
     sideWindow.position.set(x,yy,z+side*(d/2+.045));scene.add(sideWindow);
    }
   }
  }
  if(h>13){
   const rooftop=new THREE.Mesh(new THREE.BoxGeometry(w*.32,.65,d*.28),balconyMat);
   rooftop.position.set(x-w*.22,h+.52,z+d*.18);scene.add(rooftop);
   if(district==="business"){
    const antenna=new THREE.Mesh(new THREE.CylinderGeometry(.045,.07,2.8,5),trimMat);
    antenna.position.set(x+w*.25,h+1.5,z);scene.add(antenna);
   }
  }
  if(district==="residential"&&Math.random()>.48){
   const balcony=new THREE.Mesh(new THREE.BoxGeometry(w*.65,.16,.65),balconyMat);
   balcony.position.set(x,h*.55,z-d/2-.28);scene.add(balcony);
   const rail=new THREE.Mesh(new THREE.BoxGeometry(w*.65,.48,.09),balconyMat);
   rail.position.set(x,h*.55+.25,z-d/2-.58);scene.add(rail);
  }
  if(Math.random()>.58){
   const ac=new THREE.Mesh(new THREE.BoxGeometry(.65,.48,.38),mat(0x777d7e));
   ac.position.set(x+w*.28,Math.min(h-1,3.2+Math.random()*Math.max(0,h-5)),z-d/2-.25);scene.add(ac);
  }
 }
}
// Semáforos urbanos originais: instâncias compartilhadas para economizar draw calls no celular.
const signalPoleGeometry=new THREE.CylinderGeometry(.07,.1,4.8,5);
const signalBoxGeometry=new THREE.BoxGeometry(.42,.95,.32);
const signalBulbGeometry=new THREE.SphereGeometry(.105,6,5);
const signalPoleInstances=new THREE.InstancedMesh(signalPoleGeometry,mat(0x45494b),882);
const signalBoxInstances=new THREE.InstancedMesh(signalBoxGeometry,trimMat,882);
const signalRedInstances=new THREE.InstancedMesh(signalBulbGeometry,new THREE.MeshBasicMaterial({color:0xff3030}),882);
const signalGreenInstances=new THREE.InstancedMesh(signalBulbGeometry,new THREE.MeshBasicMaterial({color:0x28d66f}),882);
const signalDummy=new THREE.Object3D(),signalPositions=[];
let signalIndex=0;
for(let gx=-10;gx<=10;gx++)for(let gz=-10;gz<=10;gz++){
  for(const axis of [0,1]){
    const sx=gx*120+(axis===0?8:-8),sz=gz*120+(axis===0?-8:8);
    signalDummy.position.set(sx,2.4,sz);signalDummy.rotation.set(0,axis*Math.PI/2,0);signalDummy.updateMatrix();
    signalPoleInstances.setMatrixAt(signalIndex,signalDummy.matrix);
    signalDummy.position.set(sx,4.25,sz);signalDummy.updateMatrix();signalBoxInstances.setMatrixAt(signalIndex,signalDummy.matrix);
    signalDummy.position.set(sx,4.48,sz+.19);signalDummy.updateMatrix();signalRedInstances.setMatrixAt(signalIndex,signalDummy.matrix);
    signalDummy.position.set(sx,4.02,sz+.19);signalDummy.updateMatrix();signalGreenInstances.setMatrixAt(signalIndex,signalDummy.matrix);
    signalPositions.push({x:sx,z:sz,index:signalIndex,axis});signalIndex++;
  }
}
scene.add(signalPoleInstances,signalBoxInstances,signalRedInstances,signalGreenInstances);
let lastSignalPhase=-1;
function updateTrafficSignals(t){
  const phase=Math.floor(t/7000)%2;
  if(phase===lastSignalPhase)return;lastSignalPhase=phase;
  for(const s of signalPositions){
    const green=(s.axis===phase);
    signalRedInstances.setColorAt(s.index,new THREE.Color(green?0x351010:0xff3030));
    signalGreenInstances.setColorAt(s.index,new THREE.Color(green?0x28d66f:0x10351f));
  }
  signalRedInstances.instanceColor.needsUpdate=true;
  signalGreenInstances.instanceColor.needsUpdate=true;
}
// Iluminação urbana decorativa: postes low-poly distribuídos nas avenidas.
const poleMat=mat(0x45494b),poleArmMat=mat(0x555b5d);
const streetLampGlow=new THREE.MeshBasicMaterial({color:0xffdca0});
for(let avenue=-10;avenue<=10;avenue++){
  for(let block=-10;block<=10;block+=2){
    const positions=[
      [avenue*120+10,block*120+48],
      [block*120-48,avenue*120-10]
    ];
    for(const [lx,lz] of positions){
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(.075,.12,6.2,5),poleMat);
      pole.position.set(lx,3.1,lz);scene.add(pole);
      const arm=new THREE.Mesh(new THREE.BoxGeometry(.12,.12,1.45),poleArmMat);
      arm.position.set(lx,6.05,lz-.62);scene.add(arm);
      const lamp=new THREE.Mesh(new THREE.BoxGeometry(.48,.16,.62),streetLampGlow);
      lamp.position.set(lx,5.95,lz-1.28);scene.add(lamp);
    }
  }
}
// Pequenas ilhas de vegetação nos canteiros, sem luzes dinâmicas extras.
const shrubMat=mat(0x456b43);
for(let i=0;i<90;i++){
  const x=(Math.random()-.5)*2400,z=(Math.random()-.5)*2400;
  if(Math.abs(x-Math.round(x/120)*120)>9||Math.abs(z-Math.round(z/120)*120)>9)continue;
  const shrub=new THREE.Mesh(new THREE.SphereGeometry(.65,5,4),shrubMat);
  shrub.scale.set(1.4,.65,.8);shrub.position.set(x,.42,z);scene.add(shrub);
}

// Litoral com areia, mar e píeres.
const sand=new THREE.Mesh(new THREE.PlaneGeometry(1120,78),mat(0xd7c18c));sand.rotation.x=-Math.PI/2;sand.position.set(0,.015,475);scene.add(sand);
const water=new THREE.Mesh(new THREE.PlaneGeometry(1120,180),new THREE.MeshLambertMaterial({color:0x397f9a,transparent:true,opacity:.92}));water.rotation.x=-Math.PI/2;water.position.set(0,.025,570);scene.add(water);
for(const x of [-330,0,310]){const pier=new THREE.Mesh(new THREE.BoxGeometry(9,.35,42),mat(0x80664a));pier.position.set(x,.25,500);scene.add(pier);}
// Pequena marina pesqueira na orla, com trapiches e barcos originais low-poly.
{
 const dockMat=mat(0x80664a),dockPostMat=mat(0x594b3d),boatColors=[0xd9e0dc,0xc66d45,0x477b83];
 for(const x of [-455,430]){
  const dock=new THREE.Mesh(new THREE.BoxGeometry(8,.42,58),dockMat);
  dock.position.set(x,.28,520);scene.add(dock);
  for(const z of [495,510,530,545]){
   for(const side of [-1,1]){
    const post=new THREE.Mesh(new THREE.CylinderGeometry(.22,.28,2.2,6),dockPostMat);
    post.position.set(x+side*3.3,-.35,z);scene.add(post);
   }
  }
  const bollardMat=mat(0x333a3b);
  for(const z of [500,540]){
   const bollard=new THREE.Mesh(new THREE.CylinderGeometry(.18,.22,.7,6),bollardMat);
   bollard.position.set(x,.75,z);scene.add(bollard);
  }
 }
 for(let i=0;i<3;i++){
  const x=[-490,390,485][i],z=[565,565,585][i],boat=new THREE.Group();
  const hull=new THREE.Mesh(new THREE.BoxGeometry(3.8,.72,9.2),mat(boatColors[i]));
  hull.position.y=.55;boat.add(hull);
  const bow=new THREE.Mesh(new THREE.ConeGeometry(1.9,2.5,4),mat(boatColors[i]));
  bow.rotation.x=Math.PI/2;bow.position.set(0,.55,-5.1);boat.add(bow);
  const deck=new THREE.Mesh(new THREE.BoxGeometry(3.2,.18,5.8),mat(0xb9b2a0));
  deck.position.set(0,1,-.35);boat.add(deck);
  const cabin=new THREE.Mesh(new THREE.BoxGeometry(2.1,1.55,2.1),mat(0xe8e2d4));
  cabin.position.set(0,1.82,.65);boat.add(cabin);
  const windshield=new THREE.Mesh(new THREE.BoxGeometry(1.8,.62,.08),new THREE.MeshLambertMaterial({color:0x6c929c,transparent:true,opacity:.8}));
  windshield.position.set(0,2.05,-.43);boat.add(windshield);
  const mast=new THREE.Mesh(new THREE.CylinderGeometry(.055,.07,3.1,5),mat(0x514a40));
  mast.position.set(1.25,2.45,2.6);boat.add(mast);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.42,.12,6,12),mat(0xd66b45));
  ring.position.set(1.55,1.25,1.2);ring.rotation.y=Math.PI/2;boat.add(ring);
  boat.position.set(x,.05,z);boat.rotation.y=i===1?.12:i===2?-.18:0;scene.add(boat);
 }
 // Boias de sinalização junto à entrada dos trapiches.
 for(const [x,z] of [[-520,540],[-405,548],[365,550],[525,560]]){
  const buoy=new THREE.Mesh(new THREE.CylinderGeometry(.38,.5,.9,7),mat(0xe2a443));
  buoy.position.set(x,.55,z);scene.add(buoy);
  const cap=new THREE.Mesh(new THREE.SphereGeometry(.28,6,5),mat(0xf2e7cf));
  cap.position.set(x,1.08,z);scene.add(cap);
 }
}

// Região metropolitana original inspirada na geografia do Rio de Janeiro (sem copiar mapas de terceiros).
// Baía ampla a leste, com contorno irregular e água própria.
{
 const bayShape=new THREE.Shape();
 bayShape.moveTo(250, -160);bayShape.quadraticCurveTo(390,-80,470,30);
 bayShape.quadraticCurveTo(610,150,820,115);bayShape.quadraticCurveTo(1010,70,1190,210);
 bayShape.lineTo(1190,-430);bayShape.lineTo(500,-430);bayShape.quadraticCurveTo(340,-350,250,-160);
 const bay=new THREE.Mesh(new THREE.ShapeGeometry(bayShape),new THREE.MeshLambertMaterial({color:0x286f91,transparent:true,opacity:.93}));
 bay.rotation.x=-Math.PI/2;bay.position.y=.12;scene.add(bay);
}
// Morros de pedra e maciços verdes, silhuetas originais inspiradas na paisagem carioca.
const rockMat=mat(0x77766f),mountainGreen=mat(0x315c3d);
for(const [x,z,r,h] of [[-570,80,105,235],[-760,-170,145,285],[-390,-330,92,185],[120,220,88,170]]){
 const rock=new THREE.Mesh(new THREE.ConeGeometry(r,h,7),rockMat);rock.position.set(x,h/2-3,z);scene.add(rock);
 const greenSlope=new THREE.Mesh(new THREE.ConeGeometry(r*.91,h*.76,7),mountainGreen);greenSlope.position.set(x+8,h*.37,z+3);scene.add(greenSlope);
}
// Núcleos de casas coloridas em encostas: composição própria de comunidade em morro.
for(let row=0;row<5;row++)for(let col=0;col<9;col++){
 const x=-860+col*24+(row%2)*9,z=-420+row*23;
 const h=5+((row*7+col*3)%5)*1.35,w=10+(col%3)*1.5;
 const colors=[0xd18b62,0xd8c58b,0x7da6a0,0xb96e59,0x9c9eb7,0xe0d3bd];
 const house=new THREE.Mesh(new THREE.BoxGeometry(w,h,10),mat(colors[(row*9+col)%colors.length]));
 house.position.set(x,h/2,z);scene.add(house);
 const roof=new THREE.Mesh(new THREE.BoxGeometry(w+.35,.35,10.35),mat(0x514b46));roof.position.set(x,h+.18,z);scene.add(roof);
 buildingColliders.push({x,z,halfW:w/2+1,halfD:6});
}
// Orla sul com bairros de praia, calçadão e quiosques.
{
 const promenade=new THREE.Mesh(new THREE.BoxGeometry(1120,.18,12),mat(0xd4c7ad));promenade.position.set(0,.09,455);scene.add(promenade);
 for(let x=-520;x<=520;x+=130){
  const kiosk=new THREE.Mesh(new THREE.BoxGeometry(8,3.2,6),mat(0xe9dfc9));kiosk.position.set(x,1.7,445);scene.add(kiosk);
  const awning=new THREE.Mesh(new THREE.BoxGeometry(8.8,.35,6.8),mat(x%2?0xc65d48:0x397d70));awning.position.set(x,3.45,445);scene.add(awning);
 }
}
// Parque público da orla: quadra esportiva, playground, bancos e arborização.
{
 const parkGround=new THREE.Mesh(new THREE.BoxGeometry(500,.12,76),mat(0x71805d));
 parkGround.position.set(-20,.055,378);scene.add(parkGround);
 const parkWalk=new THREE.Mesh(new THREE.BoxGeometry(500,.16,5),mat(0xc9bda7));
 parkWalk.position.set(-20,.14,418);scene.add(parkWalk);
 // Quadra poliesportiva com pintura de linhas e duas tabelas.
 const courtX=-285,courtZ=378,courtW=54,courtD=32;
 const court=new THREE.Mesh(new THREE.BoxGeometry(courtW,.18,courtD),mat(0x397b70));
 court.position.set(courtX,.17,courtZ);scene.add(court);
 const courtLine=mat(0xe8e4d5);
 for(const [x,z,w,d] of [
  [courtX,courtZ-courtD/2+.35,courtW,.12],
  [courtX,courtZ+courtD/2-.35,courtW,.12],
  [courtX-courtW/2+.35,courtZ,.12,courtD],
  [courtX+courtW/2-.35,courtZ,.12,courtD],
  [courtX,courtZ,.12,courtD]
 ]){
  const line=new THREE.Mesh(new THREE.BoxGeometry(w,.035,d),courtLine);line.position.set(x,.28,z);scene.add(line);
 }
 const centerCircle=new THREE.Mesh(new THREE.RingGeometry(4.6,4.85,24),courtLine);
 centerCircle.rotation.x=-Math.PI/2;centerCircle.position.set(courtX,.29,courtZ);scene.add(centerCircle);
 const hoopMat=mat(0x42494b),backboardMat=mat(0xe9e5d8),rimMat=mat(0xd66e3c);
 for(const side of [-1,1]){
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.16,.2,3.2,6),hoopMat);
  pole.position.set(courtX+side*23,1.8,courtZ);scene.add(pole);
  const board=new THREE.Mesh(new THREE.BoxGeometry(2.8,1.8,.16),backboardMat);
  board.position.set(courtX+side*23,3.35,courtZ);scene.add(board);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(.62,.075,5,14),rimMat);
  rim.position.set(courtX+side*21.65,2.75,courtZ);rim.rotation.x=Math.PI/2;scene.add(rim);
 }
 // Playground colorido com escorregador, balanço e piso emborrachado.
 const playFloor=new THREE.Mesh(new THREE.BoxGeometry(46,.16,25),mat(0xc5a16d));
 playFloor.position.set(45,.15,378);scene.add(playFloor);
 const playPostMat=mat(0x3f7180),playAccent=mat(0xd87548);
 for(const x of [28,62]){
  const post=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,4,6),playPostMat);
  post.position.set(x,2.15,374);scene.add(post);
 }
 const platform=new THREE.Mesh(new THREE.BoxGeometry(24,.55,5),mat(0xe4c36a));
 platform.position.set(45,3.4,374);scene.add(platform);
 const slide=new THREE.Mesh(new THREE.BoxGeometry(5,.22,11),playAccent);
 slide.position.set(45,1.75,382);slide.rotation.x=-.22;scene.add(slide);
 const swingBar=new THREE.Mesh(new THREE.BoxGeometry(18,.22,.22),hoopMat);
 swingBar.position.set(45,3.8,388);scene.add(swingBar);
 for(const x of [39,51]){
  const chain=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,2.2,5),hoopMat);
  chain.position.set(x,2.65,388);scene.add(chain);
  const seat=new THREE.Mesh(new THREE.BoxGeometry(3,.22,1.1),playAccent);
  seat.position.set(x,1.5,388);scene.add(seat);
 }
 // Bancos voltados para o calçadão e árvores espaçadas para não bloquear a quadra.
 const benchWood=mat(0x906b49),benchMetal=mat(0x41494a);
 for(let x=-490;x<=470;x+=120){
  const seat=new THREE.Mesh(new THREE.BoxGeometry(8,.35,1.5),benchWood);
  seat.position.set(x,.85,410);scene.add(seat);
  for(const side of [-1,1]){
   const leg=new THREE.Mesh(new THREE.BoxGeometry(.35,1,.35),benchMetal);
   leg.position.set(x+side*3,.45,410);scene.add(leg);
  }
 }
 const parkTreeTrunk=mat(0x70513a),parkTreeLeaf=mat(0x397447);
 for(const [x,z] of [[-510,350],[-450,402],[-390,350],[-150,350],[-90,410],[115,350],[165,410],[300,350],[390,410],[490,350]]){
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.28,.38,3.2,6),parkTreeTrunk);
  trunk.position.set(x,1.6,z);scene.add(trunk);
  const crown=new THREE.Mesh(new THREE.SphereGeometry(2.5,7,6),parkTreeLeaf);
  crown.position.set(x,4,z);scene.add(crown);
 }
 // Iluminação baixa do parque.
 for(const x of [-430,-210,10,230,450]){
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.09,.13,4.5,6),hoopMat);
  pole.position.set(x,2.25,420);scene.add(pole);
  const light=new THREE.Mesh(new THREE.SphereGeometry(.28,7,6),new THREE.MeshBasicMaterial({color:0xffd79a}));
  light.position.set(x,4.55,420);scene.add(light);
 }
}
// Centro de serviços públicos para dar vida ao roleplay: polícia, UPA e bombeiros.
{
 const civic=[
  {x:620,z:20,w:42,d:25,color:0xc8c9c3,accent:0x315b78,label:"POLICIA",stripe:0x315b78},
  {x:790,z:20,w:42,d:25,color:0xe2ddd0,accent:0x3c8b83,label:"UPA 24H",stripe:0x3c8b83},
  {x:960,z:20,w:42,d:25,color:0xd5c9b8,accent:0xc65d42,label:"BOMBEIROS",stripe:0xc65d42}
 ];
 for(const f of civic){
  const group=new THREE.Group();
  const base=new THREE.Mesh(new THREE.BoxGeometry(f.w,.35,f.d),mat(0x777b78));base.position.y=.18;group.add(base);
  const body=new THREE.Mesh(new THREE.BoxGeometry(f.w-2,8,f.d-2),mat(f.color));body.position.y=4.25;group.add(body);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(f.w, .65,f.d),mat(0x555b5c));roof.position.y=8.55;group.add(roof);
  const stripe=new THREE.Mesh(new THREE.BoxGeometry(f.w-2,.85,.22),mat(f.stripe));stripe.position.set(0,5.9,-f.d/2-.12);group.add(stripe);
  const sign=new THREE.Mesh(new THREE.BoxGeometry(f.w*.7,1.65,.28),mat(f.accent));sign.position.set(0,7.25,-f.d/2-.18);group.add(sign);
  const door=new THREE.Mesh(new THREE.BoxGeometry(3.1,4.4,.18),mat(0x40545b));door.position.set(0,2.35,-f.d/2-.2);group.add(door);
  for(const side of [-1,1]){
   const win=new THREE.Mesh(new THREE.BoxGeometry(7,2.3,.16),new THREE.MeshLambertMaterial({color:0x7895a0,transparent:true,opacity:.85}));
   win.position.set(side*11,5.2,-f.d/2-.2);group.add(win);
   const sideWin=new THREE.Mesh(new THREE.BoxGeometry(.16,2.3,7),new THREE.MeshLambertMaterial({color:0x7895a0,transparent:true,opacity:.85}));
   sideWin.position.set(side*(f.w/2-.8),5.2,0);group.add(sideWin);
  }
  group.position.set(f.x,0,f.z);scene.add(group);
  buildingColliders.push({x:f.x,z:f.z,halfW:f.w/2+1,halfD:f.d/2+1,height:9});
  // Totem vertical na entrada com a cor da instituição.
  const totem=new THREE.Mesh(new THREE.BoxGeometry(1.4,3.8,.65),mat(f.accent));
  totem.position.set(f.x-f.w/2-3,1.9,f.z-f.d/2-2);scene.add(totem);
  const cap=new THREE.Mesh(new THREE.BoxGeometry(1.8,.25,.9),mat(0xe7e4d9));
  cap.position.set(f.x-f.w/2-3,3.85,f.z-f.d/2-2);scene.add(cap);
 }
 // Estacionamentos públicos com vagas demarcadas diante dos serviços.
 const lot=new THREE.Mesh(new THREE.BoxGeometry(470,.12,30),mat(0x45494b));
 lot.position.set(790,.08,49);scene.add(lot);
 const paint=mat(0xe8e2d1);
 for(let x=570;x<=1010;x+=12){
  const line=new THREE.Mesh(new THREE.BoxGeometry(.16,.035,12),paint);
  line.position.set(x,.17,44);scene.add(line);
 }
 const curb=new THREE.Mesh(new THREE.BoxGeometry(470,.3,.7),mat(0xc9c5b9));
 curb.position.set(790,.2,64);scene.add(curb);
 // Área de embarque da UPA e heliponto de emergência.
 const ambulanceBay=new THREE.Mesh(new THREE.BoxGeometry(24,.12,12),mat(0x397b70));
 ambulanceBay.position.set(790,.16,-2);scene.add(ambulanceBay);
 const H=new THREE.Mesh(new THREE.BoxGeometry(5,.04,5),mat(0xf1eee3));
 H.position.set(790,.25,-2);scene.add(H);
 const pad=new THREE.Mesh(new THREE.CylinderGeometry(8,8,.18,24),mat(0x555b5c));
 pad.position.set(790,.12,-48);scene.add(pad);
 const ring=new THREE.Mesh(new THREE.RingGeometry(6.7,7.1,24),mat(0xf0eee5));
 ring.rotation.x=-Math.PI/2;ring.position.set(790,.23,-48);scene.add(ring);
 const helipadMark=new THREE.Mesh(new THREE.BoxGeometry(2.2,.04,7),mat(0xf0eee5));
 helipadMark.position.set(790,.25,-48);scene.add(helipadMark);
}
// Porto e área central com armazéns e guindastes estilizados.
for(const [x,z] of [[520,-250],[640,-300],[760,-230]]){
 const warehouse=new THREE.Mesh(new THREE.BoxGeometry(54,13,28),mat(0xaaa99e));warehouse.position.set(x,6.5,z);scene.add(warehouse);
 const crane=new THREE.Group();
 const mast=new THREE.Mesh(new THREE.BoxGeometry(1.4,27,1.4),mat(0xc47c3d));mast.position.y=13.5;crane.add(mast);
 const arm=new THREE.Mesh(new THREE.BoxGeometry(22,1.2,1.2),mat(0xc47c3d));arm.position.set(8,25,0);crane.add(arm);
 crane.position.set(x+32,0,z);scene.add(crane);
}
// Aeroporto com pista e hangares.
const runway=new THREE.Mesh(new THREE.BoxGeometry(190,.14,25),mat(0x34383a));runway.position.set(365,.08,300);scene.add(runway);
for(let x=280;x<455;x+=18){const mark=new THREE.Mesh(new THREE.BoxGeometry(8,.025,.7),mat(0xe8e5d8));mark.position.set(x,.17,300);scene.add(mark);}
for(const [x,z] of [[300,265],[430,265]]){const hangar=new THREE.Mesh(new THREE.BoxGeometry(32,10,20),mat(0xb9b8ad));hangar.position.set(x,5,z);scene.add(hangar);}
// Áreas verdes e encostas arborizadas.
const treeMat=mat(0x397447),trunkMat=mat(0x70523a);
for(let i=0;i<260;i++){
 const x=(Math.random()-.5)*2480,z=(Math.random()-.5)*2480,district=districtAt(x,z);
 if(Math.abs(x-Math.round(x/120)*120)<25||Math.abs(z-Math.round(z/120)*120)<25||district==="airport"||district==="coast")continue;
 if(district!=="hills"&&Math.random()>.42)continue;
 const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.18,.25,2.2,5),trunkMat);trunk.position.set(x,1.1,z);scene.add(trunk);
 const crown=new THREE.Mesh(new THREE.SphereGeometry(1.7,6,5),treeMat);crown.position.set(x,3.1,z);scene.add(crown);
}
// Detalhes urbanos brasileiros originais: caixas d'água nos telhados e palmeiras na orla.
{
 const tankMat=mat(0x477b91),tankTopMat=mat(0x315d70),tankBaseMat=mat(0x55595a);
 const tankBody=new THREE.CylinderGeometry(.82,.82,1.55,9);
 const tankLid=new THREE.CylinderGeometry(.86,.86,.12,9);
 const tankSupport=new THREE.BoxGeometry(1.95,.16,1.95);
 let tankCount=0;
 for(const b of buildingColliders){
  if(b.height<8||tankCount>=48||Math.random()>.38)continue;
  const baseY=b.height+.18;
  const support=new THREE.Mesh(tankSupport,tankBaseMat);
  support.position.set(b.x,baseY,b.z);scene.add(support);
  const body=new THREE.Mesh(tankBody,tankMat);
  body.position.set(b.x,baseY+.88,b.z);scene.add(body);
  const lid=new THREE.Mesh(tankLid,tankTopMat);
  lid.position.set(b.x,baseY+1.72,b.z);scene.add(lid);
  const pipe=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,.65,5),tankBaseMat);
  pipe.position.set(b.x+.62,baseY+.35,b.z+.55);scene.add(pipe);
  tankCount++;
 }
 // Palmeiras low-poly com folhas compartilhadas e poucas faces para bom desempenho.
 const palmTrunkMat=mat(0x806044),palmLeafMats=[mat(0x39764b),mat(0x4b8954)];
 const trunkGeo=new THREE.CylinderGeometry(.18,.28,5.8,6);
 const leafGeo=new THREE.ConeGeometry(.24,3.8,4);
 for(let i=0;i<22;i++){
  const x=-500+i*47.5,z=438+(i%2)*13;
  const trunk=new THREE.Mesh(trunkGeo,palmTrunkMat);
  trunk.position.set(x,2.9,z);trunk.rotation.z=(i%3-1)*.035;scene.add(trunk);
  for(let f=0;f<6;f++){
   const leaf=new THREE.Mesh(leafGeo,palmLeafMats[f%2]);
   const angle=f*Math.PI/3;
   leaf.position.set(x+Math.cos(angle)*1.25,5.55+Math.sin(f*1.7)*.18,z+Math.sin(angle)*1.25);
   leaf.rotation.z=-Math.cos(angle)*.95;
   leaf.rotation.x=Math.sin(angle)*.95;
   leaf.scale.set(.8,1,.8);scene.add(leaf);
  }
 }
}
// Placas comerciais com letreiros originais em textura gerada localmente.
function makeStoreLabel(title,subtitle,bg="#d8a94e"){
 const canvas=document.createElement("canvas");canvas.width=512;canvas.height=128;
 const ctx=canvas.getContext("2d");ctx.fillStyle=bg;ctx.fillRect(0,0,512,128);
 ctx.fillStyle="#17242a";ctx.font="900 48px system-ui";ctx.textAlign="center";ctx.fillText(title,256,58);
 ctx.font="700 21px system-ui";ctx.fillText(subtitle,256,96);
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
 return new THREE.MeshBasicMaterial({map:tex});
}
// Posto de combustível original com cobertura, bombas e sinalização.
{
 const station=new THREE.Group();station.position.set(820,0,270);
 const forecourt=new THREE.Mesh(new THREE.BoxGeometry(58,.12,42),mat(0x777b79));forecourt.position.set(0,.08,0);station.add(forecourt);
 const canopy=new THREE.Mesh(new THREE.BoxGeometry(34,.55,17),mat(0xe5e2d7));canopy.position.set(0,5,0);station.add(canopy);
 const canopyBand=new THREE.Mesh(new THREE.BoxGeometry(34,.48,1.1),mat(0xc64b38));canopyBand.position.set(0,4.72,-8.2);station.add(canopyBand);
 for(const x of [-14,14])for(const z of [-6.8,6.8]){
  const pillar=new THREE.Mesh(new THREE.BoxGeometry(.55,4.7,.55),mat(0xe7e1d2));pillar.position.set(x,2.5,z);station.add(pillar);
 }
 for(const x of [-9,-3,3,9]){
  const base=new THREE.Mesh(new THREE.BoxGeometry(1.15,.95,1.15),mat(0xc9c9c3));base.position.set(x,.62,0);station.add(base);
  const pump=new THREE.Mesh(new THREE.BoxGeometry(.82,1.35,.72),mat(0xe7e7df));pump.position.set(x,1.72,0);station.add(pump);
  const display=new THREE.Mesh(new THREE.BoxGeometry(.52,.28,.045),mat(0x263d42));display.position.set(x,1.95,-.38);station.add(display);
  const hose=new THREE.Mesh(new THREE.TorusGeometry(.28,.045,5,10,Math.PI),mat(0x25292a));hose.rotation.z=Math.PI/2;hose.position.set(x+.48,1.5,.05);station.add(hose);
 }
 const signPole=new THREE.Mesh(new THREE.BoxGeometry(.35,7,.35),mat(0x55595a));signPole.position.set(23,3.5,-12);station.add(signPole);
 const sign=new THREE.Mesh(new THREE.BoxGeometry(5.2,2.6,.3),makeStoreLabel("POSTO","COMBUSTÍVEL","#d65b46"));sign.position.set(23,6.7,-12);station.add(sign);
 scene.add(station);
}
// Estacionamentos públicos com vagas pintadas e calçadas de acesso.
{
 const lots=[[500,270,42,30],[500,-390,50,32],[-520,330,44,30]];
 for(const [x,z,w,d] of lots){
  const lot=new THREE.Mesh(new THREE.BoxGeometry(w,.1,d),mat(0x55595b));lot.position.set(x,.075,z);scene.add(lot);
  const stripeMat=new THREE.MeshBasicMaterial({color:0xe9e6d8});
  for(let i=0;i<7;i++){
   const mark=new THREE.Mesh(new THREE.BoxGeometry(.14,.025,10),stripeMat);mark.position.set(x-w/2+5+i*5.2,.14,z-2);scene.add(mark);
  }
  const endLine=new THREE.Mesh(new THREE.BoxGeometry(w-4,.025,.16),stripeMat);endLine.position.set(x,.14,z+3.1);scene.add(endLine);
  const curb=new THREE.Mesh(new THREE.BoxGeometry(w+1,.22,1.1),mat(0xb7b1a4));curb.position.set(x,.13,z+d/2);scene.add(curb);
 }
}
const markets=[];
const shopData=[[18,18,"MERCADO","ALIMENTOS","#e8c46b"],[-300,120,"OFICINA","MECÂNICA","#9ab7c4"],[240,-120,"FARMÁCIA","SAÚDE","#a9d4b4"],[360,360,"LOJAS","CENTRO","#d8a58a"]];
for(const [x,z,title,subtitle,color] of shopData){
 const shop=new THREE.Mesh(new THREE.BoxGeometry(7,4,6),mat(0xe8e0ce));shop.position.set(x,2,z);scene.add(shop);
 const sign=new THREE.Mesh(new THREE.BoxGeometry(4.8,.95,.14),makeStoreLabel(title,subtitle,color));sign.position.set(x,3.45,z-3.08);scene.add(sign);
 markets.push(new THREE.Vector3(x,0,z));
}
// Pontos de ônibus com abrigo, banco e placa; geometria compartilhada e leve.
{
 const shelterRoofMat=mat(0x344c58),supportMat=mat(0x66777b),benchMat=mat(0x80684e);
 const glassMatBus=new THREE.MeshLambertMaterial({color:0x9ebbc0,transparent:true,opacity:.38});
 const routeLabel=makeStoreLabel("ÔNIBUS","PONTO DE PARADA","#e8c46b");
 for(const [x,z,rot] of [[-600,18,0],[-240,18,0],[240,18,0],[600,18,0],[-18,-600,Math.PI/2],[-18,600,Math.PI/2],[720,-120,0],[-720,120,0]]){
  const stop=new THREE.Group();stop.position.set(x,0,z);stop.rotation.y=rot;
  const roof=new THREE.Mesh(new THREE.BoxGeometry(6.2,.22,2.5),shelterRoofMat);roof.position.set(0,2.65,0);stop.add(roof);
  for(const sx of [-2.8,2.8])for(const sz of [-1,1]){
   const post=new THREE.Mesh(new THREE.BoxGeometry(.12,2.55,.12),supportMat);post.position.set(sx,1.35,sz);stop.add(post);
  }
  const back=new THREE.Mesh(new THREE.BoxGeometry(5.5,1.65,.09),glassMatBus);back.position.set(0,1.55,1.05);stop.add(back);
  const bench=new THREE.Mesh(new THREE.BoxGeometry(3.8,.16,.55),benchMat);bench.position.set(0,.62,.35);stop.add(bench);
  const benchLeg=new THREE.Mesh(new THREE.BoxGeometry(.12,.6,.12),supportMat);
  for(const bx of [-1.6,1.6]){const leg=benchLeg.clone();leg.position.set(bx,.32,.35);stop.add(leg);}
  const pole=new THREE.Mesh(new THREE.BoxGeometry(.12,3,.12),supportMat);pole.position.set(-3.45,1.5,-.75);stop.add(pole);
  const route=new THREE.Mesh(new THREE.BoxGeometry(1.45,.68,.1),routeLabel);route.position.set(-3.45,2.55,-.75);stop.add(route);
  scene.add(stop);
 }
}
const workPoint=new THREE.Vector3(-42,0,42);
const work=new THREE.Mesh(new THREE.BoxGeometry(9,5,7),mat(0x7e9baf));work.position.set(workPoint.x,2.5,workPoint.z);scene.add(work);
const workSign=new THREE.Mesh(new THREE.BoxGeometry(5,.7,.12),mat(0x3caa72));workSign.position.set(workPoint.x,4,workPoint.z-3.56);scene.add(workSign);
function makeCharacter(shirtColor=0x294e78){
  const g=new THREE.Group();
  const skin=mat(0xb9825d), shirt=mat(shirtColor), pants=mat(0x292f39), shoes=mat(0x17191d);
  const detail=mat(0x20252b), belt=mat(0x171b20), hair=mat(0x29211d);
  const torso=new THREE.Mesh(new THREE.BoxGeometry(.72,.82,.38),shirt);torso.position.y=1.25;g.add(torso);
  // Costuras, gola e faixa da cintura para dar leitura melhor ao personagem.
  const collar=new THREE.Mesh(new THREE.TorusGeometry(.13,.035,5,10),skin);collar.position.set(0,1.67,0);g.add(collar);
  const shirtStripe=new THREE.Mesh(new THREE.BoxGeometry(.055,.58,.018),mat(0xffffff));shirtStripe.position.set(.19,1.27,.197);g.add(shirtStripe);
  const waist=new THREE.Mesh(new THREE.BoxGeometry(.73,.12,.4),belt);waist.position.set(0,.82,0);g.add(waist);
  const buckle=new THREE.Mesh(new THREE.BoxGeometry(.13,.1,.035),mat(0xc3a65e));buckle.position.set(0,.82,.22);g.add(buckle);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.25,12,9),skin);head.position.y=1.86;g.add(head);
  const hairCap=new THREE.Mesh(new THREE.SphereGeometry(.255,10,6,0,Math.PI*2,0,Math.PI*.48),hair);hairCap.position.y=1.91;g.add(hairCap);
  const neck=new THREE.Mesh(new THREE.CylinderGeometry(.11,.12,.18,8),skin);neck.position.y=1.72;g.add(neck);
  // Olhos e sobrancelhas discretos, posicionados na frente do rosto.
  const eyeMat=new THREE.MeshBasicMaterial({color:0x17191b});
  for(const side of [-1,1]){
    const eye=new THREE.Mesh(new THREE.SphereGeometry(.025,6,5),eyeMat);eye.position.set(side*.085,1.89,.226);g.add(eye);
    const brow=new THREE.Mesh(new THREE.BoxGeometry(.075,.018,.025),hair);brow.position.set(side*.085,1.94,.225);g.add(brow);
    const arm=new THREE.Mesh(new THREE.BoxGeometry(.2,.72,.22),shirt);arm.position.set(side*.48,1.27,0);g.add(arm);(g.userData.arms??=[]).push(arm);
    const cuff=new THREE.Mesh(new THREE.BoxGeometry(.205,.12,.225),mat(0x343a40));cuff.position.set(side*.48,.96,0);g.add(cuff);
    const hand=new THREE.Mesh(new THREE.SphereGeometry(.11,7,6),skin);hand.position.set(side*.49,.88,0);g.add(hand);
    const leg=new THREE.Mesh(new THREE.BoxGeometry(.27,.72,.3),pants);leg.position.set(side*.19,.48,0);g.add(leg);(g.userData.legs??=[]).push(leg);
    const knee=new THREE.Mesh(new THREE.BoxGeometry(.275,.12,.31),detail);knee.position.set(side*.19,.43,.012);g.add(knee);
    const shoe=new THREE.Mesh(new THREE.BoxGeometry(.29,.13,.42),shoes);shoe.position.set(side*.19,.12,.06);g.add(shoe);
    const sole=new THREE.Mesh(new THREE.BoxGeometry(.3,.035,.43),mat(0x08090a));sole.position.set(side*.19,.055,.06);g.add(sole);
  }
  g.userData.shirt=shirt;
  return g;
}
const player=makeCharacter(0x294e78);scene.add(player);
try{const profile=JSON.parse(localStorage.getItem("brasil-realidade-profile")||"null");if(profile){$("profileName").value=profile.name||"Visitante";if(Number.isFinite(profile.shirt)){player.userData.shirtColor=profile.shirt;player.userData.shirt.color.setHex(profile.shirt);}}}catch{}
document.querySelectorAll(".outfit-swatch").forEach(button=>button.addEventListener("click",()=>{const color=Number(button.dataset.shirt);player.userData.shirtColor=color;player.userData.shirt.color.setHex(color);document.querySelectorAll(".outfit-swatch").forEach(b=>b.classList.toggle("active",b===button));try{localStorage.setItem("brasil-realidade-profile",JSON.stringify({name:$("profileName").value.trim().slice(0,20)||"Visitante",shirt:color}));}catch{}}));
$("profileName").addEventListener("change",()=>{try{localStorage.setItem("brasil-realidade-profile",JSON.stringify({name:$("profileName").value.trim().slice(0,20)||"Visitante",shirt:player.userData.shirtColor??2700920}));}catch{}});
// Veículos urbanos originais em low-poly, leves para celulares.
const cars=[];
function makeCar(x,z,color,rotation=0){
  const g=new THREE.Group();
  const body=new THREE.Mesh(new THREE.BoxGeometry(2.05,.62,4.05),mat(color));body.position.y=.72;g.add(body);
  const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.62,.72,2.05),new THREE.MeshLambertMaterial({color:0x354d59,flatShading:true}));cabin.position.set(0,1.34,-.12);g.add(cabin);
  const glass=new THREE.Mesh(new THREE.BoxGeometry(1.66,.48,1.82),new THREE.MeshLambertMaterial({color:0x78909a,transparent:true,opacity:.72}));glass.position.set(0,1.42,-.12);g.add(glass);
  for(const side of [-1,1])for(const zz of [-1.35,1.35]){
    const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.38,.38,.2,8),mat(0x202326));wheel.rotation.z=Math.PI/2;wheel.position.set(side*1.02,.43,zz);g.add(wheel);
  }
  for(const side of [-1,1]){
    const headlight=new THREE.Mesh(new THREE.BoxGeometry(.42,.2,.08),lampMat);headlight.position.set(side*.62,.82,-2.05);g.add(headlight);
    const tail=new THREE.Mesh(new THREE.BoxGeometry(.38,.18,.08),mat(0xb52e28));tail.position.set(side*.65,.82,2.05);g.add(tail);
    // Retrovisores laterais e maçanetas.
    const mirror=new THREE.Mesh(new THREE.BoxGeometry(.18,.13,.24),mat(color));mirror.position.set(side*1.08,1.22,-.82);g.add(mirror);
    const handle=new THREE.Mesh(new THREE.BoxGeometry(.22,.055,.045),mat(0xd0d0c8));handle.position.set(side*1.035,.91,-.05);g.add(handle);
    // Linhas discretas das portas e frisos laterais.
    const doorLine=new THREE.Mesh(new THREE.BoxGeometry(.025,.48,.025),mat(0x34383a));doorLine.position.set(side*1.035,.79,.62);g.add(doorLine);
    const sideTrim=new THREE.Mesh(new THREE.BoxGeometry(.035,.07,2.7),mat(0x55595b));sideTrim.position.set(side*1.04,.62,.05);g.add(sideTrim);
    // Calotas simples para dar leitura às rodas.
    for(const zz of [-1.35,1.35]){
      const hub=new THREE.Mesh(new THREE.CylinderGeometry(.17,.17,.215,8),mat(0x9da2a3));
      hub.rotation.z=Math.PI/2;hub.position.set(side*1.13,.43,zz);g.add(hub);
    }
  }
  // Para-choques, grade frontal e placa traseira.
  const bumperFront=new THREE.Mesh(new THREE.BoxGeometry(1.92,.18,.18),mat(0x42484b));bumperFront.position.set(0,.48,-2.08);g.add(bumperFront);
  const bumperRear=new THREE.Mesh(new THREE.BoxGeometry(1.92,.18,.18),mat(0x42484b));bumperRear.position.set(0,.48,2.08);g.add(bumperRear);
  const grille=new THREE.Mesh(new THREE.BoxGeometry(.68,.22,.045),mat(0x242a2d));grille.position.set(0,.69,-2.105);g.add(grille);
  const plate=new THREE.Mesh(new THREE.BoxGeometry(.48,.13,.035),mat(0xe8e5d8));plate.position.set(0,.68,2.105);g.add(plate);
  g.position.set(x,0,z);g.rotation.y=rotation;g.userData.condition=100;scene.add(g);cars.push(g);return g;
}
[[120,8,0xd2b34d,0],[-120,-12,0x3f7196,Math.PI/2],[240,122,0x9c4438,Math.PI],[-240,8,0xd6d2c8,Math.PI/2],[360,-240,0x4b7656,0],[-360,240,0x393d46,Math.PI/2]].forEach(v=>makeCar(...v));
// Mais veículos estacionados para dar variedade visual à cidade.\n[[510,270,0x315b79,0],[520,270,0xb5b2a9,Math.PI],[500,-390,0x8a493c,Math.PI/2],[-520,330,0x4b7258,0]].forEach(v=>makeCar(...v));
// Ônibus urbanos dirigíveis: carroceria alongada, janelas, portas e rodas.
function makeBus(x,z,color,rotation=0){
 const g=new THREE.Group();
 const body=new THREE.Mesh(new THREE.BoxGeometry(2.9,2.45,9.2),mat(color));body.position.y=1.65;g.add(body);
 const roof=new THREE.Mesh(new THREE.BoxGeometry(2.86,.16,9.05),mat(0xe2dfd3));roof.position.y=2.95;g.add(roof);
 const windowsMat=new THREE.MeshLambertMaterial({color:0x526d78,transparent:true,opacity:.78});
 for(const side of [-1,1]){
  for(let z=-3.35;z<=3.4;z+=1.35){const win=new THREE.Mesh(new THREE.BoxGeometry(.055,1.05,1.05),windowsMat);win.position.set(side*1.47,2.05,z);g.add(win);}
  for(const z of [-3.1,3.1]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.55,.55,.24,9),mat(0x202326));wheel.rotation.z=Math.PI/2;wheel.position.set(side*1.48,.62,z);g.add(wheel);}
 }
 const windshield=new THREE.Mesh(new THREE.BoxGeometry(2.35,1.12,.06),windowsMat);windshield.position.set(0,2.12,-4.62);g.add(windshield);
 const destination=new THREE.Mesh(new THREE.BoxGeometry(1.5,.28,.08),mat(0x263b3e));destination.position.set(0,2.85,-4.68);g.add(destination);
 const stripe=new THREE.Mesh(new THREE.BoxGeometry(2.94,.22,9.22),mat(0xf0cf54));stripe.position.set(0,1.25,0);g.add(stripe);
 g.position.set(x,0,z);g.rotation.y=rotation;g.userData.isBus=true;g.userData.condition=100;scene.add(g);cars.push(g);return g;
}
const cityBuses=[makeBus(-480,8,0x247b66,Math.PI/2),makeBus(720,-8,0x315d9a,Math.PI/2)];

// Viaturas de emergência estacionadas no distrito cívico e totalmente dirigíveis.
function makeEmergencyVehicle(x,z,color,rotation,type){
 const v=makeCar(x,z,color,rotation);
 v.userData.emergencyType=type;
 const bar=new THREE.Mesh(new THREE.BoxGeometry(1.12,.16,.34),mat(0x25292d));bar.position.set(0,1.72,-.12);v.add(bar);
 const left=new THREE.Mesh(new THREE.BoxGeometry(.46,.2,.32),new THREE.MeshBasicMaterial({color:type==="ambulancia"?0xffffff:0x1677ff}));left.position.set(-.29,1.82,-.12);v.add(left);
 const right=new THREE.Mesh(new THREE.BoxGeometry(.46,.2,.32),new THREE.MeshBasicMaterial({color:0xff3030}));right.position.set(.29,1.82,-.12);v.add(right);
 const stripe=new THREE.Mesh(new THREE.BoxGeometry(.045,.3,3.65),mat(type==="ambulancia"?0xd93636:0xf0f0e8));stripe.position.set(type==="ambulancia"?1.035:-1.035,.82,0);v.add(stripe);
 const sign=new THREE.Mesh(new THREE.BoxGeometry(.055,.32,1.05),mat(type==="ambulancia"?0xd93636:0x173d77));sign.position.set(type==="ambulancia"?1.04:-1.04,1.12,.12);v.add(sign);
 v.userData.lightParts=[left,right];return v;
}
const emergencyVehicles=[
 makeEmergencyVehicle(790,-34,0xe9e8df,Math.PI,"ambulancia"),
 makeEmergencyVehicle(620,-34,0x263f70,Math.PI,"policia")
];
// Trânsito ambiente: veículos seguem avenidas em rotas simples e contínuas.
const trafficVehicles=[];
for(let i=0;i<8;i++){
 const routeZ=-840+i*240;
 const direction=i%2===0?1:-1;
 const vehicle=makeCar(-1150+(i%4)*55,routeZ,[0xc4c2b8,0x9d4539,0x3e6683,0x5c7651][i%4],direction*Math.PI/2);
 vehicle.userData.traffic={baseSpeed:i%2===0?8.5:-7.5,speed:i%2===0?8.5:-7.5};
 trafficVehicles.push(vehicle);
}
// Veículo de exposição do lobby: modelo original renderizado no cenário 3D.
const lobbyShowcaseCar=makeCar(4,0,0xc49a42,0);

// Pedestres locais com rotas simples e baixo custo de renderização.
const pedestrians=[];
for(let i=0;i<12;i++){
  const npc=makeCharacter([0x8b4939,0x4d7254,0x8b7848,0x4a607c][i%4]);
  npc.position.set((Math.random()-.5)*2400,0,(Math.random()-.5)*2400);
  npc.userData.direction=Math.random()*Math.PI*2;
  npc.userData.walkTimer=2+Math.random()*6;
  scene.add(npc);pedestrians.push(npc);
}

// Minimapa local: ruas, pontos de serviço, carros e posição do jogador.
const mini=document.getElementById("minimap"),miniCtx=mini.getContext("2d");
let lastMini=0;
function drawMinimap(t){
  if(t-lastMini<120)return;lastMini=t;
  const ctx=miniCtx,w=mini.width,h=mini.height,cx=w/2,cy=h/2,scale=.105;
  ctx.clearRect(0,0,w,h);ctx.fillStyle="#344b3b";ctx.fillRect(0,0,w,h);
  const px=x=>cx+(x-player.position.x)*scale,py=z=>cy+(z-player.position.z)*scale;
  // Parque da orla e quadra esportiva.
  ctx.fillStyle="#71805d";ctx.fillRect(px(-270),py(340),52,8);
  ctx.fillStyle="#397b70";ctx.fillRect(px(-312),py(394),6,4);
  // Marina pesqueira da orla.
  ctx.fillStyle="#397f9a";ctx.fillRect(px(-550),py(650),116,18);
  ctx.fillStyle="#80664a";ctx.fillRect(px(-459),py(548),2,13);ctx.fillRect(px(426),py(548),2,13);
  // Centro cívico: polícia, UPA e bombeiros.
  ctx.fillStyle="#315b78";ctx.fillRect(px(620)-3,py(20)-3,6,6);
  ctx.fillStyle="#3c8b83";ctx.fillRect(px(790)-3,py(20)-3,6,6);
  ctx.fillStyle="#c65d42";ctx.fillRect(px(960)-3,py(20)-3,6,6);
  if(jobRole==="paramedico"){ctx.fillStyle="#3c8b83";ctx.fillRect(px(790)-4,py(20)-4,8,8);}if(jobRole==="bombeiro"&&fireShiftActive){const p=fireCalls[fireCallIndex];ctx.fillStyle="#ff563f";ctx.beginPath();ctx.arc(px(p.x),py(p.z),5,0,Math.PI*2);ctx.fill();}
  ctx.fillStyle="#62666a";
  for(let n=-10;n<=10;n++){ctx.fillRect(px(n*120)-1.5,0,3,h);ctx.fillRect(0,py(n*120)-1.5,w,3);}
  ctx.fillStyle="#e4c36a";for(const m of markets)ctx.fillRect(px(m.x)-3,py(m.z)-3,6,6);
  ctx.fillStyle="#5ac78a";ctx.fillRect(px(workPoint.x)-3,py(workPoint.z)-3,6,6);if(jobRole==="entregador"){const p=packageCarried?deliveryStops[deliveryIndex]:markets[0];ctx.fillStyle="#ffc44f";ctx.beginPath();ctx.arc(px(p.x),py(p.z),4,0,Math.PI*2);ctx.fill();}if(jobRole==="policial"){const p=policePoints[policeIndex];ctx.fillStyle="#4da3ff";ctx.beginPath();ctx.arc(px(p.x),py(p.z),4,0,Math.PI*2);ctx.fill();}if(jobRole==="seguranca"){const p=patrolPoints[patrolIndex];ctx.fillStyle="#36d88b";ctx.beginPath();ctx.arc(px(p.x),py(p.z),4,0,Math.PI*2);ctx.fill();}
  ctx.fillStyle="#d5e0e7";for(const car of cars){const x=px(car.position.x),y=py(car.position.z);if(x>0&&x<w&&y>0&&y<h)ctx.fillRect(x-2,y-2,4,4);}
  ctx.save();ctx.translate(cx,cy);ctx.rotate(-player.rotation.y);ctx.fillStyle="#ff5b48";ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5,6);ctx.lineTo(0,3);ctx.lineTo(-5,6);ctx.closePath();ctx.fill();ctx.restore();
  ctx.strokeStyle="#ffffff66";ctx.lineWidth=2;ctx.strokeRect(1,1,w-2,h-2);
}
const others=new Map();
let keys={},yaw=0,drag=false,last={x:0,y:0},lastSend=0,lastNeeds=0,currentVehicle=null;
let food=100,water=100,energy=100,money=500,fuel=100,gameMinutes=480,lastFrame=0;
const busRouteStops=[{x:-240,z:18},{x:240,z:18},{x:600,z:18},{x:-600,z:18}];let busRouteActive=false,busRouteIndex=0;
let jobRole="entregador";
const patrolPoints=[{x:-360,z:0,label:"Praça Central"},{x:0,z:240,label:"Terminal Urbano"},{x:360,z:0,label:"Avenida Comercial"}];\nconst policePoints=[{x:620,z:150,label:"Praça da Delegacia"},{x:180,z:-240,label:"Avenida Norte"},{x:-720,z:360,label:"Orla da Cidade"}];let policeIndex=0,policeShiftActive=false;
let patrolIndex=0,patrolActive=false;
const fireCalls=[{x:-480,z:-360,label:"Residencial Norte"},{x:300,z:-360,label:"Centro Comercial"},{x:1080,z:420,label:"Distrito Industrial"}];let fireCallIndex=0,fireShiftActive=false;
const deliveryStops=[{x:-360,z:240,label:"Residencial"},{x:480,z:120,label:"Comercial"},{x:0,z:-480,label:"Zona Norte"}];
let deliveryIndex=0,packageCarried=false;
const deliveryMarker=new THREE.Mesh(new THREE.TorusGeometry(5,.28,6,28),new THREE.MeshBasicMaterial({color:0xffc44f}));
deliveryMarker.rotation.x=Math.PI/2;deliveryMarker.position.set(markets[0].x,.4,markets[0].z);scene.add(deliveryMarker);
const carriedParcel=new THREE.Group();
const parcelBox=new THREE.Mesh(new THREE.BoxGeometry(.48,.48,.48),mat(0xb9854f));parcelBox.position.y=1.12;carriedParcel.add(parcelBox);
const parcelTape=new THREE.Mesh(new THREE.BoxGeometry(.5,.07,.5),mat(0xe8d49a));parcelTape.position.y=1.12;carriedParcel.add(parcelTape);
carriedParcel.position.set(0,0,-.34);carriedParcel.visible=false;player.add(carriedParcel);
const policeMarkers=policePoints.map(p=>{const r=new THREE.Mesh(new THREE.TorusGeometry(4.5,.26,6,24),new THREE.MeshBasicMaterial({color:0x4da3ff}));r.rotation.x=Math.PI/2;r.position.set(p.x,.38,p.z);scene.add(r);return r;});\nconst patrolMarkers=patrolPoints.map((p,i)=>{const ring=new THREE.Mesh(new THREE.TorusGeometry(4,.22,6,24),new THREE.MeshBasicMaterial({color:0x36d88b}));ring.rotation.x=Math.PI/2;ring.position.set(p.x,.35,p.z);scene.add(ring);return ring;});
const fireMarkers=fireCalls.map(p=>{const ring=new THREE.Mesh(new THREE.TorusGeometry(5,.3,6,24),new THREE.MeshBasicMaterial({color:0xff563f}));ring.rotation.x=Math.PI/2;ring.position.set(p.x,.4,p.z);scene.add(ring);return ring;});
const jobInfo={entregador:{name:"Entregador",pay:120},mecanico:{name:"Mecânico",pay:150},motorista:{name:"Motorista",pay:135},seguranca:{name:"Segurança",pay:160},policial:{name:"Policial",pay:220},paramedico:{name:"Paramédico",pay:180},bombeiro:{name:"Bombeiro",pay:200}};
$("jobRole").addEventListener("change",e=>{jobRole=e.target.value; $("hint").textContent="Profissão selecionada: "+jobInfo[jobRole].name+". Vá ao centro de serviços e pressione E para concluir um turno.";});
try{const s=JSON.parse(localStorage.getItem("brasil-realidade-save")||"null");if(s){food=s.food??food;water=s.water??water;energy=s.energy??energy;money=s.money??money;fuel=s.fuel??fuel;player.position.set(s.x||0,0,s.z||0);}}catch{}

function save(){try{localStorage.setItem("brasil-realidade-save",JSON.stringify({food,water,energy,money,fuel,x:player.position.x,z:player.position.z}));}catch{}$("wallet").textContent="Saldo: R$ "+Math.floor(money).toLocaleString("pt-BR");$("fuel").textContent=Math.round(fuel);}
function updateNeeds(){$("fuel").textContent=Math.round(fuel);food=Math.max(0,food-.012);water=Math.max(0,water-.018);if(keys.shift&&(keys.w||keys.a||keys.s||keys.d))energy=Math.max(0,energy-.08);else energy=Math.min(100,energy+.035);$("food").textContent=Math.round(food);$("water").textContent=Math.round(water);$("energy").textContent=Math.round(energy);save();}
function interact(){if(currentVehicle?.userData.isBus&&jobRole==="motorista"){if(!busRouteActive){busRouteActive=true;busRouteIndex=0;$("hint").textContent="Linha municipal iniciada! Próxima parada: Centro (-240, 18). Dirija até o ponto e pare."; }else $("hint").textContent="Linha em andamento. Próxima parada: "+(busRouteIndex+1)+"/4. Pare junto ao abrigo.";return;}if(jobRole==="mecanico"&&!currentVehicle){const nearby=cars.map(car=>({car,d:car.position.distanceTo(player.position)})).filter(v=>!v.car.userData.traffic&&v.d<9).sort((a,b)=>a.d-b.d)[0];if(nearby){const condition=nearby.car.userData.condition??100;if(condition>=99){$("hint").textContent="Esse veículo já está em boas condições. Procure outro carro para revisar.";return;}nearby.car.userData.condition=100;money+=35;$("hint").textContent="Revisão mecânica concluída! Veículo 100% · +R$ 35.";save();return;}}if(jobRole==="policial"&&!currentVehicle){const p=policePoints[policeIndex];if(Math.hypot(player.position.x-p.x,player.position.z-p.z)<16){money+=75;policeIndex++;if(policeIndex>=policePoints.length){money+=125;policeIndex=0;policeShiftActive=false;$("hint").textContent="Ronda policial concluída! 3 áreas verificadas. +R$ 350 no total.";}else $("hint").textContent="Área verificada! +R$ 75. Próxima: "+policePoints[policeIndex].label+".";save();return;}policeShiftActive=true;$("hint").textContent="Ronda policial: siga até "+p.label+" e pressione E no marcador azul.";return;}if(jobRole==="seguranca"&&!currentVehicle){const p=patrolPoints[patrolIndex];if(Math.hypot(player.position.x-p.x,player.position.z-p.z)<14){money+=50;patrolIndex++;if(patrolIndex>=patrolPoints.length){money+=100;patrolIndex=0;patrolActive=false;$("hint").textContent="Patrulha concluída! 3 locais vistoriados. +R$ 250 no total.";}else{$("hint").textContent="Local vistoriado! +R$ 50. Próximo: "+patrolPoints[patrolIndex].label+".";}save();return;}if(!patrolActive){patrolActive=true;$("hint").textContent="Inicie sua patrulha: vá até "+p.label+" e pressione E no marcador verde.";}else $("hint").textContent="Siga até "+p.label+" e pressione E no marcador verde.";return;}if(jobRole==="entregador"&&!currentVehicle){if(!packageCarried){if(Math.hypot(player.position.x-markets[0].x,player.position.z-markets[0].z)<12){packageCarried=true;carriedParcel.visible=true;$("hint").textContent="Encomenda retirada! Entregue no bairro "+deliveryStops[deliveryIndex].label+". Siga o marcador dourado.";return;}$("hint").textContent="Vá ao MERCADO central e pressione E para retirar uma encomenda.";return;}const target=deliveryStops[deliveryIndex];if(Math.hypot(player.position.x-target.x,player.position.z-target.z)<14){packageCarried=false;carriedParcel.visible=false;money+=85;deliveryIndex++;if(deliveryIndex>=deliveryStops.length){money+=100;deliveryIndex=0;$("hint").textContent="Rota de entregas concluída! 3 encomendas + bônus. Você recebeu R$ 355."; }else $("hint").textContent="Entrega realizada! +R$ 85. Retire a próxima encomenda no mercado central.";save();return;}$("hint").textContent="Leve a encomenda até "+target.label+" e pressione E no marcador dourado.";return;}if(jobRole==="paramedico"&&!currentVehicle){const atUPA=Math.hypot(player.position.x-790,player.position.z-20)<22;if(atUPA){if(food<10||water<10||energy<10){$("hint").textContent="Você está exausto. Descanse e cuide das suas necessidades antes do plantão.";return;}money+=180;energy=Math.max(0,energy-12);food=Math.max(0,food-6);water=Math.max(0,water-8);$("hint").textContent="Plantão na UPA concluído! Atendimento registrado. +R$ 180.";save();return;} $("hint").textContent="Vá até a UPA 24H (marcador verde-água) e pressione E para iniciar seu plantão.";return;}if(jobRole==="bombeiro"&&!currentVehicle){const station=Math.hypot(player.position.x-960,player.position.z-20)<24;if(!fireShiftActive){if(station){fireShiftActive=true;fireCallIndex=0;$("hint").textContent="Plantão iniciado! Ocorrência em "+fireCalls[fireCallIndex].label+". Siga o marcador vermelho e pressione E.";return;} $("hint").textContent="Vá ao Corpo de Bombeiros para iniciar seu plantão.";return;}const call=fireCalls[fireCallIndex];if(Math.hypot(player.position.x-call.x,player.position.z-call.z)<18){money+=60;fireCallIndex++;if(fireCallIndex>=fireCalls.length){money+=120;fireCallIndex=0;fireShiftActive=false;$("hint").textContent="Plantão concluído! 3 ocorrências atendidas. +R$ 300 no total.";}else $("hint").textContent="Ocorrência controlada! +R$ 60. Próxima: "+fireCalls[fireCallIndex].label+".";save();return;} $("hint").textContent="Vá até a ocorrência em "+call.label+" e pressione E no marcador vermelho.";return;}const atGas=Math.hypot(player.position.x-820,player.position.z-270)<22;if(atGas){if(!currentVehicle){$("hint").textContent="Entre em um veículo para abastecer no posto.";return;}if(fuel>=99){$("hint").textContent="O tanque já está cheio.";}else{const cost=Math.ceil((100-fuel)*1.4);if(money<cost){$("hint").textContent="Saldo insuficiente para abastecer. Necessário: R$ "+cost+".";}else{money-=cost;fuel=100;$("hint").textContent="Abastecimento concluído! Tanque cheio por R$ "+cost+".";}save();}return;}const market=markets.some(m=>Math.hypot(player.position.x-m.x,player.position.z-m.z)<7);const atWork=Math.hypot(player.position.x-workPoint.x,player.position.z-workPoint.z)<8;if(market){if(money>=35){money-=35;food=Math.min(100,food+35);water=Math.min(100,water+45);$("hint").textContent="Compra feita: comida e água. -R$ 35.";}else $("hint").textContent="Saldo insuficiente.";}else if(atWork){if(food<10||water<10||energy<10)$("hint").textContent="Recupere suas necessidades antes de trabalhar.";else{const pay=jobInfo[jobRole].pay;money+=pay;energy=Math.max(0,energy-18);food=Math.max(0,food-8);water=Math.max(0,water-12);$("hint").textContent="Turno de "+jobInfo[jobRole].name+" concluído! +R$ "+pay+".";} }else $("hint").textContent="Chegue perto do mercado ou do prédio azul e pressione E.";save();}
$("interactBtn").addEventListener("click",interact);
addEventListener("keydown",e=>{keys[e.key.toLowerCase()]=true;if(e.key.toLowerCase()==="e"&&!e.repeat)interact();if(e.key.toLowerCase()==="f"&&!e.repeat){if(currentVehicle){player.visible=true;player.position.set(currentVehicle.position.x+2,0,currentVehicle.position.z);currentVehicle=null;$("hint").textContent="Você saiu do veículo.";}else{const nearest=cars.map(car=>({car,d:car.position.distanceTo(player.position)})).sort((a,b)=>a.d-b.d)[0];if(nearest&&nearest.d<5){currentVehicle=nearest.car;player.visible=false;$("hint").textContent="Você entrou no carro. WASD para dirigir; F para sair.";}else $("hint").textContent="Chegue perto de um carro e pressione F.";}}});
$("vehicleBtn").addEventListener("click",()=>{if(currentVehicle){player.visible=true;player.position.set(currentVehicle.position.x+2,0,currentVehicle.position.z);currentVehicle=null;$("hint").textContent="Você saiu do veículo.";}else{const nearest=cars.map(car=>({car,d:car.position.distanceTo(player.position)})).sort((a,b)=>a.d-b.d)[0];if(nearest&&nearest.d<5){currentVehicle=nearest.car;player.visible=false;$("hint").textContent="Você entrou no carro. Use os controles para dirigir.";}else $("hint").textContent="Chegue perto de um carro para entrar.";}});
addEventListener("keyup",e=>keys[e.key.toLowerCase()]=false);
renderer.domElement.addEventListener("pointerdown",e=>{drag=true;last={x:e.clientX,y:e.clientY};renderer.domElement.setPointerCapture(e.pointerId);});
renderer.domElement.addEventListener("pointerup",()=>drag=false);
renderer.domElement.addEventListener("pointermove",e=>{if(drag){yaw-=(e.clientX-last.x)*.005;last={x:e.clientX,y:e.clientY};}});
document.querySelectorAll("#mobile button").forEach(b=>{const k=b.dataset.key;b.addEventListener("pointerdown",e=>{e.preventDefault();keys[k]=true;});["pointerup","pointerleave","pointercancel"].forEach(ev=>b.addEventListener(ev,()=>keys[k]=false));});
function makeOther(p){const g=makeCharacter(0x874a37);g.position.set(p.x,0,p.z);scene.add(g);others.set(p.id,g);}
const form=$("chatForm"),input=$("chatInput"),messages=$("messages");
form.addEventListener("submit",e=>{e.preventDefault();if(input.value.trim()&&socket?.connected)socket.emit("chat:message",input.value.trim());input.value="";});
save();
function iNpc(npc){return pedestrians.indexOf(npc)*.7;}
function animate(t){requestAnimationFrame(animate);updateTrafficSignals(t);const dt=Math.min((t-lastFrame)/1000,.1);lastFrame=t;for(const vehicle of trafficVehicles){const traffic=vehicle.userData.traffic;const direction=Math.sign(traffic.baseSpeed);const nextLight=direction>0?Math.ceil((vehicle.position.x+.01)/120)*120:Math.floor((vehicle.position.x-.01)/120)*120;const distance=(nextLight-vehicle.position.x)*direction;const redForX=(Math.floor(t/7000)%2)!==0;if(redForX&&distance<=13&&distance>=0){vehicle.position.x=nextLight-direction*13;traffic.speed=0;}else{traffic.speed=traffic.baseSpeed;vehicle.position.x+=traffic.speed*dt;}if(vehicle.position.x>1220)vehicle.position.x=-1220;if(vehicle.position.x< -1220)vehicle.position.x=1220;}gameMinutes=(gameMinutes+dt*2)%1440;const hour=Math.floor(gameMinutes/60),minute=Math.floor(gameMinutes%60);$("clock").textContent=String(hour).padStart(2,"0")+":"+String(minute).padStart(2,"0")+" · "+(hour<6?"Madrugada":hour<12?"Manhã":hour<18?"Tarde":"Noite");const light=Math.max(.16,Math.sin(gameMinutes/1440*Math.PI*2-Math.PI/2)*.5+.5);sun.intensity=.22+light*1.12;scene.background.setHSL(.56,.24,.18+light*.39);scene.fog.color.copy(scene.background);if(t-lastNeeds>1000){updateNeeds();lastNeeds=t;}if(busRouteActive&&currentVehicle?.userData.isBus){const stop=busRouteStops[busRouteIndex];const d=Math.hypot(currentVehicle.position.x-stop.x,currentVehicle.position.z-stop.z);if(d<13&&!(keys.w||keys.s||keys.arrowup||keys.arrowdown)){money+=45;save();busRouteIndex++;if(busRouteIndex>=busRouteStops.length){money+=120;busRouteActive=false;busRouteIndex=0;save();$("hint").textContent="Linha concluída! 4 paradas atendidas. +R$ 300 (inclui bônus).";}else $("hint").textContent="Passageiros embarcaram! +R$ 45. Próxima parada: "+(busRouteIndex+1)+"/4.";}}const f=(keys.w||keys.arrowup?1:0)-(keys.s||keys.arrowdown?1:0),side=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0);const running=keys.shift&&energy>1&&food>0&&water>0,speed=running?.19:.12;let dx=(Math.sin(yaw)*f+Math.cos(yaw)*side)*speed,dz=(Math.cos(yaw)*f-Math.sin(yaw)*side)*speed;const moving=!!(dx||dz);if(currentVehicle){currentVehicle.rotation.y+=side*.035;const v=f*.34;if(Math.abs(v)>0&&fuel>0){fuel=Math.max(0,fuel-Math.abs(v)*.0035);currentVehicle.userData.condition=Math.max(0,(currentVehicle.userData.condition??100)-Math.abs(v)*.008);currentVehicle.position.x+=Math.sin(currentVehicle.rotation.y)*v;currentVehicle.position.z+=Math.cos(currentVehicle.rotation.y)*v;}else if(Math.abs(v)>0&&fuel<=0){$("hint").textContent="Sem combustível! Vá ao posto para abastecer."; }player.position.copy(currentVehicle.position);player.rotation.y=currentVehicle.rotation.y;for(const wheel of currentVehicle.children.filter(o=>o.geometry?.type==="CylinderGeometry"))wheel.rotation.x+=v*.7;dx=0;dz=0;}else{const nextX=THREE.MathUtils.clamp(player.position.x+dx,-1240,1240),nextZ=THREE.MathUtils.clamp(player.position.z+dz,-1240,1240);const blocked=buildingColliders.some(b=>Math.abs(nextX-b.x)<b.halfW&&Math.abs(nextZ-b.z)<b.halfD);if(!blocked){player.position.x=nextX;player.position.z=nextZ;}if(moving)player.rotation.y=Math.atan2(dx,dz);}const gait=moving?Math.sin(t*.014)*(running?.62:.38):0;player.userData.legs?.forEach((limb,i)=>limb.rotation.x=gait*(i===0?1:-1));player.userData.arms?.forEach((limb,i)=>limb.rotation.x=-gait*(i===0?1:-1));for(const npc of pedestrians){npc.userData.walkTimer-=dt;if(npc.userData.walkTimer<=0){npc.userData.direction+=(Math.random()-.5)*2;npc.userData.walkTimer=2+Math.random()*6;}const a=npc.userData.direction;npc.position.x+=Math.sin(a)*dt*.7;npc.position.z+=Math.cos(a)*dt*.7;npc.rotation.y=a;const step=Math.sin(t*.006+iNpc(npc))*0.25;npc.userData.legs?.forEach((leg,i)=>leg.rotation.x=step*(i? -1:1));}
for(const v of emergencyVehicles){const phase=Math.floor(t/320)%2;v.userData.lightParts.forEach((lamp,i)=>{lamp.visible=(i===phase);});}if(jobRole==="policial"&&policeShiftActive){policeMarkers.forEach((m,i)=>{m.visible=i===policeIndex;m.rotation.z=t*.0008;});}else policeMarkers.forEach(m=>m.visible=false);if(jobRole==="seguranca"){patrolMarkers.forEach((m,i)=>{m.visible=i===patrolIndex;m.rotation.z=t*.0007;});}else patrolMarkers.forEach(m=>m.visible=false);if(jobRole==="bombeiro"&&fireShiftActive){fireMarkers.forEach((m,i)=>{m.visible=i===fireCallIndex;m.rotation.z=t*.0008;});}else fireMarkers.forEach(m=>m.visible=false);if(jobRole==="entregador"){const p=packageCarried?deliveryStops[deliveryIndex]:markets[0];deliveryMarker.position.set(p.x,.4,p.z);deliveryMarker.visible=true;deliveryMarker.rotation.z=t*.0007;}else deliveryMarker.visible=false;const focus=currentVehicle?currentVehicle:player;if(!lobby.hidden){camera.position.set(8,5.2,-13);camera.lookAt(1.2,1.1,0);lobbyShowcaseCar.rotation.y=0;}else{const target=new THREE.Vector3(focus.position.x-Math.sin(yaw)*8,5.0,focus.position.z-Math.cos(yaw)*8);camera.position.lerp(target,.12);camera.lookAt(focus.position.x,1.2,focus.position.z);}if(t-lastSend>80){if(socket?.connected)socket.emit("player:move",{x:player.position.x,z:player.position.z,rotation:player.rotation.y});lastSend=t;}drawMinimap(t);renderer.render(scene,camera);}
animate(0);
addEventListener("resize",()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<700 ? .82 : 1.05));renderer.setSize(innerWidth,innerHeight);});