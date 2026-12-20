import * as T from 'three';
const V=(x,y,z)=>new T.Vector3(x,y,z);
const {clamp,lerp}=T.MathUtils;
const element=id=>document.getElementById(id);

const axleFront=1.104,axleRear=1.104,trackHalf=.8145,wheelRadius=.3148;
const physicsStep=1/90, gravity=9.81;
const wheelContacts=[
  [axleFront,-trackHalf],[axleFront,trackHalf],[-axleRear,-trackHalf],[-axleRear,trackHalf]
];

function settleSuspension(state, height, pitch, roll, dt) {
  const groundRate=clamp((height-state.ground)/dt,-18,18);
  state.ground=height;
  state.groundRate=lerp(state.groundRate,groundRate,1-Math.exp(-dt*12));
  let impact=0;
  if(state.airborne){
    state.velocity-=gravity*dt;
    state.y+=state.velocity*dt;
    if(state.y<=height){
      impact=Math.max(0,groundRate-state.velocity);
      state.y=height;
      state.velocity=Math.max(groundRate-impact*.28,-5);
      state.airborne=false;
    }
  }else{
    const spring=(height-state.y)*115+(state.groundRate-state.velocity)*17;
    state.velocity+=clamp(spring,-gravity,45)*dt;
    state.y+=state.velocity*dt;
    if(state.y<height-.20){
      state.y=height-.20;
      state.velocity=Math.max(state.velocity,Math.min(groundRate,14));
    }
    if(state.y-height>.38&&state.velocity>groundRate+.5)state.airborne=true;
  }
  const damping=1-Math.exp(-dt*(state.airborne?1.7:8.5));
  state.pitch=lerp(state.pitch,state.airborne?-.14:pitch,damping);
  state.roll=lerp(state.roll,state.airborne?0:roll,damping);
  return impact;
}

