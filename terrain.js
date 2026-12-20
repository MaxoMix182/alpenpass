import {createAudio} from './sound.js';
const audio=createAudio();
import {createDriver} from './drive.js';
let driver;
const treeMatrices=[], barriers=[{x:150,z:835,r:1.55}];
import * as T from 'three';
import { GLTFLoader } from './vendor/three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from './vendor/three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from './vendor/three/examples/jsm/libs/meshopt_decoder.module.js';

const viewport = document.querySelector('#viewport');
const status = document.querySelector('#status');
const scene = new T.Scene();
const haze = new T.Color('#b5cdd1');
scene.fog = new T.FogExp2(haze, 0.00087);
const camera = new T.PerspectiveCamera(54, 1, 0.55, 4600);
const loader = new GLTFLoader();
const textureLoader = new T.TextureLoader();
const assetUrl = name => globalThis.alpenAssets?.[name] ?? './assets/' + name;
const decoderManager = new T.LoadingManager();
decoderManager.setURLModifier(url => globalThis.alpenAssets?.[url.replace('./assets/', '')] ?? url);
const V = (x, y, z) => new T.Vector3(x, y, z);
const clamp = T.MathUtils.clamp;
const mix = T.MathUtils.lerp;
const smooth = T.MathUtils.smoothstep;
const material = (color, options = {}) => new T.MeshStandardMaterial({ color, roughness: 0.92, ...options });

let seed = 19395;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}

function hash(x, z) {
  let value = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
}

function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const a = smooth(x - ix, 0, 1), b = smooth(z - iz, 0, 1);
  return mix(mix(hash(ix, iz), hash(ix + 1, iz), a), mix(hash(ix, iz + 1), hash(ix + 1, iz + 1), a), b);
}

const passNodes = [
  [134, 15, 520], [122, 13, 385], [158, 17, 290], [149, 16, 215],
  [109, 13, 144], [104, 13, 58], [132, 17, -34], [173, 25, -111],
  [179, 32, -193], [174, 46, -286], [214, 62, -371], [285, 72, -386],
  [288, 80, -340], [237, 90, -292], [255, 101, -232], [313, 111, -243],
  [376, 123, -300], [413, 137, -405], [435, 145, -510], [514, 158, -615]
];
const gravelNodes = [
  [109, 13, 144], [86, 11.6, 155], [67, 10.8, 151], [45, 9.9, 137], [24, 9.4, 141], [-7, 9.2, 138],
  [-36, 9.2, 135], [-76, 11, 132], [-100, 14, 122], [-127, 19, 113], [-152, 23, 90], [-148, 29, 57],
  [-183, 41, 12], [-208, 56, -44], [-243, 70, -74], [-282, 85, -55],
  [-311, 99, -17], [-345, 109, -28], [-367, 113, -52]
];

function route(nodes, width) {
  const curve = new T.CatmullRomCurve3(nodes.map(([x, y, z]) => V(x, y, z)));
  curve.arcLengthDivisions = nodes.length * 40;
  const points = curve.getSpacedPoints(Math.ceil(curve.getLength() / 2.4));
  const lengths = [0];
  points.slice(1).forEach((point, index) => lengths.push(lengths[index] + point.distanceTo(points[index])));
  return { curve, points, lengths, width };
}
const pass = route(passNodes, 9.4);
const gravel = route(gravelNodes, 7.2);
const east = route([
  passNodes.at(-1), [620, 150, -670], [745, 133, -610], [786, 112, -454],
  [925, 93, -355], [1100, 76, -320], [1210, 70, -206], [1170, 62, -75],
  [1015, 58, 12], [951, 63, 180], [1050, 74, 335], [1130, 87, 510],
  [1050, 85, 672], [850, 69, 742], [743, 56, 875], [553, 40, 1000],
  [391, 24, 959], [240, 14, 847], [172, 12, 704], passNodes[0]
], 9.4);
const west = route([
  gravelNodes.at(-1),[-418,121,-82],[-469,127,-78],[-520,124,-115],
  [-573,115,-126],[-610,107,-88],[-645,102,-54],[-653,97,8],[-710,95,34],
  [-724,94,84],[-779,91,124],[-841,88,108],[-901,85,125],[-933,80,183],
  [-1040,72,194],[-1100,66,234],[-1113,63,295],[-1168,58,343],[-1150,56,405],
  [-1088,51,433],[-1067,48,494],[-1017,44,524],[-941,43,498],[-873,46,514],
  [-823,48,555],[-801,50,612],[-747,51,633],[-722,51,676],[-741,50,733],
  [-692,47,780],[-642,44,869],[-558,39,889],[-509,35,943],[-472,32,937],
  [-405,26,892],[-363,22,895],[-312,18,852],[-252,14,838],[-199,10,862],
  [-152,8,858],[-118,7.6,832],[-84,7,837],[-58,7,847],[-44,7,847],[24,7,847],
  [58,7,840],[83,7.5,845],[103,8,850],[125,9,845],[144,9.6,843],
  [166,10.3,848],[195,11.7,852],[216,12.8,846],[240,14,847]
],7.2);
const ridgeRoad = route([
  passNodes[2], [182, 17.2, 295], [257, 29, 325], [335, 48, 411], [480, 67, 412],
  [602, 83, 293], [674, 76, 158], [804, 62, 94], [951, 63, 180]
], 8.4);
const forestRoad = route([
  gravelNodes[7],[-87,12,175],[-125,15,204],[-136,18,244],[-175,20,272],
  [-237,25,281],[-260,28,315],[-305,32,340],[-362,35,328],[-394,38,289],
  [-439,41,295],[-485,43,347],[-544,45,338],[-586,47,354],[-605,48,399],
  [-653,48,427],[-682,47,477],[-744,46,489],[-773,47,537],[-823,48,555]
],6.8);
// Match the elevation of the main village road at every junction.
function villageLane(nodes) {
  return route(nodes.map(([x,z])=>{
    const p=west.points.reduce((a,b)=>Math.abs(a.x-x)<Math.abs(b.x-x)?a:b);
    return [x,p.y,z];
  }),4.6);
}
const northLane=villageLane([[58,840],[63,826],[82,815],[93,801],[112,797],[127,809],[124,829],[125,845]]);
const southLane=villageLane([[83,845],[80,867],[96,883],[117,882],[137,870],[159,877],[173,889],[192,883],[195,852]]);
const lanes=[northLane,southLane,
  villageLane([[144,843],[161,831],[165,814],[182,802],[196,779]]),
  villageLane([[117,882],[123,897],[145,907],[151,923]])];
const roads = [pass, gravel, east, west, ridgeRoad, forestRoad,...lanes];
const dirtRoads = new Set([gravel, west, forestRoad]);
const riverX = z => -28 + 33 * Math.sin(z * 0.0092 + 0.9) + 15 * Math.sin(z * 0.021 - 1.2)
  - 36 * Math.exp(-(((z - 140) / 85) ** 2));
const riverY = z => 3.2 - (z - 140) * 0.009 + 2.45 * (1 - smooth(z, 91, 96)) + 1.15 * (1 - smooth(z, 83, 87));
const riverWidth = z => 11.6 + 4.2 * (0.5 + 0.5 * Math.sin(z * 0.024));

const lodge = { x: -100, z: 92, y: 15 };

function forestDensity(x, z) {
  // Break up the long stands with small clearings and irregular margins.
  const u = x + 65 * (noise(x / 82, z / 97) - .5);
  const v = z + 82 * (noise(x / 113 + 9, z / 67) - .5);
  const corridor = Math.abs(x - riverX(z));
  const belt = smooth(corridor, 16, 51) * (1 - smooth(corridor, 1270, 1490));
  const canopy = noise(u / 108 + 15, v / 179 - 7) * .53
    + noise(u / 55 - 8, v / 72) * .31 + noise(x / 18, z / 19) * .16;
  const clearing = smooth(Math.hypot((x - lodge.x) * .71, z - lodge.z), 18, 45);
  const westBank = smooth(-x, 30, 75) * smooth(-z, -70, 65);
  const gap = smooth(Math.hypot(x - 30, z - 180), 35, 54);
  return belt * clearing * gap * smooth(canopy + .09 * westBank, .405, .59);
}

function meadowDensity(x, z) {
  const mottling = noise(x / 27 + 8, z / 23 - 13);
  const pocket = smooth(noise(x / 86 - 3, z / 90), 0.25, 0.74);
  return smooth(mottling * 0.65 + pocket * 0.35, 0.33, 0.76);
}

const roadBins = new Map();
const binSize = 26;
const key = (x, z) => Math.floor(x / binSize) + ',' + Math.floor(z / binSize);
for (const road of roads) {
  for (let i = 1; i < road.points.length; i++) {
    const a = road.points[i - 1], b = road.points[i];
    const bridge = (road === gravel && (a.x + b.x) / 2 < 9 && (a.x + b.x) / 2 > -52)
      || (road === west && Math.abs(a.x - riverX(847)) < 29);
    const segment = { a, b, bridge, dirt:dirtRoads.has(road)||lanes.includes(road), width: road.width };
    const id = key(a.x, a.z);
    if (!roadBins.has(id)) roadBins.set(id, []);
    roadBins.get(id).push(segment);
  }
}

function nearestRoad(x, z, maxDistance = 36, includeBridge = true) {
  let best = null, closest = maxDistance ** 2;
  const bx = Math.floor(x / binSize), bz = Math.floor(z / binSize);
  const radius = Math.ceil(maxDistance / binSize);
  for (let dx = -radius; dx <= radius; dx++) {
    for (let dz = -radius; dz <= radius; dz++) {
      for (const segment of roadBins.get((bx + dx) + ',' + (bz + dz)) ?? []) {
        if (segment.bridge && !includeBridge) continue;
        const { a, b } = segment, sx = b.x - a.x, sz = b.z - a.z;
        const t = clamp(((x - a.x) * sx + (z - a.z) * sz) / (sx * sx + sz * sz), 0, 1);
        const distance = (x - mix(a.x, b.x, t)) ** 2 + (z - mix(a.z, b.z, t)) ** 2;
        if (distance < closest) {
          closest = distance;
          best = { distance: Math.sqrt(distance), y: mix(a.y, b.y, t), bridge:segment.bridge, dirt:segment.dirt, width: segment.width };
        }
      }
    }
  }
  return best;
}

const hill = (x, z, cx, cz, wx, wz, height) => height * Math.exp(-(((x - cx) / wx) ** 2 + ((z - cz) / wz) ** 2));
function heightAt(x, z, grade = true) {
  const distance = Math.abs(x - riverX(z));
  const channel = riverWidth(z);
  const hills =
    hill(x, z, 672, -551, 325, 280, 139) +
    hill(x, z, 1170, -180, 370, 323, 68) +
    hill(x, z, 1130, 538, 325, 411, 86) +
    hill(x, z, 536, 854, 300, 312, 56) +
    hill(x, z, -910, 115, 448, 321, 83) +
    hill(x, z, -680, 698, 440, 492, 52) +
    hill(x, z, -1410, 520, 200, 425, 206) +
    hill(x, z, 1480, 280, 173, 584, 215) +
    hill(x, z, 45, 1360, 1020, 182, 180) +
    hill(x, z, -433, -62, 189, 300, 146) +
    hill(x, z, -425, -554, 245, 400, 225) +
    hill(x, z, 408, -415, 180, 352, 166) +
    hill(x, z, 539, 230, 185, 322, 106) +
    hill(x, z, 42, -806, 270, 234, 117) +
    hill(x, z, -32, -1320, 620, 280, 100);
  const detail = (noise(x / 70, z / 70) - 0.45) * 15 + (noise(x / 22, z / 22) - 0.5) * 3.8;
  const meadow = 7.2 - (z - 140) * .009 + hill(x, z, -133, 211, 57, 34, 8) + hill(x, z, 63, 24, 33, 75, 4) + hills * mix(0.035, 1, smooth(distance, 12, 142))
    + detail * mix(0.35, 1, smooth(distance, 20, 180));
  let y = mix(riverY(z) - 2.5, Math.max(riverY(z) + 2.8, meadow), smooth(distance, channel * 0.62, channel * 0.9 + 12));
  if(grade) y=terrace(x,z,y);
  const near = grade ? nearestRoad(x, z, 43, false) : null;
  if (near) {
    const blend = Math.max(smooth(near.distance, near.width / 2 + 7, 42),
      1 - smooth(distance, channel * 0.76, channel * 1.15));
    y = mix(near.y - 0.42, y, blend);
  }
  return mix(lodge.y, y, smooth(Math.hypot(x - lodge.x, z - lodge.z), 11, 23));
}

