import {createAudio} from './sound.js';
const audio=createAudio();
import {createDriver} from './drive.js';
import { buildPassApproach, buildRegionalLandmarks, createScenery } from './scenery.js';
import { createPopulation } from './population.js';
import { createRaces, makeRace } from './races.js';
let driver, races;
const treeMatrices=[], barriers=[{x:150,z:835,r:1.55}];
import * as T from 'three';
import { GLTFLoader } from './vendor/three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from './vendor/three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from './vendor/three/examples/jsm/libs/meshopt_decoder.module.js';

const viewport = document.querySelector('#viewport');
const status = document.querySelector('#status');
const compact = window.matchMedia('(pointer: coarse)').matches
  || (navigator.deviceMemory ?? 8) <= 4;
const scene = new T.Scene();
const haze = new T.Color('#b1c7d7');
const fogDensity = compact ? .00058 : .00040;
scene.fog = new T.FogExp2(haze, fogDensity);
const camera = new T.PerspectiveCamera(54, 1, 0.55, 8800);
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
const bounds = { minX: -3160, maxX: 3100, minZ: -3115, maxZ: 3025 };
const inBounds = (x, z) => x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;
const seaLevel = 0;
const coastX = z => -3177 + 37 * Math.sin(z * .0032) + 22 * Math.sin(z * .0093);
const coastDistance = (x, z) => x - coastX(z);
const cliffNode = (z, y, setback = 66) => [coastX(z) + setback, y, z];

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

// Sharp crests for ridgelines on the higher slopes.
function ridged(x, z) {
  return (1 - Math.abs(2 * noise(x, z) - 1)) ** 2 * .62
    + (1 - Math.abs(2 * noise(x * 2.07 + 13.1, z * 2.07 - 7.7) - 1)) ** 2 * .38;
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
const coastJunction = [-2490, 194, -1840];
const alpineJunction = [1140, 443, -2410];
const coastFork = cliffNode(-1450, 145);
const coastRoad = route([
  [-1168,58,343], [-1440,83,290], [-1720,91,380], [-2160,108,500],
  [-2550,118,470], [-2850,121,250], cliffNode(80,124,84), cliffNode(-240,127),
  cliffNode(-565,131), cliffNode(-860,135), cliffNode(-1160,139), coastFork,
  [-2975,155,-1640], [-2780,177,-1720], coastJunction, [-2190,198,-1730],
  [-1910,175,-1480], [-1630,145,-1130], [-1420,110,-700], [-1110,92,-260], [-1040,72,194]
], 9.4);
const northRoad = route([
  coastJunction, [-2350,224,-2060], [-1960,261,-2340], [-1550,250,-2530],
  [-1180,226,-2780], [-746,231,-2850], [-425,198,-2650], [15,173,-2500],
  [440,236,-2580], [750,305,-2750], [1010,373,-2720], alpineJunction
], 8.6);
const alpineRoad = route([
  [1210,70,-206], [1530,120,-465], [1720,175,-740], [1930,230,-1000],
  [2290,300,-1220], [2600,392,-1550], [2735,438,-1780], [2690,480,-1970],
  [2525,517,-2030], [2350,553,-1930], [2200,585,-1795], [2050,612,-1790],
  [1930,635,-1900], [1940,655,-2060], [1815,635,-2180], [1580,575,-2310],
  [1400,505,-2470], alpineJunction, [1040,391,-2210], [1200,338,-2030],
  [1510,273,-1850], [1500,215,-1480], [1390,154,-1080], [1205,98,-780], [925,93,-355]
], 9.4);
const southRoad = route([
  [-642,44,869], [-1000,77,1220], [-1510,123,1720], [-2110,137,2190],
  [-2660,110,2590], [-2250,96,2830], [-1730,90,2790], [-1060,77,2530],
  [-420,55,2300], [170,51,2340], [748,82,2650], [1360,112,2780],
  [1950,128,2650], [2470,142,2250], [2740,151,1710], [2610,142,1290],
  [2240,110,1000], [1800,94,880], [1390,85,820], [1050,85,672]
], 8.2);
const headland = route([
  [-2850,121,250], cliffNode(510,126), cliffNode(830,113), cliffNode(1120,119),
  cliffNode(1420,126), cliffNode(1690,137,85), cliffNode(1970,137),
  cliffNode(2250,117), [-2885,110,2430], [-2660,110,2590]
], 8.6);
const seaRoad = route([
  coastFork, cliffNode(-1610,142,58), cliffNode(-1780,136,54),
  cliffNode(-1920,128,56), cliffNode(-2030,120,58)
], 7.6);
const timberTrail = route([
  [-2160,108,500], [-2000,94,676], [-2030,85,890], [-1880,81,970],
  [-1660,103,910], [-1560,111,1060], [-1670,129,1300], [-1510,123,1720]
], 7.6);
const foothills = route([
  [553,40,1000], [715,62,1190], [887,67,1270], [990,59,1530],
  [868,49,1730], [980,54,1900], [1240,82,1960], [1355,96,2120],
  [1280,99,2460], [1360,112,2780]
], 8.6);
const eastRim = route([
  [2740,151,1710], [2890,148,1650], [2980,120,1390], [2820,87,1040], [2910,65,780],
  [2780,51,425], [2470,46,345], [2380,54,155], [2520,71,-110],
  [2780,99,-270], [2810,138,-495], [2540,165,-670], [2240,189,-665],
  [1930,230,-1000]
], 8.8);
const forestLink = route([
  [-1630,145,-1130], [-1330,156,-1290], [-1070,141,-1220], [-950,128,-1010],
  [-742,113,-927], [-643,100,-790], [-740,113,-610], [-700,125,-370], [-573,115,-126]
], 7.4);
const outerDirt = [southRoad, timberTrail, forestLink];
const outerAsphalt = [coastRoad, northRoad, alpineRoad, headland, seaRoad, foothills, eastRim];
const newRoads = [...outerAsphalt, ...outerDirt];
const outerJunctions = newRoads.flatMap(road => [road.points[0], road.points.at(-1)]);

function southMoisture(x, z) {
  if (z < 1780 || x < -2250 || x > 1050) return 0;
  return Math.max(hill(x, z, -1920, 2050, 83, 224, 1),
    hill(x, z, -322, 2310, 310, 144, .72));
}
southRoad.surfaceGrip = (x,z) => .73 - .14 * southMoisture(x,z);
alpineRoad.surfaceGrip = (x,z,y) => 1 - .11 * smooth(y,480,620) * (.5+.5*noise(x/43,z/50));
timberTrail.surfaceGrip = () => .63;
forestLink.surfaceGrip = () => .65;
const asphaltRoads = [east, ridgeRoad, ...outerAsphalt];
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
const roads = [pass, gravel, east, west, ridgeRoad, forestRoad, ...lanes, ...newRoads];
const dirtRoads = new Set([gravel, west, forestRoad, ...outerDirt]);

const riverStart = -2940, riverEnd = 1770;
const hasRiver = z => z >= riverStart && z <= riverEnd;
const lake = { x: -40, z: 1835, width: 260, length: 270, y: -9.1 };
const riverX = z => -28 + 33 * Math.sin(z * 0.0092 + 0.9) + 15 * Math.sin(z * 0.021 - 1.2)
  - 36 * Math.exp(-(((z - 140) / 85) ** 2)) - 185 * smooth(-z, 2240, 2940);
const riverY = z => Math.max(lake.y, 3.2 - (z - 140) * .009)
  + 2.45 * (1 - smooth(z, 91, 96)) + 1.15 * (1 - smooth(z, 83, 87))
  + 142 * smooth(-z, 1460, 2960);
const riverWidth = z => 11.6 + 4.2 * (0.5 + 0.5 * Math.sin(z * .024)) + 12 * smooth(-z, 1370, 1610);
const riverBank = z => riverWidth(z) * .80 * mix(.2, 1, smooth(z, riverStart, riverStart + 70));
const forkZ = -2700, forkX = riverX(forkZ), mouthX = -3290;
const branchProgress = x => clamp((forkX - x) / (forkX - mouthX), 0, 1);
const branchZ = x => mix(forkZ, -2990, smooth(branchProgress(x), 0, .34))
  + 38 * Math.sin(branchProgress(x) * 21) * smooth(branchProgress(x), 0, .25);
const branchY = x => mix(riverY(forkZ), seaLevel - .5, branchProgress(x));
const outletLevel = (x, z) => mix(riverY(z), branchY(x), smooth(forkX - x, 20, 110));
const outletBank = 22;
const onNorthViaduct = (road, point) => road === northRoad && Math.abs(point.x - riverX(point.z)) < 60;
const lakeDistance = (x, z) => Math.hypot((x - lake.x + 27 * Math.sin((z - lake.z) / 85)) / lake.width,
  (z - lake.z) / lake.length);
function waterHeight(x, z) {
  if (lakeDistance(x, z) < 1) return lake.y;
  if (x >= mouthX && x <= forkX && Math.abs(z - branchZ(x)) < outletBank) return outletLevel(x, z);
  if (hasRiver(z) && Math.abs(x - riverX(z)) < riverBank(z)) return riverY(z);
  return -Infinity;
}

const lodge = { x: -100, z: 92, y: 15 };

function forestDensity(x, z) {
  // Break up the long stands with small clearings and irregular margins.
  const u = x + 65 * (noise(x / 82, z / 97) - .5);
  const v = z + 82 * (noise(x / 113 + 9, z / 67) - .5);
  const corridor = Math.abs(x - riverX(z));
  const belt = hasRiver(z) ? smooth(corridor, 16, 51) : 1;
  const canopy = noise(u / 108 + 15, v / 179 - 7) * .53
    + noise(u / 55 - 8, v / 72) * .31 + noise(x / 18, z / 19) * .16;
  const clearing = smooth(Math.hypot((x - lodge.x) * .71, z - lodge.z), 18, 45);
  const westBank = smooth(-x, 30, 75) * smooth(-z, -70, 65);
  const gap = smooth(Math.hypot(x - 30, z - 180), 35, 54);
  const valley = 1 - smooth(Math.max(Math.abs(x), Math.abs(z)), 750, 1450);
  const woodedClimb = hill(x, z, 156, -66, 94, 152, .93);
  const valleyView = hill(x, z, 298, -375, 93, 79, .95);
  const southernWood = z > 950 ? Math.max(hill(x, z, -1340, 1580, 330, 275, .96),
    hill(x, z, 2350, 1370, 395, 365, .84), hill(x,z,-1780,1200,195,275,.89)) : 0;
  const southernOpening = z > 1780 ? Math.max(hill(x, z, -520, 2320, 680, 250, .88),
    hill(x, z, 930, 2420, 560, 295, .64), southMoisture(x,z)*.82) : 0;
  const cliffScrub = smooth(coastDistance(x,z),46,240);
  return belt * clearing * gap * smooth(coastDistance(x, z), 46, 135)
    * Math.max(woodedClimb, southernWood, smooth(canopy + .09 * westBank * valley, .405, .59))
    * (1 - valleyView) * (1 - southernOpening) * (.33+.67*cliffScrub);
}

function meadowDensity(x, z) {
  const mottling = noise(x / 27 + 8, z / 23 - 13);
  const pocket = smooth(noise(x / 86 - 3, z / 90), 0.25, 0.74);
  return smooth(mottling * 0.65 + pocket * 0.35, 0.33, 0.76);
}

const roadBins = new Map();
const binSize = 40;
const roadBin = (x, z) => x * 2048 + z;
for (const road of roads) {
  for (let i = 1; i < road.points.length; i++) {
    const a = road.points[i - 1], b = road.points[i];
    const bridge = ((road === gravel && (a.x + b.x) / 2 < 9 && (a.x + b.x) / 2 > -52)
      || (road === west && Math.abs(a.x - riverX(847)) < 29)
      || onNorthViaduct(road, a));
    const segment = { a, b, road, bridge, dirt:dirtRoads.has(road)||lanes.includes(road), width: road.width,
      outer: newRoads.includes(road), surfaceGrip: road.surfaceGrip };
    const id = roadBin(Math.floor(a.x / binSize), Math.floor(a.z / binSize));
    if (!roadBins.has(id)) roadBins.set(id, []);
    roadBins.get(id).push(segment);
  }
}

function nearestRoad(x, z, maxDistance = 36, includeBridge = true, onlyRoad) {
  let best = null, closest = maxDistance ** 2;
  const bx = Math.floor(x / binSize), bz = Math.floor(z / binSize);
  const radius = Math.ceil(maxDistance / binSize);
  for (let dx = -radius; dx <= radius; dx++) {
    for (let dz = -radius; dz <= radius; dz++) {
      for (const segment of roadBins.get(roadBin(bx + dx, bz + dz)) ?? []) {
        if ((segment.bridge && !includeBridge) || (onlyRoad && segment.road!==onlyRoad)) continue;
        const { a, b } = segment, sx = b.x - a.x, sz = b.z - a.z;
        const t = clamp(((x - a.x) * sx + (z - a.z) * sz) / (sx * sx + sz * sz), 0, 1);
        const distance = (x - mix(a.x, b.x, t)) ** 2 + (z - mix(a.z, b.z, t)) ** 2;
        if (distance < closest) {
          closest = distance;
          best = { distance: Math.sqrt(distance), y: mix(a.y, b.y, t), bridge:segment.bridge,
            dirt:segment.dirt, width: segment.width, outer: segment.outer, surfaceGrip: segment.surfaceGrip };
        }
      }
    }
  }
  return best;
}

const hill = (x, z, cx, cz, wx, wz, height) => height * Math.exp(-(((x - cx) / wx) ** 2 + ((z - cz) / wz) ** 2));
function outerHills(x, z) {
  const massif = hill(x, z, 1940, -2300, 1340, 790, 675);
  const ridges = noise(x / 110, z / 180) * 2 - 1;
  const crest = z + 2280 + 145 * Math.sin(x / 303) + 60 * ridges;
  const ridge = hill(x, crest, 1540, 0, 1690, 330, 228);
  return (massif + ridge) * (1 + ridges * .15)
    + hill(x, z, 520, -2180, 390, 320, 420)
    + hill(x, z, 1120, -1950, 310, 285, 365)
    + hill(x, z, 2920, -2250, 398, 342, 534)
    + hill(x, z, 2130, -2200, 265, 300, 490)
    + hill(x, z, 2440, -2350, 194, 273, 278)
    + hill(x, z, 1760, -2440, 250, 210, 220)
    + hill(x, z, -1960, -2150, 850, 710, 287)
    + hill(x, z, -2540, 170, 700, 1340, 135)
    + hill(x, z, -2110, 1660, 900, 870, 125)
    + hill(x, z, 2220, 1930, 860, 850, 179)
    + hill(x, z, 2470, -420, 655, 775, 132)
    + hill(x, z, 970, 2270, 720, 585, 110)
    + hill(x, z, -1050, -1020, 620, 594, 164)
    + smooth(Math.max(Math.abs(x), Math.abs(z)), 1150, 1700)
      * (22 + 49 * noise(x / 315, z / 260) + 15 * noise(x / 110, z / 85));
}

// Shape broad valleys around the routes before cutting the narrow roadbed.
// Accumulate overlapping slopes on a coarse grid so neighbouring bends blend.
const contourStep = 32, contourSize = 225;
const contourWeight = new Float32Array(contourSize ** 2);
const contourLevel = new Float32Array(contourWeight.length);
for (const road of [...newRoads, pass, gravel, west, ridgeRoad, east, forestRoad]) {
  for (let i = 0; i < road.points.length; i += 12) {
    const p = road.points[i];
    const cx = p.x / contourStep + 112, cz = p.z / contourStep + 112;
    const radius = road === northRoad ? 8
      : road === alpineRoad || road === southRoad || road === pass ? 4.8 : 6;
    for (let j = Math.ceil(cz - radius); j <= cz + radius; j++) {
      for (let k = Math.ceil(cx - radius); k <= cx + radius; k++) {
        const weight = Math.max(0, 1 - ((k - cx) ** 2 + (j - cz) ** 2) / radius ** 2) ** 3;
        const index = j * contourSize + k;
        contourWeight[index] += weight;
        contourLevel[index] += weight * p.y;
      }
    }
  }
}
function shapeValley(x, z, y) {
  const u = x / contourStep + 112, v = z / contourStep + 112;
  const i = Math.floor(u), j = Math.floor(v);
  if (i < 0 || j < 0 || i >= contourSize - 1 || j >= contourSize - 1) return y;
  const a = i + j * contourSize, b = a + contourSize;
  const sample = grid => mix(mix(grid[a], grid[a + 1], u - i), mix(grid[b], grid[b + 1], u - i), v - j);
  const weight = sample(contourWeight);
  if (weight < .001) return y;
  const level = sample(contourLevel) / weight;
  const relief = clamp(y - level, -18, 30) + (noise(x / 64, z / 53) - .5) * 9 * smooth(Math.abs(y-level),9,32);
  return mix(y, level + relief, smooth(weight, 0, 4));
}

function channelTerrain(y, water, distance, bank, slopeWidth) {
  const bed = water - 3.4 + 6.1 * smooth(distance, bank * .46, bank + 3);
  const shoulder = water + 2.7 + .32 * Math.max(0, distance - bank - 3);
  const bankHeight = mix(bed, Math.max(water + 2.7, Math.min(y, shoulder)),
    smooth(distance, bank + 3, bank + 13));
  return mix(bankHeight, y, smooth(distance, bank + 14, slopeWidth));
}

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
  const outer = outerHills(x, z);
  const inner = 1 - smooth(Math.max(Math.abs(x), Math.abs(z + 60)), 1655, 1780);
  // Broad hummocks, knolls and small bumps make the meadows rolling instead of flat.
  // The finest octaves fade into the coarse outer grid, where they cannot be sampled.
  const fine = mix(.06, 1, inner);
  const crest = ridged(x / 68 + 4.7, z / 64 - 9.2) - .3;
  const massif = smooth(outer + hills * .55, 14, 185);
  const crags = crest * mix(6, 30, massif) * smooth(outer + hills * .3, 6, 70);
  const hummock = (noise(x / 97 + 3.1, z / 89 - 5.7) - .5) * 20
    + (noise(x / 46 - 7.4, z / 43 + 2.9) - .5) * 13
    + ((noise(x / 21.5 + 12.3, z / 20.5 - 8.6) - .5) * 6.6
      + (noise(x / 10.8 - 4.1, z / 11.2 + 15.8) - .5) * 2.9
      + (noise(x / 5.9 + 21.7, z / 6.2 - 11.4) - .5) * .85) * fine;
  const detail = ((noise(x / 70, z / 70) - 0.45) * 8.5 + (noise(x / 22, z / 22) - 0.5) * 2.1) * mix(.35, 1, inner);
  const relief = detail + hummock * mix(.6, 1, smooth(distance, 14, 82)) + crags;
  const riverBlend = smooth(z, -1560, -1440) * (1 - smooth(z, 1570, riverEnd));
  const meadow = 7.2 - (clamp(z, -1440, 1440) - 140) * .009 + hill(x, z, -133, 211, 57, 34, 8) + hill(x, z, 63, 24, 33, 75, 4) + hills * mix(1, mix(0.035, 1, smooth(distance, 12, 142)), riverBlend)
    + relief * mix(0.35, 1, smooth(distance, 20, 180));
  let y = mix(meadow, mix(riverY(z) - 2.5, Math.max(riverY(z) + 2.8, meadow),
    smooth(distance, channel * 0.62, channel * 0.9 + 12)), riverBlend) + outer;
  y = shapeValley(x, z, y);
  // The climb traverses the flank: wooded slope to the east, river valley to the west.
  y += hill(x, z, 237, -131, 43, 111, 29)
    + hill(x, z, 228, -270, 36, 73, 34)
    + hill(x, z, 405, -267, 55, 59, 38)
    - hill(x, z, 308, -441, 102, 80, 31);
  if (z > 930) {
    // Wooded moraine ridges descend into a wet, open valley behind the lake.
    y += hill(x,z,-1425,1450,245,290,27) - hill(x,z,-1590,1630,130,220,17)
      + hill(x,z,-2040,1890,170,170,26) - southMoisture(x,z)*17
      + hill(x,z,800,1930,140,237,19) - hill(x,z,1020,2460,205,185,18)
      + hill(x,z,2510,1840,172,251,35) - hill(x,z,2735,2140,127,245,24);
  }
  if (z < -850 && x > 880) {
    // Break the uniform road shelf into traverses along buttresses and exposed saddles.
    y += hill(x,z,2170,-1260,128,168,79) - hill(x,z,2380,-1060,125,155,53)
      + hill(x,z,2630,-1920,110,152,74) - hill(x,z,2820,-1875,111,164,88)
      + hill(x,z,2010,-2155,105,145,86) - hill(x,z,1940,-1695,133,156,76)
      + hill(x,z,1470,-2250,117,166,63) - hill(x,z,1360,-2535,137,108,58)
      - hill(x,z,940,-2130,150,214,58);
  }
  if (z < -2050 && x < 640) {
    // North Road follows the shoulder of a glacial basin before crossing the river.
    y -= hill(x,z,-1000,-2630,420,135,49) + hill(x,z,-415,-2480,250,124,39);
  }
  const coast = coastDistance(x, z);
  if (coast < 150) {
    const bluff = Math.max(y, 93 + 39 * noise(x / 81, z / 110));
    y = mix(seaLevel - 22, mix(bluff, y, smooth(coast, 35, 150)), smooth(coast, -10, 32));
  }
  const central = x > -1680 && x < 1680 && z > -1740 && z < 1620;
  if (grade && (central || isClearing(x,z))) y = terrace(x, z, y);
  const near = grade && coast > 25 ? nearestRoad(x, z, 80, false) : null;
  if (near) {
    const margin = smooth(Math.max(Math.abs(x) - 1680, Math.abs(z + 60) - 1680), -70, -5);
    const blend = Math.max(1 - smooth(coast, 25, 38),
      smooth(near.distance, near.width / 2 + 7 + 14 * margin, near.outer ? 48 : 23 + 16 * smooth(near.y,35,110)),
      riverBlend * (1 - smooth(distance, channel * 0.76, channel * 1.15)));
    y = mix(near.y - (near.outer ? .34 + .22 * margin : .42), y, blend);
    // At a fork the grid can interpolate between two different gradients.
    // Leave room beneath both shoulders, including the coarser outer cells.
    for (const junction of outerJunctions) {
      if (Math.abs(x - junction.x) > 40 || Math.abs(z - junction.z) > 40) continue;
      y -= .89 * (1 - smooth(Math.hypot(x - junction.x, z - junction.z), 21, 43));
    }
  }
  if (z > riverStart - 25 && z <= riverEnd && distance < 87) {
    const bank = riverBank(z);
    const followBank = smooth(z, riverStart - 25, riverStart)
      * (1 - smooth(z, 1615, riverEnd));
    const channelY = channelTerrain(y, riverY(z), distance, bank, z < -1400 ? 87 : bank + 34);
    y = mix(z < 1615 ? y : Math.min(y, channelY), channelY, followBank);
  }
  if (x > mouthX - 10 && x < forkX + 25 && z < -2630) {
    const bank = channelTerrain(y, outletLevel(x, z), Math.abs(z - branchZ(x)), outletBank, 94);
    const merging = smooth(x, forkX - 48, forkX);
    const intoSea = smooth(x, coastX(z) - 28, coastX(z) + 10);
    y = mix(y, mix(Math.min(y, bank), bank, (1 - merging) * intoSea),
      1 - smooth(x, forkX, forkX + 25));
  }
  if (z > 1480 && z < 2190) {
    const basin = lakeDistance(x, z);
    if (basin < 1.30) {
      const bottom = lake.y + (basin - .98) * 18;
      const rim = mix(bottom, Math.max(bottom, Math.min(y, lake.y + 6)), smooth(basin, .97, 1.05));
      const inlet = (1 - smooth(distance, riverBank(z), riverBank(z) + 10)) * (1 - smooth(z, 1615, riverEnd));
      y = mix(mix(rim, y, smooth(basin, 1.08, 1.30)), Math.min(rim, y), inlet);
    }
  }
  return mix(lodge.y, y, smooth(Math.hypot(x - lodge.x, z - lodge.z), 11, 23));
}

