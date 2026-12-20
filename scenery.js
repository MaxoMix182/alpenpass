import * as T from 'three';

const V = (x, y, z) => new T.Vector3(x, y, z);
const tau = Math.PI * 2;
const timber = '#815137', iron = '#334553', ivory = '#fff2d6', red = '#b83b2c';
const paint = new T.MeshStandardMaterial({vertexColors: true, flatShading: true, roughness: .87, side: T.DoubleSide});
const cube = new T.BoxGeometry();
const stone = new T.IcosahedronGeometry(1, 0);

// Bake small components into a single draw call per landmark or patch.
function assembly() {
  const positions = [], colors = [], indices = [];
  function part(geometry, color, position, dimensions, rotation = new T.Quaternion()) {
    const first = positions.length / 3;
    const tint = new T.Color(color);
    const source = geometry.attributes.position;
    const point = V();
    for (let i = 0; i < source.count; i++) {
      point.fromBufferAttribute(source, i).multiply(dimensions).applyQuaternion(rotation).add(position);
      positions.push(point.x, point.y, point.z);
      colors.push(tint.r, tint.g, tint.b);
    }
    if (geometry.index) {
      for (const i of geometry.index.array) indices.push(first + i);
    } else {
      for (let i = 0; i < source.count; i++) indices.push(first + i);
    }
  }
  function box(color, x, y, z, width, height, depth) {
    part(cube, color, V(x,y,z), V(width,height,depth));
  }
  function beam(color, a, b, width, depth = width) {
    const delta = b.clone().sub(a);
    const size = V(width,delta.length(),depth);
    const rotation = new T.Quaternion().setFromUnitVectors(V(0,1,0),delta.normalize());
    part(cube, color, a.clone().lerp(b,.5), size, rotation);
  }
  function cylinder(color, bottom, top, y, height, sides = 16) {
    part(new T.CylinderGeometry(top,bottom,height,sides),color,V(0,y,0),V(1,1,1));
  }
  function finish() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return new T.Mesh(geometry,paint);
  }
  return {part, box, beam, cylinder, finish};
}

function beacon() {
  const tower = assembly();
  tower.cylinder('#77736a',6.2,5.8,-1,5);
  for (let i = 0; i < 5; i++) {
    tower.cylinder(i % 2 ? red : ivory, 4.7 - .38*i, 4.32 - .38*i, 4 + 5*i, 5);
    const angle = i * 1.65;
    const pane = V(Math.cos(angle),0,Math.sin(angle)).multiplyScalar(4.51 - .38*i);
    tower.box(iron,pane.x,4 + 5*i,pane.z,1.05,1.75,1.05);
  }
  tower.box(timber,4.59,2.4,0,.4,3.8,1.9);
  tower.cylinder(iron,3,4,27,.95);
  tower.cylinder('#f9c768',2.2,2.2,29.4,3.9);
  tower.cylinder(red,3.4,.28,32.4,2.3);
  tower.cylinder(iron,.14,.12,34.4,2.8);
  for (let i = 0; i < 16; i++) {
    const p = (r,y,index) => V(Math.cos(index*tau/16)*r,y,Math.sin(index*tau/16)*r);
    tower.beam(iron,p(3.75,27.4,i),p(3.75,28.75,i),.11);
    tower.beam(iron,p(3.75,28.75,i),p(3.75,28.75,i+1),.13);
    if (i%2 === 0) tower.beam(iron,p(2.22,27.4,i),p(2.22,31.4,i),.19);
  }
  return tower.finish();
}

function sailboat(color) {
  const boat = assembly();
  const hull = new T.SphereGeometry(1,12,6);
  boat.part(hull,color,V(0,.1,0),V(1.62,.92,4.5));
  boat.part(hull,ivory,V(0,.48,0),V(1.60,.63,4.43));
  boat.box(timber,0,5,0,.12,10,.12);
  boat.box(iron,0,1.55,-1.7,.1,.12,3.6);
  for (const side of [-1,1]) {
    const height = side > 0 ? 8.3 : 9.9;
    const sail = new T.BufferGeometry();
    sail.setAttribute('position',new T.Float32BufferAttribute([
      0,1.7,.16*side, 0,height,.16*side, .72,3.4,1.16*side, 0,1.7,3.86*side
    ],3));
    sail.setIndex([0,1,2, 2,1,3, 0,2,3]);
    boat.part(sail,side > 0 ? color : ivory,V(),V(1,1,1));
  }
  return boat.finish();
}