const buildingFiles = ['BH2XHWUNmF','dcPho4SUA3','he3p42mUTH','x3ZcGn3jr4','uAR7KqQgxC','HTx7PZt6Zm'];
const plots = [];
let villageCount;
function layOutVillage() {
  function plot(type, width, x, z, p, twist=0) {
    const y = p.y - .22;
    plots.push({type,width,x,y,z,p,yaw:Math.atan2(p.x-x,p.z-z)+twist});
  }
  const streets=[west,northLane,southLane,lanes[2],lanes[3]];
  // A church green, a bend with a pair of inns, and outlying farmyards.
  for(const [x,z,type,width,street,angle] of [
    [74,832,4,9,0,.22],[96,828,0,14,1,-.28],[112,836,1,11,0,.08],
    [143,822,6,12,0,-.17],[177,832,3,18,3,.18],[202,830,0,14,0,.31],
    [96,864,1,12,2,-.12],[117,865,3,15,0,-.17],[160,861,0,12,0,.23],
    [141,855,2,10,0,.18],[180,868,1,14,2,-.24],[210,877,5,9,2,.15],
    [62,810,1,12,1,.22],[75,798,0,12,1,-.3],[99,788,4,9,1,.26],
    [119,781,3,16,1,.04],[137,796,1,13,1,-.18],[109,814,5,9,1,.28],
    [157,796,4,10,3,-.08],[178,785,0,13,3,.34],[195,807,1,13,3,-.25],
    [173,768,5,8,3,.22],[58,861,0,13,2,.29],[66,878,1,12,2,.01],
    [89,897,4,10,2,-.13],[109,904,0,14,4,.26],[135,889,1,12,4,.19],
    [147,896,5,8,4,-.23],[167,910,3,16,2,-.19],[194,897,4,11,2,.24],
    [134,922,0,12,4,.26],[176,816,5,8,3,-.28]
  ]){
    const p=streets[street].points.reduce((a,b)=>Math.hypot(a.x-x,a.z-z)<Math.hypot(b.x-x,b.z-z)?a:b);
    plot(type,width,x,z,p,angle);
  }
  villageCount=plots.length;
  for(const [road,t,type] of [[ridgeRoad,.53,4],[east,.18,5],[east,.58,4],[west,.12,4],[west,.42,5],[forestRoad,.64,4],[west,.68,5]]) {
    let best, score=Infinity;
    for(let i=-16;i<=16;i+=2) for(const offset of [-35,29,-24,42]) {
      const index=Math.round(t*road.points.length)+i,p=road.points[index];
      const d=road.points[index+1].clone().sub(p).normalize();
      const x=p.x+d.z*offset,z=p.z-d.x*offset;
      if(nearestRoad(x,z,20)) continue;
      const cost=Math.abs(i)*.055+Math.max(...[-8,8].flatMap(a=>[-8,8].map(b=>Math.abs(heightAt(x+a,z+b)-p.y))));
      if(cost<score){score=cost;best=[x,z,p];}
    }
    if(best) plot(type,type===4?11:9,...best);
  }
}
function occupied(x,z,margin=0){
  return plots.some(b=>Math.abs(x-b.x)<52 && Math.abs(z-b.z)<52 &&
    (Math.hypot(x-b.x,z-b.z)<b.width*.63+margin ||
     new T.Line3(V(b.x,0,b.z),V(b.p.x,0,b.p.z)).closestPointToPoint(V(x,0,z),true,V()).distanceTo(V(x,0,z))<1.6+margin));
}
function terrace(x,z,y) {
  for(const b of plots){
    if(Math.abs(x-b.x)>25 || Math.abs(z-b.z)>25)continue;
    const r=b.width*.61;
    y=mix(b.y,y,smooth(Math.hypot(x-b.x,z-b.z),r,r+10));
  }
  return y;
}
layOutVillage();

async function buildVillage(){
  const models=await Promise.all(buildingFiles.map(id=>loadAsset(id+'.glb')));
  const stone=material('#928578'), plaster=material('#ffedc7'), slate=material('#435960'), oak=material('#65432c'), path=material('#ba9e72');
  for(const [i,b] of plots.entries()){
    const {x,y,z,width,type,yaw,p}=b;
    const group=new T.Group();
    group.position.set(x,y+.13,z);
    group.rotation.y=yaw;
    scene.add(group);
    function block(X,Y,Z,w,h,d,m){
      const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);
      o.position.set(X,Y,Z);group.add(o);return o;
    }
    if(type===6){
      block(0,3,-2,8,7,13,plaster);
      for(const sign of [-1,1]){
        block(sign*2.35,8,-2,5.9,.45,14.4,slate).rotation.z=-sign*.57;
        for(const Z of [-6,-2,2])block(sign*4,4,Z,.15,3,1.1,slate);
      }
      const gable=new T.Mesh(new T.CylinderGeometry(4.6,4.6,13,3),plaster);
      gable.rotation.x=Math.PI/2;gable.position.set(0,5,-2);group.add(gable);
      block(0,7,5,5,15,5,plaster);
      block(0,12,5,5.2,2.4,5.2,oak);
      block(0,1.6,7.53,2.2,3.4,.15,oak);
      for(const s of [-1,1]){
        block(s*2.52,6,5,.1,2.4,1,slate);
        block(s*1.58,4.6,7.53,.48,1.3,.12,slate);
      }
      const clock=new T.Mesh(new T.CircleGeometry(1.34,24),slate);
      clock.position.set(0,8.9,7.56);group.add(clock);
      block(0,9.34,7.6,.12,1,.08,plaster);
      block(.31,8.82,7.6,.78,.13,.08,plaster).rotation.z=-.42;
      block(0,3.55,7.8,3.15,.22,1.3,slate);
      const spire=new T.Mesh(new T.ConeGeometry(4.45,10,4),slate);
      spire.position.set(0,19.5,5);spire.rotation.y=Math.PI/4;group.add(spire);
      block(0,25,5,.17,2.5,.17,oak);block(0,25.5,5,1.4,.17,.17,oak);
    }else{
      const model=models[type].clone();
      model.traverse(o=>{
        if(!o.isMesh)return;
        const m=o.material=o.material.clone();
        if(m.name.startsWith('Shed_Roof'))m.color.set('#714031');
        if(m.name.startsWith('Shed_walls'))m.color.set('#a96c3f');
        if(/^RoofTiles/.test(m.name)) m.color.set(['#844830','#514b45','#944c30','#644036'][i%4]);
        if(/Plaster|Beige/.test(m.name))m.color.set(['#eed9ae','#e4c28b','#fff1d2'][i%3]);
      });
      const size=new T.Box3().setFromObject(model).getSize(V());
      const house=fitModel(model,width,size.x>size.z?'x':'z');
      if(type===4)house.rotation.y=Math.PI;
      group.add(house);
      const dims=new T.Box3().setFromObject(house).getSize(V());
      if(type===4){
        const front=dims.z*.42;
        block(0,.35,front,9,.7,2.4,oak);
        block(0,.16,front+1.5,3,.32,.72,stone);
        block(0,2,front,1.6,2.8,1,oak);
        block(.48,1.85,front+.53,.13,.13,.12,plaster);
        for(const s of [-1,1]){
          block(s*3,2.55,front,1.85,1.65,.9,oak);
          block(s*3,2.55,front+.47,1.55,1.35,.1,slate);
          block(s*3,2.55,front+.55,.1,1.45,.1,oak);
          block(s*3,2.55,front+.55,1.65,.1,.1,oak);
          block(s*4.25,2.55,front+.8,.22,4,.22,oak);
        }
        block(0,4.52,front,9.5,.24,2.6,oak);
      }
      block(0,-.52,0,dims.x*.85,1.08,dims.z*.85,stone);
    }
    const length=Math.hypot(x-p.x,z-p.z), points=[], lengths=[];
    const edge=(nearestRoad(p.x,p.z,2)?.width??7)*.41;
    for(let d=0;d<length-edge;d+=.32){
      const bend=Math.sin(Math.PI*d/length)*(hash(x,z)-.5)*Math.min(5,length*.25);
      const a=mix(x,p.x,d/length)+bend*(z-p.z)/length,c=mix(z,p.z,d/length)+bend*(p.x-x)/length;
      points.push(V(a,Math.max(groundHeight(a,c)+.09,p.y+.02-.42*smooth(length-d,edge+1,edge+5)),c));lengths.push(d);
    }
    ribbon(points,lengths,path,type===6?4.7:1.55+hash(x,z)*1.25);
  }
  // Worn fan of gravel between the church steps and the road, with a stone trough.
  const square=[],faces=[],shades=[];
  for(let ring=0;ring<=5;ring++) for(let i=0;i<32;i++){
    const a=2*Math.PI*i/32, r=ring/5*(.92+.15*noise(Math.cos(a)*3,Math.sin(a)*3));
    const x=144+Math.cos(a)*11.8*r,z=836+Math.sin(a)*8.3*r;
    const h=groundHeight(x,z)+.11;
    square.push(x,h,z);
    const color=new T.Color('#bda981').multiplyScalar(.82+.24*hash(ring,i));
    shades.push(color.r,color.g,color.b);
    const j=ring*32+i,k=ring*32+(i+1)%32;
    if(ring<5)faces.push(j,k,j+32,k,k+32,j+32);
  }
  mesh(square,faces,material('#ffffff',{vertexColors:true}),shades);
  const well=groundHeight(150,835);
  for(const [r,h,y,m] of [[1.63,.88,.36,stone],[1.35,.09,.82,material('#507a7a')],[.26,2,1.05,stone]]){
    const piece=new T.Mesh(new T.CylinderGeometry(r,r,h,10),m);
    piece.position.set(150,well+y,835);scene.add(piece);
  }
  // Split rail fences and shrubs bordering the front gardens.
  const rails=[];
  for(const [x,z,dx,dz] of [[85,834,6,6],[129,825,4,7],[155,818,-4,-9],[193,838,11,2],[103,854,6,4],[127,859,6,6],[145,863,6,5],[67,865,1,10],[125,792,8,7],[108,891,-12,-2],[140,914,-9,-5],[181,877,6,-5]]) {
    const n=Math.ceil(Math.hypot(dx,dz)/2.4);
    let prev;
    for(let i=0;i<=n;i++){
      const a=x+dx*i/n,c=z+dz*i/n;
      const v=V(a,groundHeight(a,c),c);
      rails.push(new T.Matrix4().compose(v.clone().add(V(0,.47,0)),new T.Quaternion(),V(.17,1.22,.17)));
      if(prev){
        const d=v.clone().sub(prev);
        for(const h of [.37,.87]) rails.push(new T.Matrix4().compose(v.clone().lerp(prev,.5).add(V(0,h,0)),new T.Quaternion().setFromUnitVectors(V(1,0,0),d.clone().normalize()),V(d.length(),.14,.11)));
      }
      prev=v;
    }
  }
  instances(new T.Mesh(new T.BoxGeometry(),oak),rails);
  viewport.dataset.buildings=String(plots.length);
}

