// Daten der Welt ohne Logik: Felder, Listen aller Dinge, einfache Abfragen.
// Hängt nur vom Raster und vom Katalog ab und darf deshalb überall importiert werden.
// Die Felder-Arrays ersetzt nur core/world.js (über setWorldArrays).
import { DIRS, I, inb } from './grid.js';
import { ITEMS } from '../content/catalog.js';

let tiles=[], groundM=[], objM=[], cols=[], floors=[];
const cars=[], animals=[], pops=[];
const lightMap=new Map(), doors=new Map(), tables=new Map(), garages=new Map(), flames=new Map(), crossings=new Map(), aquariums=new Map();
const trains=[], ferries=[];
const RAILT=new Set(['schiene','bahnhof','uebergang','tunnel']), ROADT=new Set(['strasse','uebergang']), WATT=new Set(['wasser','meer','anleger','seetor']);
const gAt=(i,j)=>inb(i,j)?tiles[I(i,j)].g:null;
const isRoad=(i,j)=>ROADT.has(gAt(i,j));
const isRail=(i,j)=>RAILT.has(gAt(i,j));
const isWater=(i,j)=>WATT.has(gAt(i,j));
const FLAT=new Set(['strasse','sand','wasser','meer','schiene','uebergang']);
function rot(x,z,r){switch(r&3){case 0:return[x,z];case 1:return[z,-x];case 2:return[-x,-z];default:return[-z,x];}}
function toWorld(cl,r,c){
  if(cl[0]==='c'){const p=rot(cl[1],cl[2],r);return{c:1,x:p[0]+c.x,z:p[1]+c.z,r:cl[3]};}
  const a=rot(cl[1],cl[3],r),b=rot(cl[2],cl[4],r);
  // Optionale Höhenbegrenzung (y0 bis y1): die Wand gilt nur für Figuren in dieser Höhe.
  if(cl.length>6)return{c:0,y0:cl[5],y1:cl[6],x0:Math.min(a[0],b[0])+c.x,x1:Math.max(a[0],b[0])+c.x,z0:Math.min(a[1],b[1])+c.z,z1:Math.max(a[1],b[1])+c.z};
  return{c:0,x0:Math.min(a[0],b[0])+c.x,x1:Math.max(a[0],b[0])+c.x,z0:Math.min(a[1],b[1])+c.z,z1:Math.max(a[1],b[1])+c.z};
}
// Begehbare Fläche eines Gebäudes in Weltkoordinaten umrechnen (Feldmitte c, Drehung r wie bei toWorld).
// Boden: {x0,x1,z0,z1,y}. Rampe: {x0,x1,z0,z1,y0,y1,ax}, y0 liegt am kleineren Rand der Achse ax, y1 am größeren.
function floorToWorld(f,r,c){
  const a=rot(f.x0,f.z0,r),b=rot(f.x1,f.z1,r);
  const o={x0:Math.min(a[0],b[0])+c.x,x1:Math.max(a[0],b[0])+c.x,z0:Math.min(a[1],b[1])+c.z,z1:Math.max(a[1],b[1])+c.z};
  if(f.y!==undefined&&f.ax===undefined){o.y=f.y;return o;}
  // Anfang (y0) und Ende (y1) der Rampe drehen und sehen, in welche Richtung der Weg jetzt läuft.
  const lz=f.ax!=='x',s0=lz?rot(0,f.z0,r):rot(f.x0,0,r),s1=lz?rot(0,f.z1,r):rot(f.x1,0,r);
  const dx=s1[0]-s0[0],dz=s1[1]-s0[1],alongX=Math.abs(dx)>Math.abs(dz),up=alongX?dx>0:dz>0;
  o.ax=alongX?'x':'z';o.y0=up?f.y0:f.y1;o.y1=up?f.y1:f.y0;return o;
}
function freeAt(i,j){if(!inb(i,j))return false;const o=tiles[I(i,j)].o;return !o||!(ITEMS[o.t].house||o.t==='berg');}
function orient(i,j){
  for(let d=0;d<4;d++)if(isRoad(i+DIRS[d][0],j+DIRS[d][1]))return d;
  for(let d=0;d<4;d++)if(freeAt(i+DIRS[d][0],j+DIRS[d][1]))return d;
  return 0;
}

/** Neue Felder-Arrays setzen (beim Zurücksetzen und Vergrößern der Welt). */
function setWorldArrays(t,g,o,c,f){tiles=t;groundM=g;objM=o;cols=c;floors=f||c.map(()=>[]);}

export { FLAT, RAILT, ROADT, WATT, animals, aquariums, cars, cols, crossings, doors, ferries, flames, floorToWorld, floors, freeAt, gAt, garages, groundM, isRail, isRoad, isWater, lightMap, objM, orient, pops, rot, setWorldArrays, tables, tiles, toWorld, trains };