function balloon(colors) {
  const skin = new T.SphereGeometry(1,32,18).toNonIndexed();
  const pos = skin.attributes.position;
  const tint = [];
  for (let i = 0; i < pos.count; i += 3) {
    const angle = Math.atan2(pos.getZ(i)+pos.getZ(i+1),pos.getX(i)+pos.getX(i+1));
    const band = Math.floor((angle + Math.PI) * 16 / tau);
    const color = new T.Color(colors[band % colors.length]);
    if (Math.abs(pos.getY(i)) < .16) color.lerp(new T.Color(ivory),.74);
    for (let j = i; j < i+3; j++) {
      const y = pos.getY(j);
      const radius = 10.5 * (1 + .26*y) * (1 - .035 * (Math.cos(Math.atan2(pos.getZ(j),pos.getX(j))*16)+1));
      pos.setXYZ(j,pos.getX(j)*radius,16 + 12.5*y,pos.getZ(j)*radius);
      tint.push(color.r,color.g,color.b);
    }
  }
  skin.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  skin.computeVertexNormals();
  const basket = assembly();
  basket.box('#96552a',0,.82,0,2.35,1.65,2.35);
  basket.box('#5d3823',0,1.54,0,2.5,.23,2.5);
  basket.cylinder(colors[0],1.68,3.47,4.2,1.9);
  for (const x of [-1,1]) for (const z of [-1,1]) basket.beam(iron,V(x,1.45,z),V(x*1.35,3.8,z*1.35),.095);
  const model = basket.finish();
  model.add(new T.Mesh(skin,paint));
  return model;
}

function cableCar() {
  const car = assembly();
  car.box(red,0,-3.65,0,3.4,1.55,3.2);
  car.box('#375e70',0,-2.36,0,3.3,1.4,3.1);
  car.box(ivory,0,-1.6,0,3.55,.28,3.4);
  car.box(iron,0,-.8,0,.19,1.7,.19);
  for (const x of [-1.6,0,1.6]) for (const z of [-1.54,1.54]) car.box(iron,x,-2.25,z,.13,1.5,.14);
  return car.finish();
}

function ropeway(scene, groundHeight, nearestRoad, barriers, start, end) {
  const line = assembly(), supports = [];
  const direction = end.clone().sub(start).normalize();
  const side = V(direction.z,0,-direction.x);
  const count = Math.ceil(start.distanceTo(end)/128);
  for (let i = 0; i <= count; i++) {
    const p = start.clone().lerp(end,i/count);
    for (let offset = 0; offset < 55 && nearestRoad(p.x,p.z,13); offset++) p.add(direction);
    if (nearestRoad(p.x,p.z,9)) continue;
    const base = groundHeight(p.x,p.z);
    let top = base + 31;
    for (let d = -75; d <= 75; d += 10) {
      top = Math.max(top, groundHeight(p.x+direction.x*d,p.z+direction.z*d)+22);
    }
    const head = V(p.x,top,p.z);
    supports.push(head);
    line.box('#a6a398',p.x,base,p.z,4,4,4);
    line.beam(iron,V(p.x,base,p.z),head,1.16);
    line.beam(iron,head.clone().addScaledVector(side,-5),head.clone().addScaledVector(side,5),.69);
    for (const sign of [-1,1]) {
      const end = head.clone().addScaledVector(side,4.55*sign);
      line.beam(iron,head.clone().add(V(0,-4,0)),end,.3);
      line.box('#acb2ae',end.x,end.y+.17,end.z,1.3,.55,1.3);
    }
    if (i === 0 || i === count) {
      line.box('#e0d4be',p.x,top-5.8,p.z,12,2,11);
      line.box('#4c6571',p.x,top-2.7,p.z,11,4.5,10);
      line.box(red,p.x,top-.24,p.z,13,1.2,12);
    }
    barriers.push({x:p.x,z:p.z,r:2.1});
  }
  const cars = [];
  const cabin = cableCar();
  for (const sign of [-1,1]) {
    const path = [];
    for (let i = 0; i < supports.length-1; i++) {
      for (let k = 0; k < 10; k++) {
        const t = k/10;
        const point = supports[i].clone().lerp(supports[i+1],t).addScaledVector(side,3.8*sign);
        point.y -= 4.3 * Math.sin(t*Math.PI);
        path.push(point);
      }
    }
    path.push(supports.at(-1).clone().addScaledVector(side,3.8*sign));
    for (let i = 1; i < path.length; i++) line.beam(iron,path[i-1],path[i],.14);
    const curve = new T.CatmullRomCurve3(path);
    const car = cabin.clone();
    car.rotation.y = Math.atan2(direction.x,direction.z);
    scene.add(car);
    cars.push({curve,car,sign});
  }
  scene.add(line.finish());
  return time => {
    for (const {curve,car,sign} of cars) curve.getPointAt(.5 + .498*sign*Math.sin(time*.021),car.position);
  };
}