function mesh(positions, indices, surface, colors, uv) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  if (colors) geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  if (uv) geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  if (indices) geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const object = new T.Mesh(geometry, surface);
  scene.add(object);
  return object;
}

// Repeat the strokes across tile edges so no seams appear on long slopes.
function meadowTexture() {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 512;
  const ctx = tile.getContext('2d');
  ctx.fillStyle = '#b7b7b7';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 36000; i++) {
    const x = hash(i, 3) * 512, y = hash(i, 5) * 512;
    const angle = Math.sin(x * Math.PI / 64) + Math.cos(y * Math.PI / 128) + hash(i, 7) * 1.8;
    const length = 5 + hash(i, 9) * 14;
    const dx = Math.cos(angle) * length, dy = Math.sin(angle) * length;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.52)' : 'rgba(52,52,52,.31)';
    for (const ox of [0, x < 256 ? 512 : -512]) {
      for (const oy of [0, y < 256 ? 512 : -512]) {
        const px = x + ox, py = y + oy;
        if (px < -20 || px > 532 || py < -20 || py > 532) continue;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + dx, py + dy);
        ctx.lineTo(px - dy * 0.13, py + dx * 0.13);
        ctx.fill();
      }
    }
  }
  const texture = new T.CanvasTexture(tile);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

const meadowMap = meadowTexture();
function applyMeadowTexture(surface, blades) {
  surface.customProgramCacheKey = () => blades ? 'meadow-blades' : 'meadow-ground';
  surface.onBeforeCompile = shader => {
    shader.uniforms.meadowMap = { value: meadowMap };
    shader.vertexShader = 'varying vec3 meadowPoint;\n' + shader.vertexShader;
    shader.fragmentShader = 'uniform sampler2D meadowMap; varying vec3 meadowPoint;\n' + shader.fragmentShader;
    if (blades) {
      shader.vertexShader = 'attribute vec3 slopeNormal;\n' + shader.vertexShader
        .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalMatrix * slopeNormal;')
        .replace('#include <begin_vertex>', `
          vec3 transformed = position;
          vec3 root = instanceMatrix[3].xyz;
          float visibility = 1. - smoothstep(52., 88., distance(root, cameraPosition));
          transformed.y *= visibility;
          transformed.y -= (1. - visibility) * .14;
        `);
      // The Fab leaf cutout supplies opacity. The meadow supplies its pigment and light.
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <map_fragment>', `
          #ifdef USE_MAP
            vec4 grassSample = texture2D(map, vMapUv);
            diffuseColor.a *= grassSample.a;
            diffuseColor.rgb *= .93 + .22 * grassSample.g;
          #endif
          diffuseColor.rgb *= mix(.75, 1.08, smoothstep(0., .42, meadowPoint.y));
        `)
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal *= faceDirection;');
    }
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>',
      (blades ? 'meadowPoint = (instanceMatrix * vec4(transformed, 1.)).xyz; meadowPoint.y = transformed.y;' : 'meadowPoint = transformed;') +
      '\n#include <project_vertex>');
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 field = meadowPoint.xz;
      float fine = texture2D(meadowMap, field / 5.3).r;
      float coarse = texture2D(meadowMap, mat2(.8,.6,-.6,.8) * field / 27.).r;
      float cover = clamp((diffuseColor.g - diffuseColor.b) * 8., 0., 1.);
      diffuseColor.rgb *= 1. + cover * ((fine - .72) * .95 + (coarse - .72) * .76);
    `);
  };
}

const terrainGrid = { x: -1680, z: -1740, step: 6, cols: 561, rows: 561, positions: null };

function ground() {
  const positions = [], colors = [], indices = [];
  const { x: startX, z: startZ, step, cols, rows } = terrainGrid;
  const green = new T.Color('#708947'), lime = new T.Color('#98aa5b');
  const pine = new T.Color('#465e44'), meadow = new T.Color('#8a9d57');
  const stone = new T.Color('#787d74'), bank = new T.Color('#93866b');
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = startX + i * step + (hash(i, j) - 0.5) * 2.8;
      const z = startZ + j * step + (hash(j, i + 21) - 0.5) * 2.8;
      const y = heightAt(x, z);
      positions.push(x, y, z);
      const patches = noise(x / 44, z / 44);
      const color = green.clone().lerp(lime, smooth(patches, 0.26, 0.8))
        .lerp(meadow, meadowDensity(x, z) * 0.50)
        .lerp(pine, forestDensity(x, z) * 0.77)
        .lerp(stone, smooth(y + noise(x / 28, z / 28) * 40, 137, 232) * 0.86)
        .lerp(bank, 1 - smooth(Math.abs(x - riverX(z)), riverWidth(z) * 0.77, riverWidth(z) * 1.35));
      color.multiplyScalar(0.93 + hash(i, j + 57) * 0.15);
      colors.push(color.r, color.g, color.b);
      if (i < cols - 1 && j < rows - 1) {
        const n = j * cols + i;
        indices.push(n, n + cols, n + 1, n + 1, n + cols, n + cols + 1);
      }
    }
  }
  terrainGrid.positions = positions;
  terrainGrid.colors = colors;
  const surface = material('#ffffff', { vertexColors: true });
  applyMeadowTexture(surface, false);
  const terrain = mesh(positions, indices, surface, colors);
  terrainGrid.normals = terrain.geometry.attributes.normal.array;
  const paint = terrain.geometry.attributes.color;
  const tint = new T.Color(), bedrock = new T.Color();
  for (let i = 0; i < paint.count; i++) {
    const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2];
    const seam = noise((x + y) / 41, (z - y) / 58);
    const fracture = noise(x / 15, z / 19);
    const exposure = smooth(1 - terrainGrid.normals[i * 3 + 1] + .09 * fracture, .15, .36);
    bedrock.set('#676c6b').lerp(new T.Color('#a59880'), seam * .72).multiplyScalar(.76 + fracture * .42);
    tint.fromBufferAttribute(paint, i).lerp(bedrock, exposure);
    paint.setXYZ(i, tint.r, tint.g, tint.b);
    tint.toArray(colors, i * 3);
  }
  return terrain;
}

function groundHeight(x, z, sample) {
  const { x: startX, z: startZ, step, cols, rows, positions } = terrainGrid;
  const i = Math.floor((x - startX) / step), j = Math.floor((z - startZ) / step);
  function triangleHeight(a, b, c) {
    const dx = x - positions[a], dz = z - positions[a + 2];
    const bx = positions[b] - positions[a], bz = positions[b + 2] - positions[a + 2];
    const cx = positions[c] - positions[a], cz = positions[c + 2] - positions[a + 2];
    const determinant = bx * cz - bz * cx;
    const u = (dx * cz - dz * cx) / determinant, v = (bx * dz - bz * dx) / determinant;
    if (u < 0 || v < 0 || u + v > 1) return null;
    if (sample) {
      sample[6] = Math.hypot((positions[b+1]-positions[a+1])*cz - (positions[c+1]-positions[a+1])*bz, bx*(positions[c+1]-positions[a+1])-cx*(positions[b+1]-positions[a+1])) / Math.abs(determinant);
      const { colors, normals } = terrainGrid;
      for (let axis = 0; axis < 3; axis++) {
        sample[axis] = colors[a + axis] * (1 - u - v) + colors[b + axis] * u + colors[c + axis] * v;
        sample[axis + 3] = normals[a + axis] * (1 - u - v) + normals[b + axis] * u + normals[c + axis] * v;
      }
    }
    return positions[a + 1] + u * (positions[b + 1] - positions[a + 1]) + v * (positions[c + 1] - positions[a + 1]);
  }
  for (let row = Math.max(0, j - 1); row <= Math.min(rows - 2, j + 1); row++) {
    for (let col = Math.max(0, i - 1); col <= Math.min(cols - 2, i + 1); col++) {
      const a = (row * cols + col) * 3, b = a + cols * 3;
      const y = triangleHeight(a, b, a + 3) ?? triangleHeight(a + 3, b, b + 3);
      if (y !== null) return y;
    }
  }
  return heightAt(x, z);
}

function ribbon(points, lengths, surface, width, offset = 0, lift = 0, textureScale = 1) {
  const positions = [], indices = [], uv = [];
  points.forEach((point, index) => {
    const direction = points[Math.min(index + 1, points.length - 1)].clone().sub(points[Math.max(0, index - 1)]);
    const side = V(direction.z, 0, -direction.x).normalize();
    const half = typeof width === 'function' ? width(point.z) / 2 : width / 2;
    for (const sign of [-1, 1]) {
      const edge = point.clone().addScaledVector(side, offset + sign * half);
      positions.push(edge.x, edge.y + lift, edge.z);
      uv.push((sign + 1) * 0.5 * half * 2 / textureScale, lengths[index] / textureScale);
    }
    const a = index * 2;
    if (index < points.length - 1) indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  });
  return mesh(positions, indices, surface, undefined, uv);
}

function routePart(road, test) {
  const points = [], lengths = [];
  road.points.forEach((point, i) => {
    if (test(point)) {
      points.push(point);
      lengths.push(road.lengths[i]);
    }
  });
  return { points, lengths };
}

// Wheel decals follow the rendered road triangles, including ruts and camber.
const roadFaces=new Map();
function indexSurface(object){
  const pos=object.geometry.attributes.position.array,idx=object.geometry.index.array;
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
    const min=k=>Math.floor(Math.min(pos[a+k],pos[b+k],pos[c+k])/4);
    const max=k=>Math.floor(Math.max(pos[a+k],pos[b+k],pos[c+k])/4);
    const face={pos,a,b,c};
    for(let x=min(0);x<=max(0);x++)for(let z=min(2);z<=max(2);z++){
      const id=x*2048+z;
      if(!roadFaces.has(id))roadFaces.set(id,[]);
      roadFaces.get(id).push(face);
    }
  }
}
function pavement(x,z,fallback){
  const faces=roadFaces.get(Math.floor(x/4)*2048+Math.floor(z/4));
  let h=-Infinity;
  if(faces)for(const {pos:p,a,b,c} of faces){
    const dx=x-p[a],dz=z-p[a+2],bx=p[b]-p[a],bz=p[b+2]-p[a+2],cx=p[c]-p[a],cz=p[c+2]-p[a+2];
    const det=bx*cz-bz*cx;
    if(Math.abs(det)<1e-8)continue;
    const u=(dx*cz-dz*cx)/det,v=(dz*bx-dx*bz)/det;
    if(u>=0&&v>=0&&u+v<=1)h=Math.max(h,p[a+1]*(1-u-v)+p[b+1]*u+p[c+1]*v);
  }
  return Number.isFinite(h)?h:fallback;
}

