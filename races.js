import * as T from 'three';
import { roadCar } from './population.js';

export function makeRace(id,name,surface,road,from,to,pace){
  const first=Math.round((road.points.length-1)*from);
  const last=Math.round((road.points.length-1)*to);
  const points=road.points.slice(first,last+1);
  const distances=[0],times=[0];
  const gates=[];
  let nextGate=45;
  for(let i=1;i<points.length;i++){
    const step=points[i].distanceTo(points[i-1]);
    const ahead=points[Math.min(i+3,points.length-1)].clone().sub(points[i]);
    const behind=points[i].clone().sub(points[Math.max(0,i-3)]);
    const bend=ahead.lengthSq()>0?ahead.angleTo(behind):0;
    distances.push(distances[i-1]+step);
    const speed=Math.min(pace,pace/(1+bend*.8),9+distances[i]*.32);
    times.push(times[i-1]+step/speed);
    if((distances[i]>=nextGate&&i<points.length-4)||i===points.length-1){
      const direction=points[i].clone().sub(points[i-1]).setY(0).normalize();
      gates.push({point:points[i],direction,halfWidth:road.width*.5+1.4});
      nextGate=distances[i]+105;
    }
  }
  return {id,name,surface,road,first,points,distances,times,gates,total:distances.at(-1),target:times.at(-1)};
}

export function crossedGate(gate,previous,current){
  const {point:p,direction:d,halfWidth}=gate;
  const before=(previous.x-p.x)*d.x+(previous.z-p.z)*d.z;
  const after=(current.x-p.x)*d.x+(current.z-p.z)*d.z;
  if(before>0||after<=0)return false;
  const t=-before/(after-before);
  const x=T.MathUtils.lerp(previous.x,current.x,t)-p.x;
  const z=T.MathUtils.lerp(previous.z,current.z,t)-p.z;
  const y=T.MathUtils.lerp(previous.y,current.y,t);
  return Math.abs(x*d.z-z*d.x)<=halfWidth&&Math.abs(y-p.y)<3;
}

