import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
const socket = io();
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9db7c2);
scene.fog = new THREE.Fog(0x9db7c2, 75, 220);
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, .1, 260);
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "low-power" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.15));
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
const mat = color => new THREE.MeshLambertMaterial({ color, flatShading: true });
// Texturas procedurais originais: asfalto granulado, concreto, grama e reboco.
function makeSurfaceTexture(base, speckle, count=2600, size=256){
  const canvas=document.createElement("canvas");canvas.width=canvas.height=size;
  const c=canvas.getContext("2d");c.fillStyle=base;c.fillRect(0,0,size,size);
  for(let i=0;i<count;i++){
    const v=Math.floor(Math.random()*70),alpha=.035+Math.random()*.16;
    c.fillStyle=`rgba(${v},${v},${v},${alpha})`;
    const w=1+Math.random()*3;c.fillRect(Math.random()*size,Math.random()*size,w,w);
  }
  if(speckle==="asphalt"){
    c.strokeStyle="rgba(12,14,16,.22)";c.lineWidth=1;
    for(let i=0;i<18;i++){let x=Math.random()*size,y=Math.random()*size;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.random()*14,y+Math.random()*9);c.stroke();}
  }
  if(speckle==="concrete"){
    c.strokeStyle="rgba(255,255,255,.12)";c.lineWidth=2;
    for(let i=0;i<24;i++){let x=Math.random()*size,y=Math.random()*size;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.random()*24,y+Math.random()*24);c.stroke();}
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=2;return texture;
}
const asphaltTexture=makeSurfaceTexture("#343638","asphalt",4200);
const grassTexture=makeSurfaceTexture("#61764a","grass",3600);
const concreteTexture=makeSurfaceTexture("#aaa69d","concrete",2200);
const facadeTexture=makeSurfaceTexture("#b7afa2","concrete",1800);
function textured(color,texture,repeatX=1,repeatY=1){
  const map=texture.clone();map.repeat.set(repeatX,repeatY);map.needsUpdate=true;
  return new THREE.MeshLambertMaterial({color,map});
}

