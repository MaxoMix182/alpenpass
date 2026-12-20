import * as T from 'three';
import { assembly } from './scenery.js';

const tau = 2 * Math.PI;
const point = (x,y,z) => new T.Vector3(x,y,z);
const wheel = new T.CylinderGeometry(.34,.34,.23,12);
const axleRotation = new T.Quaternion().setFromAxisAngle(point(0,0,1),Math.PI/2);
const paintColors = ['#9e3732','#526976','#c7b8a0','#3d5753','#e5ded2','#c18b43'];

export function roadCar(color, type) {
  const car = assembly();
  const van=type===1, wagon=type===2, length=van?4.65:4.08, width=van?1.86:1.75;
  const glass='#293e48', trim='#292e31';
  car.box(trim,0,.37,0,width*.99,.28,length+.12);
  car.box(color,0,.65,0,width,.47,length);
  car.box(color,0,.90,van?.84:.88,width*.94,.1,van?1.27:1.74);
  const cabinHeight=van?.98:.51,cabinZ=van?-.34:-.48,cabinLength=van?2.89:wagon?2.44:1.96;
  car.box(glass,0,.89+cabinHeight*.53,cabinZ,width*.83,cabinHeight,cabinLength);
  car.box(color,0,.89+cabinHeight,cabinZ,width*.86,.11,cabinLength+.08);
  for (const sign of [-1,1]) {
    const x=sign*width*.426;
    for (const z of [cabinZ-cabinLength*.45,cabinZ,cabinZ+cabinLength*.44])
      car.box(color,x,.89+cabinHeight*.51,z,.035,cabinHeight,.11);
    for (const z of [-length*.31,length*.31]) {
      car.part(wheel,trim,point(sign*width*.47,.344,z),point(1,1,1),axleRotation);
      car.part(wheel,'#a2a19a',point(sign*(width*.47+.12),.344,z),point(.58,.14,.58),axleRotation);
    }
    car.box('#fff2cd',sign*width*.326,.68,length*.499,.31,.16,.045);
    car.box('#a82c23',sign*width*.36,.68,-length*.499,.23,.15,.046);
  }
  car.box('#c9c5b4',0,.54,-length*.504,.35,.095,.03);
  const model=car.finish();
  model.userData.lightweight=true;
  return model;
}

function laneCircuit(legList) {
  const samples = [];
  let length = 0;
  for (const [road, from, to] of legList) {
    const indexOf = location => road.points.reduce((best,p,i) =>
      (p.x-location[0])**2+(p.z-location[1])**2 < (road.points[best].x-location[0])**2+(road.points[best].z-location[1])**2 ? i:best,0);
    const start=from?indexOf(from):0, end=to?indexOf(to):road.points.length-1;
    const dir=Math.sign(end-start)||1;
    for(let i=start; i!==end+dir; i+=dir){
      const p=road.points[i], prev=samples.at(-1);
      const ds=prev ? p.distanceTo(prev.p) : 0;
      if(prev&&ds<.12)continue;
      length+=ds;
      samples.push({p,length,lane:Math.min(2.12,road.width*.24)});
    }
  }
  const first=samples[0];
  const gap=first.p.distanceTo(samples.at(-1).p);
  if(gap>.12){
    length+=gap;
    samples.push({...first,length});
  }
  function at(distance, target, sign) {
    const s=((distance%length)+length)%length;
    let lo=0,hi=samples.length-1;
    while(lo+1<hi){
      const mid=(lo+hi)>>1;
      if(samples[mid].length<=s)lo=mid;else hi=mid;
    }
    const a=samples[lo],b=samples[hi];
    const t=(s-a.length)/(b.length-a.length);
    const last=samples.length-1;
    const behind=samples[lo===0 ? last-1 : lo-1].p;
    const ahead=samples[hi===last ? 1 : hi+1].p;
    const dx=a.p.x-behind.x,dz=a.p.z-behind.z;
    const bx=ahead.x-b.p.x,bz=ahead.z-b.p.z;
    const forwardX=T.MathUtils.lerp(dx,bx,t),forwardZ=T.MathUtils.lerp(dz,bz,t);
    const norm=Math.hypot(forwardX,forwardZ)||1;
    const offset=T.MathUtils.lerp(a.lane,b.lane,t)*sign/norm;
    target.lerpVectors(a.p,b.p,t);
    target.x-=forwardZ*offset;
    target.z+=forwardX*offset;
  }
  return {length,at};
}