// Sample the animal rigs once, then share posed geometry across all pastures.
async function grazingModel(loader, url, height, animation) {
  const file = await loader.loadAsync(url);
  const clip = file.animations.find(item => item.name.endsWith(animation));
  if (clip) {
    const mixer = new T.AnimationMixer(file.scene);
    mixer.clipAction(clip).play();
    mixer.update(clip.duration * .48);
  }
  file.scene.updateMatrixWorld(true);
  const animal = assembly();
  const point = V();
  file.scene.traverse(part => {
    if (!part.isMesh) return;
    const geometry = part.geometry.clone();
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      part.getVertexPosition(i,point).applyMatrix4(part.matrixWorld);
      pos.setXYZ(i,point.x,point.y,point.z);
    }
    animal.part(geometry,part.material.color,V(),V(1,1,1));
  });
  const geometry = animal.finish().geometry;
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox;
  const center = bounds.getCenter(V());
  const scale = height / bounds.getSize(V()).y;
  geometry.translate(-center.x,-bounds.min.y,-center.z);
  geometry.scale(scale,scale,scale);
  return geometry;
}

export async function createScenery({scene, loader, assetUrl, pastures, lighthouse, lake, riverX, riverY, riverBank, coastX,
  groundHeight, nearestRoad, waterHeight, barriers, hash, roads}) {
  const tower = beacon();
  const base = groundHeight(lighthouse.x,lighthouse.z);
  tower.position.set(lighthouse.x,base,lighthouse.z);
  scene.add(tower);
  barriers.push({...lighthouse,r:6});
  const light = new T.Mesh(new T.SphereGeometry(.92,10,6),new T.MeshBasicMaterial({color:'#fff4bb'}));
  tower.add(light);

  const coast = assembly();
  for (let i = 0; i < 165; i++) {
    const z = -2800 + hash(i,11)*5450;
    const x = coastX(z) - 25 - hash(i,27)**2*175;
    const size = 4 + hash(i,39)**3*25;
    coast.part(stone,'#676b68',V(x,-size*.22,z),V(size,size*(.58+hash(i,8)),size*1.25));
  }
  scene.add(coast.finish());
  const boats = [];
  for (const [x,z,scale,color] of [[-144,1890,1,red],[88,1794,.87,'#d78936'],[25,1975,1.23,'#2b7589'],
    [-3450,-610,1.9,red],[-3530,-390,1.45,ivory],[-3490,920,1.7,'#c87337'],[-3430,-1830,1.65,ivory]]) {
    const boat = sailboat(color);
    boat.scale.setScalar(scale);
    boat.position.set(x,0,z);
    scene.add(boat);
    boats.push({boat,x,z,level:x < -3200 ? 0 : lake.y});
  }
  const pier = assembly();
  for (let i = 0; i <= 76; i++) {
    const z = 2107 - i * .72;
    pier.box(i%3 ? timber : '#a17950',-37,lake.y+.92,z,3.4,.26,.7);
    if (i%7 === 0) for (const side of [-1,1]) pier.box('#5f4433',-37+side*1.52,lake.y-2,z,.33,7.9,.33);
  }
  scene.add(pier.finish());
  const shore = assembly();
  function reeds(x,z,level,seed) {
    const ground = groundHeight(x,z);
    if (ground < level-.7 || ground > level+1.6 || nearestRoad(x,z,9)) return;
    if (hash(seed,25) < .24) {
      const size = .27 + hash(seed,2)*1.3;
      shore.part(stone,'#948978',V(x,ground-.1,z),V(size*1.6,size*.75,size));
      return;
    }
    for (let k = 0; k < 5; k++) {
      const stem = V(x+hash(seed,k)-.5,ground-.18,z+hash(k,seed)-.5);
      const tip = stem.clone().add(V(hash(seed+2,k)*.53,.81+hash(k+2,seed)*.88,.18));
      shore.beam(k%2 ? '#a8a04a' : '#788646',stem,tip,.06);
      if (k === 1) shore.beam('#946033',tip,tip.clone().add(V(.04,.31,0)),.09);
    }
  }
  for (let i = 0; i < 1650; i++) {
    const angle = tau*hash(i,411);
    if (Math.sin(7*angle) < -.5) continue;
    const r = .96 + hash(i,361)*.081;
    const z = lake.z + Math.sin(angle)*r*lake.length;
    const x = lake.x + Math.cos(angle)*r*lake.width - 27*Math.sin((z-lake.z)/85);
    reeds(x,z,lake.y,i);
  }
  for (let i = 0; i < 1900; i++) {
    const z = hash(i,43)*2010 - 480;
    const x = riverX(z) + Math.sign(Math.sin(z*.072))*(riverBank(z)+hash(i,42)*5-2);
    reeds(x,z,riverY(z),i);
  }
  scene.add(shore.finish());

  const balloons = [];
  for (const [x,y,z,colors] of [
    [-112,234,-197,[red,'#e5a041',ivory,red]], [822,220,573,['#186574',ivory,'#d78d35','#337c8a']],
    [-1920,302,1290,['#ce632f','#902f33',ivory,'#bd3737']], [2220,309,1270,['#214859',red,ivory,'#327288']]
  ]) {
    const model = balloon(colors);
    balloons.push({model,x,y,z});
    scene.add(model);
  }
  const lifts = [
    ropeway(scene,groundHeight,nearestRoad,barriers,V(-203,0,-209),V(520,0,-529)),
    ropeway(scene,groundHeight,nearestRoad,barriers,V(2030,0,-1050),V(2190,0,-2210))
  ];

  addRoadsideDetails(scene,roads,groundHeight,nearestRoad,waterHeight,hash);
  const herds = await Promise.all([
    grazingModel(loader,assetUrl('cow.glb'),1.47,'Eating'),
    grazingModel(loader,assetUrl('sheep.glb'),1.06,'Idle')
  ]);
  for (const [index,field] of pastures.entries()) {
    const {center,along,side} = field;
    const at = (u,v) => {
      const p = center.clone().addScaledVector(along,u).addScaledVector(side,v);
      p.y = groundHeight(p.x,p.z);
      return p;
    };
    const fence = assembly();
    for (const [u,v,du,dv,count] of [[-24,-14,4,0,12],[-24,14,4,0,12],[-24,-14,0,4,7],[24,-14,0,4,7]]) {
      for (let i = 0; i < count; i++) {
        const a = at(u+du*i,v+dv*i), b = at(u+du*(i+1),v+dv*(i+1));
        if (nearestRoad(a.x,a.z,8) || nearestRoad(b.x,b.z,8)) continue;
        fence.box(timber,a.x,a.y+.56,a.z,.22,1.52,.22);
        barriers.push({x:a.x,z:a.z,r:.16});
        for (const h of [.46,1.07]) fence.beam('#ab8156',a.clone().add(V(0,h,0)),b.clone().add(V(0,h,0)),.15);
      }
    }
    const sheep = index%2;
    if (!sheep) {
      const bale = new T.CylinderGeometry(1.05,1.05,2.1,14);
      const roll = new T.Quaternion().setFromUnitVectors(V(0,1,0),side);
      for (const [u,v] of [[-21,-11],[-17,-10],[19,9]]) {
        const p = at(u,v);
        p.y += .93;
        fence.part(bale,'#d4aa59',p,V(1,1,1),roll);
        for (const sign of [-1,1]) {
          fence.part(bale,'#9b7943',p.clone().addScaledVector(side,sign*.59),V(1.02,.04,1.02),roll);
        }
        barriers.push({x:p.x,z:p.z,r:1});
      }
    }
    const herd = new T.InstancedMesh(herds[sheep],paint,sheep ? 14 : 8);
    const animal = new T.Object3D();
    for (let i = 0; i < herd.count; i++) {
      const u = (i%4-1.5)*9 + hash(index,i)*4;
      const v = (Math.floor(i/4) - (sheep ? 1.5 : .5))*5.4 + hash(i,index)*3;
      animal.position.copy(at(u,v));
      animal.rotation.y = hash(i+82,index)*tau;
      animal.scale.setScalar(.78 + hash(i+40,index)*.39);
      animal.updateMatrix();
      herd.setMatrixAt(i,animal.matrix);
      barriers.push({x:animal.position.x,z:animal.position.z,r:sheep ? .45 : .95});
    }
    scene.add(fence.finish(),herd);
  }
  return time => {
    const angle = time*1.45;
    light.position.set(Math.sin(angle)*2,29.4,Math.cos(angle)*2);
    for (const {model,x,y,z} of balloons) {
      model.position.set(x+Math.sin(time*.021+x)*46,y+Math.sin(time*.095+x)*6,z+Math.cos(time*.018+z)*31);
      model.rotation.y = time*.016;
    }
    for (const {boat,x,z,level} of boats) {
      const phase = time*.024 + z;
      boat.position.set(x+Math.cos(phase)*30,level+.11*Math.sin(time*1.4+x),z+Math.sin(phase)*30);
      boat.rotation.set(.025*Math.sin(time+x),-phase,.053*Math.sin(time*1.7+x));
    }
    for (const lift of lifts) lift(time);
  };
}