const buildingFiles = ['BH2XHWUNmF','dcPho4SUA3','he3p42mUTH','x3ZcGn3jr4','uAR7KqQgxC','HTx7PZt6Zm'];
const plots = [];
const pastures = [];
// Field strips share access tracks, but their ends follow the river and village lanes.
const valleyFields = [
  { x: 82, z: 572, width: 25, length: 60, angle: .23, taper: .28, crop: true },
  { x: 108, z: 643, width: 33, length: 54, angle: .32, taper: -.21, crop: false },
  { x: 83, z: 697, width: 29, length: 54, angle: .16, taper: .24, crop: true },
  { x: 133, z: 727, width: 23, length: 40, angle: .48, taper: -.15, crop: false }
];
const southernFields = [
  { x: -575, z: 2408, width: 43, length: 76, angle: -.44, taper: .22, crop: true },
  { x: -460, z: 2455, width: 40, length: 65, angle: -.38, taper: -.14, crop: false },
  { x: 258, z: 2465, width: 44, length: 77, angle: .33, taper: .21, crop: false },
  { x: 371, z: 2477, width: 39, length: 65, angle: .27, taper: -.18, crop: true },
  { x: 1152, z: 2195, width: 49, length: 86, angle: -.3, taper: .25, crop: true },
  { x: 1084, z: 2305, width: 48, length: 59, angle: -.45, taper: -.23, crop: false }
];
function fieldAt(x, z) {
  const fields = z >= 2080 && z <= 2590 && x > -680 && x < 1280 ? southernFields
    : x >= 37 && x <= 169 && z >= 496 && z <= 787 ? valleyFields : null;
  if (!fields) return null;
  for (const field of fields) {
    const dx = x - field.x, dz = z - field.z;
    const u = dx * Math.cos(field.angle) - dz * Math.sin(field.angle);
    const v = dx * Math.sin(field.angle) + dz * Math.cos(field.angle);
    const width = field.width * (1 + field.taper * v / field.length);
    const edge = Math.max(Math.abs(u + 3 * Math.sin(v / 29)) / width, Math.abs(v) / field.length);
    if (edge < 1) return {field, u, v, edge};
  }
  return null;
}
const lighthouse = {x: coastX(-558) + 48, z: -558};
const clearingBins = new Map();
function reserveClearing(x, z, radius) {
  for (let i = Math.floor((x-radius)/100); i <= Math.floor((x+radius)/100); i++) {
    for (let j = Math.floor((z-radius)/100); j <= Math.floor((z+radius)/100); j++) {
      const key = i * 100 + j;
      if (!clearingBins.has(key)) clearingBins.set(key, []);
      clearingBins.get(key).push({x, z, radius});
    }
  }
}
function isClearing(x, z) {
  const sites = clearingBins.get(Math.floor(x/100) * 100 + Math.floor(z/100));
  return sites?.some(site => (x-site.x)**2 + (z-site.z)**2 < site.radius**2) || !!fieldAt(x,z);
}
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
  reserveClearing(lighthouse.x, lighthouse.z, 17);
  // Road-facing farmsteads with room for an adjoining grazing meadow.
  const farms = [
    [pass,.08], [east,.31], [ridgeRoad,.68], [forestRoad,.38],
    [coastRoad,.14], [coastRoad,.82], [headland,.55], [northRoad,.33],
    [southRoad,.14], [southRoad,.43], [southRoad,.77], [timberTrail,.57],
    [eastRim,.44], [foothills,.39], [forestLink,.64], [alpineRoad,.91]
  ];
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
  for (const [road, fraction] of farms) {
    let best;
    for (let shift = -24; shift <= 24; shift += 6) {
      const i = Math.round(fraction * (road.points.length - 1)) + shift;
      const p = road.points[i];
      const along = road.points[i+1].clone().sub(p).setY(0).normalize();
      for (const sign of [-1, 1]) {
        const side = V(along.z * sign, 0, -along.x * sign);
        const center = p.clone().addScaledVector(side, 31);
        const house = center.clone().addScaledVector(along, -35).addScaledVector(side, -6);
        if (coastDistance(center.x, center.z) < 105 || nearestRoad(center.x, center.z, 26)
          || nearestRoad(house.x, house.z, 19) || occupied(center.x, center.z, 32)
          || occupied(house.x, house.z, 16) || Math.abs(center.x - riverX(center.z)) < 75) continue;
        const corners = [-26,26].flatMap(a => [-15,15].map(b =>
          center.clone().addScaledVector(along,a).addScaledVector(side,b)));
        if (corners.some(q => nearestRoad(q.x,q.z,11) || Number.isFinite(waterHeight(q.x,q.z)))) continue;
        const cost = Math.abs(shift)*.06 + Math.abs(heightAt(house.x,house.z)-p.y)
          + Math.max(...corners.map(q=>Math.abs(heightAt(q.x,q.z)-p.y)));
        if (!best || cost < best.cost) best = {cost, center, house, along, side, p: road.points[i-14]};
      }
    }
    if (!best || best.cost > 36) continue;
    const {house, center, p} = best;
    plot([3,0,4,1][pastures.length % 4], 13, house.x, house.z, p);
    reserveClearing(house.x, house.z, 16);
    reserveClearing(center.x, center.z, 36);
    pastures.push(best);
  }
}
function occupied(x,z,margin=0){
  return plots.some(b=>Math.abs(x-b.x)<52 && Math.abs(z-b.z)<52 &&
    (Math.hypot(x-b.x,z-b.z)<b.width*.63+margin ||
     new T.Line3(V(b.x,0,b.z),V(b.p.x,0,b.p.z)).closestPointToPoint(V(x,0,z),true,V()).distanceTo(V(x,0,z))<1.6+margin));
}
function terrace(x,z,y) {
  for(const b of plots){
    if(Math.abs(x-b.x)>32 || Math.abs(z-b.z)>32)continue;
    const r=b.width*.61 + (Math.abs(b.x)>1680 || Math.abs(b.z+60)>1680 ? 10 : 0);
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
function terrainTexture(name, srgb) {
  if (compact) return null;
  const texture = textureLoader.load(assetUrl(name));
  texture.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = 8;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  return texture;
}
const terrainMaps = {
  grass: terrainTexture('terrain-grass.jpg', true), grassN: terrainTexture('terrain-grass-n.jpg', false),
  alpine: terrainTexture('terrain-alpine.jpg', true), alpineN: terrainTexture('terrain-alpine-n.jpg', false),
  rock: terrainTexture('terrain-rock.jpg', true), rockN: terrainTexture('terrain-rock-n.jpg', false),
  snow: terrainTexture('terrain-snow.jpg', true), snowN: terrainTexture('terrain-snow-n.jpg', false)
};
const toLinear = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
const meanLinear = (r, g, b) => V(toLinear(r), toLinear(g), toLinear(b));
const terrainMeans = {
  grass: meanLinear(.592, .515, .350), alpine: meanLinear(.446, .381, .143),
  rock: meanLinear(.513, .412, .315), snow: meanLinear(.725, .715, .710)
};

// Blend four PBR ground layers in world space: valley grass, alpine turf, rock and snow.
// A per-vertex biome attribute comes from the terrain colors, so roads, banks and farms keep their palette.
function applyGroundTexture(surface) {
  surface.customProgramCacheKey = () => 'terrain-detail';
  surface.onBeforeCompile = shader => {
    shader.uniforms.meadowMap = { value: meadowMap };
    for (const [name, map] of [['tGrass', 'grass'], ['tGrassN', 'grassN'], ['tAlpine', 'alpine'],
      ['tAlpineN', 'alpineN'], ['tRock', 'rock'], ['tRockN', 'rockN'], ['tSnow', 'snow'], ['tSnowN', 'snowN']]) {
      shader.uniforms[name] = { value: terrainMaps[map] };
    }
    shader.uniforms.uMeanGrass = { value: terrainMeans.grass };
    shader.uniforms.uMeanAlpine = { value: terrainMeans.alpine };
    shader.uniforms.uMeanRock = { value: terrainMeans.rock };
    shader.uniforms.uMeanSnow = { value: terrainMeans.snow };
    shader.vertexShader = `attribute vec3 aBiome;\nvarying vec3 vTerrainPos;\nvarying vec3 vTerrainBiome;\nvarying vec3 vTerrainNormal;\n`
      + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vTerrainPos = (modelMatrix * vec4(position, 1.)).xyz;
        vTerrainBiome = aBiome;
        vTerrainNormal = normalize(mat3(modelMatrix) * normal);`);
    shader.fragmentShader = `uniform sampler2D meadowMap, tGrass, tGrassN, tAlpine, tAlpineN, tRock, tRockN, tSnow, tSnowN;
      uniform vec3 uMeanGrass, uMeanAlpine, uMeanRock, uMeanSnow;
      varying vec3 vTerrainPos; varying vec3 vTerrainBiome; varying vec3 vTerrainNormal;\n`
      + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 tp = vTerrainPos;
        vec2 top = tp.xz;
        float snowW = clamp(vTerrainBiome.y, 0., 1.);
        float rockW = clamp(vTerrainBiome.x, 0., 1.) * (1. - snowW);
        float grassW = clamp(1. - rockW - snowW, 0., 1.);
        float alpineW = clamp(vTerrainBiome.z, 0., 1.) * grassW;
        float lowW = grassW - alpineW;
        vec3 invG = 1. / max(uMeanGrass, vec3(.05));
        vec3 invA = 1. / max(uMeanAlpine, vec3(.05));
        vec3 invR = 1. / max(uMeanRock, vec3(.05));
        vec3 invS = 1. / max(uMeanSnow, vec3(.05));
        vec3 gD = mix(texture2D(tGrass, top * vec2(.088, .083)).rgb * invG,
          texture2D(tGrass, mat2(.8, .6, -.6, .8) * top * .027 + vec2(.37, .19)).rgb * invG, .3);
        vec3 aD = mix(texture2D(tAlpine, top * vec2(.092, .098) + vec2(.21, .63)).rgb * invA,
          texture2D(tAlpine, mat2(.6, -.8, .8, .6) * top * .029 + vec2(.43, .11)).rgb * invA, .3);
        vec2 rockUv = vec2(dot(top, vec2(.74, .67)), tp.y) * .095 + top * .031;
        vec3 rD = mix(texture2D(tRock, rockUv).rgb * invR,
          texture2D(tRock, rockUv * .32 + vec2(.5, .2)).rgb * invR, .28);
        vec3 sD = mix(texture2D(tSnow, top * .032 + vec2(.12, .44)).rgb * invS,
          texture2D(tSnow, top * .093 + vec2(.4, .71)).rgb * invS, .35);
        vec3 detail = gD * lowW + aD * alpineW + rD * rockW + sD * snowW;
        detail = clamp(detail, vec3(.32), vec3(2.05));
        diffuseColor.rgb *= mix(vec3(1.), detail, .95);
        float macro = texture2D(tGrass, top * .0072 + vec2(.61, .27)).g;
        float warmth = texture2D(tGrass, top * .0041 + vec2(.17, .73)).r;
        vec3 vegTint = vec3(.94 + .13 * warmth, .96 + .10 * macro, .92 + .06 * macro);
        diffuseColor.rgb *= mix(vec3(1.), vegTint, clamp((lowW + alpineW) * .8, 0., 1.));
        float cover = clamp((diffuseColor.g - diffuseColor.b) * 7., 0., 1.) * grassW;
        float fineM = texture2D(meadowMap, top / 5.3).r;
        float coarseM = texture2D(meadowMap, mat2(.8, .6, -.6, .8) * top / 27.).r;
        diffuseColor.rgb *= 1. + cover * ((fineM - .72) * .5 + (coarseM - .72) * .45);
        // Wide tonal changes on hillsides, using the existing ground samples.
        float banks = smoothstep(.29,.64,macro*.62 + warmth*.38);
        vec3 meadowTint = mix(vec3(.79,.88,.93),vec3(1.13,1.08,.91),banks);
        diffuseColor.rgb *= mix(vec3(1.),meadowTint,grassW * .65);
      `)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        {
          vec3 nG = texture2D(tGrassN, top * vec2(.088, .083)).xyz * 2. - 1.;
          vec3 nG2 = texture2D(tGrassN, top * .027 + vec2(.37, .19)).xyz * 2. - 1.;
          vec3 nA = texture2D(tAlpineN, top * vec2(.092, .098) + vec2(.21, .63)).xyz * 2. - 1.;
          vec3 nR = texture2D(tRockN, rockUv).xyz * 2. - 1.;
          vec3 nS = texture2D(tSnowN, top * .05).xyz * 2. - 1.;
          vec3 nW = normalize(vTerrainNormal);
          float topness = smoothstep(.35, .72, nW.y);
          vec2 bump = (nG.xy * .9 + nG2.xy * .3) * lowW
            + (nA.xy * .85 + nG2.xy * .25) * alpineW
            + nR.xy * 1.7 * rockW + nS.xy * .45 * snowW;
          vec3 pn = nW + vec3(bump.x, 0., bump.y) * (.75 + .45 * topness);
          pn.y -= nR.y * .25 * rockW * (1. - topness);
          normal = normalize(mat3(viewMatrix) * normalize(pn));
        }
      `);
  };
}

// Wind and colour for the instanced grass blades. The Fab leaf cutout supplies opacity;
// the painted meadow supply supplies pigment and light.
function applyMeadowTexture(surface) {
  surface.customProgramCacheKey = () => 'meadow-blades';
  surface.onBeforeCompile = shader => {
    shader.uniforms.windTime = waterTime;
    shader.uniforms.meadowMap = { value: meadowMap };
    shader.vertexShader = 'uniform float windTime; attribute vec3 slopeNormal; varying vec3 meadowPoint;\n' + shader.vertexShader
      .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalMatrix * slopeNormal;')
      .replace('#include <begin_vertex>', `
        vec3 transformed = position;
        vec3 root = instanceMatrix[3].xyz;
        float visibility = 1. - smoothstep(52., 88., distance(root, cameraPosition));
        transformed.y *= visibility;
        transformed.y -= (1. - visibility) * .14;
        float gust = sin(dot(root.xz, vec2(.37,.2)) + windTime * 1.8);
        transformed.x += max(0., transformed.y) * (.075 * gust + .04 * sin(root.z + windTime * 3.));
      `)
      .replace('#include <project_vertex>',
        'meadowPoint = (instanceMatrix * vec4(transformed, 1.)).xyz; meadowPoint.y = transformed.y;\n#include <project_vertex>');
    shader.fragmentShader = 'uniform sampler2D meadowMap; varying vec3 meadowPoint;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', `
        #ifdef USE_MAP
          vec4 grassSample = texture2D(map, vMapUv);
          diffuseColor.a *= grassSample.a;
          diffuseColor.rgb *= .93 + .22 * grassSample.g;
        #endif
        diffuseColor.rgb *= mix(.75, 1.08, smoothstep(0., .42, meadowPoint.y));
      `)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal *= faceDirection;')
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        vec2 field = meadowPoint.xz;
        float fine = texture2D(meadowMap, field / 5.3).r;
        float coarse = texture2D(meadowMap, mat2(.8,.6,-.6,.8) * field / 27.).r;
        float cover = clamp((diffuseColor.g - diffuseColor.b) * 8., 0., 1.);
        diffuseColor.rgb *= 1. + cover * ((fine - .72) * .95 + (coarse - .72) * .76);
      `);
  };
}