export function pedestrian(color, pack) {
  const skin='#c79570', boots='#463d35';
  const body=assembly();
  body.box(color,0,1.22,0,.41,.53,.27);
  body.box('#4c5051',0,.98,0,.34,.17,.22);
  body.box(skin,0,1.52,0,.095,.14,.098);
  body.part(new T.SphereGeometry(.148,8,6),skin,point(0,1.66,.018),point(.91,1.06,1));
  body.box(pack?'#a88a53':'#554136',0,1.76,-.015,.29,.118,.296);
  if(pack)body.box('#354d49',0,1.23,-.196,.29,.41,.20);
  const model=body.finish();
  model.userData.lightweight=true;
  for(const sign of [-1,1]) {
    for(const arm of [false,true]) {
      const limb=assembly();
      if(arm){
        limb.box(color,0,-.17,0,.116,.34,.109);
        limb.box(skin,0,-.36,0,.10,.14,.096);
      }else{
        limb.box('#505453',0,-.22,0,.146,.44,.155);
      }
      const part=limb.finish();
      part.userData.lightweight=true;
      part.name=arm?'arm':'leg';
      part.position.set(sign*(arm?.263:.101),arm?1.43:.87,0);
      if(!arm){
        const shin=assembly();
        shin.box('#505453',0,-.177,0,.133,.36,.146);
        shin.box(boots,0,-.375,.046,.147,.117,.25);
        const knee=shin.finish();
        knee.userData.lightweight=true;
        knee.position.y=-.44;
        part.add(knee);
      }
      model.add(part);
    }
  }
  return model;
}

function bird(pale) {
  const body=assembly(),color=pale?'#eee8d8':'#505454';
  const shape=new T.SphereGeometry(1,7,5);
  body.part(shape,color,point(0,0,0),point(.13,.115,.35));
  body.part(shape,pale?'#f7efdf':'#474843',point(0,.035,.28),point(.086,.08,.105));
  const model=body.finish();
  for (const sign of [-1,1]){
    const wing=new T.BufferGeometry();
    wing.setAttribute('position',new T.Float32BufferAttribute([
      0,0,.09,sign*.43,0,.14,sign*.89,.06,-.18,sign*.42,0,-.22,0,0,-.17
    ],3));
    wing.setIndex([0,2,1,0,3,2,0,4,3]);
    const f=assembly();
    f.part(wing,color,point(0,0,0),point(1,1,1));
    const part=f.finish();
    part.userData.lightweight=true;
    model.add(part);
  }
  model.userData.lightweight=true;
  return model;
}

