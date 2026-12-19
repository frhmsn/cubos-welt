// Bodenhöhe und begehbare Flächen (Stockwerke, Treppen). Rein rechnerisch, ohne THREE.
// Flächen kommen aus den Gebäude-Modellen (floors) und liegen in Weltkoordinaten in world-data.js.
import { I, TILE, inb } from './grid.js';
import { game } from './state.js';
import { floors } from './world-data.js';

const STEP=.55, HEAD=1.8;

/** Höhe der Fläche f an der Stelle (x,z) oder null, wenn die Stelle nicht auf der Fläche liegt. */
function surface(f,x,z){
  if(x<f.x0||x>f.x1||z<f.z0||z>f.z1)return null;
  if(f.ax===undefined)return f.y;
  const a=f.ax==='x'?f.x0:f.z0,b=f.ax==='x'?f.x1:f.z1,v=f.ax==='x'?x:z,t=b>a?(v-a)/(b-a):0;
  return f.y0+(f.y1-f.y0)*t;
}
/** Höchster Boden unter (x,z), auf den man von Höhe y aus kommt (höchstens step hinauf). Ohne Treffer 0. */
function groundAt(list,x,z,y,step=STEP){
  let best=0;
  for(const f of list){const h=surface(f,x,z);if(h!==null&&h<=y+step&&h>best)best=h;}
  return best;
}
/** Kann man bei (x,z) stehen? Der Boden liegt innerhalb von step und kein Treppenlauf versperrt den Weg in Kopfhöhe. */
function canStepOn(list,x,z,y,step=STEP){
  for(const f of list){const h=surface(f,x,z);if(h!==null&&h>y+step&&h<y+HEAD)return false;}
  return Math.abs(groundAt(list,x,z,y,step)-y)<=step;
}
/** Wand mit Höhenbereich (y0,y1) sperrt nur Figuren, deren Füße in diesem Bereich stehen. */
function wallBlocks(c,y){return c.y0===undefined||(y+.5>=c.y0&&y<c.y1);}

// Flächen im Feld unter (x,z) und in den 8 Nachbarfeldern.
function near(x,z){
  const ti=Math.floor((x+game.HALF)/TILE),tj=Math.floor((z+game.HALF)/TILE),out=[];
  for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){const i=ti+di,j=tj+dj;if(inb(i,j)){const l=floors[I(i,j)];if(l&&l.length)out.push(...l);}}
  return out;
}
const heightAt=(x,z,y)=>groundAt(near(x,z),x,z,y);
const canStep=(x,z,y)=>canStepOn(near(x,z),x,z,y);

export { HEAD, STEP, canStep, canStepOn, groundAt, heightAt, wallBlocks };