function addRoadsideDetails(scene,roads,groundHeight,nearestRoad,waterHeight,hash) {
  const flower = new T.OctahedronGeometry(1);
  const stem = new T.BufferGeometry();
  stem.setAttribute('position',new T.Float32BufferAttribute([-.02,0,0,.02,0,0,0,1,0,0,0,-.02,0,0,.02],3));
  stem.setIndex([0,1,2,3,4,2]);
  const palette = ['#e9b23c','#faf1cb','#b999db','#f5e1b5'];
  const sample = new Float32Array(7);
  for (const road of roads) {
    const points = road.points;
    for (let start = 1; start < points.length - 1; start += 140) {
      const patch = assembly();
      for (let i = start; i < Math.min(points.length-1,start+140); i += 7) {
        const p = points[i];
        const along = points[i+1].clone().sub(p).normalize();
        const side = V(along.z,0,-along.x).multiplyScalar(hash(i,17) > .5 ? 1 : -1);
        const center = p.clone().addScaledVector(side,road.width/2+3+hash(i,2)*5);
        const high = p.y > 340;
        const color = palette[Math.floor(hash(start,i)*palette.length) % palette.length];
        for (let k = 0; k < (high ? 5 : 11); k++) {
          const q = center.clone().addScaledVector(along,hash(i,k)*13-6.5).addScaledVector(side,hash(k,i)*4-2);
          const h = groundHeight(q.x,q.z,sample);
          if (sample[6] > .8 || h < waterHeight(q.x,q.z)+.1 || nearestRoad(q.x,q.z,6)) continue;
          if (high) {
            const size = .15 + hash(i+5,k)**3*1.6;
            patch.part(stone,k%2 ? '#81786e' : '#655e5b',V(q.x,h,q.z),V(size,size*.74,size*.83));
          } else {
            const top = .27+hash(i+3,k)*.38;
            patch.part(stem,'#788345',V(q.x,h,q.z),V(1,top,1));
            patch.part(flower,k%4 ? color : ivory,V(q.x,h+top,q.z),V(.12,.09,.12));
          }
        }
      }
      const strip = patch.finish();
      strip.userData.lightweight = true;
      if (strip.geometry.attributes.position.count) scene.add(strip);
    }
  }
}