function woodlandAnimal(fox, antlers) {
  const body = assembly();
  const head = assembly();
  const shape = new T.SphereGeometry(1,8,6);
  const coat = fox ? '#af4c28' : '#997051';
  const cream = fox ? '#efcf9c' : '#e5ccac';
  const dark = fox ? '#442e26' : '#563e34';
  const shoulder = fox ? .47 : .84;
  const halfBody = fox ? .38 : .51;
  body.part(shape,coat,point(0,shoulder,0),point(fox?.16:.20,fox?.21:.27,halfBody));
  body.part(shape,cream,point(0,shoulder-.105,.075),point(fox?.105:.147,fox?.13:.19,halfBody*.8));
  if (!fox) body.part(shape,cream,point(0,shoulder+.038,-.414),point(.154,.15,.11));
  const neckEnd = point(0,fox?.55:1.13,fox?.33:.48);
  const neckTilt = new T.Quaternion().setFromUnitVectors(point(0,1,0),
    neckEnd.clone().sub(point(0,shoulder,.22)).normalize());
  head.part(shape,coat,point(0,shoulder,.22).lerp(neckEnd,.5),point(fox?.102:.134,fox?.17:.285,fox?.088:.117),neckTilt);
  const headY=fox?.58:1.16, headZ=fox?.41:.52;
  head.part(shape,coat,point(0,headY,headZ),point(fox?.118:.112,fox?.10:.112,fox?.156:.139));
  head.part(shape,cream,point(0,headY-.044,headZ+.105),point(.072,.048,fox?.135:.108));
  head.part(shape,dark,point(0,headY-.02,headZ+(fox?.231:.204)),point(.037,.028,.03));
  const ear = new T.ConeGeometry(1,1,4);
  for(const sign of [-1,1]){
    const tilt=new T.Quaternion().setFromAxisAngle(point(0,0,1),-sign*(fox?.24:.5));
    head.part(ear,coat,point(sign*.085,headY+.139,headZ-.051),point(fox?.052:.066,fox?.18:.23,.04),tilt);
    head.part(ear,cream,point(sign*.09,headY+.13,headZ-.025),point(.034,fox?.118:.163,.012),tilt);
    head.part(shape,dark,point(sign*.093,headY+.025,headZ+.087),point(.023,.026,.032));
    if(antlers){
      const base=point(sign*.064,headY+.079,headZ+.015);
      const joint=point(sign*.094,headY+.274,headZ-.072);
      const tip=point(sign*.118,headY+.404,headZ-.165);
      head.beam('#827667',base,joint,.021);
      head.beam('#827667',joint,tip,.017);
      head.beam('#827667',joint,point(sign*.12,headY+.334,headZ+.019),.016);
    }
  }
  const model=body.finish();
  model.userData.lightweight=true;
  for(const front of [true,false])for(const sign of [-1,1]){
    const leg=assembly();
    const shin=assembly();
    const length=fox?.38:.70, width=fox?.043:.052;
    leg.beam(coat,point(0,.01,0),point(0,-length*.54,front?0:-.075),width*1.35);
    shin.beam(dark,point(0,0,0),point(0,-length*.46+.045,front?0:.075),width*.77);
    shin.box(dark,0,-length*.46+.035,front?.018:.093,width*1.31,.064,.087);
    const limb=leg.finish();
    limb.userData.lightweight=true;
    limb.position.set(sign*(fox?.099:.126),length,front?halfBody*.62:-halfBody*.67);
    const hock=shin.finish();
    hock.userData.lightweight=true;
    hock.position.set(0,-length*.54,front?0:-.075);
    limb.add(hock);
    model.add(limb);
  }
  if(fox){
    const detail=assembly();
    const tilt=new T.Quaternion().setFromAxisAngle(point(1,0,0),-.20);
    detail.part(shape,coat,point(0,-.045,-.265),point(.115,.126,.31),tilt);
    detail.part(shape,'#f2d5a5',point(0,-.094,-.511),point(.079,.081,.14),tilt);
    const tail=detail.finish();
    tail.position.set(0,.44,-.286);
    tail.userData.lightweight=true;
    model.add(tail);
  }
  const face=head.finish();
  face.userData.lightweight=true;
  face.position.set(0,shoulder,.22);
  face.geometry.translate(0,-shoulder,-.22);
  model.add(face);
  return model;
}