function rallyCar(){
  const axleFront=1.11,axleRear=1.11,trackHalf=.839,wheelRadius=.337;
  const car=new T.Group(),shell=new T.Group(),wheels=[];
  car.add(shell);
  const paint=color=>new T.MeshStandardMaterial({color,roughness:.58,flatShading:true,side:T.DoubleSide});
  const white=paint('#faf6e9'),gold=paint('#ffbc0a'),red=paint('#e32c16'),black=paint('#11161a');
  const trim=paint('#292e32'),silver=paint('#c5c6bf'),glass=paint('#193342'),orange=paint('#ff720c');
  const brake=paint('#bc140d');brake.emissive.set('#ff1803');
  const cube=new T.BoxGeometry();
  function part(parent,geo,mat,x,y,z){
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;
  }
  function block(mat,x,y,z,w,h,d,parent=shell){
    const m=part(parent,cube,mat,x,y,z);m.scale.set(w,h,d);return m;
  }
  function panel(mat,...points){
    const g=new T.BufferGeometry().setFromPoints(points.map(p=>V(...p)));
    g.setIndex(points.length===3?[0,1,2]:[0,1,2,0,2,3]);g.computeVertexNormals();
    part(shell,g,mat,0,0,0);
  }
  function decal(text,x,y,z,w,h,color,bg,angle=0){
    const c=document.createElement('canvas');c.width=512;c.height=128;
    const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,512,128);
    ctx.font='italic 900 106px Arial';ctx.textAlign='center';ctx.fillStyle=color;ctx.fillText(text,256,102,480);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    part(shell,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z).rotation.y=angle;
  }
  // Faceted short-wheelbase coupe with a separate flared arch around each wheel.
  block(black,0,.33,.02,1.52,.23,3.98);
  block(white,0,.654,0,1.692,.547,4.03);
  block(gold,0,.441,0,1.706,.205,4.04);
  block(black,0,.575,0,1.711,.066,4.045);
  block(white,0,1.391,.158,1.414,.065,1.342);
  panel(glass,[-.818,.93,-.963],[.818,.93,-.963],[.687,1.372,-.514],[-.687,1.372,-.514]);
  panel(glass,[-.693,1.37,.82],[.693,1.37,.82],[.79,.925,1.626],[-.79,.925,1.626]);
  block(black,0,.943,1.78,1.6,.044,.38);
  block(gold,0,.366,-2.083,1.946,.349,.203);
  block(black,0,.208,-2.136,1.985,.067,.36);
  block(trim,0,.73,-2.031,1.701,.262,.064);
  block(black,0,.373,-2.192,.95,.23,.015);
  block(black,0,.697,2.035,1.693,.319,.082);
  block(gold,0,.428,2.07,1.867,.203,.203);
  block(black,0,.272,2.059,1.64,.104,.178);
  block(white,0,.903,2.042,1.83,.099,.11);
  decal('quattro',0,.721,2.08,.738,.171,'#fff8df','#11161a');
  decal('IN · Q  86',0,.434,2.176,.462,.119,'#151921','#fff8dd');
  // Twin-plane wing, radiator outlets and ventilated rear valance.
  block(white,0,1.172,1.963,1.952,.064,.428).rotation.x=.12;
  block(black,0,1.23,2.155,1.952,.051,.056);
  block(gold,0,1.28,2.115,1.925,.058,.245).rotation.x=.19;
  block(black,0,.961,1.71,1.424,.063,.436);
  for(let j=0;j<6;j++)block(trim,0,.999,1.53+.065*j,1.404,.031,.034).rotation.x=.37;
  for(let j=0;j<4;j++)part(shell,new T.TorusGeometry(.053,.009,5,16),silver,(j-1.5)*.084,.737,-2.072);
  for(const s of [-1,1]){
    const face=(m,...pts)=>panel(m,...pts.map(([x,y,z])=>[s*x,y,z]));
    face(glass,[.825,.926,-.867],[.7,1.358,-.452],[.7,1.358,.732],[.823,.926,1.257]);
    face(white,[.839,.921,-.995],[.709,1.404,-.516],[.709,1.387,-.428],[.839,.921,-.86]);
    face(white,[.7,1.389,.707],[.7,1.389,.837],[.841,.916,1.703],[.841,.916,1.215]);
    face(black,[.838,.923,.388],[.71,1.37,.297],[.71,1.37,.372],[.838,.923,.469]);
    block(black,s*.876,.996,-.636,.204,.095,.105);
    block(black,s*.853,.85,.247,.026,.037,.151);
    block(black,s*.868,.271,0,.175,.094,1.536);
    block(gold,s*.874,.337,0,.136,.096,1.492);
    decal('2',s*.858,.744,-.085,.373,.31,'#141516','#ffffff',s*Math.PI/2);
    decal('Audi Sport',s*.856,.453,-.04,.89,.124,'#211f1c','#ffbe09',s*Math.PI/2);
    for(const [j,m] of [black,red,gold].entries()){
      const z=.14+j*.113;
      face(m,[.851,.612,z],[.851,.925,z+.18],[.851,.925,z+.285],[.851,.612,z+.105]);
      block(m,s*(.337+j*.108),.933,-1.482,.105,.014,.994);
    }
    block(black,s*.383,1.08,1.971,.054,.293,.255).rotation.x=-.24;
    face(white,[.954,.816,1.723],[.954,1.302,1.895],[.954,1.351,2.244],[.954,.816,2.102]);
    block(trim,s*.954,.96,1.401,.048,.083,.392);
    block(black,s*.613,.427,2.18,.428,.121,.014);
    block(brake,s*.613,.739,2.082,.363,.16,.03);
    block(orange,s*.762,.739,2.104,.087,.16,.019);
    block(white,s*.536,.65,-2.077,.114,.122,.056);
    block(white,s*.681,.73,-2.077,.186,.17,.056);
    block(orange,s*.814,.73,-2.072,.061,.17,.053);
    block(black,s*.697,.385,-2.19,.239,.123,.012);
    block(black,s*.845,.238,1.529,.278,.268,.038);
    for(const z of [-axleFront,axleRear]){
      const shape=[[-.59,.316],[-.586,.707],[-.43,.908],[.418,.908],[.555,.72],[.579,.303]];
      for(let j=1;j<shape.length;j++){
        const [u,h]=shape[j-1],[v,k]=shape[j];
        face(white,[.84,h,z+u],[.84,k,z+v],[.982,k-.055,z+v],[.982,h-.055,z+u]);
        const inner=([d,y])=>[.982,.338+(y-.32)*.74,z+d*.753];
        face(j===1||j===5?gold:white,[.982,h-.055,z+u],[.982,k-.055,z+v],inner(shape[j]),inner(shape[j-1]));
      }
      const pivot=new T.Group(),spin=new T.Group();
      pivot.position.set(s*trackHalf,wheelRadius,z);car.add(pivot);pivot.add(spin);wheels.push({pivot,spin,front:z<0});
      const wheel=(r,w,m,x)=>part(spin,new T.CylinderGeometry(r,r,w,16),m,x,0,0).rotation.z=Math.PI/2;
      wheel(wheelRadius,.293,black,0);wheel(.226,.302,white,0);wheel(.173,.316,trim,0);
      for(let j=0;j<6;j++)block(white,s*.163,0,0,.02,.37,.036,spin).rotation.x=j*Math.PI/6;
      wheel(.083,.358,white,0);wheel(.04,.377,silver,0);
    }
    for(let i=0;i<5;i++)block(black,s*.988,.744,1.314+.043*i,.019,.136,.023).rotation.x=.19;
  }
  part(shell,new T.CylinderGeometry(.076,.076,.24,10),silver,-.52,.237,2.12).rotation.x=Math.PI/2;
  part(shell,new T.CircleGeometry(.058,10),black,-.52,.237,2.242);
  // Radiator grille, wing brackets, heat shield, roof aerial and quarter-window trim.
  for(const side of [-1,1]){
    for(let i=0;i<6;i++)block(trim,side*(.455+.061*i),.43,2.191,.019,.119,.019);
    for(let i=0;i<4;i++)block(trim,side*(.474+.07*i),.739,2.10,.009,.155,.01);
    block(silver,side*.525,.691,2.106,.108,.043,.012);
    block(black,side*.934,1.139,2.028,.034,.324,.049).rotation.x=-.44;
    block(black,side*.7,1.382,.14,.018,.02,1.266);
    block(gold,side*.817,.976,1.374,.173,.109,.382).rotation.x=.17;
    block(trim,side*.817,1.016,1.572,.126,.069,.021);
    for(let j=0;j<5;j++)block(black,side*.647,.939,-1.15-.124*j,.161,.014,.078);
    for(let j=0;j<4;j++)block(black,side*(.48+j*.065),.338,-2.208,.028,.17,.052);
    decal('Audi Sport',side*.961,1.092,2.032,.294,.083,'#191a1d','#fffaf0',side*Math.PI/2);
    for(let j=0;j<4;j++)part(shell,new T.TorusGeometry(.026,.004,5,14),black,side*.62+(j-1.5)*.043,.911,2.103);
  }
  block(black,0,1.439,.466,.065,.037,.083);
  part(shell,new T.CylinderGeometry(.003,.009,.411,7),black,0,1.614,.561).rotation.x=.43;
  block(trim,0,1.012,1.511,.686,.019,.019).rotation.z=.064;
  block(black,.289,1.018,1.483,.039,.037,.095);
  for(let i=0;i<8;i++)block(trim,-.31+i*.09,.361,2.183,.02,.135,.041);
  const cockpit=buildCockpit(car,block,part,trim,black,silver,white,gold);
  const shadow=part(car,new T.CircleGeometry(1,24),new T.MeshBasicMaterial({color:0x101615,transparent:true,opacity:.46,depthWrite:false}),0,.051,0);
  shadow.rotation.x=-Math.PI/2;shadow.scale.set(1.09,2.19,1);
  return {car,shell,wheels,brake,cockpit,shadow};
}
export function createDriver({guardrails,audio,camera,pavement,scene,roads,plots,lodge,trees,barriers,population,groundHeight,nearestRoad,waterHeight,outside,eye,look,select,renderer,loader}){
  const fallback=rallyCar(),car=fallback.car,cockpit=fallback.cockpit,oldShell=fallback.shell,oldWheels=fallback.wheels,oldBrake=fallback.brake;
  const shadow=fallback.shadow;
  let shell=oldShell,wheels=oldWheels,brake=oldBrake,s1Root=null,usingS1=false;
  scene.add(car,shadow);car.visible=shadow.visible=false;
  const obstacles=new Map(),key=(x,z)=>Math.floor(x/12)+','+Math.floor(z/12);
  for(const {x,z,r} of barriers){
    const id=key(x,z);
    if(!obstacles.has(id))obstacles.set(id,[]);
    obstacles.get(id).push({x,z,r});
  }
  for(const mat of trees){
    const x=mat.elements[12],z=mat.elements[14],id=key(x,z);
    if(!obstacles.has(id))obstacles.set(id,[]);
    obstacles.get(id).push({x,z,r:.28});
  }
  const railGrid=new Map();
  for(const segment of guardrails){
    const id=key(segment.a.x,segment.a.z);
    if(!railGrid.has(id))railGrid.set(id,[]);
    railGrid.get(id).push(segment);
  }
  // Resolve contact along the road edge, preserving the tangential velocity.
  function slideAlongRail(x,z,dx,dz){
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const group=railGrid.get(key(x+i*12,z+j*12));
      if(!group)continue;
      for(const {a,b} of group){
        const vx=b.x-a.x,vz=b.z-a.z;
        for(const tip of [-1.12,0,1.12]){
          const px=x+dx-Math.sin(yaw)*tip-a.x,pz=z+dz-Math.cos(yaw)*tip-a.z;
          const t=clamp((px*vx+pz*vz)/(vx*vx+vz*vz),0,1);
          const railY=lerp(a.y,b.y,t);
          if(suspension.y>railY+1.05||suspension.y<railY-1.6)continue;
          const nx=px-vx*t,nz=pz-vz*t,d=Math.hypot(nx,nz);
          if(d>=1.02||d<.001)continue;
          dx+=nx*(1.021-d)/d;dz+=nz*(1.021-d)/d;
          const sin=Math.sin(yaw),cos=Math.cos(yaw);
          const along=(-sin*nx-cos*nz)/d,across=(cos*nx-sin*nz)/d;
          const into=speed*along+slip*across;
          if(into<0){
            audio.hit(-into);
            speed-=1.04*into*along;slip-=1.04*into*across;
            yawRate=lerp(yawRate,clamp(-tip*across*.85,-1,1),.3);
          }
        }
      }
    }
    return [dx,dz];
  }
  const buildings=plots.concat({...lodge,width:16});
  function blocked(x,z){
    if(outside(x,z))return true;
    if(buildings.some(b=>Math.abs(x-b.x)<15&&Math.hypot(x-b.x,z-b.z)<b.width*.48+1))return true;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const group=obstacles.get(key(x+i*12,z+j*12));
      if(group&&group.some(b=>(b.x-x)**2+(b.z-z)**2<(b.r+.89)**2))return true;
    }
    return false;
  }
  function occupiedByActor(x,z,y){
    return population.some(other=>Math.abs(other.y-y)<1.55 && (other.x-x)**2+(other.z-z)**2<(other.r+.76)**2);
  }
  let destination=null;
  let active=false, x,z,yaw,camYaw,camHeight,camRange,speed=0,slip=0,steer=0,acc=0,travel=0,distance=0,positioned=false;
  const suspension={y:0,velocity:0,ground:0,groundRate:0,pitch:0,roll:0,airborne:false};
  const previous={x:0,z:0,yaw:0,y:0,pitch:0,roll:0,travel:0};
  const contacts=new Float32Array(4);
  let grade=0, surfaceGrip=1;
  const held=new Set(),down=code=>Number(held.has(code));
  function sample(x,z){
    const road=nearestRoad(x,z,12);
    const ground=groundHeight(x,z);
    if(road){
      const shoulder=road.distance-road.width*.5;
      const influence=1-T.MathUtils.smoothstep(shoulder,-.65,road.dirt?2.3:3.1);
      if(influence>0){
        const roadHeight=pavement(x,z,road.y+(road.bridge?.09:.015));
        const roadGrip=road.bridge ? 1 : road.surfaceGrip?.(x,z,road.y) ?? (road.dirt ? .69 : 1);
        const y=road.bridge&&shoulder>0 ? ground : lerp(ground,roadHeight,influence);
        const surface=shoulder<=0 ? (road.bridge?'Brücke':road.dirt?'Schotter':'Asphalt') : influence>.34?'Schotter':'Wiese';
        return {y,surface,grip:lerp(.42,roadGrip,influence),bridge:road.bridge&&shoulder<=0};
      }
    }
    return {y:ground,surface:'Wiese',grip:.42};
  }
  function measureGround(){
    const sin=Math.sin(yaw),cos=Math.cos(yaw);
    let grip=0;
    for(let i=0;i<4;i++){
      const [f,r]=wheelContacts[i];
      const contact=sample(x-sin*f+cos*r,z-cos*f-sin*r);
      contacts[i]=contact.y;
      grip+=contact.grip;
    }
    const front=(contacts[0]+contacts[1])*.5,rear=(contacts[2]+contacts[3])*.5;
    const cross=(contacts[1]+contacts[3]-contacts[0]-contacts[2])*.5;
    return {height:(front+rear)*.5,slope:(front-rear)/(axleFront+axleRear),
      roll:clamp(Math.atan2(cross,2*trackHalf),-.32,.32),grip:grip*.25};
  }
  function rememberPose(){
    previous.x=x;previous.z=z;previous.yaw=yaw;previous.travel=travel;
    previous.y=suspension.y;previous.pitch=suspension.pitch;previous.roll=suspension.roll;
  }
  const tach={rpm:1020,gear:1,boost:0};
  let fp=false,steeringInput=0,yawRate=0,skid=0,load=0,drift=0;
  const fx=tireEffects(scene,sample);
  function applyMode(){
    cockpit.cab.visible=fp;
    if(usingS1){
      oldShell.visible=false;oldWheels.forEach(w=>w.pivot.visible=false);
      s1Root.visible=!fp;
    }else{
      shell.visible=!fp;wheels.forEach(w=>w.pivot.visible=!fp);
    }
  }
  function mode(value){
    fp=value;applyMode();
    document.body.classList.toggle('firstPerson',fp);
    element('viewMode').textContent=fp?'Außenansicht · C':'Cockpit · C';
    camera.near=fp?.045:.55;camera.fov=fp?76:54;
    camera.updateProjectionMatrix();
  }
  function carEnvironment(){
    const c=document.createElement('canvas');c.width=512;c.height=256;
    const g=c.getContext('2d'),grad=g.createLinearGradient(0,0,0,256);
    grad.addColorStop(0,'#5f98d0');grad.addColorStop(.4,'#c7ddec');grad.addColorStop(.49,'#f6f0df');
    grad.addColorStop(.51,'#77855f');grad.addColorStop(1,'#333d2e');
    g.fillStyle=grad;g.fillRect(0,0,512,256);
    g.fillStyle='rgba(255,249,232,.92)';g.fillRect(0,54,512,30);
    g.fillStyle='rgba(235,244,255,.55)';g.fillRect(80,84,190,18);
    const tex=new T.CanvasTexture(c);tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.SRGBColorSpace;
    const pmrem=new T.PMREMGenerator(renderer),target=pmrem.fromEquirectangular(tex);
    pmrem.dispose();tex.dispose();return target.texture;
  }
  function useS1(gltf){
    const root=gltf.scene,byName=name=>root.getObjectByName(name);
    const body=byName('S1_Body');
    if(!body)throw new Error('S1_Body fehlt');
    const seen=new Set();
    let env=null;
    if(renderer){try{env=carEnvironment();}catch(error){console.warn('Auto-Reflexionen nicht verfügbar',error);}}
    root.traverse(object=>{
      if(!object.isMesh)return;
      const mat=object.material;
      if(!mat||seen.has(mat))return;seen.add(mat);
      if(env){mat.envMap=env;mat.envMapIntensity=/Glass|Mirror|Chrome|Rim|Exhaust/.test(mat.name)?1:/Tire|Interior|Undercarriage|Black|Stitched|Wood/.test(mat.name)?.35:.82;}
      if(mat.name==='S1_Glass'||mat.name==='S1_LightsGlass')mat.depthWrite=false;
      if(mat.name==='S1_TailLights'){mat.emissive.setRGB(1,.12,.05);mat.emissiveIntensity=.13;}
      if(mat.name==='S1_DigitalGauge')mat.emissiveIntensity=1.6;
      mat.needsUpdate=true;
    });
    const s1Wheels=[];
    for(const [i,corner] of ['FL','FR','RL','RR'].entries()){
      const pivot=byName('S1_Steer_'+corner),spinner=byName('S1_Spin_'+corner);
      if(!pivot||!spinner)throw new Error('Rad fehlt: '+corner);
      const spin=new T.Group();pivot.add(spin);spin.add(spinner);
      s1Wheels.push({pivot,spin,front:i<2});
    }
    const tail=[...seen].find(mat=>mat.name==='S1_TailLights')||oldBrake;
    car.add(root);
    usingS1=true;s1Root=root;shell=body;wheels=s1Wheels;brake=tail;applyMode();
  }
  if(loader){
    const url=globalThis.alpenAssets?.['audi-quattro-s1.glb']??'./assets/audi-quattro-s1.glb';
    loader.load(url,gltf=>{try{useS1(gltf);}catch(error){console.warn('S1-Modell unbrauchbar, Ersatzauto bleibt',error);}},undefined,error=>console.warn('S1-Modell nicht geladen, Ersatzauto bleibt',error));
  }
  function stop(){
    audio.stop();mode(false);fx.reset();steeringInput=yawRate=skid=drift=0;
    held.clear();speed=slip=steer=0;active=false;car.visible=shadow.visible=false;
    document.body.classList.remove('driving');
  }
  function spawn(road,index){
    const p=road.points[index],a=road.points[Math.max(index-1,0)],b=road.points[Math.min(index+1,road.points.length-1)];
    x=p.x;z=p.z;yaw=camYaw=Math.atan2(a.x-b.x,a.z-b.z);
    const support=measureGround();
    grade=support.slope;surfaceGrip=support.grip;
    Object.assign(suspension,{y:support.height,ground:support.height,velocity:0,groundRate:0,
      pitch:clamp(Math.atan(grade),-.48,.48),roll:support.roll,airborne:false});
    camHeight=suspension.y;camRange=7.6;
    for(const w of wheels){w.suspension=0;w.lastTravel=travel;}
    tach.rpm=1020;tach.gear=1;tach.boost=0;
    fx.reset();steeringInput=yawRate=skid=load=drift=0;speed=slip=steer=acc=0;positioned=true;
    rememberPose();
  }
  function jump(tx,tz){
    let best=Infinity,route,index;
    for(const road of roads)road.points.forEach((p,i)=>{
      const d=(p.x-tx)**2+(p.z-tz)**2+(occupiedByActor(p.x,p.z,p.y)?2500:0);
      if(d<best){best=d;route=road;index=i;}
    });
    spawn(route,index);draw(1);
  }
  function start(){
    audio.start();
    if(destination){jump(destination.x,destination.z);destination=null;}
    else if(!positioned)jump(122,385);
    active=true;car.visible=shadow.visible=true;document.body.classList.add('driving');
    document.activeElement?.blur();draw(1);
  }
  function step(dt){
    rememberPose();
    const throttle=down('KeyW')-down('KeyS'),hand=down('Space');
    const turn=down('KeyA')-down('KeyD');
    const v=Math.abs(speed);
    const grounded=!suspension.airborne;
    const braking=throttle*speed<-.3;
    const gas=braking?0:Math.abs(throttle);
    const handbrake = Number(grounded)*hand * clamp((speed - 2) / 5, 0, 1);
    drift = lerp(drift, handbrake, 1 - Math.exp(-dt * (hand ? 17 : 8)));
    const countersteering = turn * steeringInput < 0;
    steeringInput = lerp(steeringInput, turn, 1 - Math.exp(-dt * (countersteering ? 22 : 14)));
    const command = steeringInput * (.8 + .2 * Math.abs(steeringInput));

    // The handbrake loosens the rear while the front wheels retain steering authority.
    const demand = braking ? 14.5 : throttle < 0 ? 6.2 : Math.min(12.2, 294 / Math.max(1, v));
    const traction = (.63 + .37 * surfaceGrip) * (1 - .18 * drift);
    const drag = grounded ? .32 + (1 - surfaceGrip) * .95 + (.0019 + (1 - surfaceGrip) * .012) * v * v
      + hand * (1.7 + 1.15 * (1 - gas)) + Math.abs(slip) * .04 : .12+.0014*v*v;
    const slideAngle = Math.atan2(slip, Math.max(v, 1));
    const oldSpeed=speed;
    if(grounded)speed += (throttle * demand * traction - gravity * clamp(grade, -.7, .7)) * dt;
    speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-drag*dt);
    if((!throttle||hand)&&Math.abs(speed)<.15)speed=0;
    speed=clamp(speed,-11,61);
    load=lerp(load,(speed-oldSpeed)/dt,1-Math.exp(-dt*6));

    const direction = Math.sign(speed);
    const moving = clamp(Math.abs(speed) / 5, 0, 1);
    const gripTurn = Math.min(1.42, (11 + surfaceGrip * 6) / Math.max(v, 8));
    const driftTurn = Math.min(1.46, 22 / Math.max(v, 12));
    // Releasing the handbrake blends back to grip and aligns the nose with the car's path.
    const alignment = lerp(2.8, .26, drift) * (1 - .64 * Math.abs(command));
    const yawTarget = direction * moving * (command * lerp(gripTurn, driftTurn, drift) - slideAngle * alignment);
    yawRate = lerp(yawRate, grounded?yawTarget:0, 1 - Math.exp(-dt * (grounded?11 + 5 * drift:3.1)));
    const yawDelta=yawRate*dt;
    yaw += yawDelta;
    const sideGrip = lerp(3.9 + 3.2 * surfaceGrip, .85, drift);
    const angle = grounded ? clamp((slideAngle + direction * yawDelta) * Math.exp(-dt * sideGrip),-.62,.62) : slideAngle;
    if(grounded)slip = Math.abs(speed) * moving * Math.tan(angle);
    else {
      // Rotate the velocity basis with the chassis so momentum stays in world space.
      const forward=speed*Math.cos(yawDelta)-slip*Math.sin(yawDelta);
      slip=speed*Math.sin(yawDelta)+slip*Math.cos(yawDelta);
      speed=forward;
    }
    const wheelLock = lerp(.55, .23, clamp(v / 29, 0, 1));
    steer = command * wheelLock - angle * .28 * drift;
    skid = grounded ? clamp(Math.max(drift * moving * .8, braking ? .62 : 0, Math.abs(angle) * 2.2), 0, 1) : 0;
    const forwardX=-Math.sin(yaw),forwardZ=-Math.cos(yaw);
    let dx=(forwardX*speed-forwardZ*slip)*dt;
    let dz=(forwardZ*speed+forwardX*slip)*dt;
    [dx,dz]=slideAlongRail(x,z,dx,dz);
    const next=sample(x+dx,z+dz);
    const end=Math.sign(speed)*1.02;
    const tipX=x+dx+forwardX*end,tipZ=z+dz+forwardZ*end;
    const impact=blocked(x+dx,z+dz)||blocked(tipX,tipZ)
      ||occupiedByActor(x+dx,z+dz,suspension.y)||occupiedByActor(tipX,tipZ,suspension.y);
    const water=waterHeight(x+dx,z+dz);
    const ford=!next.bridge&&next.y<water+.45&&(grounded||suspension.y<water+.35);
    const ledge=next.y>suspension.y+1.05+Math.hypot(dx,dz)*.9;
    if(ford||impact||ledge){
      audio.hit(Math.hypot(speed,slip));speed*=-.22;slip=yawRate=0;
    }else{x+=dx;z+=dz;travel+=speed*dt;distance+=Math.abs(speed)*dt;}
    const support=measureGround();
    surfaceGrip=lerp(surfaceGrip,support.grip,1-Math.exp(-dt*11));
    grade=lerp(grade,support.slope,1-Math.exp(-dt*7));
    const landing=settleSuspension(suspension,support.height,clamp(Math.atan(support.slope),-.48,.48),support.roll,dt);
    if(landing>2.7)audio.hit(landing);
    // Shared tachometer, gear and boost state for the dial and the sound layers.
    const kmh=Math.abs(speed)*3.6,limits=[0,55,91,129,169,224];
    while(tach.gear<5&&kmh>limits[tach.gear])tach.gear++;
    while(tach.gear>1&&kmh<limits[tach.gear-1]*.77)tach.gear--;
    const goal=clamp(1020+kmh/limits[tach.gear]*6650+gas*375+skid*380,1000,8260);
    tach.rpm=lerp(tach.rpm,goal,1-Math.exp(-dt*12));
    tach.boost=lerp(tach.boost,gas*clamp((tach.rpm-1900)/2900,0,1),1-Math.exp(-dt*(gas?4:8)));
    brake.emissiveIntensity=braking||hand?2.8:.13;
  }
  function draw(dt,alpha=1){
    const renderX=lerp(previous.x,x,alpha),renderZ=lerp(previous.z,z,alpha);
    const heading=lerp(previous.yaw,yaw,alpha);
    const bodyY=lerp(previous.y,suspension.y,alpha);
    const pitch=lerp(previous.pitch,suspension.pitch,alpha),roll=lerp(previous.roll,suspension.roll,alpha);
    const s=sample(renderX,renderZ),sin=Math.sin(heading),cos=Math.cos(heading);
    car.position.set(renderX,bodyY+.025,renderZ);
    car.rotation.set(pitch,heading,roll,'YXZ');
    shadow.position.set(renderX,s.y+.045,renderZ);
    shadow.rotation.set(-Math.PI/2,heading,0,'YXZ');
    shadow.material.opacity=.39/(1+Math.max(0,bodyY-s.y)*1.5);
    shell.rotation.z=-clamp(yawRate*speed*.004,-.08,.08);
    shell.rotation.x=clamp(load*.003,-.045,.04);
    if(active)audio.drive(speed,down("KeyW")-down("KeyS"),skid,s.surface,fp,tach);
    fx.update(dt,renderX,renderZ,heading,speed,skid,!suspension.airborne);
    const renderTravel=lerp(previous.travel,travel,alpha);
    for(const w of wheels){
      w.pivot.rotation.y=w.front?steer:0;
      if(w.front||!down("Space")||suspension.airborne)w.spin.rotation.x-=(renderTravel-(w.lastTravel??renderTravel))/wheelRadius;
      w.lastTravel=renderTravel;
      const a=w.pivot.position;
      w.restHeight??=a.y;
      const tireGround=sample(renderX+sin*a.z+cos*a.x,renderZ+cos*a.z-sin*a.x).y;
      const offset=tireGround-bodyY+a.z*Math.sin(pitch)-a.x*Math.sin(roll);
      const target=suspension.airborne ? -.15 : clamp(offset,-.15,.22);
      w.suspension=lerp(w.suspension??0,target,1-Math.exp(-dt*20));
      a.y=w.restHeight+w.suspension;
    }
    const follow=heading-Math.atan2(slip,Math.abs(speed)+3)*.51;
    camYaw+=Math.atan2(Math.sin(follow-camYaw),Math.cos(follow-camYaw))*(1-Math.exp(-dt*7));
    const fov=(fp?76:54)+clamp(Math.abs(speed)*.17,0,8);
    if(Math.abs(camera.fov-fov)>.04){camera.fov=lerp(camera.fov,fov,1-Math.exp(-dt*5));camera.updateProjectionMatrix();}
    const range=7.6+Math.abs(speed)*.062;
    const backX=Math.sin(camYaw),backZ=Math.cos(camYaw);
    let freeRange=range;
    for(let k=3;k<range;k+=.85){
      const a=renderX+backX*k,b=renderZ+backZ*k;
      if(blocked(a,b)&&!nearestRoad(a,b,3)){
        freeRange=Math.max(3,k-1);
        break;
      }
    }
    camRange=Math.min(freeRange,lerp(camRange,freeRange,1-Math.exp(-dt*6)));
    camHeight=lerp(camHeight,bodyY,1-Math.exp(-dt*7));
    eye.set(renderX+backX*camRange,camHeight+3.35-speed*.009-Math.sin(pitch)*1.45,renderZ+backZ*camRange);
    eye.y=Math.max(eye.y,groundHeight(eye.x,eye.z)+1.4);
    look.set(renderX-sin*4,camHeight+1.09+Math.sin(pitch)*1.8,renderZ-cos*4);
    if(fp){
      cockpit.update(speed,steer,tach,distance);
      eye.set(-.32,1.405,.236).applyQuaternion(car.quaternion).add(car.position);
      look.set(0,-.13+load*.001,-1).applyQuaternion(car.quaternion).add(eye);
    }
    element('speed').textContent=Math.round(Math.abs(speed)*3.6);
    element('surface').textContent=(speed<-.2?'R · ':'')+s.surface;
    element('speed').dataset.position=[x,z].map(n=>n.toFixed(1)).join(',');
  }
  const codes={ArrowUp:'KeyW',ArrowLeft:'KeyA',ArrowDown:'KeyS',ArrowRight:'KeyD'};
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.target.matches?.("input[type=range]"))return;
    if(!active&&e.code==='KeyW')start();
    if(!active)return;
    const code=codes[e.code]||e.code;
    if(['KeyW','KeyS','KeyA','KeyD','Space'].includes(code)){held.add(code);e.preventDefault();}
    if(code==='KeyC'&&!e.repeat)mode(!fp);
    if(code==='KeyR'&&!e.repeat)jump(x,z);
    if(code==='Escape')element('leave').click();
  });
  window.addEventListener('keyup',e=>held.delete(codes[e.code]||e.code));
  window.addEventListener('blur',()=>{held.clear();speed=slip=yawRate=steeringInput=drift=0;});
  element('viewMode').onclick=()=>{mode(!fp);element('viewMode').blur();};
  element('drive').onclick=start;
  element('leave').onclick=()=>{select('tal');destination=null;};
  element('recover').onclick=()=>jump(x,z);
  for(const b of document.querySelectorAll('[data-key]')){
    b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);held.add(b.dataset.key);};
    b.onlostpointercapture=()=>held.delete(b.dataset.key);
  }
  return {get active(){return active;},get yaw(){return yaw;},get x(){return x;},get y(){return suspension.y;},get z(){return z;},stop,jump,setDestination(p){destination=p;},
    update(dt){
      acc+=dt;
      while(acc>=physicsStep){step(physicsStep);acc-=physicsStep;}
      draw(dt,acc/physicsStep);
    }};
}