const windowMat = new THREE.MeshLambertMaterial({ color: 0x344653, emissive: 0x18242c });
const trimMat = mat(0x766b5c);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), textured(0xffffff,grassTexture,12,12));
ground.rotation.x = -Math.PI / 2;
scene.add(ground);
const roadMat = textured(0xffffff,asphaltTexture,5,5), sidewalk = textured(0xffffff,concreteTexture,4,4), lineMat = mat(0xd6c99c);
function road(x,z,w,d) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w,.12,d),roadMat); m.position.set(x,.06,z); scene.add(m);
  const s = new THREE.Mesh(new THREE.BoxGeometry(w,.16,d+3),sidewalk); s.position.set(x,-.02,z); scene.add(s);
  if (w>d) for(let i=-Math.floor(w/12);i<=Math.floor(w/12);i++){const l=new THREE.Mesh(new THREE.BoxGeometry(.12,.02,1.8),lineMat);l.position.set(x+i*12,.13,z);scene.add(l);}
}
for(let i=-4;i<=4;i++){road(i*28,0,9,230);road(0,i*28,230,9);}
const buildingMats=[0xc8b9a1,0xb5c0c4,0xd0c7b4,0x9faeaa,0xd4b8a0,0xb9a58e,0x8f9b9e,0xd1c5aa].map(color=>textured(color,facadeTexture,2,3));
const balconyMat=mat(0x5c6263),roofMat=mat(0x766b5c),glassMat=new THREE.MeshLambertMaterial({color:0x526b78,emissive:0x101a20});
const unitBox = new THREE.BoxGeometry(1,1,1);
for(let x=-100;x<=100;x+=14) for(let z=-100;z<=100;z+=14) {
  if(Math.abs(x%28)<7||Math.abs(z%28)<7) continue;
  const h=5+Math.random()*22,w=6+Math.random()*4,d=6+Math.random()*4;
  const b=new THREE.Mesh(unitBox,buildingMats[Math.floor(Math.random()*buildingMats.length)]);
  b.scale.set(w,h,d);b.position.set(x,h/2,z);scene.add(b);
  for(let yy=1.8;yy<h-1;yy+=3.2){
    for(let xx=-w/2+1.2;xx<w/2-.5;xx+=2.1){
      const win=new THREE.Mesh(new THREE.BoxGeometry(.95,1.25,.08),windowMat);
      win.position.set(x+xx,yy,z-d/2-.06);scene.add(win);
      const sill=new THREE.Mesh(new THREE.BoxGeometry(1.12,.12,.16),trimMat);
      sill.position.set(x+xx,yy-.68,z-d/2-.04);scene.add(sill);
    }
  }
  const roof=new THREE.Mesh(new THREE.BoxGeometry(w+.25,.22,d+.25),roofMat);
  roof.position.set(x,h+.1,z);scene.add(roof);
  for(let side of [-1,1]){
    for(let yy=2.1;yy<h-1;yy+=3.2){
      for(let xx=-w/2+1.3;xx<w/2-.5;xx+=2.4){
        const win=new THREE.Mesh(new THREE.BoxGeometry(1.05,1.35,.09),glassMat);
        win.position.set(x+xx,yy,z+side*(d/2+.055));scene.add(win);
        if(Math.random()>.55){
          const balcony=new THREE.Mesh(new THREE.BoxGeometry(1.35,.12,.55),balconyMat);
          balcony.position.set(x+xx,yy-.83,z+side*(d/2+.28));scene.add(balcony);
          const rail=new THREE.Mesh(new THREE.BoxGeometry(1.35,.42,.07),balconyMat);
          rail.position.set(x+xx,yy-.58,z+side*(d/2+.52));scene.add(rail);
        }
      }
    }
  }
  if(Math.random()>.42){
    const rooftop=new THREE.Mesh(new THREE.BoxGeometry(w*.42,1.1,d*.4),buildingMats[Math.floor(Math.random()*buildingMats.length)]);
    rooftop.position.set(x,h+.75,z);scene.add(rooftop);
  }
}
// Mobiliario urbano: postes, luminárias e faixas de pedestres.
const poleMat=mat(0x34383a),lampMat=new THREE.MeshBasicMaterial({color:0xffd99a});
for(let axis=-4;axis<=4;axis++){
  for(let p=-90;p<=90;p+=30){
    for(const side of [-1,1]){
      const x=axis*28+side*7,z=p;
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(.09,.13,5.2,6),poleMat);pole.position.set(x,2.6,z);scene.add(pole);
      const arm=new THREE.Mesh(new THREE.BoxGeometry(1.15,.09,.09),poleMat);arm.position.set(x+side*.5,5.05,z);scene.add(arm);
      const lamp=new THREE.Mesh(new THREE.BoxGeometry(.48,.16,.32),lampMat);lamp.position.set(x+side,4.98,z);scene.add(lamp);
    }
  }
}
for(let i=-3;i<=3;i++){
  for(const z of [-14,14]){
    for(let n=0;n<5;n++){
      const stripe=new THREE.Mesh(new THREE.BoxGeometry(1.15,.025,.48),mat(0xe6e0cf));
      stripe.position.set(i*1.55,.145,z+n*.72);scene.add(stripe);
    }
  }
}
const treeMat=mat(0x397447),trunkMat=mat(0x70523a);
for(let i=0;i<110;i++){const x=(Math.random()-.5)*210,z=(Math.random()-.5)*210;if(Math.abs(x%28)<8||Math.abs(z%28)<8)continue;const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.18,.25,2,5),trunkMat);trunk.position.set(x,1,z);scene.add(trunk);const crown=new THREE.Mesh(new THREE.SphereGeometry(1.5,6,5),treeMat);crown.position.set(x,3,z);scene.add(crown);}
const markets=[];
for(const [x,z] of [[18,18],[-38,32],[46,-40]]){const shop=new THREE.Mesh(new THREE.BoxGeometry(5,3.5,4),mat(0xe8e0ce));shop.position.set(x,1.75,z);scene.add(shop);const sign=new THREE.Mesh(new THREE.BoxGeometry(3.8,.65,.12),mat(0xe0b94f));sign.position.set(x,3,z-2.06);scene.add(sign);markets.push(new THREE.Vector3(x,0,z));}
const workPoint=new THREE.Vector3(-18,0,18);
const work=new THREE.Mesh(new THREE.BoxGeometry(6,3.2,5),mat(0x7e9baf));work.position.set(workPoint.x,1.6,workPoint.z);scene.add(work);
const workSign=new THREE.Mesh(new THREE.BoxGeometry(4,.6,.12),mat(0x3caa72));workSign.position.set(workPoint.x,2.8,workPoint.z-2.56);scene.add(workSign);
function makeCharacter(shirtColor=0x294e78){
  const g=new THREE.Group();
  const skin=mat(0xb9825d), shirt=mat(shirtColor), pants=mat(0x292f39), shoes=mat(0x17191d);
  const torso=new THREE.Mesh(new THREE.BoxGeometry(.72,.82,.38),shirt);torso.position.y=1.25;g.add(torso);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.25,9,7),skin);head.position.y=1.86;g.add(head);
  const neck=new THREE.Mesh(new THREE.CylinderGeometry(.11,.12,.18,7),skin);neck.position.y=1.72;g.add(neck);
  for(const side of [-1,1]){
    const arm=new THREE.Mesh(new THREE.BoxGeometry(.2,.72,.22),shirt);arm.position.set(side*.48,1.27,0);g.add(arm);(g.userData.arms??=[]).push(arm);
    const hand=new THREE.Mesh(new THREE.SphereGeometry(.11,6,5),skin);hand.position.set(side*.49,.88,0);g.add(hand);
    const leg=new THREE.Mesh(new THREE.BoxGeometry(.27,.72,.3),pants);leg.position.set(side*.19,.48,0);g.add(leg);(g.userData.legs??=[]).push(leg);
    const shoe=new THREE.Mesh(new THREE.BoxGeometry(.29,.13,.42),shoes);shoe.position.set(side*.19,.12,.06);g.add(shoe);
  }
  return g;
}
const player=makeCharacter(0x294e78);scene.add(player);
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
  }
  g.position.set(x,0,z);g.rotation.y=rotation;scene.add(g);cars.push(g);return g;
}
[[12,8,0xd2b34d,0],[-18,-12,0x3f7196,Math.PI/2],[42,22,0x9c4438,Math.PI],[-44,8,0xd6d2c8,Math.PI/2],[72,-38,0x4b7656,0],[ -72,52,0x393d46,Math.PI/2]].forEach(v=>makeCar(...v));