function createWildlife(scene, groundHeight, isWalkable, sites) {
  const herds=[];
  const models=[woodlandAnimal(false,false),woodlandAnimal(false,true),woodlandAnimal(true,false)];
  for(const [site,[x,z,fox,count]] of sites.entries()){
    let path;
    for(let i=0;i<42&&!path;i++){
      const angle=i*2.39996, spread=3*Math.sqrt(i)*1.75;
      const cx=x+Math.sin(angle)*spread,cz=z+Math.cos(angle)*spread;
      const rx=fox?6.6:10.3, rz=fox?4.7:7.8;
      if(Array.from({length:24},(_,j)=>j*tau/24)
        .every(a=>isWalkable(cx+rx*Math.sin(a),cz+rz*Math.cos(a))))path={x:cx,z:cz,rx,rz};
    }
    if(!path)continue;
    const animals=[];
    for(let i=0;i<count;i++){
      const model=models[fox?2:i===0&&site%2===0?1:0].clone();
      model.scale.setScalar(.91+.085*Math.sin(i+site*2.3));
      scene.add(model);
      animals.push({model,phase:(site*.39+i/count)*tau,gait:i*1.1,pace:.9+.06*i,walk:0,alert:0,blocker:{r:fox?.30:.49,kind:fox?'fox':'deer'}});
    }
    herds.push({path,fox,animals});
  }
  return {
    counts: herds.reduce((total,herd)=>{
      total[herd.fox?'foxes':'deer']+=herd.animals.length;
      return total;
    },{deer:0,foxes:0}),
    update(time,dt,camera,driver,blockers){
      for(const {path,fox,animals} of herds){
        const visible=Math.hypot(path.x-camera.position.x,path.z-camera.position.z)<190;
        const startled=driver?.active&&Math.hypot(path.x-driver.x,path.z-driver.z)<24;
        for(const [i,animal] of animals.entries()){
          const {model,blocker}=animal;
          model.visible=visible;
          if(!visible)continue;
          const pausing=!startled&&Math.sin(time*.25+i*.61+animal.pace)<-.51;
          const pace=pausing?0:startled?.67:fox?.24:.17;
          animal.walk=T.MathUtils.lerp(animal.walk,pace,1-Math.exp(-dt*5.2));
          animal.phase+=dt*animal.walk*animal.pace;
          const x=path.x+path.rx*Math.sin(animal.phase),z=path.z+path.rz*Math.cos(animal.phase);
          const y=groundHeight(x,z);
          const heading=Math.atan2(path.rx*Math.cos(animal.phase),-path.rz*Math.sin(animal.phase));
          const vx=Math.sin(heading),vz=Math.cos(heading);
          const slope=groundHeight(x+vx*.44,z+vz*.44)-groundHeight(x-vx*.44,z-vz*.44);
          const magnitude=Math.min(1,animal.walk/.39);
          const speed=animal.walk*animal.pace*Math.hypot(path.rx*Math.cos(animal.phase),path.rz*Math.sin(animal.phase));
          animal.gait+=speed*dt*tau/(fox?.77:1.13);
          animal.alert=T.MathUtils.lerp(animal.alert,Number(startled),1-Math.exp(-dt*5));
          const beat=animal.gait;
          model.position.set(x,y+.015+(.023+.056*animal.alert)*magnitude*Math.sin(beat)**2,z);
          model.rotation.set(-Math.atan2(slope,.88)+.06*animal.alert*Math.cos(beat),heading,.035*magnitude*Math.sin(beat),'YXZ');
          for(let leg=0;leg<4;leg++){
            const phase=beat+leg*Math.PI*.5 + Math.floor(leg/2)*Math.PI*.5*animal.alert;
            const limb=model.children[leg];
            limb.rotation.x=Math.sin(phase)*magnitude*(.48+.38*animal.alert);
            limb.children[0].rotation.x=Math.max(0,Math.cos(phase))*magnitude*(leg<2?-.72:.82);
          }
          const face=model.children.at(-1);
          const sniff=(1-animal.alert)*(1-magnitude)*(.45+.45*Math.sin(time*.59+i));
          face.rotation.set(sniff*.95+.06*Math.sin(beat)*magnitude-.12*animal.alert,
            .25*Math.sin(time*.84+i)*(1-magnitude),0,'YXZ');
          if(fox)model.children[4].rotation.y=.25*Math.sin(beat+.35)*magnitude+.12*Math.sin(time*2.1+i);
          Object.assign(blocker,{x,y,z});
          blockers.push(blocker);
        }
      }
    }
  };
}