export function createRaces(scene,driver,events,pavement){
  const dialog=document.getElementById('raceMenu');
  const list=document.getElementById('raceList');
  const hud=document.getElementById('raceHud');
  const title=document.getElementById('raceTitle');
  const status=document.getElementById('raceStatus');
  const clock=document.getElementById('raceClock');
  const retry=document.getElementById('raceRetry');
  const marker=new T.Group();
  const gold=new T.MeshBasicMaterial({color:'#ffbe59'});
  const bright=new T.MeshBasicMaterial({color:'#fff4d5'});
  function bar(material,x,y,w,h){
    const part=new T.Mesh(new T.BoxGeometry(w,h,.18),material);
    part.position.set(x,y,0);
    marker.add(part);
    return part;
  }
  const left=bar(gold,-1,1.8,.14,3.8);
  const right=bar(gold,1,1.8,.14,3.8);
  const top=bar(bright,0,3.7,1,.21);
  const model=roadCar('#79cfc1',0);
  model.traverse(part=>{
    if(part.isMesh){
      part.material=part.material.clone();
      part.material.transparent=true;
      part.material.opacity=.70;
      part.material.depthWrite=false;
    }
  });
  scene.add(marker,model);
  marker.visible=model.visible=false;
  const previous=new T.Vector3();
  const current=new T.Vector3();
  let active,last,index,elapsed,countdown,state;
  const format=value=>value.toFixed(2).replace('.',',')+' s';
  const record=event=>{
    try{return Number(localStorage.getItem('alpenpass-race-'+event.id))||0;}
    catch{return 0;}
  };
  function updateList(){
    for(const button of list.children){
      const event=events.find(item=>item.id===button.dataset.race);
      const best=record(event);
      button.querySelector('small').textContent=event.surface+' · '+(event.total/1000).toFixed(2).replace('.',',')+' km'+(best?' · Bestzeit '+format(best):'');
    }
  }
  for(const event of events){
    const button=document.createElement('button');
    button.type='button';
    button.dataset.race=event.id;
    const label=document.createElement('strong');
    label.textContent=event.name;
    button.append(label,document.createElement('small'));
    button.onclick=()=>begin(event);
    list.append(button);
  }
  function showGate(){
    const {point,direction,halfWidth}=active.gates[index];
    marker.position.copy(point);
    marker.rotation.y=Math.atan2(direction.x,direction.z);
    const edge=halfWidth-.75;
    left.position.x=-edge;
    right.position.x=edge;
    top.scale.x=edge*2;
    marker.visible=true;
  }
  function begin(event){
    if(dialog.open)dialog.close();
    driver.startAt(event.road,event.first);
    driver.raceMode(true);
    active=last=event;
    elapsed=index=0;
    countdown=3;
    state='countdown';
    title.textContent=event.name;
    status.textContent='Start in 3';
    clock.textContent='0,00 s';
    retry.hidden=true;
    hud.hidden=false;
    previous.set(driver.x,driver.y,driver.z);
    showGate();
  }
  function cancel(){
    driver.raceMode(false);
    active=null;
    state=null;
    marker.visible=model.visible=false;
    hud.hidden=true;
  }
  function placeRival(){
    const {points,times,target}=active;
    if(elapsed>=target){model.visible=false;return;}
    let lo=0,hi=times.length-1;
    while(hi-lo>1){
      const mid=(lo+hi)>>1;
      if(times[mid]<=elapsed)lo=mid;
      else hi=mid;
    }
    const a=points[lo],b=points[hi];
    const part=(elapsed-times[lo])/(times[hi]-times[lo]);
    model.position.lerpVectors(a,b,part);
    const yaw=Math.atan2(b.x-a.x,b.z-a.z);
    model.position.x+=Math.cos(yaw)*1.3;
    model.position.z-=Math.sin(yaw)*1.3;
    model.position.y=pavement(model.position.x,model.position.z,model.position.y)+.04;
    model.rotation.set(-Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z)),yaw,0,'YXZ');
    model.visible=true;
  }
  function finish(){
    driver.raceMode(false);
    const best=record(active);
    if(!best||elapsed<best){
      try{localStorage.setItem('alpenpass-race-'+active.id,String(elapsed));}catch{}
    }
    status.textContent=(elapsed<active.target?'1. Platz':'2. Platz')+' · Gegner '+format(active.target)
      +(!best||elapsed<best?' · Neue Bestzeit':' · Bestzeit '+format(best));
    retry.hidden=false;
    state='finished';
    active=null;
    marker.visible=model.visible=false;
  }
  document.getElementById('raceOpen').onclick=()=>{
    updateList();
    dialog.showModal();
  };
  document.getElementById('raceClose').onclick=()=>dialog.close();
  document.getElementById('raceExit').onclick=cancel;
  retry.onclick=()=>begin(last);
  updateList();
  return {
    cancel,
    get active(){return !!active;},
    get locked(){return state==='countdown'||dialog.open;},
    get open(){return dialog.open;},
    get route(){return active?.points;},
    get nextGate(){return active?.gates[index]?.point;},
    update(dt,frameSeconds=dt){
      if(!active)return;
      if(!driver.active){cancel();return;}
      if(state==='countdown'){
        countdown=Math.max(0,countdown-frameSeconds);
        if(countdown>0){status.textContent='Start in '+Math.ceil(countdown);return;}
        state='running';
      }else elapsed+=dt;
      current.set(driver.x,driver.y,driver.z);
      clock.textContent=format(elapsed);
      if(crossedGate(active.gates[index],previous,current)){
        index++;
        if(index===active.gates.length){finish();return;}
        showGate();
      }
      status.textContent='Kontrollpunkt '+(index+1)+' / '+active.gates.length;
      previous.copy(current);
      placeRival();
    }
  };
}