// Pedestres locais com rotas simples e baixo custo de renderização.
const pedestrians=[];
for(let i=0;i<12;i++){
  const npc=makeCharacter([0x8b4939,0x4d7254,0x8b7848,0x4a607c][i%4]);
  npc.position.set((Math.random()-.5)*150,0,(Math.random()-.5)*150);
  npc.userData.direction=Math.random()*Math.PI*2;
  npc.userData.walkTimer=2+Math.random()*6;
  scene.add(npc);pedestrians.push(npc);
}

// Minimapa local: ruas, pontos de serviço, carros e posição do jogador.
const mini=document.getElementById("minimap"),miniCtx=mini.getContext("2d");
let lastMini=0;
function drawMinimap(t){
  if(t-lastMini<120)return;lastMini=t;
  const ctx=miniCtx,w=mini.width,h=mini.height,cx=w/2,cy=h/2,scale=.62;
  ctx.clearRect(0,0,w,h);ctx.fillStyle="#344b3b";ctx.fillRect(0,0,w,h);
  const px=x=>cx+(x-player.position.x)*scale,py=z=>cy+(z-player.position.z)*scale;
  ctx.fillStyle="#62666a";
  for(let n=-4;n<=4;n++){ctx.fillRect(px(n*28)-2,0,4,h);ctx.fillRect(0,py(n*28)-2,w,4);}
  ctx.fillStyle="#e4c36a";for(const m of markets)ctx.fillRect(px(m.x)-3,py(m.z)-3,6,6);
  ctx.fillStyle="#5ac78a";ctx.fillRect(px(workPoint.x)-3,py(workPoint.z)-3,6,6);
  ctx.fillStyle="#d5e0e7";for(const car of cars){const x=px(car.position.x),y=py(car.position.z);if(x>0&&x<w&&y>0&&y<h)ctx.fillRect(x-2,y-2,4,4);}
  ctx.save();ctx.translate(cx,cy);ctx.rotate(-player.rotation.y);ctx.fillStyle="#ff5b48";ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5,6);ctx.lineTo(0,3);ctx.lineTo(-5,6);ctx.closePath();ctx.fill();ctx.restore();
  ctx.strokeStyle="#ffffff66";ctx.lineWidth=2;ctx.strokeRect(1,1,w-2,h-2);
}
const others=new Map();
let keys={},yaw=0,drag=false,last={x:0,y:0},lastSend=0,lastNeeds=0,currentVehicle=null;
let food=100,water=100,energy=100,money=500,gameMinutes=480,lastFrame=0;
try{const s=JSON.parse(localStorage.getItem("brasil-realidade-save")||"null");if(s){food=s.food??food;water=s.water??water;energy=s.energy??energy;money=s.money??money;player.position.set(s.x||0,0,s.z||0);}}catch{}
const $=id=>document.getElementById(id);
function save(){try{localStorage.setItem("brasil-realidade-save",JSON.stringify({food,water,energy,money,x:player.position.x,z:player.position.z}));}catch{}$("wallet").textContent="Saldo: R$ "+Math.floor(money).toLocaleString("pt-BR");}
function updateNeeds(){food=Math.max(0,food-.012);water=Math.max(0,water-.018);if(keys.shift&&(keys.w||keys.a||keys.s||keys.d))energy=Math.max(0,energy-.08);else energy=Math.min(100,energy+.035);$("food").textContent=Math.round(food);$("water").textContent=Math.round(water);$("energy").textContent=Math.round(energy);save();}
function interact(){const market=markets.some(m=>Math.hypot(player.position.x-m.x,player.position.z-m.z)<7);const atWork=Math.hypot(player.position.x-workPoint.x,player.position.z-workPoint.z)<8;if(market){if(money>=35){money-=35;food=Math.min(100,food+35);water=Math.min(100,water+45);$("hint").textContent="Compra feita: comida e água. -R$ 35.";}else $("hint").textContent="Saldo insuficiente.";}else if(atWork){if(food<10||water<10||energy<10)$("hint").textContent="Recupere suas necessidades antes de trabalhar.";else{money+=120;energy=Math.max(0,energy-18);food=Math.max(0,food-8);water=Math.max(0,water-12);$("hint").textContent="Turno de entregador concluído! +R$ 120.";} }else $("hint").textContent="Chegue perto do mercado ou do prédio azul e pressione E.";save();}
addEventListener("keydown",e=>{keys[e.key.toLowerCase()]=true;if(e.key.toLowerCase()==="e"&&!e.repeat)interact();if(e.key.toLowerCase()==="f"&&!e.repeat){if(currentVehicle){player.visible=true;player.position.set(currentVehicle.position.x+2,0,currentVehicle.position.z);currentVehicle=null;$("hint").textContent="Você saiu do veículo.";}else{const nearest=cars.map(car=>({car,d:car.position.distanceTo(player.position)})).sort((a,b)=>a.d-b.d)[0];if(nearest&&nearest.d<5){currentVehicle=nearest.car;player.visible=false;$("hint").textContent="Você entrou no carro. WASD para dirigir; F para sair.";}else $("hint").textContent="Chegue perto de um carro e pressione F.";}}});
$("vehicleBtn").addEventListener("click",()=>{if(currentVehicle){player.visible=true;player.position.set(currentVehicle.position.x+2,0,currentVehicle.position.z);currentVehicle=null;$("hint").textContent="Você saiu do veículo.";}else{const nearest=cars.map(car=>({car,d:car.position.distanceTo(player.position)})).sort((a,b)=>a.d-b.d)[0];if(nearest&&nearest.d<5){currentVehicle=nearest.car;player.visible=false;$("hint").textContent="Você entrou no carro. Use os controles para dirigir.";}else $("hint").textContent="Chegue perto de um carro para entrar.";}});
addEventListener("keyup",e=>keys[e.key.toLowerCase()]=false);
renderer.domElement.addEventListener("pointerdown",e=>{drag=true;last={x:e.clientX,y:e.clientY};renderer.domElement.setPointerCapture(e.pointerId);});
renderer.domElement.addEventListener("pointerup",()=>drag=false);
renderer.domElement.addEventListener("pointermove",e=>{if(drag){yaw-=(e.clientX-last.x)*.005;last={x:e.clientX,y:e.clientY};}});
document.querySelectorAll("#mobile button").forEach(b=>{const k=b.dataset.key;b.addEventListener("pointerdown",e=>{e.preventDefault();keys[k]=true;});["pointerup","pointerleave","pointercancel"].forEach(ev=>b.addEventListener(ev,()=>keys[k]=false));});
function makeOther(p){const g=makeCharacter(0x874a37);g.position.set(p.x,0,p.z);scene.add(g);others.set(p.id,g);}
socket.on("world:init",list=>list.forEach(p=>{if(p.id!==socket.id)makeOther(p);}));
socket.on("player:join",p=>makeOther(p));
socket.on("player:move",p=>{const g=others.get(p.id);if(g){g.position.set(p.x,0,p.z);g.rotation.y=p.rotation;}});
socket.on("player:leave",id=>{const g=others.get(id);if(g){scene.remove(g);others.delete(id);}});
socket.on("connect",()=>$("status").textContent="Online · "+socket.id.slice(0,5));
socket.on("disconnect",()=>$("status").textContent="Reconectando...");
const form=$("chatForm"),input=$("chatInput"),messages=$("messages");
form.addEventListener("submit",e=>{e.preventDefault();if(input.value.trim())socket.emit("chat:message",input.value.trim());input.value="";});
socket.on("chat:message",m=>{const d=document.createElement("div");d.textContent=m.name+": "+m.text;messages.append(d);while(messages.children.length>6)messages.firstChild.remove();});
save();
function iNpc(npc){return pedestrians.indexOf(npc)*.7;}
function animate(t){requestAnimationFrame(animate);const dt=Math.min((t-lastFrame)/1000,.1);lastFrame=t;gameMinutes=(gameMinutes+dt*2)%1440;const hour=Math.floor(gameMinutes/60),minute=Math.floor(gameMinutes%60);$("clock").textContent=String(hour).padStart(2,"0")+":"+String(minute).padStart(2,"0")+" · "+(hour<6?"Madrugada":hour<12?"Manhã":hour<18?"Tarde":"Noite");const light=Math.max(.16,Math.sin(gameMinutes/1440*Math.PI*2-Math.PI/2)*.5+.5);sun.intensity=.22+light*1.12;scene.background.setHSL(.56,.24,.18+light*.39);scene.fog.color.copy(scene.background);if(t-lastNeeds>1000){updateNeeds();lastNeeds=t;}const f=(keys.w||keys.arrowup?1:0)-(keys.s||keys.arrowdown?1:0),side=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0);const running=keys.shift&&energy>1&&food>0&&water>0,speed=running?.19:.12;let dx=(Math.sin(yaw)*f+Math.cos(yaw)*side)*speed,dz=(Math.cos(yaw)*f-Math.sin(yaw)*side)*speed;const moving=!!(dx||dz);if(currentVehicle){currentVehicle.rotation.y+=side*.035;const v=f*.34;currentVehicle.position.x+=Math.sin(currentVehicle.rotation.y)*v;currentVehicle.position.z+=Math.cos(currentVehicle.rotation.y)*v;player.position.copy(currentVehicle.position);player.rotation.y=currentVehicle.rotation.y;for(const wheel of currentVehicle.children.filter(o=>o.geometry?.type==="CylinderGeometry"))wheel.rotation.x+=v*.7;dx=0;dz=0;}else{player.position.x+=dx;player.position.z+=dz;if(moving)player.rotation.y=Math.atan2(dx,dz);}const gait=moving?Math.sin(t*.014)*(running?.62:.38):0;player.userData.legs?.forEach((limb,i)=>limb.rotation.x=gait*(i===0?1:-1));player.userData.arms?.forEach((limb,i)=>limb.rotation.x=-gait*(i===0?1:-1));for(const npc of pedestrians){npc.userData.walkTimer-=dt;if(npc.userData.walkTimer<=0){npc.userData.direction+=(Math.random()-.5)*2;npc.userData.walkTimer=2+Math.random()*6;}const a=npc.userData.direction;npc.position.x+=Math.sin(a)*dt*.7;npc.position.z+=Math.cos(a)*dt*.7;npc.rotation.y=a;const step=Math.sin(t*.006+iNpc(npc))*0.25;npc.userData.legs?.forEach((leg,i)=>leg.rotation.x=step*(i? -1:1));}
const focus=currentVehicle?currentVehicle:player;const target=new THREE.Vector3(focus.position.x-Math.sin(yaw)*8,5.0,focus.position.z-Math.cos(yaw)*8);camera.position.lerp(target,.12);camera.lookAt(focus.position.x,1.2,focus.position.z);if(t-lastSend>80){socket.emit("player:move",{x:player.position.x,z:player.position.z,rotation:player.rotation.y});lastSend=t;}drawMinimap(t);renderer.render(scene,camera);}
animate(0);
addEventListener("resize",()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,1.15));renderer.setSize(innerWidth,innerHeight);});