// Fine lattice across the whole central valley, with a coarser ring for the
// surrounding ridges. Tiles share their edge vertices and normals.
const innerCells = 640, outerCells = 112, innerStep = 5.25, outerStep = 15;
const gridSize = innerCells + 2 * outerCells + 1;
const innerX = -1680, innerZ = -1740;
const terrainGrid = { positions: null, colors: null, normals: null };
const terrainTiles = [];
function gridCoordinate(index, origin) {
  const i = index - outerCells;
  const inner = clamp(i, 0, innerCells);
  return origin + inner * innerStep + (i - inner) * outerStep;
}
function gridInterval(coordinate, origin) {
  const offset = coordinate - origin;
  const inner = clamp(offset, 0, innerCells * innerStep);
  return outerCells + Math.floor(inner / innerStep + (offset - inner) / outerStep);
}

function ground() {
  const positions = new Float32Array(gridSize ** 2 * 3);
  const colors = new Float32Array(positions.length), normals = new Float32Array(positions.length);
  const biomes = compact ? null : new Float32Array(positions.length);
  const green = new T.Color('#6c8641'), lime = new T.Color('#97a958');
  const pine = new T.Color('#3f5740'), meadow = new T.Color('#8b9c52');
  const stone = new T.Color('#7b8077'), bank = new T.Color('#988b6e');
  const snow = new T.Color('#eef4f7'), shade = new T.Color('#a7c3d6');
  const straw = new T.Color('#c4ae65'), heather = new T.Color('#97826d');
  const bedrock = new T.Color('#646b6a'), sandstone = new T.Color('#b09a80');
  const color = new T.Color(), rock = new T.Color(), frost = new T.Color();
  for (let j = 0; j < gridSize; j++) {
    for (let i = 0; i < gridSize; i++) {
      const a = i - outerCells, b = j - outerCells;
      const x = gridCoordinate(i, innerX) + (hash(a, b) - .5) * 3.3;
      const z = gridCoordinate(j, innerZ) + (hash(b, a + 21) - .5) * 3.3;
      const y = heightAt(x, z);
      positions.set([x, y, z], (j * gridSize + i) * 3);
    }
  }
  for (let j = 0; j < gridSize; j++) {
    for (let i = 0; i < gridSize; i++) {
      const p = (j * gridSize + i) * 3;
      const x = positions[p], y = positions[p + 1], z = positions[p + 2];
      const l = p - (i > 0 ? 3 : 0), r = p + (i < gridSize - 1 ? 3 : 0);
      const a = p - (j > 0 ? gridSize * 3 : 0), b = p + (j < gridSize - 1 ? gridSize * 3 : 0);
      const dx = (positions[r + 1] - positions[l + 1]) / (positions[r] - positions[l]);
      const dz = (positions[b + 1] - positions[a + 1]) / (positions[b + 2] - positions[a + 2]);
      const up = 1 / Math.hypot(dx, 1, dz);
      normals[p] = -dx * up;
      normals[p + 1] = up;
      normals[p + 2] = -dz * up;
      const patches = noise(x / 44, z / 44);
      const seam = noise((x + y) / 41, (z - y) / 58);
      const fracture = noise(x / 15, z / 19);
      const coastal = 1 - smooth(coastDistance(x, z), 30, 65);
      const exposed = Math.max(smooth(1 - up + .1 * (fracture - .35), .12, .33), coastal, smooth(y, 255, 570) * .86);
      const layer = .5 + .5 * Math.sin(y * .27 + z * .024 + seam * 5);
      rock.copy(bedrock).lerp(sandstone, mix(seam, layer, coastal) * .77).multiplyScalar(.78 + fracture * .37);
      const snowline = 528 + 104 * noise(x / 123 + 8, z / 121) + 62 * (1 - up);
      const snowCover = smooth(y, snowline - 34, snowline + 85) * smooth(up, .44, .74);
      frost.copy(shade).lerp(snow, .55 + .45 * patches);
      color.copy(green).lerp(lime, smooth(patches, 0.26, 0.8))
        .lerp(meadow, meadowDensity(x, z) * 0.50)
        .lerp(pine, isClearing(x,z) ? 0 : forestDensity(x, z) * .77)
        .lerp(straw, smooth(noise(x/180, z/165),.38,.8) * (isClearing(x,z) ? .65 : .26))
        .lerp(heather, smooth(coastDistance(x,z), 30, 75) * (1-smooth(coastDistance(x,z),110,295)) * patches * .68)
        .lerp(stone, smooth(y + noise(x / 28, z / 28) * 40, 137, 232) * 0.86)
        .lerp(bank, hasRiver(z) ? 1 - smooth(Math.abs(x - riverX(z)), riverWidth(z) * .77, riverWidth(z) * 1.35) : 0)
        .lerp(rock, exposed).lerp(frost, snowCover)
        .multiplyScalar(.9 + hash(i, j + 57) * .08 + patches * .08);
      const field = fieldAt(x, z);
      if (field) {
        const rows = .5 + .5 * Math.sin(field.u * .86 + noise(x/29,z/47)*1.8);
        const pigment = field.field.crop ? '#aa995d' : '#94a45a';
        color.lerp(frost.set(pigment).multiplyScalar(.84 + rows*.26), .89 * (1 - smooth(field.edge,.83,1)));
      }
      if (biomes) {
        biomes[p] = clamp(exposed * (1 - snowCover), 0, 1);
        biomes[p + 1] = clamp(snowCover, 0, 1);
        biomes[p + 2] = smooth(y, 88, 290) * (1 - exposed) * (1 - snowCover);
      }
      color.toArray(colors, p);
    }
  }
  Object.assign(terrainGrid, { positions, colors, normals });
  const surface = material('#ffffff', { vertexColors: true, roughness: .97 });
  if (!compact) applyGroundTexture(surface);
  const tileCells = 72, tileSize = tileCells + 1;
  const indices = [];
  for (let j = 0; j < tileCells; j++) {
    for (let i = 0; i < tileCells; i++) {
      const p = j * tileSize + i;
      indices.push(p, p + tileSize, p + 1, p + 1, p + tileSize, p + tileSize + 1);
    }
  }
  const index = new T.Uint16BufferAttribute(indices, 1);
  const reduced = [];
  if(compact){
    for(let j=0;j<tileCells;j+=2)for(let i=0;i<tileCells;i+=2){
      const a=j*tileSize+i, b=a+tileSize*2, center=a+tileSize+1;
      if(i>0&&j>0&&i<tileCells-2&&j<tileCells-2){
        reduced.push(a,b,a+2,a+2,b,b+2);
      }else{
        // Keep all edge vertices so adjacent high-detail tiles join without gaps.
        const rim=[a];
        if(i===0)rim.push(a+tileSize);
        rim.push(b);
        if(j===tileCells-2)rim.push(b+1);
        rim.push(b+2);
        if(i===tileCells-2)rim.push(a+tileSize+2);
        rim.push(a+2);
        if(j===0)rim.push(a+1);
        for(let k=0;k<rim.length;k++)reduced.push(rim[k],rim[(k+1)%rim.length],center);
      }
    }
  }
  const farIndex = compact ? new T.Uint16BufferAttribute(reduced,1) : null;
  for (let j = 0; j < gridSize - 1; j += tileCells) {
    for (let i = 0; i < gridSize - 1; i += tileCells) {
      const geometry = new T.BufferGeometry();
      geometry.setIndex(index);
      for (const [name, data] of [['position', positions], ['color', colors], ['normal', normals], ['aBiome', biomes]]) {
        if (!data) continue;
        const tile = new Float32Array(tileSize ** 2 * 3);
        for (let row = 0; row < tileSize; row++) {
          const start = ((j + row) * gridSize + i) * 3;
          tile.set(data.subarray(start, start + tileSize * 3), row * tileSize * 3);
        }
        geometry.setAttribute(name, new T.BufferAttribute(tile, 3));
      }
      const mesh=new T.Mesh(geometry,surface);
      if(compact){
        geometry.computeBoundingSphere();
        terrainTiles.push({mesh,index,farIndex,bounds:geometry.boundingSphere});
      }
      scene.add(mesh);
    }
  }
}