function makeTracks() {
  const grit=material('#ffffff',{vertexColors:true});
  const texture=textureLoader.load(assetUrl('gravel.jpg'));
  texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.anisotropy=8;
  grit.map=texture;
  // Use luminance for crushed stone, with separate large and small grain sizes.
  // A seamless coarse aggregate layer keeps stones legible beyond the first few metres.
  const pixels=new Uint8Array(512*512);
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){
    let g=128+(hash(x,y)-.5)*106;
    for(const size of [4,8,16,32]){
      const cellX=Math.floor(x/size),cellY=Math.floor(y/size);
      const u=x/size-cellX,v=y/size-cellY;
      const r=hash(cellX,cellY+size);
      const dist=Math.hypot(u-.3-.4*r,v-.3-.4*hash(cellY,cellX));
      if(dist<.13+.19*r)g+=(hash(cellX+65,cellY)-.55)*180+(v-.5)*95;
    }
    pixels[x+y*512]=clamp(g,0,255);
  }
  const aggregate=new T.DataTexture(pixels,512,512,T.RedFormat);
  aggregate.wrapS=aggregate.wrapT=T.RepeatWrapping;
  aggregate.generateMipmaps=true;
  aggregate.minFilter=T.LinearMipmapLinearFilter;aggregate.magFilter=T.LinearFilter;
  aggregate.anisotropy=8;aggregate.needsUpdate=true;
  grit.onBeforeCompile=shader=>{
    shader.uniforms.aggregate={value:aggregate};
    shader.fragmentShader='uniform sampler2D aggregate;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 chips=texture2D(map,vMapUv).rgb;
      float grain=dot(chips,vec3(.30,.58,.12));
      float fine=texture2D(map,vMapUv*3.1).g;
      float roughStone=texture2D(aggregate,vMapUv*.54).r;
      float fleck=texture2D(aggregate,vMapUv*1.1).r;
      diffuseColor.rgb*=clamp(.42+grain*2.1+fine*.75,.45,1.5)
        *clamp(1.0+1.85*(roughStone-.5)+1.2*(fleck-.5),.22,1.75);
    `);
  };
  const stones=[], hues=[],tufts=[],blades=[];
  function track(road,points=road.points,lengths=road.lengths){
    const village=lanes.includes(road), pos=[],indices=[],uv=[],colors=[];
    const profile=[-1.42,-1.16,-1,-.77,-.56,-.44,-.37,-.31,-.23,-.16,0,.16,.23,.31,.37,.44,.56,.77,1,1.16,1.42];
    const n=profile.length;
    points.forEach((p,i)=>{
      const d=lengths[i],dir=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]);
      const side=V(dir.z,0,-dir.x).normalize();
      const bridge=road===west && Math.abs(p.x-riverX(847))<34;
      const town=village || (road===west && p.x>43);
      const shoulder= noise(d/11,47);
      const half=bridge?3.62:road.width*(town ? .39+.1*shoulder : .29+.21*shoulder);
      const drift=town||bridge?0:(noise(d/11,17)-.5)*1.4+(noise(d/4,13)-.5)*.36;
      const wet=noise(d/12,4);
      const moss=town||bridge?0:smooth(noise(d/26,12),.37,.78);
      for(let j=0;j<n;j++){
        const f=profile[j],u=Math.abs(f);
        const bank=noise(d/6,f<0?14:7);
        const edge=bridge?Math.min(u,1.12):u+(bank-.5)*smooth(u,.5,1.25)*(town?.21:.51);
        const wiggle=town||bridge?0:(hash(i,j<10?1:2)-.5)*.87*smooth(u,.55,1);
        const offset=drift+Math.sign(f)*(edge*half+wiggle);
        const q=p.clone().addScaledVector(side,offset);
        const rut=1-smooth(Math.abs(u-.34-(bank-.5)*.15),.025,.105+.11*wet);
        const wear=town?.24:.29+1.04*noise(d/9,f<0?3:4);
        const rim=smooth(u,.82,1.42);
        const height=p.y+(village?-.035:.025)+wear*((hash(i,j)-.5)*.042-.084*rut+.04*(1-smooth(u,0,.26)));
        q.y=bridge?p.y+.02:mix(height,groundHeight(q.x,q.z)-.055,rim);
        const tint=new T.Color(town?'#b8ab94':'#9e9989');
        tint.lerp(new T.Color('#63452f'),town?.12:wet*wet*.86);
        if(!town&&!bridge)tint.lerp(new T.Color('#71604b'),noise(q.x/1.6,q.z/1.6)**3*.85);
        tint.lerp(new T.Color('#695947'),rut*wear*(.55+wet*.39));
        tint.lerp(new T.Color('#889348'),moss*(1-smooth(u,.03,.29)));
        tint.lerp(new T.Color('#858651'),bridge?0:smooth(u,.52+bank*.4,1.21));
        tint.multiplyScalar(.78+hash(i+57,j)*.4);
        pos.push(q.x,q.y,q.z); colors.push(tint.r,tint.g,tint.b);
        uv.push(offset/3.5,d/3.5);
        const a=i*n+j;
        if(i+1<points.length && j+1<n) indices.push(a,a+n,a+1,a+1,a+n,a+n+1);
      }
      if(bridge||town) return;
      if(moss>.22){
        for(let g=0;g<9;g++){
          const base=p.clone().addScaledVector(side,drift+(hash(i,g)-.5)*.55).addScaledVector(dir.clone().normalize(),(hash(g,i)-.5)*2.3);
          const h=.06+.22*moss*hash(g+3,i);
          for(let l=0;l<4;l++){
            const angle=l*1.65+g;
            const x=base.x+.06*Math.sin(angle),z=base.z+.06*Math.cos(angle);
            const j=tufts.length/3;
            tufts.push(x-.034,base.y-.06,z-.02,x+.034,base.y-.06,z+.02,x+.13*Math.sin(angle),base.y+h,z+.1*Math.cos(angle));
            blades.push(j,j+1,j+2);
          }
        }
      }
      for(let k=0;k<2+17*noise(d/5,42)**2;k++){
        const seed=i*23+k;
        const width=k<2?hash(seed,4)*.21:.6+hash(seed,2)*.36;
        const q=p.clone().addScaledVector(side,drift+(hash(seed,3)>.5?1:-1)*width*half);
        const dz=(hash(seed,7)-.5)*2.35;
        q.addScaledVector(dir.clone().normalize(),dz);
        const r=.022+hash(seed,5)**3*(k<2?.042:.21);
        q.y+=.015;
        stones.push(new T.Matrix4().compose(q,new T.Quaternion().setFromAxisAngle(V(0,1,0),seed),V(r*1.35,r*.61,r)));
        hues.push(new T.Color('#928877').multiplyScalar(.45+hash(seed,9)*1.15));
      }
    });
    indexSurface(mesh(pos,indices,grit,colors,uv));
  }
  for(const test of [p=>p.x>=8,p=>p.x<=-49]){
    const part=routePart(gravel,test);
    track(gravel,part.points,part.lengths);
  }
  for(const road of [west,forestRoad,...lanes])track(road);
  mesh(tufts,blades,material("#869448",{side:T.DoubleSide}));
  const scatter=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),material('#ffffff',{flatShading:true}),stones.length);
  stones.forEach((m,i)=>{scatter.setMatrixAt(i,m);scatter.setColorAt(i,hues[i]);});
  scene.add(scatter);
}

function makeRoutes() {
  const line = material('#e4e6d3');
  const shoulder = material('#a6a18b');
  const asphalt = material('#52595b');
  makeTracks();
  ribbon(pass.points, pass.lengths, shoulder, 11.4, 0, -0.07);
  indexSurface(ribbon(pass.points, pass.lengths, asphalt, pass.width));
  for (const side of [-1, 1]) ribbon(pass.points, pass.lengths, line, 0.13, side * 4.27, 0.04);
  for (let i = 0; i < pass.points.length - 3; i += 5) {
    const part = pass.points.slice(i, i + 3);
    ribbon(part, pass.lengths.slice(i, i + 3), line, 0.16, 0, 0.04);
  }
  const timber = material('#7b573d');
  const timberDark = material('#57453a');
  const stone = material('#898077');
  for (const road of [east,ridgeRoad]) {
    const { points, lengths, width } = road;
    ribbon(points, lengths, shoulder, width + 1.65, 0, -.085);
    indexSurface(ribbon(points, lengths, asphalt, width, 0, .006));
    for (const side of [-1, 1]) ribbon(points, lengths, line, .14, side * (width / 2 - .4), .05);
  }
  const crossing = routePart(west, p => Math.abs(p.x - riverX(847)) < 32);
  const deckCenter = riverX(847);
  box(V(deckCenter, 6.46, 847), [65, .82, 9.2], stone);
  for (const side of [-1, 1]) {
    box(V(deckCenter + side * 16, -.4, 847), [2.4, 13.9, 8.6], stone);
    for (const p of crossing.points) box(V(p.x, 7.52, p.z + side * 4.12), [.18, 1.28, .18], timberDark);
    ribbon(crossing.points, crossing.lengths, timber, .31, side * 4.12, 1.12);
  }
  const span = routePart(gravel, p => p.x < 11 && p.x > -52);
  ribbon(span.points, span.lengths, timberDark, 8.15, 0, -0.23);
  for (let i = 0; i < span.points.length - 1; i++) {
    const a = span.points[i], b = span.points[i + 1];
    for (let j = 0; j < 5; j++) {
      const p = a.clone().lerp(b, j / 5);
      const plank = box(p, [0.47, 0.19, 8.15], j === 0 ? timberDark : timber);
      plank.rotation.y = Math.atan2(a.z - b.z, b.x - a.x);
    }
    if (i % 3 === 0) {
      const side = V(b.z - a.z, 0, a.x - b.x).normalize();
      for (const sign of [-1, 1]) {
        const post = a.clone().addScaledVector(side, sign * 3.92);
        post.y += 0.61;
        box(post, [0.23, 1.43, 0.23], timberDark);
      }
    }
  }
  for (const sign of [-1, 1]) {
    ribbon(span.points, span.lengths, timber, 0.25, sign * 3.92, 1.14);
    ribbon(span.points, span.lengths, timberDark, 0.15, sign * 3.92, 0.61);
  }
  for (const point of [span.points[1], span.points.at(-2)]) {
    box(V(point.x, point.y - 1.7, point.z), [3.1, 3.2, 8.2], stone);
  }
  for (const point of [span.points[7], span.points.at(-8)]) {
    box(V(point.x, point.y - 3.8, point.z), [1.35, 7.4, 7.4], timberDark);
  }
}

function box(position, dimensions, surface) {
  const object = new T.Mesh(new T.BoxGeometry(...dimensions), surface);
  object.position.copy(position);
  scene.add(object);
  return object;
}

const waterTime = { value: 0 };
function buildAlm() {
  const wood = material('#835135'), trim = material('#432e24');
  const roof = material('#934934'), stone = material('#a89980');
  const glass = material('#33484a'), shutters = material('#315244');
  const house = new T.Group();
  house.position.set(lodge.x, lodge.y, lodge.z);
  house.rotation.y = .79;
  scene.add(house);
  function part(x, y, z, width, height, depth, finish) {
    const piece = box(V(x, y, z), [width, height, depth], finish);
    house.add(piece);
    return piece;
  }
  part(0, -.38, 0, 12.5, 2.4, 9.5, stone);
  part(0, 2.65, 0, 12, 3.9, 9, wood);
  for (let i = 0; i < 12; i++) {
    part(0, 4.7 + i * .215, 0, 12 - i, .23, 9, wood);
  }
  for (const sign of [-1, 1]) {
    part(sign * 3.5, 5.79, 0, 7.92, .35, 11.6, roof).rotation.z = -sign * .418;
    part(sign * 6.98, 4.12, 0, .24, .38, 11.55, trim);
    for (const z of [-4.48, 4.48]) part(sign * 5.95, 2.6, z, .24, 4, .26, trim);
    for (const x of [-3.45, 3.45]) {
      part(x, 2.69, sign * 4.54, 1.65, 1.53, .14, glass);
      part(x, 2.69, sign * 4.64, .1, 1.6, .1, stone);
      part(x, 2.69, sign * 4.64, 1.7, .1, .1, stone);
      for (const side of [-1, 1]) part(x + side * 1.24, 2.69, sign * 4.57, .67, 1.58, .16, shutters);
    }
    part(sign * 6.02, 2.68, 0, .16, 1.6, 2.4, glass);
  }
  part(0, 1.99, 4.57, 1.68, 2.62, .18, trim);
  part(0, 5.43, 4.55, 1.28, 1.04, .18, glass);
  part(0, .35, 5.25, 4, .7, 1.6, stone);
  part(0, .14, 6.35, 4, .28, .75, stone);
  part(-3.2, 6.28, -2.7, .98, 3.48, .98, stone);
  part(-3.2, 8.04, -2.7, 1.25, .22, 1.25, trim);
  const log = new T.CylinderGeometry(.21, .22, 2.5, 8);
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 10 - row; i++) {
      const piece = new T.Mesh(log, wood);
      piece.position.set(7.5, .2 + row * .38, -2 + i * .45 + row * .225);
      piece.rotation.z = Math.PI / 2;
      house.add(piece);
    }
  }
}

function addRockFormations() {
  const blocks = [];
  function rock(x, y, z, width, height, depth, tint, angle = 0) {
    const object = new T.Object3D();
    object.position.set(x, y, z);
    object.rotation.set((random() - .5) * .32, angle, (random() - .5) * .3);
    object.scale.set(width, height, depth);
    object.updateMatrix();
    if(height>.55&&y+height>groundHeight(x,z)+.4){
      const r=Math.min(9,Math.max(width,depth)*.75);
      if(!nearestRoad(x,z,r+4.4)) barriers.push({x,z,r});
    }
    blocks.push({ matrix: object.matrix, color: new T.Color(tint).multiplyScalar(.7 + random() * .52) });
  }
  // Shingle bars on the inside bends and broken ledges across the two drops.
  for (let i = 0; i < 2800; i++) {
    const z = i < 1350 ? 25 + random() * 218 : 660 + random() * 374;
    const side = Math.sin(z * .073) > 0 ? 1 : -1;
    const width = riverWidth(z);
    const x = riverX(z) + side * width * (.55 + random() * .39);
    const radius = .14 + random() ** 3 * .89;
    const y = Math.max(groundHeight(x, z), riverY(z) - .16);
    rock(x, y, z, radius * 1.5, radius * .57, radius, '#aa9e86', random() * 3);
  }
  for (const step of [84, 92]) {
    for (let i = 0; i < 18; i++) {
      const z = step + random() * 3;
      const x = riverX(z) + (i - 8.5) * 1.37;
      const size = .6 + random() * 1.42;
      rock(x, riverY(z) - .55, z, size, size * .82, size * 1.28, '#778080', random());
    }
  }
  const sample = new Float32Array(7);
  for (let i = 0; i < 26400; i++) {
    const outer = i >= 10400;
    const x = outer ? mix(-1460, 1490, random()) : mix(-490, 530, random());
    const z = outer ? mix(-930, 1360, random()) : mix(-550, 265, random());
    const y = groundHeight(x, z, sample);
    if (occupied(x,z,15) || sample[6] < .54 || y < 25 || nearestRoad(x, z, 15)) continue;
    const patch = noise((x + y * .6) / 86, z / 102) * .68 + noise(x / 29, z / 34) * .32;
    if (patch < .56) continue;
    const r = 1.6 + random() ** 2 * 10;
    const angle = Math.atan2(sample[3], sample[5]) + (random() - .5) * .85;
    rock(x, y - .39 * r, z, r * mix(.8, 1.68, random()), r * mix(.64, 1.5, random()), r * .78, '#747671', angle);
    for (let j = 0; j < 4; j++) {
      const down = r + random() * 16;
      const tx = x + sample[3] * down + random() * 7 - 3.5;
      const tz = z + sample[5] * down + random() * 7 - 3.5;
      if (nearestRoad(tx, tz, 8)) continue;
      const size = .32 + random() ** 2 * 1.65;
      rock(tx, groundHeight(tx, tz) - size * .2, tz, size, size * .72, size * 1.35, '#948f81', angle);
    }
  }
  for (const [cx, cz] of [[-124, 191], [-164, 220], [71, 37], [13, -105], [-163, -63]]) {
    for (let i = 0; i < 12; i++) {
      const x = cx + random() * 17, z = cz + random() * 13;
      const r = .65 + random() ** 3 * 3.5;
      rock(x, groundHeight(x, z) - .28, z, r * 1.5, r, r * 1.25, '#868373', random());
    }
  }
  for (let i = 0; i < 25; i++) {
    const x = lodge.x - 12 + i * .72, z = lodge.z + 13 - i * .17;
    for (let level = 0; level < 3; level++) {
      rock(x, groundHeight(x, z) + .13 + level * .34, z, .59, .25, .47, '#998f79');
    }
  }
  const surface = material('#ffffff', { flatShading: true });
  for (let variant = 0; variant < 7; variant++) {
    const geometry = variant % 2 ? new T.IcosahedronGeometry(1, 1) : new T.DodecahedronGeometry(1);
    const vertices = geometry.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i);
      const radius = .69 + .65 * noise(x * 2 + variant * 11, z * 2 + y);
      vertices.setXYZ(i, x * radius + y * .23, y * radius, z * radius);
    }
    const stones = new T.InstancedMesh(geometry, surface, Math.ceil((blocks.length - variant) / 7));
    for (let i = variant; i < blocks.length; i += 7) {
      const index = (i - variant) / 7;
      stones.setMatrixAt(index, blocks[i].matrix);
      stones.setColorAt(index, blocks[i].color);
    }
    scene.add(stones);
  }
}

function makeRiver() {
  const points = [], lengths = [];
  for (let z = -1440; z <= 1614; z += 1) {
    points.push(V(riverX(z), riverY(z), z));
    lengths.push(z + 1440);
  }
  const water = new T.ShaderMaterial({
    uniforms: { time: waterTime, haze: { value: haze } },
    vertexShader: `
      varying vec2 channel;
      varying vec3 world;
      void main() {
        channel = vec2(uv.x, uv.y - 1440.);
        world = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
      }`,
    fragmentShader: `
      varying vec2 channel;
      uniform float time;
      uniform vec3 haze;
      varying vec3 world;
      void main() {
        float z = channel.y;
        float width = 1.35 * (13.7 + 2.1 * sin(z * .024));
        float across = channel.x / width;
        float edge = abs(across - .5) * 2.;
        float flow = z - time * 2.25;
        float waves = sin(flow * 1.8 + sin(world.x * .81 + z * .5) * 2.6);
        float ripples = sin(flow * 4.7 + 3. * sin(world.x * 2. + z * .6));
        vec3 color = mix(vec3(.015,.133,.154), vec3(.145,.316,.257), smoothstep(.16,1.,edge + waves * .11));
        float falls = max(1. - smoothstep(1.,5.,abs(z - 95.)), 1. - smoothstep(.5,3.,abs(z - 86.)));
        float froth = smoothstep(.15,.83, .48 + .26 * ripples + .23 * waves + .2 * sin(channel.x * 4.));
        color = mix(color, vec3(.72,.88,.86), falls * (.38 + .62 * froth));
        color += .18 * smoothstep(.82,1.,.51 * ripples + .49 * waves);
        color *= .55 + .45 * smoothstep(3.,6.,abs(world.z - 137. - world.x * .08));
        float df = distance(world, cameraPosition) * .00087;
        gl_FragColor = vec4(mix(color, haze, 1. - exp(-df * df)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  ribbon(points, lengths, water, z => riverWidth(z) * 1.35);
}

function makeSky() {
  const sky = new T.Mesh(new T.SphereGeometry(3400, 40, 24), new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { haze: { value: haze } },
    vertexShader: `
      varying vec3 skyDirection;
      void main() {
        skyDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 skyDirection;
      uniform vec3 haze;
      float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float grain(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash21(i), hash21(i + vec2(1.,0.)), f.x),
          mix(hash21(i + vec2(0.,1.)), hash21(i + vec2(1.,1.)), f.x), f.y);
      }
      void main() {
        vec3 d = normalize(skyDirection);
        vec3 blue = mix(haze, vec3(.105,.32,.49), smoothstep(-.05,.72,d.y));
        vec3 sun = normalize(vec3(-.72,.38,-.58));
        float glow = pow(max(0., dot(sun,d)), 9.);
        blue += glow * vec3(.24,.14,.075);
        vec2 p = d.xz / max(.08, d.y + .09) * 4.8;
        float cloud = .57 * grain(p) + .28 * grain(p * 2.03) + .15 * grain(p * 4.15);
        float cover = smoothstep(.57,.74,cloud) * smoothstep(.045,.15,d.y);
        gl_FragColor = vec4(mix(blue, vec3(.81,.87,.92), cover * .75), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);
  return sky;
}

function fitModel(object, size, axis = 'y') {
  object.updateMatrixWorld(true);
  const bounds = new T.Box3().setFromObject(object);
  const center = bounds.getCenter(V());
  const extent = bounds.getSize(V());
  if (extent[axis] <= 0) throw new Error('Empty model bounds');
  const scale = size / extent[axis];
  const result = new T.Group();
  object.scale.multiplyScalar(scale);
  object.position.add(V(-center.x, -bounds.min.y, -center.z).multiplyScalar(scale));
  result.add(object);
  result.updateMatrixWorld(true);
  return result;
}

async function loadAsset(name) {
  const result = await loader.loadAsync(assetUrl(name));
  const pieces = [];
  result.scene.traverse(part => {
    if (/^Piece_\d+$/.test(part.name)) pieces.push(part);
  });
  pieces.forEach(part => part.removeFromParent());
  return result.scene;
}

async function addMountains() {
  const peaks = [
    { file: 'alpine-peak.glb', size: 1430, x: -473, y: 7, z: -1119, angle: -0.75, rise: 1.35 },
    { file: 'alpine-peak.glb', size: 1500, x: 470, y: 8, z: -1390, angle: 1.92, rise: 1.3 },
    { file: 'alpine-peak.glb', size: 1190, x: -1077, y: 5, z: -1410, angle: 2.45, rise: 1.3 },
    { file: 'forest-ridge.glb', size: 1150, x: -1140, y: 2, z: -790, angle: -0.58, rise: 1.36 },
    { file: 'forest-ridge.glb', size: 1310, x: 1300, y: 0, z: -1000, angle: 0.96, rise: 1.36 },
    { file: 'alpine-peak.glb', size: 1550, x: -936, y: -8, z: 1690, angle: .48, rise: 1.45 },
    { file: 'alpine-peak.glb', size: 1590, x: 870, y: -5, z: 1840, angle: 2.47, rise: 1.3 },
    { file: 'forest-ridge.glb', size: 1250, x: -51, y: 10, z: -1560, angle: 0.02, rise: 1.5 }
  ];
  await Promise.all(peaks.map(async placement => {
    const model = fitModel(await loadAsset(placement.file), placement.size, 'x');
    model.position.set(placement.x, placement.y, placement.z);
    model.scale.y = placement.rise;
    model.rotation.y = placement.angle;
    scene.add(model);
  }));
}

function instances(prototype, transforms, foliage = false) {
  prototype.updateMatrixWorld(true);
  prototype.traverse(part => {
    if (!part.isMesh) return;
    const geometry = part.geometry.clone().applyMatrix4(part.matrixWorld);
    const object = new T.InstancedMesh(geometry, part.material, transforms.length);
    for (let i = 0; i < transforms.length; i++) {
      object.setMatrixAt(i, transforms[i]);
      if (foliage && part.material.alphaTest > 0) {
        const [x, , z] = transforms[i].elements.slice(12);
        const warmth = noise(x / 39, z / 48) * .74 + hash(Math.floor(x), Math.floor(z)) * .26;
        object.setColorAt(i, new T.Color(.6 + warmth * .83, .8 + warmth * .39, 1.12 - warmth * .58));
      }
    }
    object.computeBoundingSphere();
    scene.add(object);
  });
}

function transform(x, y, z, size, angle, spread = 1) {
  const object = new T.Object3D();
  object.position.set(x, y, z);
  object.scale.set(size * spread, size, size * spread);
  object.rotation.y = angle;
  object.updateMatrix();
  return object.matrix;
}

function treeFallback(type) {
  const tree = new T.Group(), trunk = new T.Mesh(
    new T.CylinderGeometry(0.13, 0.26, 4.5, 6), material('#5e4d3e'));
  trunk.position.y = 2.25;
  tree.add(trunk);
  const colors = ['#335b47', '#456d50', '#537455'];
  for (let i = 0; i < 4; i++) {
    const layer = new T.Mesh(new T.ConeGeometry(2.2 - i * 0.41, 3.7 - i * 0.36, 7),
      material(colors[(i + type) % colors.length], { flatShading: true }));
    layer.position.y = 3.4 + i * 1.47;
    layer.rotation.y = i * 0.49;
    tree.add(layer);
  }
  return tree;
}

function rockFallback() {
  return new T.Mesh(new T.IcosahedronGeometry(1, 0), material('#8a8b7b', { flatShading: true }));
}

function fernFallback() {
  const fern = new T.Group();
  const leaf = material('#769252', { side: T.DoubleSide });
  for (let i = 0; i < 5; i++) {
    const frond = new T.Mesh(new T.CircleGeometry(0.4, 4), leaf);
    frond.scale.set(0.32, 1, 1);
    frond.position.y = 0.35;
    frond.rotation.set(0.45, i * 1.26, -0.25);
    fern.add(frond);
  }
  return fern;
}

function grassFallback() {
  const vertices = [], colors = [], indices = [];
  const base = new T.Color('#667a3c'), middle = new T.Color('#899954'), tip = new T.Color('#b6b974');
  for (let i = 0; i < 12; i++) {
    const theta = i * 2.4, along = Math.cos(theta), across = Math.sin(theta);
    const center = 0.08 + (i % 3) * 0.06, width = 0.03 + (i % 4) * 0.009;
    const height = 0.38 + (i % 5) * 0.13;
    const x = along * center, z = across * center;
    const bx = x + along * height * 0.19, bz = z + across * height * 0.19;
    vertices.push(x - across * width, 0, z + along * width,
      x + across * width, 0, z - along * width,
      bx - across * width * 0.55, height * 0.64, bz + along * width * 0.55,
      bx + across * width * 0.55, height * 0.64, bz - along * width * 0.55,
      x + along * height * 0.47, height, z + across * height * 0.47);
    colors.push(base.r, base.g, base.b, base.r, base.g, base.b,
      middle.r, middle.g, middle.b, middle.r, middle.g, middle.b, tip.r, tip.g, tip.b);
    const a = i * 5;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a + 2, a + 3, a + 4);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new T.Mesh(geometry, material('#ffffff', { side: T.DoubleSide, vertexColors: true }));
}

const grassTiles = new Map();
const grassTileSize = 16;
let bladeGeometry, bladeMaterial;

function prepareGrass(prototype) {
  prototype.updateMatrixWorld(true);
  const part = prototype.getObjectByProperty('isMesh', true);
  bladeGeometry = part.geometry.clone().applyMatrix4(part.matrixWorld);
  bladeMaterial = part.material;
  bladeMaterial.vertexColors = false;
  applyMeadowTexture(bladeMaterial, true);
}

function grassTile(left, top) {
  const count = 26;
  const geometry = new T.BufferGeometry();
  geometry.setIndex(bladeGeometry.index);
  for (const [name, attribute] of Object.entries(bladeGeometry.attributes)) geometry.setAttribute(name, attribute);
  const tile = new T.InstancedMesh(geometry, bladeMaterial, count * count);
  const normals = new T.InstancedBufferAttribute(new Float32Array(count * count * 3), 3);
  geometry.setAttribute('slopeNormal', normals);
  tile.count = 0;
  const sample = new Float32Array(6), color = new T.Color(), plant = new T.Object3D();
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < count; j++) {
      const a = left * count + i, b = top * count + j;
      const x = (a + hash(a, b) * .95) * grassTileSize / count;
      const z = (b + hash(b, a + 37) * .95) * grassTileSize / count;
      const y = groundHeight(x, z, sample);
      if (occupied(x,z) || Math.hypot(x - lodge.x, z - lodge.z) < 8 || sample[4] < .67 || y < riverY(z) + .25 || y > 172) continue;
      const road = nearestRoad(x, z, 7);
      if (road && road.distance < road.width * (road.dirt ? .43 : .5) + (road.dirt ? 0 : 1.2)) continue;
      const width = .84 + hash(a + 11, b) * .42;
      const height = (.63 + hash(a, b + 51) * .55) * (.72 + meadowDensity(x, z) * .5);
      plant.position.set(x, y - .075, z);
      plant.rotation.y = hash(a + 9, b - 21) * Math.PI * 2;
      plant.scale.set(width, height, width);
      plant.updateMatrix();
      const index = tile.count++;
      tile.setMatrixAt(index, plant.matrix);
      tile.setColorAt(index, color.fromArray(sample));
      normals.setXYZ(index, sample[3], sample[4], sample[5]);
    }
  }
  tile.receiveShadow = true;
  scene.add(tile);
  return tile;
}

function updateGrass() {
  if (!bladeGeometry) return;
  const active = new Set();
  let total = 0;
  const cx = Math.floor(camera.position.x / grassTileSize);
  const cz = Math.floor(camera.position.z / grassTileSize);
  for (let i = cx - 6; i <= cx + 6; i++) {
    for (let j = cz - 6; j <= cz + 6; j++) {
      const x = (i + .5) * grassTileSize, z = (j + .5) * grassTileSize;
      if (Math.abs(x) > 1660 || z > 1600 || z < -1720) continue;
      if (camera.position.distanceTo(V(x, groundHeight(x, z), z)) > 103) continue;
      const id = i + ',' + j;
      active.add(id);
      if (!grassTiles.has(id)) grassTiles.set(id, grassTile(i, j));
      total += grassTiles.get(id).count;
    }
  }
  for (const [id, tile] of grassTiles) {
    if (active.has(id)) continue;
    scene.remove(tile);
    tile.dispose();
    tile.geometry.dispose();
    grassTiles.delete(id);
  }
  viewport.dataset.grass = String(total);
}

function plantPositions() {
  const trees = [[], [], []], rocks = [[], []], ferns = [], deciduous = [], bushes = [];
  const slopeSample = new Float32Array(7);
  for (let row = -892; row < 1250; row += 5.15) {
    for (let col = -1360; col < 1370; col += 5.15) {
      if ((col < -590 || col > 615 || row > 510 || row < -812) && hash(Math.floor(col), Math.floor(row)) > .24) continue;
      const x = col + random() * 4.6, z = row + random() * 4.6;
      const density = forestDensity(x, z);
      if (occupied(x,z,3) || density < .055 || random() > density * .96) continue;
      if (Math.abs(x - riverX(z)) < 18 || nearestRoad(x, z, 8.7)) continue;
      if (z > 125 && z < 205 && x > -45 && x < 82) continue;
      if (x > -111 && x < -34 && Math.abs(z - (92 + (x + 100) * .74)) < 14) continue;
      const height = groundHeight(x, z, slopeSample);
      const slope = slopeSample[6];
      if (height > 188 || slope > .49 || random() < smooth(slope, .29, .49)) continue;
      const young = random() < .32 * (1 - density) + .08;
      const scale = young ? mix(.26, .57, random()) : mix(.74, 1.46, random());
      const broadleaf = height < 85 && noise(x / 47 + 7, z / 38) + random() * .25 > .79;
      const group = broadleaf ? deciduous : trees[Math.floor(random() * 3)];
      group.push(transform(x, height - .17, z, scale, random() * Math.PI * 2, mix(.88, 1.32, random())));
    }
  }
  // Shrubs follow the stream banks and forest margins, including small gaps between trees.
  for (let i = 0; i < 5100; i++) {
    const z = i < 500 ? mix(410, 1100, random()) : mix(-470, 370, random());
    const x = i < 1000 ? riverX(z) + (i % 2 ? 1 : -1) * mix(14, 33, random()) : mix(-410, 410, random());
    const density = forestDensity(x, z);
    if (i >= 1000 && (density < .09 || density > .79)) continue;
    if (occupied(x,z,1) || nearestRoad(x, z, 7) || Math.hypot(x - lodge.x, z - lodge.z) < 15) continue;
    const y = groundHeight(x, z, slopeSample);
    if (slopeSample[6] > .48 || y < riverY(z) + .4 || y > 146) continue;
    bushes.push(transform(x, y - .12, z, mix(.55, 1.55, random()), random() * 6.28, 1.2));
  }
  for (let i = 0; i < 1650; i++) {
    const x = mix(-622, 617, random()), z = mix(-835, 495, random());
    const distance = Math.abs(x - riverX(z));
    if (Math.hypot(x - lodge.x, z - lodge.z) < 15 || distance < 13 || nearestRoad(x, z, 7.5)) continue;
    const height = groundHeight(x, z);
    if (height > 203) continue;
    if (random() < 0.055) {
      rocks[Math.floor(random() * 2)].push(transform(x, height - 0.18, z, mix(0.32, 1.5, random()), random() * 6.28));
    } else if (z > -520 && forestDensity(x, z) > 0.27) {
      ferns.push(transform(x, height - 0.16, z, mix(0.6, 1.35, random()), random() * 6.28));
    }
  }
  for (let i = 0; i < 8500; i++) {
    const x = mix(-435, 460, random()), z = mix(-490, 160, random());
    const y = groundHeight(x, z, slopeSample);
    if (y < 27 || slopeSample[6] < .37 || slopeSample[6] > .72) continue;
    if (noise(x / 28, z / 35) < .58 || nearestRoad(x, z, 9)) continue;
    bushes.push(transform(x, y - .18, z, .58 + random() * .7, random() * 6.28, 1.55));
  }
  for(const [x,z] of [[54,797],[72,815],[86,809],[100,816],[82,785],[104,780],[117,769],[134,810],[130,831],[148,806],[153,810],[170,778],[169,793],[194,819],[204,814],[118,920],[158,926],[160,933],[171,924],[130,907],[185,899],[198,887],[118,874],[106,876],[101,892],[68,889],[73,895],[62,856],[83,855],[60,807],[80,784],[92,806],[104,795],[121,789],[143,812],[157,790],[175,798],[187,820],[58,850],[84,880],[89,909],[105,896],[124,912],[142,895],[165,908],[179,892],[201,900],[210,883],[69,828],[87,836],[112,820],[135,828],[141,840],[164,823],[194,837],[213,812],[78,862],[103,860],[130,869],[155,863],[181,874],[201,860],[209,880],[148,802],[159,795],[178,807]]){
    if(nearestRoad(x,z,4.4)||occupied(x,z,0)||Math.hypot(x-144,z-836)<11)continue;
    deciduous.push(transform(x,groundHeight(x,z)-.1,z,.7+hash(x,z)*.64,x,1.15));
    for(let i=0;i<5;i++){
      const a=x+hash(x,i)*5-2.5,c=z+hash(z,i)*5-2.5;
      bushes.push(transform(a,groundHeight(a,c)-.12,c,.8+hash(i,x),i,1.4));
    }
  }
  for(const b of plots.slice(villageCount)){
    for(let i=0;i<8;i++){
      const x=b.x+Math.cos(i*.39+b.yaw)*8,z=b.z-Math.sin(i*.39+b.yaw)*8;
      if(!occupied(x,z,1)) bushes.push(transform(x,groundHeight(x,z)-.1,z,.65+hash(i,8),i,1.55));
    }
  }
  treeMatrices.push(...trees.flat(),...deciduous);
  return { trees, rocks, ferns, deciduous, bushes };
}

function addWildflowers() {
  const blossoms = [], shades = [];
  const palette = ['#fff0c1', '#ffbc30', '#aaa0ec', '#fdfbf4'];
  const sample = new Float32Array(7);
  for (let patch = 0; patch < 240; patch++) {
    const cx = mix(-198, 180, random()), cz = mix(-95, 280, random());
    if (forestDensity(cx, cz) > .42) continue;
    for (let i = 0; i < 65; i++) {
      const x = cx + (random() + random() - 1) * 11;
      const z = cz + (random() + random() - 1) * 6;
      if (Math.abs(x - riverX(z)) < 15 || nearestRoad(x, z, 6.6) || Math.hypot(x - lodge.x, z - lodge.z) < 9) continue;
      const y = groundHeight(x, z, sample);
      if (sample[6] > .45 || y < riverY(z) + .35) continue;
      const height = mix(.36, .78, random());
      blossoms.push(transform(x, y, z, height, random() * 6.28));
      shades.push(new T.Color(palette[patch % palette.length]));
    }
  }
  const stem = new T.CylinderGeometry(.017, .024, 1, 3).translate(0, .5, 0);
  const bloom = new T.IcosahedronGeometry(.16, 0).scale(1, .6, 1).translate(0, 1, 0);
  const stems = new T.InstancedMesh(stem, material('#64813c'), blossoms.length);
  const petals = new T.InstancedMesh(bloom, new T.MeshBasicMaterial(), blossoms.length);
  blossoms.forEach((matrix, i) => {
    stems.setMatrixAt(i, matrix);
    petals.setMatrixAt(i, matrix);
    petals.setColorAt(i, shades[i]);
  });
  scene.add(stems, petals);
}

async function makeNature() {
  const { trees, rocks, ferns, deciduous, bushes } = plantPositions();
  addWildflowers();
  viewport.dataset.trees = String(trees.reduce((count, group) => count + group.length, deciduous.length));
  viewport.dataset.bushes = String(bushes.length);
  viewport.dataset.deciduous = String(deciduous.length);

  const collections = [
    ...trees.map((values, i) => ({ file: 'fab-pine-' + (i + 1), height: 12.5 + i * 0.45, values, fallback: () => treeFallback(i) })),
    ...rocks.map((values, i) => ({ file: 'fab-rock-' + (i + 1), height: 2.5 + i * 0.7, values, fallback: rockFallback })),
    { file: 'fab-fern', height: 0.8, values: ferns, fallback: fernFallback },
    { file: 'fab-maple', height: 10.6, values: deciduous, fallback: () => treeFallback(1) },
    { file: 'fab-bush', height: 1.65, values: bushes, fallback: fernFallback },
    { file: 'fab-grass', height: 0.68, fallback: grassFallback }
  ];
  const surfaces = new Map();
  function fabSurface(textureName, foliage, color) {
    if (!surfaces.has(textureName)) {
      const surface = material(color, { roughness: 0.96, metalness: 0,
        side: foliage ? T.DoubleSide : T.FrontSide, alphaTest: foliage ? 0.43 : 0 });
      surfaces.set(textureName, textureLoader.loadAsync(assetUrl(textureName)).then(texture => {
        texture.colorSpace = T.SRGBColorSpace;
        texture.flipY = false;
        texture.wrapS = texture.wrapT = T.RepeatWrapping;
        texture.anisotropy = 8;
        surface.map = texture;
        if (foliage && textureName !== 'T_Grass_D.png') {
          surface.emissiveMap = texture;
          surface.emissive.set(textureName === 'T_Common_Tree_Leaves_D.png' ? '#413c2c' : '#60764a');
        }
        surface.needsUpdate = true;
        return surface;
      }));
    }
    return surfaces.get(textureName);
  }
  const layers = {
    'fab-maple': [['T_Common_Tree_Leaves_D.png', true, '#bda8ad'], ['T_Common_Tree_03_D.png', false, '#ded8c4']],
    'fab-bush': [['T_Common_Tree_Leaves_D.png', true, '#bda8ad']],
    pine: [['T_Pine_Tree_Leaves_D.png', true, '#b8cdb5'], ['T_Pine_Tree_Trunk_D.jpg', false, '#d3c7b5']],
    'fab-rock-1': [['T_R_Rocks_1-5_D.jpg', false, '#d2d1bd']],
    'fab-rock-2': [['T_S_Rocks_1-6_D.jpg', false, '#d2d1bd']],
    'fab-fern': [['T_Fern_D.png', true, '#c2d0a6']],
    'fab-grass': [['T_Grass_D.png', true, '#ffffff']]
  };
  let loaded = 0;
  await Promise.all(collections.map(async ({ file, height, values, fallback }) => {
    let prototype;
    try {
      prototype = fitModel(await loadAsset(file + '.glb'), height);
      const materials = await Promise.all((file.startsWith('fab-pine') ? layers.pine : layers[file])
        .map(layer => fabSurface(...layer)));
      let slot = 0;
      prototype.traverse(part => {
        if (part.isMesh) part.material = materials[slot++];
      });
      loaded++;
    } catch (error) {
      console.warn('Ersatzmodell für ' + file, error);
      prototype = fitModel(fallback(), height);
    }
    if (file === 'fab-grass') prepareGrass(prototype);
    else instances(prototype, values, true);
  }));
  return loaded;
}

// Sweep a corrugated beam along the same cross sections as the road mesh.
function buildGuardrails(junctions){
  const steel=material('#b5bdbe',{roughness:.55,metalness:.18,side:T.DoubleSide,flatShading:true});
  const supports=[],reflectors=[],positions=[],faces=[],segments=[];
  const profile=[[.035,.44],[-.04,.51],[-.055,.56],[.029,.635],[-.055,.706],[-.04,.77],[.035,.84]];
  for(const road of [pass,east,ridgeRoad]){
    const pts=road.points;
    const offsets=pts.map((p,i)=>{
      const d=pts[Math.min(pts.length-1,i+1)].clone().sub(pts[Math.max(0,i-1)]);
      return V(d.z,0,-d.x).normalize();
    });
    for(const side of [-1,1]){
      const along=offsets.map(n=>n.clone().multiplyScalar(side));
      const edge=pts.map((p,i)=>p.clone().addScaledVector(along[i],road.width/2+.63));
      const safe=pts.map((p,i)=>i>4&&i<pts.length-5&&!junctions.some(j=>p.distanceTo(j)<19));
      const need=pts.map((p,i)=>{
        const test=p.clone().addScaledVector(along[i],20);
        const drop=p.y-groundHeight(test.x,test.z);
        const outer=along[i].dot(pts[Math.max(0,i-7)].clone().add(pts[Math.min(pts.length-1,i+7)]).addScaledVector(p,-2))< -2.35;
        return (road===pass&&p.y>38&&side===1)||drop>5.5||(p.y>30&&outer&&drop>-.7);
      });
      const keep=safe.map((ok,i)=>ok&&need.slice(Math.max(i-6,0),i+7).some(Boolean));
      for(let start=0;start<pts.length;){
        if(!keep[start]){start++;continue;}
        let end=start;
        while(keep[end+1])end++;
        if(end-start>=6)for(let i=start;i<=end;i++){
          const p=edge[i],n=along[i],base=positions.length/3;
          const taper=Math.min(1,(i-start)/2,(end-i)/2);
          for(const [w,h] of profile){
            positions.push(p.x+n.x*w,p.y+(h+.12)*taper-.12,p.z+n.z*w);
          }
          if(i>start){
            for(let j=1;j<profile.length;j++){
              const b=base+j,a=b-profile.length;
              faces.push(a-1,a,b,b,b-1,a-1);
            }
            segments.push({a:edge[i-1],b:p});
          }
          if(taper===1){
            const foot=Math.min(p.y-.05,groundHeight(p.x,p.z)-.13);
            const m=transform(p.x+n.x*.095,(foot+p.y+.78)/2,p.z+n.z*.095,1,Math.atan2(n.x,n.z));
            supports.push(m.scale(V(.125,p.y+.78-foot,.124)));
            if((i-start)%5===2)reflectors.push(transform(p.x-n.x*.07,p.y+.71,p.z-n.z*.07,1,Math.atan2(n.x,n.z)));
          }
        }
        start=end+1;
      }
    }
  }
  mesh(positions,faces,steel);
  instances(new T.Mesh(new T.BoxGeometry(),material('#717b7f')),supports);
  instances(new T.Mesh(new T.BoxGeometry(.21,.105,.052),material('#ffa33f')),reflectors);
  return segments;
}

let guardrails=[];
async function addRoadside() {
  const cutting = fitModel(await loadAsset('road-cut.glb'), 37, 'x');
  const cliff = gravel.curve.getPointAt(0.78);
  cutting.position.set(cliff.x - 8, cliff.y - 0.7, cliff.z - 10);
  cutting.rotation.y = 1.08;
  scene.add(cutting);

  const prop = async (name, size, positions, axis = 'x') => {
    const prototype = fitModel(await loadAsset(name + '.glb'), size, axis);
    instances(prototype, positions);
  };
  const posts = [], markers = [], lamps = [], bollards = [], bends = [];
  function roadside(road, index, side, offset, lamp = false) {
    const p = road.points[index];
    const heading = road.points[index + 1].clone().sub(road.points[index - 1]);
    const normal = V(heading.z, 0, -heading.x).normalize().multiplyScalar(side);
    const x = p.x + normal.x * offset, z = p.z + normal.z * offset;
    const base = Math.max(groundHeight(x, z), p.y - .48);
    const yaw = lamp ? Math.atan2(-normal.x, -normal.z) : Math.atan2(-heading.x, -heading.z);
    const position = transform(x, base - .06, z, 1, yaw);
    if (lamp) position.setPosition(x - normal.x * .72, base - .06, z - normal.z * .72);
    return position;
  }
  const junctions = roads.flatMap(r => [r.points[0], r.points.at(-1)]);
  for (const road of [east, ridgeRoad, west, forestRoad]) {
    const dirt = dirtRoads.has(road);
    for (let i = 9; i < road.points.length - 2; i += dirt ? 14+Math.floor(hash(i,21)*24) : 11) {
      const p = road.points[i];
      if ((road===west && p.x>42) || junctions.some(j => p.distanceTo(j) < 16) || Math.abs(p.x - riverX(p.z)) < 36) continue;
      for (const side of [-1, 1]) if(!dirt||hash(i,side)>.53) (dirt ? markers : posts).push(roadside(road, i, side, road.width / 2 + .65));
    }
  }
  for (let i = 5; i < pass.points.length - 2; i += 9) {
    const p = pass.points[i];
    if (junctions.some(j => p.distanceTo(j) < 15)) continue;
    posts.push(roadside(pass, i, -1, 5.38));
    if (p.y < 38) posts.push(roadside(pass, i, 1, 5.38));
    if (p.z > 65 && p.z < 390 && i % 18 === 5) lamps.push(roadside(pass, i, -1, 6.15, true));
  }
  for (let i = 9; i < gravel.points.length - 2; i += 7) {
    const p = gravel.points[i];
    if (junctions.some(j => p.distanceTo(j) < 14) || (p.x > -57 && p.x < 16)) continue;
    for (const side of [-1, 1]) if(hash(i,side)>.64) markers.push(roadside(gravel, i, side, 4.05));
  }
  for(const [x,side] of [[88,1],[114,-1],[137,1],[182,-1]]) lamps.push(roadside(west,west.points.findIndex(p=>p.x>x),side,5.5,true));
  const atX = x => gravel.points.findIndex(p => p.x <= x);
  for (const x of [18, 14, -56, -60]) {
    for (const side of [-1, 1]) bollards.push(roadside(gravel, atX(x), side, 3.94));
  }
  for (const x of [25, -68, -112]) lamps.push(roadside(gravel, atX(x), 1, 5.2, true));
  for (const y of [41, 79, 101]) {
    bends.push(roadside(pass, pass.points.findIndex(p => p.y > y), -1, 5.95));
  }
  guardrails=buildGuardrails(junctions);
  for(const mat of lamps.concat(bollards)) barriers.push({x:mat.elements[12],z:mat.elements[14],r:.2});
  await Promise.all([
    prop('bollard', 1.18, bollards, 'y'),
    prop('street_lamp', 6.45, lamps, 'y'),
    prop('marker_post_white', 1.44, posts, 'y'),
    prop('marker_post_red', 1.27, markers, 'y'),
    prop('dangerous_curve_sign', 2.85, bends, 'y'),
    prop('narrow_road_sign', 2.65, [roadside(gravel, atX(39), 1, 4.8)], 'y'),

    prop('inflatable_start_arch', 10.1, [roadside(gravel,atX(91),1,0)]),
    prop('traffic_cone', 0.44, [roadside(gravel,atX(66),1,3.8),roadside(gravel,atX(66),-1,3.8)])
  ]);
}

const hut=plots[villageCount];
const presets = {
  dorf: { eye: V(215, 83, 949), target: V(137, 11, 852) },
  alm: { eye: V(hut.p.x-2,hut.y+7,hut.p.z+3),target: V(hut.x,hut.y+3,hut.z) },
  sued: { eye: V(76, 44, 915), target: V(-25, 6, 847) },
  ost: { eye: V(820, 202, 350), target: V(990, 70, 125) },
  strasse: { eye: V(82, 16, 155), target: V(24, 10, 138) },
  tal: { eye: V(236, 150, 339), target: V(8, 42, -105) },
  pass: { eye: V(350, 235, -167), target: V(238, 80, -306) },
  bach: { eye: V(38, 30, 194), target: V(-44, 13, 110) }
};
const look = presets.tal.target.clone();
const nextLook = look.clone();
const nextEye = presets.tal.eye.clone();
camera.position.copy(nextEye);
const sphere = new T.Spherical(), eyeOffset = new T.Vector3();
const keys = new Map([
  ['ArrowLeft', [-0.12, 0]], ['ArrowRight', [0.12, 0]],
  ['ArrowUp', [0, -0.10]], ['ArrowDown', [0, 0.10]]
]);

function chooseView(name) {
  driver?.stop();
  driver?.setDestination(presets[name].target);
  const view = presets[name];
  nextEye.copy(view.eye);
  nextLook.copy(view.target);
  document.querySelectorAll('[data-view]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.view === name));
  });
}

function orbit(theta, phi, scale = 1) {
  if(driver?.active)return;
  sphere.setFromVector3(eyeOffset.copy(nextEye).sub(nextLook));
  sphere.theta += theta;
  sphere.phi = clamp(sphere.phi + phi, 0.21, 1.66);
  const radius = clamp(sphere.radius * scale, 25, 1150);
  sphere.radius = radius;
  nextEye.copy(nextLook).add(eyeOffset.setFromSpherical(sphere));
  nextEye.y = Math.max(nextEye.y, heightAt(nextEye.x, nextEye.z) + 2.4);
}

function controls() {
  let drag = null;
  viewport.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    viewport.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  viewport.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    orbit((drag.x - event.clientX) * 0.005, (drag.y - event.clientY) * 0.0045);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  viewport.addEventListener('lostpointercapture', () => { drag = null; });
  viewport.addEventListener('wheel', event => {
    event.preventDefault();
    const scale = event.deltaMode === 1 ? 18 : 1;
    orbit(0, 0, Math.exp(clamp(event.deltaY * scale * 0.0014, -0.6, 0.6)));
  }, { passive: false });
  viewport.addEventListener('keydown', event => {
    if (keys.has(event.key)) {
      event.preventDefault();
      orbit(...keys.get(event.key));
    }
    if (['+', '=', '-'].includes(event.key)) {
      event.preventDefault();
      orbit(0, 0, event.key === '-' ? 1.2 : 0.84);
    }
  });
  document.querySelectorAll('[data-view]').forEach(button => {
    button.addEventListener('click', () => chooseView(button.dataset.view));
  });
}

const map = document.querySelector('#map');
const pen = map.getContext('2d');
const mapLayer = document.createElement('canvas');
mapLayer.width = map.width;
mapLayer.height = map.height;
const mapPen = mapLayer.getContext('2d');
const scaleMap = .134;
const mapX = x => 187 + x * scaleMap;
const mapY = z => 141 + z * scaleMap;
const worldX = px => (px - 187) / scaleMap;
const worldZ = py => (py - 141) / scaleMap;
map.addEventListener('click', event => {
  if (!terrainGrid.positions) return;
  const rect = map.getBoundingClientRect();
  const x = worldX((event.clientX - rect.left) * map.width / rect.width);
  const z = worldZ((event.clientY - rect.top) * map.height / rect.height);
  if(driver?.active){driver.jump(x,z);return;}
  driver?.setDestination({x,z});
  nextLook.set(x, nearestRoad(x,z,9)?.y ?? groundHeight(x,z), z);
  nextEye.copy(nextLook).add(V(92,112,126));
  nextEye.y = Math.max(nextEye.y, groundHeight(nextEye.x,nextEye.z) + 60);
  document.querySelectorAll('[data-view]').forEach(button => button.setAttribute('aria-pressed','false'));
});

function mapPath(points, color, width, dash = []) {
  mapPen.beginPath();
  points.forEach(({ x, z }, i) => i ? mapPen.lineTo(mapX(x), mapY(z)) : mapPen.moveTo(mapX(x), mapY(z)));
  mapPen.strokeStyle = color;
  mapPen.lineWidth = width;
  mapPen.lineJoin = 'round';
  mapPen.lineCap = 'round';
  mapPen.setLineDash(dash);
  mapPen.stroke();
  mapPen.setLineDash([]);
}

function prepareMap() {
  for (let py = 0; py < map.height; py += 4) {
    for (let px = 0; px < map.width; px += 4) {
      const elevation = Math.floor(heightAt(worldX(px), worldZ(py), false) / 20) * 3;
      mapPen.fillStyle = 'rgb(' + (28 + elevation) + ',' + (54 + elevation) + ',' + (48 + elevation) + ')';
      mapPen.fillRect(px, py, 4, 4);
    }
  }
  const water = Array.from({ length: 260 }, (_, i) => ({ z: -1100 + i * 10, x: riverX(-1100 + i * 10) }));
  mapPath(water, '#63cdd0', 4);
  for (const road of roads) mapPath(road.points, '#152822', lanes.includes(road)?3:8);
  for (const road of roads) {
    const dirt = dirtRoads.has(road);
    if(lanes.includes(road)){mapPath(road.points,'#f1deb3',1.8);continue;}
    mapPath(road.points, dirt ? '#e7af65' : '#e5e9d8', 4, dirt ? [6,4] : []);
  }
  for(const b of plots.slice(villageCount).concat(plots[3])){
    const x=mapX(b.x),z=mapY(b.z)-(b.type===6?10:0),r=b.type===6?4:5;
    mapPen.beginPath();mapPen.moveTo(x-r,z+r);mapPen.lineTo(x-r,z-r*.3);mapPen.lineTo(x,z-r);mapPen.lineTo(x+r,z-r*.3);mapPen.lineTo(x+r,z+r);mapPen.closePath();
    mapPen.lineWidth=3;mapPen.strokeStyle='#213831';mapPen.stroke();mapPen.fillStyle='#ffcc87';mapPen.fill();
  }
  mapPen.fillStyle = '#eaf2db';
  mapPen.font = 'bold 19px system-ui';
  mapPen.fillText('N ↑', 326, 29);
}

function drawMap() {
  pen.drawImage(mapLayer, 0, 0);
  const x = clamp(mapX(driver?.active?driver.x:look.x), 8, map.width - 8);
  const y = clamp(mapY(driver?.active?driver.z:look.z), 8, map.height - 8);
  pen.beginPath();
  if(driver?.active){
    pen.save();pen.translate(x,y);pen.rotate(-driver.yaw);
    pen.moveTo(0,-14);pen.lineTo(10,11);pen.lineTo(0,7);pen.lineTo(-10,11);pen.closePath();pen.restore();
  }else pen.arc(x, y, 6, 0, Math.PI * 2);
  pen.fillStyle = '#ffffff';
  pen.fill();
  pen.lineWidth = 2.5;
  pen.strokeStyle = '#18372f';
  pen.stroke();
}

async function start() {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const transcoder = new KTX2Loader(decoderManager).setTranscoderPath('./assets/basis/').detectSupport(renderer);
  loader.setMeshoptDecoder(MeshoptDecoder);
  loader.setKTX2Loader(transcoder);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.55));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.17;
  viewport.appendChild(renderer.domElement);
  const resize = () => {
    camera.aspect = viewport.clientWidth / Math.max(viewport.clientHeight, 1);
    camera.updateProjectionMatrix();
    renderer.setSize(viewport.clientWidth, viewport.clientHeight, false);
  };
  window.addEventListener('resize', resize);
  resize();
  scene.add(new T.HemisphereLight('#d9ecff', '#92845d', 1.32));
  const sun = new T.DirectionalLight('#ffe0af', 3.15);
  const sunlight = V(-520, 342, 115);
  sun.position.copy(sunlight);
  scene.add(sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(3072, 3072);
  Object.assign(sun.shadow.camera, { left: -540, right: 540, top: 410, bottom: -410, near: 1, far: 1400 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = .32;
  sun.shadow.bias = -.00012;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  scene.add(sun);
  const sky = makeSky();
  ground();
  makeRiver();
  makeRoutes();
  buildAlm();
  addRockFormations();
  prepareMap();
  controls();
  const assets = await Promise.allSettled([addMountains(), makeNature(), addRoadside(), buildVillage()]);
  scene.traverse(object => {
    if (!object.isMesh || !object.material.isMeshStandardMaterial) return;
    object.receiveShadow = true;
    object.castShadow = true;
  });
  renderer.shadowMap.needsUpdate = true;
  transcoder.dispose();
  assets.filter(result => result.status === 'rejected').forEach(result => console.warn(result.reason));
  viewport.dataset.fabModels = String(assets[1].value ?? 0);
  viewport.dataset.mountains = String(assets[0].status === 'fulfilled');
  viewport.dataset.roadside = String(assets[2].status === 'fulfilled');
  driver=createDriver({guardrails,audio,camera,pavement,scene,roads,pass,plots,lodge,trees:treeMatrices,barriers,groundHeight,nearestRoad,riverX,riverY,riverWidth,eye:nextEye,look:nextLook,select:chooseView,renderer,loader});
  document.getElementById('drive').disabled=false;
  viewport.dataset.ready = 'true';
  status.hidden = true;
  let previous = performance.now();
  renderer.setAnimationLoop(time => {
    const dt = Math.min(0.06, (time - previous) / 1000);
    previous = time;
    if(driver.active)driver.update(dt);
    const factor = driver.active?1:1-Math.exp(-dt*7);
    camera.position.lerp(nextEye, factor);
    look.lerp(nextLook, factor);
    if (camera.position.distanceTo(nextEye) > 2) camera.position.y = Math.max(camera.position.y, groundHeight(camera.position.x, camera.position.z) + 3);
    camera.lookAt(look);
    audio.environment(Math.hypot(camera.position.x-riverX(camera.position.z),camera.position.y-riverY(camera.position.z)));
    sky.position.copy(camera.position);
    waterTime.value = time / 1000;
    updateGrass();
    if (sun.target.position.distanceTo(nextLook) > 280) {
      sun.target.position.copy(nextLook);
      sun.position.copy(sunlight).add(nextLook);
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.render(scene, camera);
    drawMap();
  });
}

start().catch(error => {
  console.error(error);
  status.textContent = 'Die 3D-Ansicht konnte nicht starten. Öffne die Datei in einem Browser mit aktiviertem WebGL.';
});