export function createPopulation({scene,camera,groundHeight,pavement,isWalkable,circuits,walkSites,birdSites,wildSites}) {
  const blockers=[], calls=[];
  const prototypes=paintColors.map((color,i)=>roadCar(color,i%3));
  const traffic=[];
  for(const [routeIndex,{legs,count,speed}] of circuits.entries()){
    const path=laneCircuit(legs);
    for(let i=0;i<count;i++){
      const model=prototypes[(i+2*routeIndex)%prototypes.length].clone();
      scene.add(model);
      const position=point(0,0,0),heading=point(0,0,1);
      const distance=path.length*(i+.22)/count,sign=i%2 ? -1 : 1;
      path.at(distance,position,sign);
      traffic.push({model,path,position,heading,distance,sign,
        speed:speed*.72,cruise:speed*(.85+(i%4)*.085),
        front:{r:1.06},back:{r:1.06}});
    }
  }
  const walkers=[];
  const jackets=['#a84731','#315f76','#a3823e','#576749','#986c68','#ded2b1'];
  for(const [site,[x,z,count]] of walkSites.entries()){
    for(let i=0;i<count;i++){
      let pair;
      for(let trial=0;trial<22&&!pair;trial++){
        const angle=trial*2.399+i*.85, radius=trial===0 ? 2+i*.9 : 2+trial*.73;
        const start=point(x+Math.cos(angle)*radius,0,z+Math.sin(angle)*radius);
        const length=4+(i%3)*1.5;
        const end=start.clone().add(point(Math.cos(angle+1.35)*length,0,Math.sin(angle+1.35)*length));
        if(!Array.from({length:6},(_,n)=>start.clone().lerp(end,n/5)).every(q=>isWalkable(q.x,q.z)))continue;
        if(walkers.some(person=>person.start.distanceTo(start)<1.9))continue;
        pair={start,end};
      }
      if(!pair)continue;
      const model=pedestrian(jackets[(site+i*3)%jackets.length],site>2);
      scene.add(model);
      walkers.push({...pair,model,phase:site*.37+i*.71,gait:i*.89,blocker:{r:.34},heading:0});
    }
  }
  const birds=[];
  for(const [site,[x,z,height,radius,pale]] of birdSites.entries()){
    for(let i=0;i<5;i++){
      const model=bird(pale);
      scene.add(model);
      birds.push({x,z,height,radius,phase:site*1.1+i*.11,model,caller:i===0});
    }
  }
  const wildlife=createWildlife(scene,groundHeight,isWalkable,wildSites);
  const before=point(0,0,0),forward=point(0,0,0),far=point(0,0,0),side=point(0,0,0);
  function updateTraffic(dt,driver) {
    for(const car of traffic){
      const {path,position,sign}=car;
      path.at(car.distance+sign*3,forward,sign);
      path.at(car.distance+sign*18,far,sign);
      car.heading.copy(forward).sub(position).setY(0).normalize();
      side.copy(far).sub(forward).setY(0).normalize();
      let target=car.cruise*(.42+.58*Math.max(0,car.heading.dot(side)));
      const yieldTo=(otherX,otherY,otherZ,buffer)=>{
        const x=otherX-position.x,z=otherZ-position.z;
        if (Math.abs(otherY-position.y)>3 || Math.abs(x)+Math.abs(z)>35) return;
        const lead=x*car.heading.x+z*car.heading.z;
        const lateral=Math.abs(z*car.heading.x-x*car.heading.z);
        if(lead>0&&lateral<buffer) target=Math.min(target,Math.max(0,(lead-5)*.8));
      };
      if(driver?.active)yieldTo(driver.x,driver.y,driver.z,2);
      for(const other of traffic)if(car!==other)yieldTo(other.position.x,other.position.y,other.position.z,1.9);
      car.speed=T.MathUtils.lerp(car.speed,target,1-Math.exp(-dt*(target<car.speed?7:2)));
      car.distance+=sign*car.speed*dt;
      path.at(car.distance,position,sign);
      const visible=Math.hypot(position.x-camera.position.x,position.z-camera.position.z)<370;
      car.model.visible=visible;
      if(!visible)continue;
      path.at(car.distance-sign*1.15,before,sign);
      path.at(car.distance+sign*1.15,forward,sign);
      const yaw=Math.atan2(forward.x-before.x,forward.z-before.z);
      const y=pavement(position.x,position.z,position.y+.075);
      car.model.position.set(position.x,y+.035,position.z);
      car.model.rotation.set(-Math.atan2(forward.y-before.y,2.3),yaw,0,'YXZ');
      for(const [part,d] of [[car.front,1.11],[car.back,-1.11]]){
        Object.assign(part,{x:position.x+Math.sin(yaw)*d,y,z:position.z+Math.cos(yaw)*d});
        blockers.push(part);
      }
    }
  }
  return {blockers,calls,traffic,counts:{traffic:traffic.length,walkers:walkers.length,birds:birds.length,...wildlife.counts},update(time,dt,driver,racing=false) {
    blockers.length=0;
    calls.length=0;
    if(racing){
      for(const car of traffic)car.model.visible=false;
    }else updateTraffic(dt,driver);
    for(const person of walkers) {
      const {model,start,end,phase,blocker}=person;
      model.visible=Math.hypot(start.x-camera.position.x,start.z-camera.position.z)<132;
      if(!model.visible)continue;
      const motion=time*.46+phase;
      model.position.lerpVectors(start,end,.5+.49*Math.sin(motion));
      const moving=Math.cos(motion);
      const heading=Math.atan2(end.x-start.x,end.z-start.z)+(moving<0?Math.PI:0);
      const angle=Math.atan2(Math.sin(heading-person.heading),Math.cos(heading-person.heading));
      person.heading+=angle*(1-Math.exp(-dt*9));
      model.rotation.y=person.heading;
      const speed=start.distanceTo(end)*.2254*Math.abs(moving);
      const motionWeight=Math.min(1,speed/1.1);
      person.gait+=dt*speed*tau/1.35;
      const stride=Math.sin(person.gait)*motionWeight;
      model.position.y=groundHeight(model.position.x,model.position.z)+.024+.043*stride*stride;
      model.rotation.z=.035*stride;
      model.children.forEach((limb,i)=>{
        const side=i<2?1:-1;
        limb.rotation.x=stride*(i%2?.40:-.57)*side;
        if(i%2===0)limb.children[0].rotation.x=-.83*Math.max(0,Math.cos(person.gait)*side)*motionWeight;
      });
      Object.assign(blocker,{x:model.position.x,y:model.position.y,z:model.position.z});
      blockers.push(blocker);
    }
    for(const {x,z,height,radius,phase,model,caller} of birds){
      model.visible=Math.hypot(x-camera.position.x,z-camera.position.z)<510;
      if(!model.visible)continue;
      const orbit=time*.13+phase;
      const px=x+Math.sin(orbit)*radius,pz=z+Math.cos(orbit)*radius*.72;
      model.position.set(px,Math.max(height+Math.sin(orbit*2.1)*4,groundHeight(px,pz)+13),pz);
      if(caller)calls.push({x:px,y:model.position.y,z:pz,kind:'bird'});
      model.rotation.y=Math.atan2(Math.cos(orbit),-.72*Math.sin(orbit));
      model.rotation.z=-.19;
      const flap=Math.sin(time*9.1+phase*13)*(.25+.55*Math.max(0,Math.sin(time*.7+phase)));
      model.children[0].rotation.z=flap;model.children[1].rotation.z=-flap;
    }
    wildlife.update(time,dt,camera,driver,blockers);
  }};
}