function updateTerrainDetail() {
  for(const {mesh,index,farIndex,bounds} of terrainTiles){
    const distance=Math.hypot(camera.position.x-bounds.center.x,camera.position.z-bounds.center.z)-bounds.radius;
    mesh.visible=distance<3450;
    const target=distance>290?farIndex:index;
    if(mesh.geometry.index!==target)mesh.geometry.setIndex(target);
  }
}

function groundHeight(x, z, sample) {
  const { positions, colors, normals } = terrainGrid;
  const i = gridInterval(x, innerX), j = gridInterval(z, innerZ);
  function triangleHeight(a, b, c) {
    const dx = x - positions[a], dz = z - positions[a + 2];
    const bx = positions[b] - positions[a], bz = positions[b + 2] - positions[a + 2];
    const cx = positions[c] - positions[a], cz = positions[c + 2] - positions[a + 2];
    const determinant = bx * cz - bz * cx;
    const u = (dx * cz - dz * cx) / determinant, v = (bx * dz - bz * dx) / determinant;
    if (u < 0 || v < 0 || u + v > 1) return null;
    if (sample) {
      sample[6] = Math.hypot((positions[b+1]-positions[a+1])*cz - (positions[c+1]-positions[a+1])*bz, bx*(positions[c+1]-positions[a+1])-cx*(positions[b+1]-positions[a+1])) / Math.abs(determinant);
      for (let axis = 0; axis < 3; axis++) {
        sample[axis] = colors[a + axis] * (1 - u - v) + colors[b + axis] * u + colors[c + axis] * v;
        sample[axis + 3] = normals[a + axis] * (1 - u - v) + normals[b + axis] * u + normals[c + axis] * v;
      }
    }
    return positions[a + 1] + u * (positions[b + 1] - positions[a + 1]) + v * (positions[c + 1] - positions[a + 1]);
  }
  for (let row = Math.max(0, j - 1); row <= Math.min(gridSize - 2, j + 1); row++) {
    for (let col = Math.max(0, i - 1); col <= Math.min(gridSize - 2, i + 1); col++) {
      const a = (row * gridSize + col) * 3, b = a + gridSize * 3;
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
function pavement(x,z,fallback,reference=fallback){
  const faces=roadFaces.get(Math.floor(x/4)*2048+Math.floor(z/4));
  let h=fallback,closest=Infinity;
  if(faces)for(const {pos:p,a,b,c} of faces){
    const dx=x-p[a],dz=z-p[a+2],bx=p[b]-p[a],bz=p[b+2]-p[a+2],cx=p[c]-p[a],cz=p[c+2]-p[a+2];
    const det=bx*cz-bz*cx;
    if(Math.abs(det)<1e-8)continue;
    const u=(dx*cz-dz*cx)/det,v=(dz*bx-dx*bz)/det;
    if(u>=0&&v>=0&&u+v<=1){
      const height=p[a+1]*(1-u-v)+p[b+1]*u+p[c+1]*v;
      const delta=Math.abs(height-reference);
      if(delta<closest){h=height;closest=delta;}
    }
  }
  return h;
}

function makeTracks() {
  const grit=material('#ffffff',{vertexColors:true});
  const texture=textureLoader.load(assetUrl('offroad-dirt.jpg'));
  texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.anisotropy=8;
  grit.map=texture;
  // Use the photograph as soft brush grain over the painted road cross section.
  grit.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 soil = texture2D(map, vMapUv * vec2(.62,.27)).rgb;
      float grain = dot(soil, vec3(.30,.58,.12));
      float strokes = smoothstep(.08,.38,grain);
      diffuseColor.rgb *= mix(.88,1.12,strokes);
    `);
  };
  const stones=[], hues=[],tufts=[],blades=[];
  function track(road,points=road.points,lengths=road.lengths){
    const village=lanes.includes(road), pos=[],indices=[],uv=[],colors=[];
    const outer=outerDirt.includes(road);
    const profile=outer ? [-1.42,-1,-.72,-.5,-.35,-.18,0,.18,.35,.5,.72,1,1.42]
      : [-1.42,-1.16,-1,-.77,-.56,-.44,-.37,-.31,-.23,-.16,0,.16,.23,.31,.37,.44,.56,.77,1,1.16,1.42];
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
      const saturated = road === southRoad ? southMoisture(p.x,p.z) : road === timberTrail ? .46 : road === forestLink ? .29 : 0;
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
        const tint=new T.Color(town?'#b8ab94':'#b78963');
        tint.lerp(new T.Color('#885e48'),town?.10:wet*wet*.64);
        tint.lerp(new T.Color('#584c41'), saturated*(.47+.27*rut));
        tint.lerp(new T.Color('#d3aa7e'),rut * (.52 + .18 * wet));
        tint.lerp(new T.Color('#909351'),moss*.62*(1-smooth(u,.06,.26)));
        tint.lerp(new T.Color('#888452'),bridge?0:smooth(u,.58+bank*.24,1.28));
        tint.multiplyScalar(.94+hash(i+57,j)*.12);
        pos.push(q.x,q.y,q.z); colors.push(tint.r,tint.g,tint.b);
        uv.push(offset/3.5,d/3.5);
        const a=i*n+j;
        if(i+1<points.length && j+1<n) indices.push(a,a+n,a+1,a+1,a+n,a+n+1);
      }
      if(bridge||town||(outer&&i%4!==0)) return;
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
  for(const road of [west,forestRoad,...outerDirt,...lanes])track(road);
  mesh(tufts,blades,material("#869448",{side:T.DoubleSide}));
  const scatter=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),material('#ffffff',{flatShading:true}),stones.length);
  stones.forEach((m,i)=>{scatter.setMatrixAt(i,m);scatter.setColorAt(i,hues[i]);});
  scene.add(scatter);
}

function roadBanks(road, surface) {
  const positions = [], indices = [], colors = [];
  const edge = new T.Color('#a69a80'), grass = new T.Color('#879453'), stone = new T.Color('#817e73');
  const sample = new Float32Array(7);
  for (const sign of [-1, 1]) {
    road.points.forEach((p, i, points) => {
      const direction = points[Math.min(i + 1, points.length - 1)].clone().sub(points[Math.max(0, i - 1)]);
      const side = V(direction.z, 0, -direction.x).normalize().multiplyScalar(sign);
      const base = positions.length / 3;
      const half = road.width / 2;
      const spread = 3.6 + noise(p.x / 22 + sign * 11, p.z / 25) * 5.3;
      for (const [offset, t] of [[.65, 0], [1.32, .14], [spread * .72, .76], [spread, 1]]) {
        const x = p.x + side.x * (half + offset), z = p.z + side.z * (half + offset);
        const groundY = groundHeight(x, z, sample);
        const bankRoughness = (noise(x / 4.5, z / 5.5) - .5) * .28 * Math.sin(Math.PI * t);
        const y = mix(p.y - .089, groundY - .045, t) + bankRoughness;
        const tint = edge.clone().lerp(p.y > 320 ? stone : grass, t).lerp(new T.Color().fromArray(sample), t * t);
        positions.push(x, y, z);
        colors.push(tint.r, tint.g, tint.b);
      }
      if (i === 0 || onNorthViaduct(road, p) || onNorthViaduct(road, points[i - 1])) return;
      for (let n = base; n < base + 3; n++) {
        if (sign > 0) indices.push(n - 4, n, n - 3, n - 3, n, n + 1);
        else indices.push(n - 4, n - 3, n, n - 3, n + 1, n);
      }
    });
  }
  mesh(positions, indices, surface, colors);
}

function makeRoutes() {
  const line = material('#e4e6d3');
  const shoulder = material('#a6a18b');
  const asphalt = material('#52595b');
  const bankMaterial = material('#ffffff', { vertexColors: true });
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
  for (const road of asphaltRoads) {
    const { points, lengths, width } = road;
    if (outerAsphalt.includes(road)) roadBanks(road, bankMaterial);
    ribbon(points, lengths, shoulder, width + 1.65, 0, -.085);
    indexSurface(ribbon(points, lengths, asphalt, width, 0, .006));
    for (const side of [-1, 1]) ribbon(points, lengths, line, .14, side * (width / 2 - .4), .05);
  }
  const viaduct = northRoad.points.filter(p => onNorthViaduct(northRoad, p));
  for (let i = 3; i < viaduct.length - 2; i += 9) {
    const p = viaduct[i], base = groundHeight(p.x, p.z) - .8;
    if (p.y > base) box(V(p.x, (p.y + base) / 2, p.z), [3.3, p.y - base, 5.2], stone);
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
    if (occupied(x,z,15) || isClearing(x,z) || sample[6] < .54 || y < 25 || nearestRoad(x, z, 15)) continue;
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
  const surface = material('#ffffff', { flatShading: true, normalMap: terrainMaps.rockN,
    normalScale: new T.Vector2(1.15, 1.15), roughness: .97 });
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

function rockVariant(mesh) {
  const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox, size = box.getSize(V());
  geometry.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
  geometry.computeBoundingSphere();
  return { geometry, material: mesh.material, size };
}

// Scatter boulders and rock slabs away from roads, yards, water and pastures.
function scatterRocks(variants, count, seed, options) {
  const buckets = variants.map(() => []);
  const sample = new Float32Array(7), placed = [];
  let total = 0;
  for (let attempt = 0; attempt < count * 140 && total < count; attempt++) {
    const band = hash(attempt * 3 + 29 + seed, seed + 11);
    const r1 = hash(attempt * 7 + seed, 131), r2 = hash(seed + 53, attempt * 5 + 17);
    let x, z;
    if (band < .5) { x = mix(-780, 800, r1); z = mix(-880, 820, r2); }
    else if (band < .84) { x = mix(-1420, 1420, r1); z = mix(-1350, 1450, r2); }
    else { x = mix(-2350, 2350, r1); z = mix(-2400, 2150, r2); }
    const y = groundHeight(x, z, sample);
    if (y < 2.5 || y > options.maxY) continue;
    if (sample[6] < options.minSlope || sample[6] > options.maxSlope) continue;
    const variant = Math.floor(hash(attempt * 11 + 7, seed + 3) * variants.length) % variants.length;
    const scale = mix(options.minScale, options.maxScale, hash(attempt * 13, seed + 7) ** 1.5);
    const spread = options.spread ? mix(options.spread[0], options.spread[1], hash(attempt + 31, seed + 67)) : 1;
    const span = Math.max(variants[variant].size.x, variants[variant].size.z);
    const radius = options.barrier * span * scale * spread;
    // Keep the whole rock footprint, not only its centre, away from roads and buildings.
    if (nearestRoad(x, z, options.roadGap + radius)) continue;
    if (occupied(x, z, options.margin + radius) || isClearing(x, z) || Math.hypot(x - lodge.x, z - lodge.z) < 22 + radius) continue;
    if (Math.hypot(x - lighthouse.x, z - lighthouse.z) < 26 + radius) continue;
    if (Number.isFinite(waterHeight(x, z)) || (hasRiver(z) && Math.abs(x - riverX(z)) < options.riverGap + radius)) continue;
    if (placed.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < (p.r + options.spacing) ** 2)) continue;
    const object = new T.Object3D();
    let normal = null, yaw = 0;
    if (options.alignSlope) {
      normal = V(sample[3], sample[4], sample[5]).normalize();
      yaw = (hash(attempt + 3, seed + 61) - .5) * options.yaw;
    }
    object.position.set(x, y - options.sink * scale, z);
    object.scale.set(scale * spread, scale, scale);
    if (normal) {
      const forward = V(sample[3], 0, sample[5]);
      if (forward.lengthSq() < 1e-6) forward.set(0, 0, 1);
      forward.normalize().applyAxisAngle(normal, yaw);
      const right = V().crossVectors(normal, forward).normalize();
      const basis = new T.Matrix4().makeBasis(right, normal, forward);
      const tilt = new T.Quaternion().setFromRotationMatrix(basis);
      tilt.multiply(new T.Quaternion().setFromAxisAngle(V(1, 0, 0), options.lean + (hash(attempt + 5, seed + 71) - .5) * .14));
      object.quaternion.copy(tilt);
    } else {
      object.rotation.set((hash(attempt + 9, seed + 155) - .5) * options.tilt,
        hash(attempt + 71, seed + 19) * Math.PI * 2, (hash(attempt + 41, seed + 157) - .5) * options.tilt);
    }
    object.updateMatrix();
    buckets[variant].push(object.matrix);
    placed.push({ x, z, r: radius });
    if (radius > .45) barriers.push({ x, z, r: radius * .86 });
    total++;
  }
  return { buckets, total };
}

async function addRockModels() {
  const loadSet = async name => {
    const gltf = await loader.loadAsync(assetUrl(name));
    gltf.scene.updateMatrixWorld(true);
    const variants = [];
    gltf.scene.traverse(part => { if (part.isMesh) variants.push(rockVariant(part)); });
    return variants;
  };
  const [bouldersA, bouldersB, cliffA, cliffB] = await Promise.all([
    loadSet('rocks-boulders-a.glb'), loadSet('rocks-boulders-b.glb'),
    loadSet('rocks-cliff-a.glb'), loadSet('rocks-cliff-b.glb')
  ]);
  const boulders = [...bouldersA, ...bouldersB];
  const boulderBatches = scatterRocks(boulders, compact ? 76 : 152, 411, {
    minSlope: 0, maxSlope: .8, maxY: 430, roadGap: 7.9, margin: 3, riverGap: 15,
    minScale: .55, maxScale: 2.5, spread: [.82, 1.32], sink: .2, tilt: .3, barrier: .62, spacing: 5.8
  });
  const cliffs = [...cliffA, ...cliffB];
  const cliffBatches = scatterRocks(cliffs, compact ? 15 : 28, 977, {
    minSlope: .42, maxSlope: 1.32, maxY: 470, roadGap: 15, margin: 4, riverGap: 20,
    minScale: 1.05, maxScale: 2.7, sink: .42, alignSlope: true, yaw: 1.2, lean: .2, barrier: .55, spacing: 15
  });
  let placed = 0;
  const addBatches = (variants, batches) => {
    variants.forEach((variant, index) => {
      const matrices = batches.buckets[index];
      if (!matrices.length) return;
      const finish = variant.material;
      for (const key of ['map', 'normalMap', 'roughnessMap']) {
        const texture = finish[key];
        if (texture) { texture.anisotropy = 8; texture.wrapS = texture.wrapT = T.RepeatWrapping; }
      }
      const batch = new T.InstancedMesh(variant.geometry, finish, matrices.length);
      matrices.forEach((matrix, i) => batch.setMatrixAt(i, matrix));
      batch.castShadow = true;
      batch.receiveShadow = true;
      batch.computeBoundingSphere();
      scene.add(batch);
      placed += matrices.length;
    });
  };
  addBatches(boulders, boulderBatches);
  addBatches(cliffs, cliffBatches);
  return placed;
}

function makeRiver() {
  const water = new T.ShaderMaterial({
    uniforms: { time: waterTime, haze: { value: haze }, fogDensity: { value: fogDensity } },
    vertexShader: `
      varying vec2 channel;
      varying vec3 world;
      void main() {
        channel = uv;
        world = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
      }`,
    fragmentShader: `
      varying vec2 channel;
      uniform float time;
      uniform float fogDensity;
      uniform vec3 haze;
      varying vec3 world;
      void main() {
        float z = world.z;
        float edge = abs(channel.x - .5) * 2.;
        float flow = channel.y - time * 2.25;
        float waves = sin(flow * 1.8 + sin(world.x * .81 + z * .5) * 2.6);
        float ripples = sin(flow * 4.7 + 3. * sin(world.x * 2. + z * .6));
        vec3 color = mix(vec3(.015,.133,.154), vec3(.145,.316,.257), smoothstep(.16,1.,edge + waves * .11));
        float falls = max(1. - smoothstep(1.,5.,abs(z - 95.)), 1. - smoothstep(.5,3.,abs(z - 86.)));
        float froth = smoothstep(.15,.83, .48 + .26 * ripples + .23 * waves + .2 * sin(channel.x * 4.));
        color = mix(color, vec3(.72,.88,.86), falls * (.38 + .62 * froth));
        color += .18 * smoothstep(.82,1.,.51 * ripples + .49 * waves);
        color *= .55 + .45 * smoothstep(3.,6.,abs(world.z - 137. - world.x * .08));
        float df = distance(world, cameraPosition) * fogDensity;
        gl_FragColor = vec4(mix(color, haze, 1. - exp(-df * df)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  function waterStrip(start, end, step, sample) {
    const positions = [], indices = [], uv = [];
    const count = Math.ceil(Math.abs(end - start) / step);
    for (let i = 0; i <= count; i++) {
      const coordinate = mix(start, end, i / count);
      for (const sign of [-1, 0, 1]) {
        positions.push(...sample(coordinate, sign));
        uv.push((sign + 1) / 2, Math.abs(coordinate - start));
      }
      const p = i * 3;
      if (i < count) indices.push(p, p + 3, p + 1, p + 1, p + 3, p + 4,
        p + 1, p + 4, p + 2, p + 2, p + 4, p + 5);
    }
    mesh(positions, indices, water, undefined, uv);
  }
  // Extend the top beneath each bank, so the terrain defines the visible shoreline.
  waterStrip(riverStart, riverEnd, 2, (z, sign) => {
    const width = (riverBank(z) + 18) * smooth(z, riverStart - 1, riverStart + 19);
    const x = riverX(z) + sign * width;
    const join = x < forkX ? 1 - smooth(Math.abs(z - branchZ(x)), outletBank - 4, outletBank + 6) : 0;
    return [x, mix(riverY(z), outletLevel(x, z) - .025, join), z];
  });
  waterStrip(forkX, mouthX, 2, (x, sign) => {
    const z = branchZ(x) + sign * (outletBank + 16);
    return [x, outletLevel(x, z), z];
  });
}

function makeLake() {
  const water = new T.MeshStandardMaterial({ color: '#397e92', roughness: .34, polygonOffset: true,
    polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  water.onBeforeCompile = shader => {
    shader.uniforms.waterTime = waterTime;
    shader.vertexShader = 'varying vec3 waterPosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nwaterPosition = (modelMatrix * vec4(position,1.)).xyz;');
    shader.fragmentShader = `varying vec3 waterPosition;
      uniform float waterTime;
      float lakeHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float lakeNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(lakeHash(i), lakeHash(i + vec2(1.,0.)), f.x),
          mix(lakeHash(i + vec2(0.,1.)), lakeHash(i + 1.), f.x), f.y);
      }
    ` + shader.fragmentShader.replace(
      '#include <color_fragment>', `#include <color_fragment>
      vec2 p = waterPosition.xz;
      float wind = lakeNoise(p * .032 + vec2(waterTime * .037, -waterTime * .024));
      vec2 drift = vec2(wind, lakeNoise(p * .041 + 18.)) - .5;
      vec2 rotated = vec2(dot(p, vec2(.89,.45)), dot(p, vec2(-.45,.89)));
      float ripples = lakeNoise(rotated * vec2(.096,.31) + drift * 2. + vec2(-waterTime * .15, waterTime * .27));
      float detail = lakeNoise(p * .62 + drift * 3. + vec2(waterTime * .08, -waterTime * .19));
      float visibility = 1. - smoothstep(.5, 2.8, length(fwidth(p)));
      diffuseColor.rgb *= .86 + .21 * wind + .10 * (ripples - .5) * visibility;
      diffuseColor.rgb += .033 * visibility * smoothstep(.68,.92, ripples * .76 + detail * .24);`);
  };
  const positions = [lake.x, lake.y, lake.z], indices = [];
  const rim = 1.16, segments = 144;
  for (let i = 0; i < segments; i++) {
    const angle = 2 * Math.PI * i / segments;
    const z = lake.z + Math.sin(angle) * lake.length * rim;
    const x = lake.x + Math.cos(angle) * lake.width * rim - 27 * Math.sin((z - lake.z) / 85);
    positions.push(x, lake.y, z);
    indices.push(0, 1 + (i + 1) % segments, i + 1);
  }
  mesh(positions, indices, water);
}

function makeSea() {
  const water = new T.ShaderMaterial({
    uniforms: { time: waterTime, haze: { value: haze }, fogDensity: { value: fogDensity } },
    vertexShader: `
      varying vec3 world;
      void main() {
        world = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
      }`,
    fragmentShader: `
      varying vec3 world;
      uniform float time, fogDensity;
      uniform vec3 haze;
      void main() {
        float coast = -3177. + 37. * sin(world.z * .0032) + 22. * sin(world.z * .0093);
        float offshore = coast - world.x;
        float swell = sin(world.x * .27 + world.z * .056 + sin(world.z * .034) - time * 1.95);
        float ripples = sin(world.z * .29 + world.x * .15 - time * 1.1);
        vec3 color = mix(vec3(.032,.19,.28), vec3(.12,.43,.43), 1. - smoothstep(-8.,152.,offshore));
        color += .023 * swell + .012 * ripples;
        float breakers = 1. - smoothstep(18.,52.,offshore);
        float foam = smoothstep(.7,.98,swell * .73 + ripples * .27 + .23 * breakers);
        color = mix(color, vec3(.64,.83,.80), foam * breakers * .73);
        float df = distance(world, cameraPosition) * fogDensity;
        gl_FragColor = vec4(mix(color, haze, 1. - exp(-df * df)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const sea = new T.Mesh(new T.PlaneGeometry(9000, 17000), water);
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(-7420, seaLevel, 0);
  scene.add(sea);
}

function makeSky() {
  const sky = new T.Mesh(new T.SphereGeometry(8300, 40, 24), new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { haze: { value: haze }, time: waterTime },
    vertexShader: `
      varying vec3 skyDirection;
      void main() {
        skyDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 skyDirection;
      uniform vec3 haze;
      uniform float time;
      float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float grain(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash21(i), hash21(i + vec2(1.,0.)), f.x),
          mix(hash21(i + vec2(0.,1.)), hash21(i + vec2(1.,1.)), f.x), f.y);
      }
      float cloudNoise(vec2 p) {
        float sum = 0., amp = .55;
        for (int i = 0; i < ${compact ? 3 : 5}; i++) {
          sum += amp * grain(p);
          p = mat2(1.6, 1.2, -1.2, 1.6) * p + vec2(11.3, 7.1);
          amp *= .5;
        }
        return sum;
      }
      void main() {
        vec3 d = normalize(skyDirection);
        vec3 sunDir = normalize(vec3(-.78, .42, .17));
        float sunAmount = max(0., dot(d, sunDir));
        vec3 horizon = mix(haze, vec3(.82, .84, .8), .24 * pow(sunAmount, 2.));
        vec3 zenith = vec3(.027, .137, .36);
        vec3 sky = mix(horizon, zenith, pow(smoothstep(-.02, .74, d.y), .68));
        sky += vec3(.3, .18, .085) * pow(sunAmount, 12.) * (1. - smoothstep(.25, .65, d.y));
        sky += vec3(.16, .1, .05) * pow(sunAmount, 5.) * (1. - smoothstep(.2, .6, d.y));
        float disc = smoothstep(.99925, .99965, sunAmount);
        sky += vec3(1.2, .86, .52) * disc * 1.6;
        vec2 cp = d.xz / max(.075, d.y + .11);
        float drift = time * .006;
        vec2 warp = vec2(grain(cp * 1.1 + vec2(2.1 + drift, .7)), grain(cp * 1.1 + vec2(7.3, 1.9 - drift * 2.)));
        float high = cloudNoise(cp * 1.75 + warp * .85 + vec2(.6 + drift * 1.8, .2));
        float low = cloudNoise(cp * 3.4 + warp * 1.15 + vec2(-.4 - drift * 2.8, 1.3));
        float clouds = smoothstep(.46, .63, high * .64 + low * .36) * smoothstep(.01, .14, d.y);
        float shade = smoothstep(.55, .68, high * .78 + low * .22);
        float rim = pow(sunAmount, 4.);
        vec3 cloudColor = mix(vec3(.37, .47, .63), vec3(1.10, .95, .79), clamp(shade + rim * .47, 0., 1.));
        cloudColor = mix(cloudColor, vec3(.74, .79, .85), .22 * (1. - smoothstep(.06, .32, d.y)));
        vec3 color = mix(sky, cloudColor, clouds * .9);
        color = mix(color, haze, (1. - smoothstep(-.035, .07, d.y)) * .82);
        gl_FragColor = vec4(color, 1.);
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
  const models = await Promise.all(['alpine-peak.glb', 'forest-ridge.glb'].map(loadAsset));
  // Place the complete rotated bounding box beyond the terrain, leaving the sea open.
  for (const [axis, sign, limit] of [['z', -1, -3480], ['z', 1, 3240], ['x', 1, 3360]]) {
    for (let i = -2; i <= 2; i++) {
      const peak = fitModel(models[Math.abs(i) % 2].clone(), 1860, 'x');
      peak.rotation.y = (axis === 'x' ? Math.PI / 2 : 0) + .32 * Math.sin(i * 5 + sign);
      peak.scale.y = 1.32 + .3 * Math.cos(i * 7 + sign);
      const box = new T.Box3().setFromObject(peak);
      peak.position[axis] = limit - (sign > 0 ? box.min[axis] : box.max[axis]);
      peak.position[axis === 'x' ? 'z' : 'x'] = i * 1390;
      peak.position.y = -35;
      scene.add(peak);
    }
  }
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
  applyMeadowTexture(bladeMaterial);
}

function grassTile(left, top) {
  const count = compact ? 10 : 22;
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
      const waterline = lakeDistance(x,z)<1.25 ? lake.y : Math.max(seaLevel,waterHeight(x,z));
      if (occupied(x,z) || Math.hypot(x - lodge.x, z - lodge.z) < 8 || sample[4] < .67 || y < waterline + .25 || y > 275) continue;
      const road = nearestRoad(x, z, 7);
      if (road && road.distance < road.width * (road.dirt ? .43 : .5) + (road.dirt ? 0 : 1.2)) continue;
      const width = .93 + hash(a + 11, b) * .46;
      const height = (.72 + hash(a, b + 51) * .62) * (.72 + meadowDensity(x, z) * .5);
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
  let total = 0, budget = compact ? 1 : 3;
  const cx = Math.floor(camera.position.x / grassTileSize);
  const cz = Math.floor(camera.position.z / grassTileSize);
  const cells = compact ? 2 : 4, distance = compact ? 40 : 72;
  for (let i = cx - cells; i <= cx + cells; i++) {
    for (let j = cz - cells; j <= cz + cells; j++) {
      const x = (i + .5) * grassTileSize, z = (j + .5) * grassTileSize;
      if (!inBounds(x, z)) continue;
      if (camera.position.distanceTo(V(x, groundHeight(x, z), z)) > distance) continue;
      const id = i + ',' + j;
      if (!grassTiles.has(id)) {
        if (budget <= 0) continue;
        grassTiles.set(id, grassTile(i, j));
        budget--;
      }
      active.add(id);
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

const woodland = new Map(), forestModels = new Map();
const forestTileSize = 240;
function addWoodlandPlant(name, matrix) {
  const x = Math.floor(matrix.elements[12] / forestTileSize), z = Math.floor(matrix.elements[14] / forestTileSize);
  const key = x * 100 + z;
  if (!woodland.has(key)) {
    woodland.set(key, { x: (x + .5) * forestTileSize, z: (z + .5) * forestTileSize,
      plants: new Map(), near: null, far: null });
  }
  const plants = woodland.get(key).plants;
  if (!plants.has(name)) plants.set(name, []);
  plants.get(name).push(matrix);
}

function prepareWoodland() {
  // Distant crowns share one low-poly mesh per tile. Near trees use the valley models.
  const crown = new T.ConeGeometry(3.1, 11.6, 6, 1, true).translate(0, 6.8, 0);
  const needles = material('#ffffff', { flatShading: true });
  for (const tile of woodland.values()) {
    const trees = [...tile.plants].filter(([name]) => name.startsWith('fab-pine') || name === 'fab-maple');
    const count = trees.reduce((sum, [, group]) => sum + group.length, 0);
    if (!count) continue;
    const far = new T.InstancedMesh(crown, needles, count);
    let i = 0;
    for (const [name, group] of trees) {
      const tint = new T.Color(name === 'fab-maple' ? '#708349' : '#365c45');
      for (const matrix of group) {
        far.setMatrixAt(i, matrix);
        far.setColorAt(i, tint.clone().multiplyScalar(.73 + .54 * hash(i, 12)));
        i++;
      }
    }
    tile.far = far;
    scene.add(far);
  }
}

function updateWoodland() {
  let budget = compact ? 1 : 2;
  for (const tile of woodland.values()) {
    const distance = Math.hypot(tile.x - camera.position.x, tile.z - camera.position.z);
    let close = distance < (compact ? (tile.near ? 261 : 211) : (tile.near ? 421 : 365));
    if (close && !tile.near) {
      // Build only a few new tree batches per update so driving stays smooth.
      if (budget <= 0) close = false;
      else {
        budget--;
        tile.near = new T.Group();
        for (const [name, group] of tile.plants) {
          for (const {geometry, surface} of forestModels.get(name) ?? []) {
            const batch = new T.InstancedMesh(geometry, surface, group.length);
            group.forEach((matrix, i) => batch.setMatrixAt(i, matrix));
            batch.castShadow = batch.receiveShadow = true;
            tile.near.add(batch);
          }
        }
        scene.add(tile.near);
      }
    } else if (!close && tile.near) {
      scene.remove(tile.near);
      for (const batch of tile.near.children) batch.dispose();
      tile.near = null;
    }
    if (tile.far) {
      tile.far.visible = !close && distance < (compact ? 2550 : 4100);
      tile.far.castShadow = false;
    }
  }
}

function plantPositions() {
  const trees = [[], [], []], rocks = [[], []], ferns = [], deciduous = [], bushes = [];
  const slopeSample = new Float32Array(7);
  for (let row = -892; row < 1250; row += 5.15) {
    for (let col = -1360; col < 1370; col += 5.15) {
      if ((col < -590 || col > 615 || row > 510 || row < -812) && hash(Math.floor(col), Math.floor(row)) > .24) continue;
      const x = col + random() * 4.6, z = row + random() * 4.6;
      const density = forestDensity(x, z);
      if (isClearing(x,z) || occupied(x,z,3) || density < .055 || random() > density * .96) continue;
      if (Math.abs(x - riverX(z)) < 18 || nearestRoad(x, z, 8.7)) continue;
      if (z > 125 && z < 205 && x > -45 && x < 82) continue;
      if (x > -111 && x < -34 && Math.abs(z - (92 + (x + 100) * .74)) < 14) continue;
      const height = groundHeight(x, z, slopeSample);
      const slope = slopeSample[6];
      if (height > 188 || slope > .62 || random() < smooth(slope, .36, .62) * .85) continue;
      const young = random() < .32 * (1 - density) + .08;
      const scale = young ? mix(.26, .57, random()) : mix(.74, 1.46, random());
      const broadleaf = height < 85 && noise(x / 47 + 7, z / 38) + random() * .25 > .79;
      const group = broadleaf ? deciduous : trees[Math.floor(random() * 3)];
      group.push(transform(x, height - .17, z, scale, random() * Math.PI * 2, mix(.88, 1.32, random())));
    }
  }
  const spacing = compact ? 10 : 7;
  for (let row = bounds.minZ; row < bounds.maxZ; row += spacing) {
    for (let col = bounds.minX; col < bounds.maxX; col += spacing) {
      const x = col + hash(col, row) * (spacing-.6), z = row + hash(row, col) * (spacing-.6);
      if (Math.abs(x) < 1365 && z < 1250 && z > -892) continue;
      if (!inBounds(x, z) || coastDistance(x,z) < 45 || isClearing(x,z)) continue;
      const density = forestDensity(x, z);
      const chance = hash(col + 15, row);
      if (chance > density * .92 + .065 || nearestRoad(x, z, 9.2)) continue;
      const y = groundHeight(x, z, slopeSample);
      const slope = slopeSample[6], variation = hash(row + 5, col);
      const angle = hash(row, col + 11) * Math.PI * 2;
      if (y < Math.max(1, waterHeight(x, z) + .4) || y > 590 || slope > .91) continue;
      if (chance > density * .92 * (1 - smooth(y, 345, 525)) || slope > .66) {
        if (slope > .4 || y > 395) {
          if (variation < .15) addWoodlandPlant('fab-rock-1', transform(x, y - .55, z, .45 + variation * 5, angle));
        } else if (variation < .32) {
          addWoodlandPlant('fab-bush', transform(x, y - .12, z, .6 + variation * 3, angle, 1.35));
        }
        continue;
      }
      const broadleaf = y < 175 && variation < .26 && noise(x / 54, z / 48) > .43;
      const name = broadleaf ? 'fab-maple' : 'fab-pine-' + (1 + Math.floor(variation * 3) % 3);
      const scale = (.56 + hash(col, row - 5) * .97) * (1 - .34 * smooth(y, 325, 500));
      const matrix = transform(x, y - .17, z, scale, angle, .91 + .37 * hash(col + 3, row));
      treeMatrices.push(matrix);
      addWoodlandPlant(name, matrix);
      if (hash(col, row + 7) < .13) {
        const fx = x + 2.1, fz = z + 1.65;
        addWoodlandPlant('fab-fern', transform(fx, groundHeight(fx, fz), fz, .9 + variation, angle));
      }
    }
  }
  // Shrubs follow the stream banks and forest margins, including small gaps between trees.
  for (let i = 0; i < 5100; i++) {
    const z = i < 500 ? mix(410, 1100, random()) : mix(-470, 370, random());
    const x = i < 1000 ? riverX(z) + (i % 2 ? 1 : -1) * mix(14, 33, random()) : mix(-410, 410, random());
    const density = forestDensity(x, z);
    if (i >= 1000 && (density < .09 || density > .79)) continue;
    if (isClearing(x,z) || occupied(x,z,1) || nearestRoad(x, z, 7) || Math.hypot(x - lodge.x, z - lodge.z) < 15) continue;
    const y = groundHeight(x, z, slopeSample);
    if (slopeSample[6] > .48 || y < riverY(z) + .4 || y > 146) continue;
    bushes.push(transform(x, y - .12, z, mix(.55, 1.55, random()), random() * 6.28, 1.2));
  }
  for (let i = 0; i < 1650; i++) {
    const x = mix(-622, 617, random()), z = mix(-835, 495, random());
    const distance = Math.abs(x - riverX(z));
    if (isClearing(x,z) || Math.hypot(x - lodge.x, z - lodge.z) < 15 || distance < 13 || nearestRoad(x, z, 7.5)) continue;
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
  for (const group of [...trees, deciduous]) for (const matrix of group) treeMatrices.push(matrix);
  return { trees, rocks, ferns, deciduous, bushes };
}

function addWildflowers() {
  const blossoms = [], shades = [];
  const palette = ['#fff2c6', '#ffc43a', '#b7a4ef', '#fffaf0', '#ff9fb6', '#f0644f', '#8fb3ff'];
  const sample = new Float32Array(7);
  for (let patch = 0; patch < 390; patch++) {
    const cx = mix(-230, 220, random()), cz = mix(-130, 330, random());
    if (forestDensity(cx, cz) > .42) continue;
    const tint = new T.Color(palette[patch % palette.length]);
    for (let i = 0; i < 98; i++) {
      const x = cx + (random() + random() - 1) * 12;
      const z = cz + (random() + random() - 1) * 6.5;
      if (Math.abs(x - riverX(z)) < 15 || nearestRoad(x, z, 6.2) || Math.hypot(x - lodge.x, z - lodge.z) < 9) continue;
      const y = groundHeight(x, z, sample);
      if (sample[6] > .46 || y < riverY(z) + .35) continue;
      const height = mix(.42, .95, random());
      blossoms.push(transform(x, y, z, height, random() * 6.28));
      shades.push(tint);
    }
  }
  const stem = new T.CylinderGeometry(.017, .026, 1, 3).translate(0, .5, 0);
  const bloom = new T.IcosahedronGeometry(.2, 0).scale(1, .55, 1).translate(0, 1, 0);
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
  viewport.dataset.trees = String(treeMatrices.length);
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
    else {
      instances(prototype, values, true);
      const parts = [];
      prototype.traverse(part => {
        if (part.isMesh) parts.push({geometry: part.geometry.clone().applyMatrix4(part.matrixWorld), surface: part.material});
      });
      forestModels.set(file, parts);
    }
  }));
  prepareWoodland();
  return loaded;
}

// Sweep a corrugated beam along the same cross sections as the road mesh.
function buildGuardrails(junctions){
  const steel=material('#b5bdbe',{roughness:.55,metalness:.18,side:T.DoubleSide,flatShading:true});
  const supports=[],reflectors=[],positions=[],faces=[],segments=[];
  const profile=[[.035,.44],[-.04,.51],[-.055,.56],[.029,.635],[-.055,.706],[-.04,.77],[.035,.84]];
  for(const road of [pass, ...asphaltRoads]){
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
        const cliffside = coastDistance(p.x, p.z) < 145 && coastDistance(test.x, test.z) < coastDistance(p.x, p.z);
        return cliffside||(road===pass&&p.y>38&&side===1)||drop>5.5||(p.y>30&&outer&&drop>-.7);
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
  for (const road of [...asphaltRoads, west, forestRoad, ...outerDirt]) {
    const dirt = dirtRoads.has(road);
    for (let i = 9; i < road.points.length - 2; i += dirt ? 14+Math.floor(hash(i,21)*24) : 11) {
      const p = road.points[i];
      if ((road===west && p.x>42) || junctions.some(j => p.distanceTo(j) < 16) || (hasRiver(p.z) && Math.abs(p.x - riverX(p.z)) < 36)) continue;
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

    prop('traffic_cone', 0.44, [roadside(gravel,atX(66),1,3.8),roadside(gravel,atX(66),-1,3.8)])
  ]);
}

const hut=plots[villageCount];
const viaductSite = northRoad.points.reduce((best,p)=>Math.abs(p.x-riverX(p.z))<Math.abs(best.x-riverX(best.z))?p:best);
const exploreSites = [
  {id:'dorf',name:'Alpendorf',x:137,z:850,radius:55,text:'Kirche, Gasthöfe und Dorfplatz im Tal.'},
  {id:'alm',name:'Berghütte',x:lodge.x,z:lodge.z,radius:38,text:'Die alte Alm über dem Wald.'},
  {id:'leuchtturm',name:'Leuchtturm',x:lighthouse.x,z:lighthouse.z,radius:55,text:'Der Turm hoch über der Steilküste.'},
  {id:'see',name:'Südsee',x:10,z:2150,radius:75,text:'Der See im Süden mit Badesteg und Segelbooten.'},
  {id:'gipfel',name:'Schneemassiv',x:2050,z:-1790,radius:70,text:'Die höchste Kehre der Alpenstraße.'},
  {id:'kueste',name:'Steilküste',x:coastFork[0],z:coastFork[2],radius:65,text:'Klippen, Meer und ein weiter Blick.'},
  {id:'bruecke',name:'Holzbrücke',x:riverX(847),z:847,radius:40,text:'Die alte Brücke über den Bach.'},
  {id:'viadukt',name:'Nordviadukt',x:viaductSite.x,z:viaductSite.z,radius:60,text:'Die Brücke hoch über dem Flusstal.'},
  {id:'passhoehe',name:'Passhöhe',x:514,z:-615,radius:55,text:'Der höchste Punkt der Passstraße.'},
  {id:'ruecken',name:'Bergrücken',x:335,z:411,radius:55,text:'Die Hochebene über dem Tal.'}
];
const discoveredSites = new Set();
try {
  const saved=JSON.parse(localStorage.getItem('alpenpass-discovered')||'[]');
  const valid=new Set(exploreSites.map(site=>site.id));
  if(Array.isArray(saved))for(const id of saved)if(valid.has(id))discoveredSites.add(id);
}catch{}
const presets = {
  dorf: { eye: V(215, 83, 949), target: V(137, 11, 852), spawn: V(180, 11, 850) },
  alm: { eye: V(hut.p.x-2,hut.y+7,hut.p.z+3),target: V(hut.x,hut.y+3,hut.z) },
  sued: { eye: V(76, 44, 915), target: V(-25, 6, 847) },
  ost: { eye: V(820, 202, 350), target: V(990, 70, 125) },
  strasse: { eye: V(82, 16, 155), target: V(24, 10, 138) },
  tal: { eye: V(236, 150, 339), target: V(8, 42, -105) },
  pass: { eye: V(350, 235, -167), target: V(238, 80, -306) },
  gipfel: { eye: V(2500, 760, -1040), target: V(2120, 830, -2150), spawn: V(2050, 612, -1790) },
  kueste: { eye: V(-3510, 235, -420), target: V(coastX(-565) + 66, 131, -565) },
  see: { eye: V(350, 164, 2310), target: V(lake.x, lake.y, lake.z), spawn: V(170, 51, 2340) },
  suedschleife: { eye: V(-1300, 248, 1450), target: V(-1510,123,1720), spawn: V(-1510,123,1720) },
  muendung: { eye: V(-3450, 235, -2640), target: V(-3140, 57, -2960), spawn: V(...cliffNode(-2030,120,58)) },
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
  races?.cancel();
  driver?.stop();
  const view = presets[name];
  driver?.setDestination(view.spawn ?? view.target);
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
  const radius = clamp(sphere.radius * scale, 25, 2600);
  sphere.radius = radius;
  nextEye.copy(nextLook).add(eyeOffset.setFromSpherical(sphere));
  nextEye.y = Math.max(nextEye.y, heightAt(nextEye.x, nextEye.z) + 2.4);
}

function controls() {
  const photo=document.getElementById('photoMode');
  const photoLabel=photo.firstChild;
  function togglePhoto() {
    const active=document.body.classList.toggle('photo-view');
    photo.setAttribute('aria-pressed',String(active));
    photoLabel.textContent=active?'Ansicht einblenden ':'Fotoansicht ';
    photo.blur();
  }
  photo.addEventListener('click',togglePhoto);
  window.addEventListener('keydown',event=>{
    if(event.code==='KeyH' && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey &&
      !driver?.garage.open && !event.target.matches?.('input,textarea,[contenteditable="true"]'))togglePhoto();
  });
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
const scaleMap = Math.min(map.width / (bounds.maxX - bounds.minX + 520), map.height / (bounds.maxZ - bounds.minZ + 520));
const centerX = (bounds.minX + bounds.maxX) / 2, centerZ = (bounds.minZ + bounds.maxZ) / 2;
const mapX = x => map.width / 2 + (x - centerX) * scaleMap;
const mapY = z => map.height / 2 + (z - centerZ) * scaleMap;
const worldX = px => centerX + (px - map.width / 2) / scaleMap;
const worldZ = py => centerZ + (py - map.height / 2) / scaleMap;
map.addEventListener('click', event => {
  if (!terrainGrid.positions) return;
  const rect = map.getBoundingClientRect();
  const x = worldX((event.clientX - rect.left) * map.width / rect.width);
  const z = worldZ((event.clientY - rect.top) * map.height / rect.height);
  if(driver?.active){if(!races?.active)driver.jump(x,z);return;}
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
  const step=4, columns=Math.ceil(map.width/step), rows=Math.ceil(map.height/step);
  const heights=new Float32Array(columns*rows),waterMask=new Uint8Array(heights.length);
  for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
    const x=worldX(col*step),z=worldZ(row*step),i=row*columns+col;
    heights[i]=heightAt(x,z,false);
    waterMask[i]=coastDistance(x,z)<0 || lakeDistance(x,z)<1;
  }
  const height=(col,row)=>heights[clamp(row,0,rows-1)*columns+clamp(col,0,columns-1)];
  for(let row=0;row<rows;row++){
    for(let col=0;col<columns;col++){
      const px=col*step,py=row*step,i=row*columns+col,y=heights[i];
      const east=height(col+1,row),south=height(col,row+1);
      const shade=clamp((east+south-2*y)*.47,-27,31);
      const elevation=clamp(y/8,0,65);
      if(waterMask[i])mapPen.fillStyle='#285161';
      else if(y>630)mapPen.fillStyle=`rgb(${192+shade},${208+shade},${213+shade})`;
      else mapPen.fillStyle=`rgb(${41+elevation+shade},${75+elevation*.75+shade},${61+elevation*.58+shade})`;
      mapPen.fillRect(px,py,step,step);
      if(waterMask[i])continue;
      const contour=Math.floor(y/105);
      mapPen.fillStyle='#e7e4c62e';
      if(Math.floor(east/105)!==contour)mapPen.fillRect(px+step-1,py,1,step);
      if(Math.floor(south/105)!==contour)mapPen.fillRect(px,py+step-1,step,1);
    }
  }
  const water = Array.from({ length: 1 + (riverEnd - riverStart) / 10 }, (_, i) => ({ z: riverStart + i * 10, x: riverX(riverStart + i * 10) }));
  mapPath(water, '#63cdd0', 2);
  const outlet = Array.from({ length: 1 + Math.ceil((forkX - mouthX) / 15) }, (_, i) => {
    const x = Math.max(mouthX, forkX - i * 15);
    return { x, z: branchZ(x) };
  });
  mapPath(outlet, '#63cdd0', 2);
  for (const road of roads) mapPath(road.points, '#152822', lanes.includes(road)?1.6:4.2);
  for (const road of roads) {
    const dirt = dirtRoads.has(road);
    if(lanes.includes(road)){mapPath(road.points,'#f1deb3',.9);continue;}
    mapPath(road.points, dirt ? '#e7af65' : '#e5e9d8', 2.15, dirt ? [4,2.4] : []);
  }
  for(const b of plots.slice(villageCount).concat(plots[3])){
    const x=mapX(b.x),z=mapY(b.z)-(b.type===6?5:0),r=b.type===6?2.5:3;
    mapPen.beginPath();mapPen.moveTo(x-r,z+r);mapPen.lineTo(x-r,z-r*.3);mapPen.lineTo(x,z-r);mapPen.lineTo(x+r,z-r*.3);mapPen.lineTo(x+r,z+r);mapPen.closePath();
    mapPen.lineWidth=3;mapPen.strokeStyle='#213831';mapPen.stroke();mapPen.fillStyle='#ffcc87';mapPen.fill();
  }
  mapPen.fillStyle = '#eaf2db';
  mapPen.font = 'bold 19px system-ui';
  mapPen.fillText('N ↑', 326, 29);
}

function drawMap() {
  pen.drawImage(mapLayer, 0, 0);
  if(races?.route){
    pen.beginPath();
    for(const [i,p] of races.route.entries()){
      if(i)pen.lineTo(mapX(p.x),mapY(p.z));
      else pen.moveTo(mapX(p.x),mapY(p.z));
    }
    pen.strokeStyle='#ffbc63';pen.lineWidth=3.3;pen.stroke();
    const gate=races.nextGate;
    pen.beginPath();pen.arc(mapX(gate.x),mapY(gate.z),5,0,Math.PI*2);
    pen.fillStyle='#ffefb6';pen.fill();
    pen.strokeStyle='#57351d';pen.lineWidth=1.5;pen.stroke();
  }
  for (const site of exploreSites) {
    const found=discoveredSites.has(site.id), r=found?6:4.5, sx=mapX(site.x), sy=mapY(site.z);
    pen.save();pen.translate(sx,sy);pen.rotate(Math.PI/4);
    pen.beginPath();pen.rect(-r,-r,r*2,r*2);
    pen.fillStyle=found?'#ffd27a':'#102524';pen.globalAlpha=found?1:.72;pen.fill();
    pen.lineWidth=1.5;pen.strokeStyle=found?'#5b3d12':'#fff3d4';pen.stroke();pen.restore();
  }
  const x = clamp(mapX(driver?.active?driver.x:look.x), 8, map.width - 8);
  const y = clamp(mapY(driver?.active?driver.z:look.z), 8, map.height - 8);
  pen.beginPath();
  if(driver?.active){
    pen.save();pen.translate(x,y);pen.rotate(-driver.yaw);
    pen.moveTo(0,-9);pen.lineTo(6,7);pen.lineTo(0,4);pen.lineTo(-6,7);pen.closePath();pen.restore();
  }else pen.arc(x, y, 6, 0, Math.PI * 2);
  pen.fillStyle = '#ffffff';
  pen.fill();
  pen.lineWidth = 2.5;
  pen.strokeStyle = '#18372f';
  pen.stroke();
}

async function start() {
  const renderer = new T.WebGLRenderer({ antialias: !compact, powerPreference: compact ? 'low-power' : 'high-performance' });
  const transcoder = new KTX2Loader(decoderManager).setTranscoderPath('./assets/basis/').detectSupport(renderer);
  loader.setMeshoptDecoder(MeshoptDecoder);
  loader.setKTX2Loader(transcoder);
  viewport.dataset.graphics = compact ? 'compact' : 'full';
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.11;
  viewport.appendChild(renderer.domElement);
  let resolutionScale=1, frameEstimate=16.7, nextResolution=Infinity;
  const resize = () => {
    camera.aspect = viewport.clientWidth / Math.max(viewport.clientHeight, 1);
    camera.updateProjectionMatrix();
    const area = Math.max(1, viewport.clientWidth * viewport.clientHeight);
    // Phones get a 2.4 megapixel budget and up to 2.25x DPR; the adaptive loop lowers it if frames get slow.
    const pixelLimit = compact ? Math.sqrt(2400000 / area) : 1.55;
    const resolution=Math.min(window.devicePixelRatio||1,compact?2.25:1.55,pixelLimit)*resolutionScale;
    renderer.setDrawingBufferSize(viewport.clientWidth,viewport.clientHeight,resolution);
  };
  window.addEventListener('resize', resize);
  resize();
  scene.add(new T.HemisphereLight('#d1e4ff', '#a28a69', 1.24));
  const sun = new T.DirectionalLight('#ffd6a2', 3.22);
  const sunlight = V(-580, 310, 126);
  sun.position.copy(sunlight);
  scene.add(sun.target);
  sun.castShadow = !compact;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -540, right: 540, top: 410, bottom: -410, near: 1, far: 1400 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = .32;
  sun.shadow.bias = -.00012;
  renderer.shadowMap.enabled = !compact;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  scene.add(sun);
  const sky = makeSky();
  ground();
  makeRiver();
  makeLake();
  makeSea();
  makeRoutes();
  buildPassApproach({scene,villageRoad:east,pass,groundHeight,nearestRoad,barriers});
  buildRegionalLandmarks({scene,groundHeight,nearestRoad,barriers,sites:[
    [southRoad,-1370,1550,'timber'], [southRoad,-1960,2075,'drain'],
    [southRoad,-430,2305,'pasture'], [southRoad,1900,2650,'pasture'],
    [alpineRoad,2685,-1960,'scree'], [alpineRoad,2050,-1790,'summit'],
    [alpineRoad,1445,-2440,'snow'], [northRoad,-1350,-2670,'cairn'],
    [headland,-3070,1280,'coast'], [coastRoad,-3070,-880,'coast'],
    [timberTrail,-2000,815,'timber'], [forestLink,-820,-958,'timber'],
    [foothills,1240,1960,'pasture'], [eastRim,2470,345,'scree']
  ]});
  buildAlm();
  addRockFormations();
  prepareMap();
  controls();
  const assets = await Promise.allSettled([addMountains(), makeNature(), addRoadside(), buildVillage(),
    createScenery({scene,camera,loader,assetUrl,pastures,lighthouse,lake,riverX,riverY,riverBank,coastX,groundHeight,nearestRoad,
      waterHeight,occupied,barriers,hash,roads}), addRockModels()]);
  const animateScenery = assets[4].value;
  viewport.dataset.rockModels = String(assets[5].value ?? 0);
  const walkSample = new Float32Array(7);
  const population = createPopulation({scene,camera,groundHeight,pavement,
    isWalkable(x,z){
      if (!inBounds(x,z) || coastDistance(x,z)<40 || occupied(x,z,.6)) return false;
      const road=nearestRoad(x,z,11);
      if (road && road.distance<road.width/2+1.9) return false;
      const y=groundHeight(x,z,walkSample);
      return walkSample[6]<.38 && y>waterHeight(x,z)+.4;
    },
    circuits:[
      {legs:[[alpineRoad],[east,[925,-355],[1210,-206]]], count:10, speed:12},
      {legs:[[coastRoad],[west,[-1040,194],[-1168,343]]], count:8, speed:12}
    ],
    walkSites:[[137,824,5],[111,892,4],[178,806,4],[-107,100,3],[133,457,3],
      [-55,2110,4],[-3126,-554,3],[2070,-1806,3],[1020,-2697,3],[889,1720,2]],
    birdSites:[[25,370,102,57,false],[-55,1810,43,87,true],[-3270,-535,138,76,true],
      [-3260,1450,142,76,true],[-1630,1650,190,74,false],[2000,-1750,751,128,false]],
    wildSites:[[182,425,false,4],[114,339,true,1],[-174,275,false,3],[-823,484,true,1],
      [391,992,false,4],[226,2117,true,1],[-1033,1138,false,3],[-1595,1675,false,4],
      [-1800,2150,true,1],[1420,2230,false,3],[2690,1095,true,1],[-3030,1270,true,1],
      [1660,-767,false,3],[2245,-1140,true,1],[-1130,-2710,false,3],[-1450,-2310,true,1]]});
  viewport.dataset.traffic = String(population.counts.traffic);
  viewport.dataset.walkers = String(population.counts.walkers);
  viewport.dataset.birds = String(population.counts.birds);
  viewport.dataset.deer = String(population.counts.deer);
  viewport.dataset.foxes = String(population.counts.foxes);
  viewport.dataset.scenery = assets[4].status;
  viewport.dataset.pastures = String(pastures.length);
  scene.traverse(object => {
    if (!object.isMesh || !object.material.isMeshStandardMaterial) return;
    object.receiveShadow = true;
    object.castShadow = !object.userData.lightweight;
  });
  renderer.shadowMap.needsUpdate = true;
  transcoder.dispose();
  assets.filter(result => result.status === 'rejected').forEach(result => console.warn(result.reason));
  viewport.dataset.fabModels = String(assets[1].value ?? 0);
  viewport.dataset.mountains = String(assets[0].status === 'fulfilled');
  viewport.dataset.roadside = String(assets[2].status === 'fulfilled');
  const outside = (x, z) => !inBounds(x, z) || coastDistance(x, z) < 34;
  driver=createDriver({guardrails,audio,camera,pavement,scene,roads,plots,lodge,trees:treeMatrices,barriers,
    population:population.blockers,groundHeight,nearestRoad,waterHeight,outside,eye:nextEye,look:nextLook,select:chooseView,renderer,loader});
  races=createRaces(scene,driver,[
    makeRace('pass-sprint','Pass-Sprint','Asphalt',pass,.14,.65,23),
    makeRace('forest-rally','Forst-Rallye','Schotter',forestRoad,.04,.96,17),
    makeRace('coastal-sprint','Klippen-Sprint','Asphalt',coastRoad,.12,.30,26)
  ],pavement);
  document.getElementById('raceOpen').disabled=false;
  viewport.dataset.discoveries = String(discoveredSites.size);
  const exploreCount = document.getElementById('exploreCount');
  const exploreToast = document.getElementById('discoveryToast');
  const discuss = (message, detail, long) => {
    document.getElementById('discoveryName').textContent = message;
    document.getElementById('discoveryText').textContent = detail;
    exploreToast.hidden = false;
    requestAnimationFrame(() => exploreToast.classList.add('show'));
    clearTimeout(discuss.timer);
    discuss.timer = setTimeout(() => {
      exploreToast.classList.remove('show');
      discuss.timer = setTimeout(() => { exploreToast.hidden = true; }, 360);
    }, long ? 5200 : 4200);
  };
  const syncExplore = () => {
    exploreCount.textContent = discoveredSites.size + ' / ' + exploreSites.length;
    viewport.dataset.discoveries = String(discoveredSites.size);
  };
  syncExplore();
  function checkDiscoveries() {
    if (!driver.active) return;
    for (const site of exploreSites) {
      if (discoveredSites.has(site.id)) continue;
      if ((driver.x - site.x) ** 2 + (driver.z - site.z) ** 2 > site.radius ** 2) continue;
      discoveredSites.add(site.id);
      try { localStorage.setItem('alpenpass-discovered', JSON.stringify([...discoveredSites])); } catch {}
      syncExplore();
      const complete = discoveredSites.size === exploreSites.length;
      discuss(complete ? 'Alle Orte entdeckt: ' + site.name : 'Entdeckt: ' + site.name,
        complete ? 'Du kennst jeden Winkel der Alpen.' : site.text, complete);
      break;
    }
  }
  document.getElementById('drive').disabled=false;
  viewport.dataset.ready = 'true';
  status.hidden = true;
  let previous = performance.now(), nextNature = -Infinity, nextMap = -Infinity, nextAudio = -Infinity, nextExplore = -Infinity;
  let natureX = Infinity, natureZ = Infinity;
  nextResolution=previous+2800;
  const listenerRight = V(1,0,0), viewAhead = V();
  renderer.setAnimationLoop(time => {
    if (compact && time-previous < 15) return;
    const frame = time-previous;
    const dt = Math.min(0.06, frame / 1000);
    previous = time;
    if(driver.garage.open){driver.garage.render();return;}
    if(compact){
      frameEstimate=mix(frameEstimate,Math.min(frame,120),.07);
      if(time>=nextResolution){
        const newScale=frameEstimate>34?Math.max(.65,resolutionScale-.1)
          :frameEstimate<22?Math.min(1,resolutionScale+.07):resolutionScale;
        if(newScale!==resolutionScale){resolutionScale=newScale; resize();}
        nextResolution=time+(frameEstimate>34?1800:3800);
      }
    }
    waterTime.value = time / 1000;
    population.update(waterTime.value,dt,driver,races.active);
    animateScenery?.(waterTime.value,population.blockers);
    if(driver.active&&!races.locked)driver.update(dt);
    if(!races.open)races.update(dt,Math.min(frame/1000,.5));
    if(time>=nextExplore){checkDiscoveries();nextExplore=time+140;}
    const factor = driver.active?1:1-Math.exp(-dt*7);
    camera.position.lerp(nextEye, factor);
    look.lerp(nextLook, factor);
    if (camera.position.distanceTo(nextEye) > 2) camera.position.y = Math.max(camera.position.y, groundHeight(camera.position.x, camera.position.z) + 3);
    camera.lookAt(look);
    if (time >= nextAudio) {
      const {x,y,z} = camera.position;
      const streamDistance = hasRiver(z) ? Math.hypot(x-riverX(z),y-riverY(z)) : Infinity;
      const outletDistance = x < forkX ? Math.hypot(z-branchZ(x),y-branchY(x)) : Infinity;
      const shoreDistance = Math.min(Math.max(0,coastDistance(x,z)), Math.abs(lakeDistance(x,z)-1)*lake.width);
      audio.environment(Math.min(streamDistance,outletDistance),shoreDistance,y);
      viewAhead.subVectors(look,camera.position);
      listenerRight.set(-viewAhead.z,0,viewAhead.x).normalize();
      audio.population(camera.position,listenerRight,population.traffic,population.blockers,population.calls);
      nextAudio=time+94;
    }
    sky.position.copy(camera.position);
    if (time >= nextNature) {
      // Grass and forest tiles are expensive to rebuild, so only refresh them after the camera moved.
      if (Math.hypot(camera.position.x - natureX, camera.position.z - natureZ) > 6) {
        if(compact)updateTerrainDetail();
        updateWoodland();
        updateGrass();
        natureX = camera.position.x; natureZ = camera.position.z;
      }
      nextNature = time + (compact ? 260 : 130);
    }
    if (!compact && sun.target.position.distanceTo(nextLook) > 360) {
      sun.target.position.copy(nextLook);
      sun.position.copy(sunlight).add(nextLook);
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.render(scene, camera);
    if (time >= nextMap) {
      drawMap();
      nextMap=time+(compact?220:140);
    }
  });
}

start().catch(error => {
  console.error(error);
  status.textContent = 'Die 3D-Ansicht konnte nicht starten. Öffne die Datei in einem Browser mit aktiviertem WebGL.';
});