function buildCockpit(car,block,part,trim,rubber,chrome,red,ivory){
  const cab=new T.Group();car.add(cab);cab.visible=false;
  const paintRed=new T.MeshStandardMaterial({color:0xc92512});
  const panel=new T.MeshBasicMaterial({color:'#212934'});
  const matte=new T.MeshBasicMaterial({color:'#10161c'});
  const bar=(m,x,y,z,w,h,d)=>block(m,x,y,z,w,h,d,cab);
  bar(trim,0,.716,-.83,1.98,.355,.63);
  bar(panel,0,.898,-.87,1.96,.045,.62);
  bar(trim,0,.881,-.50,1.91,.02,.036);
  bar(red,0,.925,-1.57,1.91,.104,1.2).rotation.x=-.095;
  for(const sign of [-1,1]){
    for(const [j,color] of [rubber,paintRed,ivory].entries())
      bar(color,sign*(.337+j*.108),.984,-1.57,.106,.017,1.2).rotation.x=-.095;
    const pillar=bar(matte,sign*.81,1.31,-.71,.066,.94,.094);
    pillar.rotation.set(.82,0,sign*.18);
    bar(red,sign*.852,1.31,-.715,.032,.94,.096).rotation.copy(pillar.rotation);
    bar(rubber,sign*.901,.955,-.19,.13,.26,1.55);
    bar(trim,sign*.91,1.14,-.592,.256,.139,.102);
    bar(chrome,sign*.91,1.14,-.534,.219,.11,.015);
    bar(matte,sign*.34,1.015,-1.13,.53,.012,.018).rotation.z=.04;
  }
  bar(matte,0,1.765,-.34,2.01,.102,.57);
  // Painted aluminium binnacle with VDO-style instruments. Static artwork is cached.
  function face(width,height,w,h,x,y,z,parent=cab){
    const c=document.createElement('canvas');c.width=width;c.height=height;
    const g=c.getContext('2d'),map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;map.generateMipmaps=false;map.minFilter=T.LinearFilter;
    part(parent,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false,transparent:true}),x,y,z);
    return {c,g,map};
  }
  const ivoryInk='#f4edcf',orange='#ff5931';
  const display=face(1536,256,1.254,.209,-.054,1.033,-.563);
  const plate=document.createElement('canvas');plate.width=1536;plate.height=256;
  const g=plate.getContext('2d');
  const circle=(c,x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();};
  function text(c,label,x,y,size,color=ivoryInk){
    c.fillStyle=color;c.textAlign='center';c.font='bold '+size+'px Arial';c.fillText(label,x,y);
  }
  function line(c,x,y,u,v,size,color){
    c.strokeStyle=color;c.lineWidth=size;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
  }
  g.fillStyle='#25272a';g.fillRect(0,0,1536,256);
  for(let i=0;i<16000;i++){g.fillStyle='rgba(0,0,0,.12)';g.fillRect(Math.random()*1536,Math.random()*256,2,2);}
  const dials=[];
  function dial(x,y,r,label,max,divisions,redline=2){
    dials.push({x,y,r});
    for(const [scale,color] of [[1,'#0c0e0e'],[.956,'#7e8080'],[.928,'#202124'],[.889,'#101315']])circle(g,x,y,r*scale,color);
    for(let i=0;i<=divisions*4;i++){
      const t=i/(divisions*4),a=2.27+t*4.88,cos=Math.cos(a),sin=Math.sin(a);
      const inner=i%4===0?.68:.77,col=t>=redline?orange:ivoryInk;
      line(g,x+cos*r*inner,y+sin*r*inner,x+cos*r*.856,y+sin*r*.856,i%4===0?4:1.6,col);
      if(i%4===0)text(g,String(+(max*t).toFixed(1)),x+cos*r*.56,y+sin*r*.56+r*.064,r*.168,col);
    }
    text(g,label,x,y+r*.48,r*.132);
    text(g,'VDO',x,y+r*.26,r*.115,'#bdbbb2');
  }
  dial(143,123,83,'km/h',240,6);
  dial(440,128,120,'×1000',9,9,.86);
  dial(720,126,91,'TURBO',3,6,.86);
  dial(910,120,78,'ÖLDRUCK',10,5);
  dial(1081,120,78,'ÖLTEMP',150,5,.9);
  dial(1252,120,78,'WASSER',120,4,.9);
  for(let i=0;i<5;i++){
    const x=18+i*374;
    for(const y of [16,240]){circle(g,x,y,6,'#90928f');line(g,x-4,y,x+4,y,2,'#141617');}
  }
  for(const x of [271,599]){
    for(const [i,col] of ['#e63928','#eaa437','#77c894'].entries()){
      circle(g,x,61+i*63,21,'#101213');circle(g,x,61+i*63,13,col);
    }
  }
  text(g,'Audi Sport',1424,87,27);
  text(g,'TRIP · KM',1424,201,18);
  g.fillStyle='#0a0d0e';g.fillRect(1344,109,160,63);
  bar(matte,-.03,1.025,-.665,1.41,.257,.185);
  bar(panel,-.03,1.161,-.634,1.437,.024,.193);
  const switches=face(1024,180,.686,.114,.248,.854,-.482);
  const sg=switches.g;sg.fillStyle='#25272b';sg.fillRect(0,0,1024,180);
  for(const [i,label] of ['LICHT','FERN','PUMPE','LIMA','FUNK','LÜFTER','MOTOR','START'].entries()){
    const x=64+i*128;
    sg.fillStyle='#e7e2ca';sg.fillRect(x-54,16,108,32);text(sg,label,x,40,22,'#1a1c20');
    circle(sg,x,104,30,'#0c1112');circle(sg,x,104,23,'#9b9e99');circle(sg,x,104,18,'#121315');
    line(sg,x,104,x+6,i%3?76:137,11,i>=6?orange:'#c2c6c5');
    circle(sg,x+6,i%3?76:137,10,i>=6?orange:'#ebece3');
  }
  switches.map.needsUpdate=true;
  const tube=(a,b,r,m,parent=cab)=>{
    const dir=b.clone().sub(a),center=a.clone().lerp(b,.5);
    const mesh=part(parent,new T.CylinderGeometry(r,r,dir.length(),10),m,center.x,center.y,center.z);
    mesh.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());return mesh;
  };
  for(const sign of [-1,1]){
    tube(V(sign*.766,1.65,-.43),V(sign*.837,.69,-.74),.034,red);
    tube(V(sign*.85,.74,-.86),V(sign*.89,1.02,.34),.03,red);
    for(let i=0;i<5;i++)bar(matte,sign*.55,.984-i*.011,-1.34-i*.112,.246,.021,.062).rotation.x=.12;
  }
  tube(V(-.77,1.65,-.43),V(.77,1.65,-.43),.029,red);
  tube(V(.037,.57,-.27),V(.012,.868,-.36),.013,chrome);
  part(cab,new T.SphereGeometry(.041,12,8),rubber,.012,.868,-.36);
  const wheel=new T.Group();cab.add(wheel);wheel.position.set(-.32,1.023,-.368);wheel.rotation.x=-.215;
  part(wheel,new T.TorusGeometry(.181,.019,12,64),rubber,0,0,0);
  part(wheel,new T.TorusGeometry(.181,.0195,10,7,.084),ivory,0,0,.001).rotation.z=1.529;
  for(const a of [-.118,Math.PI+.118,-Math.PI/2]){
    block(trim,Math.cos(a)*.1,Math.sin(a)*.1,0,.16,.044,.014,wheel).rotation.z=a;
    for(const d of [.078,.111,.144])part(wheel,new T.CircleGeometry(.010,12),matte,d*Math.cos(a),d*Math.sin(a),.008);
  }
  part(wheel,new T.CylinderGeometry(.055,.058,.032,24),matte,0,0,0).rotation.x=Math.PI/2;
  for(let j=0;j<6;j++)part(wheel,new T.CircleGeometry(.0036,8),chrome,.046*Math.cos(j*Math.PI/3),.046*Math.sin(j*Math.PI/3),.017);
  const badge=face(256,96,.076,.028,0,0,.018,wheel);
  text(badge.g,'Audi',128,70,78,'#f8f6df');badge.map.needsUpdate=true;
  let previous='';
  return {cab,update(speed,steer,tach,distance){
    wheel.rotation.z=steer*6.2;

    const rpm=Math.round(tach.rpm/25)*25,kph=Math.round(Math.abs(speed)*3.6),boost=Math.round(tach.boost*50)/50;
    const key=[rpm,kph,boost,Math.floor(distance/10)].join('/');
    if(previous===key)return;previous=key;
    const ctx=display.g;ctx.drawImage(plate,0,0);
    const values=[kph/240,rpm/9000,(.37+boost*2.15)/3,.24+.44*rpm/8200,.58+boost*.052,.67+boost*.041];
    dials.forEach(({x,y,r},i)=>{
      const a=2.27+4.88*clamp(values[i],0,1),dx=Math.cos(a)*r,dy=Math.sin(a)*r;
      line(ctx,x-dx*.14,y-dy*.14,x+dx*.79,y+dy*.79,i===1?6:4,orange);
      circle(ctx,x,y,r*.099,'#3b3e40');circle(ctx,x,y,r*.045,'#aaa99d');
    });
    text(ctx,(distance/1000).toFixed(2),1424,155,40,'#ff7737');
    if(rpm>7160)circle(ctx,599,61,17,'#ff3e11');
    display.map.needsUpdate=true;
  }};
}
// Reuse a finite strip buffer so a long drive doesn't grow GPU memory.
function tireEffects(scene,sample){
  const count=2800,geo=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(count*18),3).setUsage(T.DynamicDrawUsage);
  const rgba=new T.BufferAttribute(new Float32Array(count*24),4).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',pos);geo.setAttribute('color',rgba);
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const texels=new Uint8Array(64*128*4);
  for(let y=0;y<128;y++)for(let x=0;x<64;x++){
    const edge=clamp(Math.min(x,63-x)/9,0,1);
    const groove=(x>12&&x<16)||(x>30&&x<33)||(x>48&&x<52);
    const alpha=edge*(groove?.44:1)*(.64+.36*Math.random());
    texels.fill(Math.round(255*alpha),(y*64+x)*4,(y*64+x+1)*4);
  }
  const tread=new T.DataTexture(texels,64,128);
  tread.wrapT=T.RepeatWrapping;tread.magFilter=T.LinearFilter;tread.minFilter=T.LinearMipmapLinearFilter;
  tread.generateMipmaps=true;tread.needsUpdate=true;mat.alphaMap=tread;
  const uv=new T.BufferAttribute(new Float32Array(count*12),2).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('uv',uv);
  const marks=new T.Mesh(geo,mat);marks.frustumCulled=false;marks.renderOrder=1;scene.add(marks);
  const last=[null,null,null,null];
  let cursor=0,total=0;
  const dustGeom=new T.BufferGeometry(),dustCount=100;
  const xyz=new T.BufferAttribute(new Float32Array(dustCount*3),3),puffs=new T.BufferAttribute(new Float32Array(dustCount*2),2);
  dustGeom.setAttribute('position',xyz);dustGeom.setAttribute('life',puffs);
  const dust=new T.Points(dustGeom,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`attribute vec2 life; varying vec2 plume;
    void main(){plume=life;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(530.*(1.35-life.x)/max(.1,-p.z),1.,180.);}`,
    fragmentShader:`varying vec2 plume;
    void main(){float a=1.-smoothstep(.04,.5,length(gl_PointCoord-.5));
      gl_FragColor=vec4(mix(vec3(.48,.36,.225),vec3(.69,.72,.74),plume.y),a*plume.x*.38);
      #include <colorspace_fragment>
    }`
  }));
  dust.frustumCulled=false;dust.renderOrder=2;scene.add(dust);
  let puff=0;
  function reset(){
    last.fill(null);puffs.array.fill(0);puffs.needsUpdate=true;
  }
  function update(dt,x,z,yaw,speed,skid,grounded){
    for(let i=0;i<dustCount;i++){
      const life=puffs.getX(i);
      if(life<=0)continue;
      puffs.setX(i,Math.max(0,life-dt*1.35));
      xyz.setY(i,xyz.getY(i)+dt*(.35+life*.55));
    }
    const sin=Math.sin(yaw),cos=Math.cos(yaw);
    for(let i=0;i<4;i++){
      if(!grounded){last[i]=null;continue;}
      const f=i<2?axleFront:-axleRear,r=i%2?trackHalf:-trackHalf;
      const a=x-sin*f+cos*r,b=z-cos*f-sin*r;
      let old=last[i];
      if(old&&Math.hypot(a-old.x,b-old.z)<.19)continue;
      const s=sample(a,b),loose=s.surface==='Schotter';
      const strength=clamp(skid*(i<2?.24:1)+(loose?.31:0),0,.87);
      if(Math.abs(speed)<.65||strength<.07||s.surface==='Wiese'){last[i]=null;continue;}
      const width=.134+.048*strength;
      const edge=side=>{
        const u=a+cos*side*width,v=b-sin*side*width;
        return V(u,sample(u,v).y+.016,v);
      };
      const next={x:a,z:b,l:edge(-1),r:edge(1),t:old?(old.t%1)+Math.hypot(a-old.x,b-old.z)*1.6:0};
      last[i]=next;
      if(old&&Math.abs(old.l.y-next.l.y)<.46&&Math.hypot(a-old.x,b-old.z)<2.5){
        const strip=[old.l,old.r,next.l,next.l,old.r,next.r];
        for(let j=0;j<6;j++){
          const v=strip[j];
          pos.setXYZ(cursor*6+j,v.x,v.y,v.z);
          uv.setXY(cursor*6+j,v===old.r||v===next.r?1:0,v===old.l||v===old.r?old.t%1:next.t);
          rgba.setXYZW(cursor*6+j,loose?.084:.012,loose?.052:.012,loose?.024:.014,strength);
        }
        cursor=(cursor+1)%count;total=Math.min(total+1,count);
        geo.setDrawRange(0,total*6);uv.needsUpdate=pos.needsUpdate=rgba.needsUpdate=true;
      }
      if(i>=2&&Math.abs(speed)>3&&(loose||skid>.44)){
        xyz.setXYZ(puff,a+Math.random()*.24-.12,s.y+.17,b);
        puffs.setXY(puff,loose?.9:.66,loose?0:1);puff=(puff+1)%dustCount;
      }
    }
    xyz.needsUpdate=puffs.needsUpdate=true;
  }
  geo.setDrawRange(0,0);
  return {reset,update};
}

