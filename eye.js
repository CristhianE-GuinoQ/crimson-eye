'use strict';
(() => {
const canvas=document.getElementById('eye'),ctx=canvas.getContext('2d',{alpha:false});
if(!ctx)return;
const scene=document.body;
const W=1080,H=1140,D=Math.PI*2;
const cw=7.5,ch=12,nx=144,ny=95;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a,b,x)=>a+(b-a)*x;
const smooth=(a,b,x)=>{let u=clamp((x-a)/(b-a));return u*u*(3-2*u);};
const hash=x=>{let q=Math.sin(x*127.1+311.7)*43758.5453123;return q-Math.floor(q);};
const palette=[
 [192,78,92],     // lids
 [255,236,226],   // sclera
 [245,38,47],     // blood
 [255,18,29],     // iris
 [255,104,61],    // amber reflections
 [250,250,252],   // specular
 [85,181,204],    // glitch secondary
 [255,41,57],     // glitch primary
 [252,194,191],   // soft vein edge
 [252,123,128],   // fine vein
 [255,32,67],     // contrast carmine on the second-stage sclera
 [255,45,17],     // finale, intense vermilion
 [255,85,22]      // finale, warm highlights
];
// Baked inks for the original vein mask: edge, branch, core, and sparse accents.
const VEIN_INK=palette.length, VEIN_TONES=4, VEIN_DEPTH_STEPS=5;
const veinSoft=[[239,163,166],[213,89,103],[192,41,57],[229,69,82]];
const veinDeep=[[196,101,105],[161,32,48],[127,17,32],[221,47,63]];
const veinCoverage=new Uint8Array((VEIN_DEPTH_STEPS+1)*VEIN_TONES);
for(let depth=0;depth<=VEIN_DEPTH_STEPS;depth++){
 const u=depth/VEIN_DEPTH_STEPS;
 for(let tone=0;tone<VEIN_TONES;tone++){
  veinCoverage[depth*VEIN_TONES+tone]=Math.round(u*(tone===0?1:2));
  palette.push(veinSoft[tone].map((value,j)=>Math.round(mix(value,veinDeep[tone][j],u))));
 }
}
const finaleRows=new Float64Array(ny);
const glyphs=".,:;-~=+*xcoO0#%@";
const scrambled="01@#$%&/?!";
const chars=glyphs+scrambled;
const lineGlyphs='-~=;'.split('').map(c=>glyphs.indexOf(c));
const diskGlyphs='~-=+;'.split('').map(c=>glyphs.indexOf(c));
const atlas=document.createElement('canvas'),tile=16,levels=13;
atlas.width=chars.length*tile;atlas.height=palette.length*levels*tile;
const ac=atlas.getContext('2d');
ac.textBaseline='middle';ac.textAlign='center';ac.font='bold 12px monospace';
for(let p=0;p<palette.length;p++)for(let l=1;l<levels;l++){
 const col=palette[p].map(v=>Math.round(v*(l/(levels-1))**1.37));
 ac.fillStyle='rgb('+col.join(',')+')';
 for(let g=0;g<chars.length;g++)ac.fillText(chars[g],g*tile+8,(p*levels+l)*tile+8);
}
const VX=144, VEIN_SCALE=.16;
function makeVeins(extra,detail=false){
 const tex=document.createElement('canvas');tex.width=tex.height=VX;
 const net=tex.getContext('2d');net.lineCap='round';net.lineJoin='round';
 let seed=detail?62307:extra?938511:7319;
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};
 // Alpha stores the fine line; red stores travel from the lateral root.
 function grow(x,y,a,heading,steps,width,depth,travel){
  for(let i=0;i<steps;i++){
   a+=Math.atan2(Math.sin(heading-a),Math.cos(heading-a))*.19+(rnd()-.5)*.71;
   const step=1.35+rnd()*1.42,xx=x+Math.cos(a)*step,yy=y+Math.sin(a)*step;
   if(xx<4||xx>140||yy<8||yy>136||Math.abs(xx-72)<(detail?18:30))break;
   const when=Math.round(255*clamp((travel+step*.5)/56,0,.94));
   net.beginPath();net.moveTo(x,y);net.lineTo(xx,yy);
   net.lineWidth=Math.max(.46,width*(1-i/steps*.55));
   net.strokeStyle='rgba('+when+',0,0,'+(depth?.85:1)+')';net.stroke();
   travel+=step;
   if(depth<2&&i>1&&i<steps-2&&rnd()<(extra?.40:.30)){
    const turn=a+(rnd()<.48?-1:1)*(.46+rnd()*.76);
    grow(xx,yy,turn,turn,Math.ceil((steps-i)*.61),width*.66,depth+1,travel);
   }
   x=xx;y=yy;
  }
 }
 const roots=detail?[[149,552,.30,23],[212,616,-.32,21],[288,644,-.93,19],[930,548,2.87,20],[874,618,3.68,18],[801,652,4.15,14]]
   :extra?[[149,532,-.25,24],[185,566,-.51,19],[928,527,3.37,22],[906,565,3.86,19]]
   :[[155,549,.18,22],[190,506,.37,18],[929,548,2.92,23]];
 for(const [x,y,a,n] of roots)grow(72+(x-540)*VEIN_SCALE,72+(y-530)*VEIN_SCALE,a,a,n,detail?1.22:extra?1.72:1.37,0,0);
 return net.getImageData(0,0,VX,VX).data;
}
const veinsOne=makeVeins(false),veinsTwo=makeVeins(true),veinsFine=makeVeins(true,true);
// Sample the static vein textures once. Cells away from a branch need no texture work.
function veinSamples(data,at){
 const samples=[];
 for(const [offset,weight] of [[0,1],[-4,.29],[4,.29]]){
  const coverage=data[at+offset+3]/255*weight;
  if(coverage>0){
   const travel=data[at+offset]/255;
   samples.push(coverage,travel-.06,travel+.10);
  }
 }
 return samples;
}
function veinMask(samples,growth){
 let best=0;
 for(let k=0;k<samples.length;k+=3)
  best=Math.max(best,samples[k]*smooth(samples[k+1],samples[k+2],growth));
 return best;
}
const columns=Array.from({length:nx},(_,i)=>{
 const x=(i+.5)*cw,s=(x-540)/420,ax=Math.abs(s);
 const aperture=Math.max(0,1-s*s)**.79,mid=528-16*s;
 return {x,ax,aperture,mid,left:clamp((1-ax)*7),upper:0,lower:0};
});
const cells=[];
for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
 const x=(i+.5)*cw,y=(j+.5)*ch;
 const grain=hash(i+j*nx),z=Math.hypot((x-540)/465,(y-536)/407);
 if(z>1.57)continue;
 const column=columns[i];
 const shade=Math.exp(-(((x-540)/440)**2+((y-534)/312)**2)*1.86);
 const crack=Math.max(0,Math.sin(x*.123+y*.064+2.2*Math.sin(y*.035))-.91)*.29*shade;
 const light=clamp(1-((x-447)/650)**2*.62-((y-423)/410)**2*.59);
 const skin=clamp(.58+.25*Math.sin(x*.027+y*.019)+.17*Math.sin(y*.062-x*.015)+.15*Math.cos(y*.034+x*.045),.12,1);
 const innerCorner=Math.exp(-(((x-157)/37)**2+((y-534)/30)**2));
 const u=Math.round(72+(x-540)*VEIN_SCALE),w=Math.round(72+(y-530)*VEIN_SCALE);
 let veins=null;
 if(column.ax<1&&u>0&&u<VX-1&&w>0&&w<VX-1){
  const at=(w*VX+u)*4;
  const samples=[veinSamples(veinsOne,at),veinSamples(veinsTwo,at),veinSamples(veinsFine,at)];
  if(samples.some(v=>v.length))veins=samples;
 }
 cells.push({x,y,j,column,grain,skin,shade,crack,light,innerCorner,veins,
   irisGrain:.85+.15*Math.sin(y*.53),
   drawX:Math.round(x)-8,drawY:Math.round(y)-8,dropFade:smooth(1080,1005,y)});

}
const shafts=[[-.23,0,10,1.13],[.30,1.8,14,1.02],[-.66,3.1,16,.8],[.055,7.8,11,.65],[.57,5.9,9,.69]];
function bounds(s,open,py){
 const a=Math.max(0,1-s*s)**.79,mid=528-16*s;
 return [mid-186*a*open+py*.056*a,mid+153*a*(.07+.93*open)+py*.12*a];
}
const olderDrops=shafts.map(([p,phase,sway,gain],i)=>({
 i,x0:540+p*420,phase,sway,gain,mid:528-16*p,seamY:532-4*p,arc:153*Math.pow(1-p*p,.79),
 start:0,end:0,fade:0,active:false
}));
for(const c of columns){
 c.olderDrops=olderDrops.filter(drop=>Math.abs(c.x-drop.x0)<=35);
}
function prepareDrops(open,py,injury,closing){
 if(injury.tear1>0){
  for(const drop of olderDrops){
   const {i}=drop;
   drop.start=mix(drop.mid+drop.arc*(.10+.9*open)+py*.04,drop.seamY+py*.032,closing);
   const run=i<2?injury.tear1*92+injury.tear2*178:injury.tear2*197;
   drop.end=(run+injury.tear3*81)*(i===0?1.08:i===1?.76:i===2?.96:.71);
   drop.active=drop.end>=1&&(i<2||injury.tear2>0)&&(i!==4||injury.tear3>0);
   drop.fade=i<2?.65*injury.tear1+.35*injury.tear2:i===4?injury.tear3:injury.tear2;
  }
 }
}
// One damped wave packet with two crests, sampled only by affected iris glyphs.
const RIPPLE_SIZE=256, RIPPLE_WIDTH=.43, RIPPLE_EDGE=.992;
const rippleProfile=new Float32Array(RIPPLE_SIZE*3);
for(let i=0;i<RIPPLE_SIZE;i++){
 const u=i/(RIPPLE_SIZE-1), a=D*(1.83*u-.075);
 const envelope=smooth(0,.13,u)*(1-smooth(.48,1,u))*(1-.42*u);
 const slope=Math.cos(a);
 rippleProfile[3*i]=Math.sin(a)*envelope;
 rippleProfile[3*i+1]=slope*envelope;
 rippleProfile[3*i+2]=(.19+.81*Math.max(0,slope))*envelope;
}
const shaded={p:0,lum:0,dx:0,dy:0,warpX:0,warpY:0};
function shade(c,px,py,r,open,t,pupR,flash,effect,injury){
 const {x,y,column,light,veins}=c;
 const {ax,aperture,upper,lower,left}=column;
 let pal=0,v=0,dxWave=0,dyWave=0,warpX=0,warpY=0;
 const du=upper-y,dl=y-lower;
 if(ax<1 && du<0 && dl<0 && open>.04){
  const sx=(x-px)/r,sy=(y-py)/r;
  // Far from the iris, every radius-dependent term has already saturated.
  const nr=Math.abs(sx)>1.24||Math.abs(sy)>1.24?2:Math.hypot(sx,sy);
  const lidLight=clamp(Math.min(-du,-dl)/65,.13,1);
  let vein=0;
  if(veins&&injury.first>0&&nr>1.13){
   const gap=smooth(1.13,1.24,nr);
   const first=veinMask(veins[0],injury.first);
   const previous=Math.max(first*(.72+.27*injury.second),veinMask(veins[1],injury.second)*.92);
   const delicate=Math.max(first*.31,veinMask(veins[2],injury.second)*.81);
   vein=mix(previous,delicate,injury.stageTwo)*gap;
  }
  pal=1;
  if(vein>.071){
   // Keep precisely the same cells and growth; change only which ink they use.
   const tone=vein>.33&&c.grain>.84?3:vein>.47?2:vein>.22?1:0;
   // Share the mature carmine ink, not the second-click glyph density.
   pal=VEIN_INK+injury.veinInkDepth*VEIN_TONES+tone;
  }
  v=light*(.24+.67*lidLight)*(.35+.65*aperture)*(1-.18*vein)+.09*vein;
  if(injury.stageTwo>0&&nr>1.025){
   const white=light*(.41+.52*lidLight)*(.42+.58*aperture);
   const keep=smooth(1.025,1.10,nr)*injury.stageTwo;
   v=mix(v,white*(1-.09*vein)+.045*vein,keep*.78);
  }
  if(vein>.22) v=mix(v,Math.max(v,.66),smooth(.22,.56,vein)*.56);
  if(nr<1.035){
   const a=Math.atan2(sy,sx);
   const fiber=Math.pow(.51+.23*Math.sin(a*58+nr*11)+.15*Math.sin(a*33-nr*17)+.11*Math.cos(a*92+nr*15),1.6);
   const rim=smooth(1.035,.79,nr);
   const transformed=effect.slit===1&&nr<1;
   const slitWidth=effect.slit>0?.164*Math.max(0,1-(sy/.985)**2)**1.06:0;
   const slit=effect.slit>0?(1-smooth(slitWidth-.012,slitWidth+.013,Math.abs(sx)))*(1-smooth(.953,.987,Math.abs(sy))):0;
   if(!transformed){
    const ring=Math.exp(-((nr-.525-.024*Math.sin(a*8))**2)/.0041);
    const inner=Math.exp(-((nr-pupR-.028)**2)/.0013);
    const round=1-smooth(pupR-.012,pupR+.032,nr);
    const pupil=mix(round,slit,effect.slit);
    const intensity=(.42+.52*fiber+.17*ring+.24*inner)*rim*(.80+.20*Math.cos(a+.84))*(.92+flash*.13);
    pal=inner>.63||ring*fiber>.61?4:3;v=mix(v,intensity,smooth(1.038,.968,nr))*(1-.985*pupil);
    if(injury.stageTwo>0)v=clamp(v+injury.stageTwo*.102*rim*(1-pupil)*c.irisGrain);
    const wave=injury.ripple;
    if(wave&&nr<wave.front&&nr>wave.back&&nr<RIPPLE_EDGE){
     const sample=3*((wave.front-nr)*((RIPPLE_SIZE-1)/RIPPLE_WIDTH)|0);
     const clearance=Math.min((RIPPLE_EDGE-nr)*r,-du,-dl);
     const falloff=wave.amount*smooth(0,41,clearance);
     // Keep the black center dark: a faint moving glint is generated with
     // the same atlas before the pressure front reaches the red surface.
     const red=.22+.78*(1-pupil);
     const glow=rippleProfile[sample+2]*falloff;
     v=Math.max(v,.22*glow)+.24*red*glow;
     if(nr>.008){
      const ux=sx/nr,uy=sy/nr;
      const shift=rippleProfile[sample]*falloff*red*Math.min(25,clearance*.62);
      dxWave=shift*ux;dyWave=shift*uy;
      const squeeze=-3.45*rippleProfile[sample+1]*falloff*red;
      warpX=squeeze*ux*ux;warpY=squeeze*uy*uy;
     }
    }
   }
   if(effect.vortex>0 && nr<1){
    const phase=nr*29.5+a+effect.spiral;
    const rings=(.5+.5*Math.cos(phase))**6;
    const envelope=smooth(.27,.36,nr)*smooth(.995,.93,nr);
    v=mix(v,Math.max(v*.32,rings*envelope*(.94+.12*fiber)),effect.vortex);
    if(rings*envelope>.18 && effect.vortex>.22)pal=3;
   }
   if(effect.slit>0 && nr<1){
    const edge=Math.exp(-((Math.abs(sx)-slitWidth)**2)/.00056)*smooth(1,.72,Math.abs(sy));
    const rowLight=finaleRows[c.j];
    const diskRim=smooth(1.005,.91,nr);
    const fierce=clamp((.77+.27*fiber+.16*edge)*rowLight*effect.heat)*diskRim*(1-.999*slit);
    v=transformed?fierce:mix(v,fierce,effect.slit);
    if(effect.slit>.45)pal=edge>.47||fiber>.73?12:11;
   }
  }
  if(effect.slit>.48&&nr>=1.035){pal=11;v=clamp(v*(.71+.36*effect.slit)*effect.heat);}
  const dx=x-px,dy=y-py;
  // Outside these bounds that reflection is below floating-point relevance to the >.21 threshold.
  const refl=effect.slit>.45
     ?(Math.abs(dx+r*.39)<63&&Math.abs(dy+r*.39)<45?.98*Math.exp(-(((dx+r*.39)/21)**2+((dy+r*.39)/15)**2)):0)
     :(Math.abs(dx+93)<168&&Math.abs(dy+89)<114?Math.exp(-(((dx+93)/28)**2+((dy+89)/19)**2))*1.22:0);
  const refl2=effect.slit>.45?0:(Math.abs(dx-60)<72&&Math.abs(dy-57)<54?.74*Math.exp(-(((dx-60)/12)**2+((dy-57)/9)**2)):0);
  if(refl+refl2>.21){pal=5;v=Math.max(v,refl+refl2);dxWave=dyWave=warpX=warpY=0;}
  if(c.innerCorner>.35&&injury.second>.25){pal=9;v=Math.max(v,.21*c.innerCorner*injury.second);}
  // Fill the existing white transition along the iris after click two.
  // The iris, vein and reflection palettes never enter this branch.
  if(injury.whiteJoin>0&&pal===1&&nr>=1.035&&nr<1.238){
   const edge=clamp((1.238-nr)/.185);
   const weight=injury.whiteJoin*edge*edge*(3-2*edge)*(.64+.32*clamp(.5+.5*sx));
   const evenWhite=(.65+.21*light)*(.54+.46*lidLight)*(.68+.32*aperture);
   v+=Math.max(0,evenWhite-v)*weight*(.42+.58*lidLight);
  }

 } else {
  const lid=left*(.40*Math.exp(-((du-32)**2)/475)+.28*Math.exp(-((du-98)**2)/950)+.26*Math.exp(-((dl-37)**2)/720));
  const seam=left*.31*Math.exp(-((dl-6)**2)/31);
  v=((c.shade*.11+lid)*c.skin+seam+c.crack)*(1-.85*effect.seam);
  if(seam>.13)pal=2;
 }
 if((dl>0||effect.seam>.1) && y<1075 && injury.tear1>0){
  for(const drop of column.olderDrops){
    if(!drop.active)continue;
    const {phase,sway,gain,x0,end}=drop,d=y-drop.start;
    if(d<-90||d>end+90)continue;
    const flow=sway*Math.sin(d*.017+phase)+3.6*Math.sin(d*.046+phase);
    const center=x0+flow;
    const shaft=d>=0&&d<end ? Math.exp(-(((x-center)/(4.8+2.0*Math.sin(d*.032)**2))**2)) : 0;
    const tip=Math.exp(-(((x-center)/8.1)**2+((d-end)/14.0)**2));
    const spec=.73*Math.exp(-(((x-center+2.2)/3.2)**2+((d-end+5)/6.1)**2));
    const fade=drop.fade*c.dropFade;
    const tea=(.63*shaft+.67*tip)*gain*fade;
    if(tea>v+.055){pal=2;v=tea;}
    if(spec*fade>.5 && tea>.47){pal=4;v=Math.max(v,spec*fade);}
  }
 }
 shaded.p=pal;shaded.lum=clamp(v);
 shaded.dx=dxWave;shaded.dy=dyWave;shaded.warpX=warpX;shaded.warpY=warpY;
}
let targetX=0,targetY=0,gx=0,gy=0,isActive=false,activeId=null;
let t=0,lastTime;
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
const target=(x,y)=>{targetX=clamp(x,-1,1);targetY=clamp(y,-1,1);isActive=true;};
const center=()=>{targetX=0;targetY=0;isActive=false;};
let mouseX=0,mouseY=0;
function pointer(e){
 if(e.pointerType==='mouse'){mouseX=e.clientX;mouseY=e.clientY;}
 const b=scene.getBoundingClientRect();
 target((e.clientX-b.left-b.width/2)/(b.width/2),
        (e.clientY-b.top-b.height/2)/(b.height/2));
}
scene.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')mouseHere=true;if(e.pointerType!=='touch'||e.pointerId===activeId)pointer(e);});
let effectStart=null, capturedCursor=null, capturePending=false, cursorHidden=false, mouseFinale=false;
let clickStage=0, queuedFinal=null, pulses=[], shortBlinks=[], nextPulseAt=0;
const growth=[Infinity,Infinity,Infinity,Infinity];
const PULSE_MS=475, SHORT_BLINK_MS=260;
const ripple={front:0,back:0,amount:0};
let lastGeometry={open:.95,py:530}, mouseHere=false;
function clearInjury(){
 pulses=[];shortBlinks=[];nextPulseAt=0;
 growth.fill(Infinity);
}
function updateProgress(now){
 pulses=pulses.filter(p=>now-p.at<PULSE_MS);
 shortBlinks=shortBlinks.filter(b=>now-b<SHORT_BLINK_MS);
 if(queuedFinal&&now>=queuedFinal.due){
  const shot=queuedFinal;queuedFinal=null;effectStart=shot.due;
  capturePending=mouseFinale=shot.mouse;
 }
 if(capturePending&&now-effectStart>=CAPTURE_START){
  capturePending=false;
  const age=now-effectStart;
  scene.style.cursor='none';cursorHidden=true;
  if(!mouseHere||age>=CAPTURE_PULL)return;
  // Start the one Canvas cursor at the live pointer, not the click coordinates.
  const box=canvas.getBoundingClientRect(),x=(mouseX-box.left)*W/box.width;
  capturedCursor={x,y:(mouseY-box.top)*H/box.height,age,
   liftX:(x<540||mouseX>window.innerWidth-57)?-32:32,
   liftY:-Math.min(65,Math.max(0,mouseY-12)*H/box.height),
   size:clamp(22*W/(36*box.width),.42,1.75)};
 }
}
function currentInjury(now){
 const eased=(index,lag,span)=>Number.isFinite(growth[index])?smooth(growth[index]+lag,growth[index]+lag+span,now):0;
 const pulse=pulses.find(p=>p.at<=now);
 const u=pulse?clamp((now-pulse.at)/PULSE_MS):0;
 // Radial travel follows the pupil, independent of the input coordinates.
 // The original 475 ms slot, blinks, and finale timing stay unchanged.
 ripple.front=1.27*u*(1.27-.27*u);
 ripple.back=ripple.front-RIPPLE_WIDTH;
 ripple.amount=pulse?(.73+.18*pulse.stage)*smooth(0,.12,u)*(1-smooth(.79,1,u)):0;
 const activeBlink=shortBlinks.find(b=>b<=now);
 const age=activeBlink===undefined?-1:now-activeBlink;
 const lid=age<0?1:age<135?1-smooth(0,93,age):smooth(135,SHORT_BLINK_MS,age);
 return {ripple:ripple.amount>0?ripple:null,lid,scripted:age>=0||pulse!==undefined,
    first:eased(1,0,1420),second:eased(2,0,1640),
    tear1:eased(1,190,1230),tear2:eased(2,210,1580),tear3:eased(3,310,1460)};
}
const CAPTURE_START=205,CAPTURE_PULL=570,CAPTURE_SWALLOW=1595;
const INTERFERENCE_START=1095, ABSORB_DELAY=CAPTURE_SWALLOW-INTERFERENCE_START;
const halo=document.createElement('canvas');
halo.width=W/4;halo.height=H/4;
halo.className='eye-halo';
halo.setAttribute('aria-hidden','true');
scene.append(halo);
const haloCtx=halo.getContext('2d');
// Blur at one-quarter scale; 2 px here keeps an 8 px halo on the eye.
if(haloCtx)haloCtx.filter='blur(2px)';
let framedScale=1;
function frameClimax(zoom){
 const q=Math.round(zoom*1000)/1000;
 if(q===framedScale)return;
 framedScale=q;
 // Scale around the same anchor without relaying out either canvas.
 const transform=q===1?'':'translate(-50%,-46.5%) scale('+q+')';
 canvas.style.transform=transform;
 halo.style.transform=transform;
}
let haloVisible=false,haloPaintedAt=-Infinity;
function paintHalo(intensity,now,held=false){
 if(intensity<=0||!haloCtx){
  if(haloVisible){halo.style.opacity='0';haloVisible=false;haloPaintedAt=-Infinity;}
  return;
 }
 haloVisible=true;
 halo.style.opacity=String(.63*intensity);
 if(held&&now-haloPaintedAt<27)return;
 haloPaintedAt=now;
 haloCtx.clearRect(0,0,halo.width,halo.height);
 haloCtx.drawImage(canvas,0,0,halo.width,halo.height);

}
function releaseCursor(){
 capturePending=false;
 capturedCursor=null;
 if(cursorHidden){cursorHidden=false;scene.style.removeProperty('cursor');}
}
const TAKEOFF=1660,CLOSE_START=3450,CLOSED=3710,REOPEN=3870,RUN_MS=4220;
const restingEffect={vortex:0,slit:0,black:0,zoom:1,lid:1,resume:0,seconds:0,
 shake:0,hitShake:0,light:0,spiral:0,heat:1,seam:0,focus:0};
function finalSeam(strength,py){
 if(strength<=0)return;
 // One row of existing ASCII tiles, not a second painted surface.
 for(let i=17;i<127;i++){
  const x=(i+.5)*cw,s=(x-540)/420;
  const a=Math.max(0,1-s*s), y=532-4*s+py*.032;
  const grain=hash(i+259.1);
  const level=Math.min(levels-1,Math.floor(strength*(.45+.55*a)*(.66+.34*grain)*levels));
  if(!level)continue;
  const glyph=lineGlyphs[i%lineGlyphs.length];
  ctx.drawImage(atlas,glyph*tile,((i%7===0?12:11)*levels+level)*tile,tile,tile,Math.round(x)-8,Math.round(y)-8,tile,tile);
 }
}
function reaction(now,quiet){
 const elapsed=effectStart===null?Infinity:Math.max(0,now-effectStart);
 // Stretch only the lead-in; the established blackout, impact, and lids keep their own timings.
 const age=!mouseFinale?elapsed:elapsed<CAPTURE_SWALLOW
  ?elapsed-ABSORB_DELAY*smooth(CAPTURE_PULL,CAPTURE_SWALLOW,elapsed)
  :elapsed-ABSORB_DELAY;
 if(age>=RUN_MS){if(effectStart!==null){clickStage=0;clearInjury();}effectStart=null;releaseCursor();return restingEffect;}
 if(age>=REOPEN&&Number.isFinite(growth[1]))clearInjury();
 const black=smooth(1320,1400,age)*(1-smooth(1646,1678,age));
 const vortex=smooth(0,390,age)*(1-smooth(1330,1430,age));
 // The slit stays intact until the lids fully cover it.
 const slit=age>=REOPEN?0:smooth(1610,1655,age);
 const lid=age<REOPEN?1-smooth(CLOSE_START,CLOSED,age):smooth(REOPEN,RUN_MS,age);
 const resume=age<REOPEN?0:1-smooth(REOPEN,RUN_MS,age);
 const resetScale=1-smooth(CLOSED+100,REOPEN,age);
 const impactAge=age-TAKEOFF;
 const viewport=window.innerWidth, baseWidth=Math.min(viewport*1.14,window.innerHeight*1.25);
 const peak=clamp(.885*viewport/baseWidth*W/840,1.14,2.30);
 const held=Math.max(1.09,peak*.925);
 const approach=smooth(4,107,impactAge);
 const recoil=smooth(107,410,impactAge);
 const lens=mix(1,mix(peak,held,recoil),approach);
 // The impact settles into a live tremor instead of ending before the lids move.
 const settle=1-smooth(CLOSE_START,CLOSE_START+100,age);
 const hit=smooth(-5,47,impactAge)*(1-smooth(115,610,impactAge));
 const hold=smooth(340,570,impactAge)*(.33+.065*Math.sin(impactAge*.015)+.035*Math.sin(impactAge*.043));
 const hitShake=quiet?0:Math.max(hit,hold)*settle;
 const seam=smooth(CLOSE_START+135,CLOSED,age)*(1-smooth(CLOSED+47,REOPEN,age));
 const heat=quiet?1:1+.085*Math.sin(impactAge*.022)*Math.max(.66,Math.exp(-Math.max(0,impactAge)/1500))*settle+.08*hitShake;
 const light=slit*Math.max(lid*.95,seam*.46)*heat;

 return {vortex,slit,black:quiet?black*.68:black,
         zoom:quiet?1:1+(lens-1)*slit*resetScale,
         hitShake,light,seam,heat,focus:slit,spiral:age*.016+3.0*smooth(950,1360,age),
         lid,resume,
         shake:quiet?0:mouseFinale?smooth(INTERFERENCE_START,1170,age)*(1-smooth(1370,1420,age))
          :smooth(515,755,age)*(1-smooth(905,1220,age)),
         seconds:age/1000};
}
function hit(e){
 if(clickStage===3)return;
 const b=canvas.getBoundingClientRect(),x=(e.clientX-b.left)*W/b.width,y=(e.clientY-b.top)*H/b.height;
 const side=(x-540)/420,{open,py}=lastGeometry;
 if(Math.abs(side)>=1||open<=.04)return;
 const [top,bottom]=bounds(side,open,py);
 if(y<top||y>bottom)return;
 const now=performance.now(),stage=++clickStage;
 const at=Math.max(now,nextPulseAt),end=at+PULSE_MS;
 pulses.push({at,stage});
 if(stage<3){
  shortBlinks.push(end);growth[stage]=end+SHORT_BLINK_MS;
  nextPulseAt=growth[stage];
 }else{
  growth[stage]=end;
  queuedFinal={due:end,mouse:e.pointerType==='mouse'};
 }
}
scene.addEventListener('pointerdown',e=>{
 if(introActive)return;
 if(e.pointerType==='mouse')mouseHere=true;
 if(e.pointerType!=='mouse'){activeId=e.pointerId;scene.setPointerCapture(e.pointerId);}
 pointer(e);
 if(e.button===0)hit(e);
});
scene.addEventListener('pointerleave',e=>{if(e.pointerId!==activeId){mouseHere=false;center();}});
for(const name of ['pointerup','pointercancel','lostpointercapture'])scene.addEventListener(name,e=>{
 if(e.pointerId===activeId){activeId=null;center();}
});
window.addEventListener('blur',()=>{mouseHere=false;activeId=null;center();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)mouseHere=false;});
document.addEventListener('keydown',e=>{
 const moves={ArrowLeft:[-.35,0],ArrowRight:[.35,0],ArrowUp:[0,-.35],ArrowDown:[0,.35]};
 if(e.key==='Home'){e.preventDefault();center();}
 if(Object.hasOwn(moves,e.key)){e.preventDefault();const [x,y]=moves[e.key];target(targetX+x,targetY+y);}
});
function drawCapturedCursor(age,px,py,lean,quiet){
 const first=capturedCursor;
 if(!first||age>=CAPTURE_SWALLOW)return;
 const u=clamp((age-CAPTURE_PULL)/(CAPTURE_SWALLOW-CAPTURE_PULL));
 const x=first.x+first.liftX*lean,y=first.y+first.liftY*lean;
 const dx=x-px,dy=y-py;
 // Preserve the starting angle, then make one visible, tightening revolution.
 // The angular speed builds early; radial acceleration is strongest at the very end.
 const angle=quiet?0:D*(.16*u+.84*u*u*(2.75-1.75*u));
 const cs=Math.cos(angle),sn=Math.sin(angle);
 const radius=Math.hypot(dx,dy);
 const fit=quiet?1:mix(1,Math.min(1,164/Math.max(1,radius)),smooth(0,.34,u));
 const remaining=(1-u*u*u)*fit;
 const size=first.size*(1-.94*smooth(.65,1,u));
 const opacity=1-smooth(.90,1,u);
 ctx.save();
 ctx.translate(px+(dx*cs-dy*sn)*remaining,py+(dx*sn+dy*cs)*remaining);
 ctx.rotate(quiet?0:angle*.82);
 ctx.scale(size,size);
 ctx.globalAlpha=opacity;
 ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(1,31);ctx.lineTo(9,24);
 ctx.lineTo(15,36);ctx.lineTo(21,33);ctx.lineTo(14,21);ctx.lineTo(24,21);
 ctx.closePath();
 ctx.fillStyle='#fff7f3';
 if(u>0&&!quiet){ctx.shadowColor='#ff6876';ctx.shadowBlur=9*smooth(0,.35,u);}
 ctx.fill();ctx.shadowBlur=0;
 ctx.strokeStyle='#19080d';ctx.lineWidth=2;ctx.stroke();
 ctx.restore();
}
const bg=ctx.createRadialGradient(545,551,30,540,550,514);
bg.addColorStop(0,'#150208');bg.addColorStop(.60,'#070104');bg.addColorStop(1,'#000');
const shiftedRows=new Float64Array(ny);
function draw(now){
 const quiet=reduced.matches;
 updateProgress(now);
 const effect=reaction(now,quiet),injury=currentInjury(now);
 injury.stageTwo=smooth(.015,.72,injury.second)*(1-smooth(0,.42,effect.seconds));
 injury.whiteJoin=clickStage===2?injury.stageTwo:0;
 injury.veinDepth=Math.round(VEIN_DEPTH_STEPS*smooth(0,.85,injury.second));
 injury.veinInkDepth=clickStage===1?VEIN_DEPTH_STEPS:injury.veinDepth;
 frameClimax(effect.zoom);
 const gazeBlend=(1-.96*effect.focus)* (1-.36*effect.vortex);
 const px=540+gx*218*gazeBlend+(quiet?0:Math.sin(t*1.9)*3*(1-effect.focus));
 const py=530+gy*128*gazeBlend+(quiet?0:Math.cos(t*1.35)*2*(1-effect.focus));
 const age=effectStart===null?0:Math.max(0,now-effectStart);
 const lean=capturedCursor&&!quiet?smooth(capturedCursor.age,CAPTURE_PULL,age):0;
 const glance=lean*(1-smooth(CAPTURE_PULL,CAPTURE_SWALLOW,age));
 // Only the iris follows the temporary lift; lid and tear geometry stay put.
 const irisX=glance?px+capturedCursor.liftX*.34*glance:px;
 const irisY=glance?py+capturedCursor.liftY*.32*glance:py;
 const cycle=(t+.82)%5.2, blink=1-.96*Math.exp(-((cycle-4.59)**2)/.0053);
 const normalOpen=quiet?.96:(.955+.030*Math.sin(t*1.85))*mix(injury.scripted?1:blink,1,effect.resume);
 const open=mix(normalOpen,1.16,effect.slit)*effect.lid*injury.lid;
 lastGeometry={open,py};
 const beat=Math.pow(.5+.5*Math.sin(t*5.4),8);
 const flash=quiet||clickStage!==0?0:Math.max(0,1-Math.abs((t%8.15)-6.7)/.19)*.78;
 const blood=.20+.15*injury.first+.27*injury.second+.07*Math.sin(t*.8);
 const r=204-12*Math.hypot(gx,gy)*(1-effect.focus)+beat*3+18*effect.vortex+44*effect.slit;
 const pupR=.315+.023*Math.sin(t*1.7)+.043*blood+.011*flash+.12*effect.vortex;
 const shake=effect.shake, impact=effect.hitShake, phase=effect.seconds;
 const held=phase>2.28&&phase<CLOSE_START/1000;
 if(effect.black>=.999||(!held&&(shake||impact))){
  ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);
 }
 if(effect.black>=.999){paintHalo(0);return;}
 prepareDrops(open,py,injury,effect.seam);
 const pushUp=py*.056,pushDown=py*.12,lowerOpening=.07+.93*open;
 for(const col of columns){
  col.upper=col.mid-186*col.aperture*open+pushUp*col.aperture;
  col.lower=col.mid+153*col.aperture*lowerOpening+pushDown*col.aperture;
 }
 if(held){ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);}
 if(shake||impact){
  const dx=shake*(Math.sin(phase*72)*9+Math.sin(phase*45)*4)
    +impact*(12*Math.sin(phase*118)+8*Math.sin(phase*76+Math.sin(phase*31)*1.8)+4*Math.cos(phase*173));
  const dy=shake*(Math.cos(phase*64)*5-2)
    +impact*(7*Math.sin(phase*101)+5*Math.cos(phase*157+Math.sin(phase*51)));
  // Align the held tremor to canvas pixels to keep atlas sampling crisp.
  ctx.save();ctx.translate(held?Math.round(dx):dx,held?Math.round(dy):dy);
 }
 if(!held){ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);}

 const flicker=Math.floor(t*19), band1=flash>.1?Math.floor(hash(flicker+3)*54)+20:-3,
   band2=flash>.1?Math.floor(hash(flicker+9)*48)+21:-3;
 if(effect.slit>0){
  for(let j=0;j<ny;j++)finaleRows[j]=.83+.15*Math.sin(j*2.68+phase*7.8)+.025*Math.sin(j*.71+phase*21);
 }
 if(impact>.025){
  const beat=Math.floor(phase*32)*157;
  for(let j=0;j<ny;j++){
   const seam=hash(Math.floor(j/2)+beat);
   shiftedRows[j]=seam<.36?(seam<.18?-1:1)*impact*(10+seam*43):0;
  }
 }
 for(const c of cells){
  shade(c,irisX,irisY,r,open,t,pupR,flash,effect,injury);
  let {p,lum}=shaded;
  if(lum<.054)continue;
  lum=clamp(lum*1.14);
  let x=c.x,g=Math.min(glyphs.length-1,Math.floor(Math.pow(lum,.78)*(glyphs.length-1)+c.grain*.77));
  if(p>=VEIN_INK&&clickStage!==1)g=Math.min(glyphs.length-1,g+veinCoverage[p-VEIN_INK]);
  const band=(c.j>=band1&&c.j<band1+2)||(c.j>=band2&&c.j<band2+2);
  if(flash>.1&&band){
    x+=(c.j%3===1?-1:1)*flash*32;
    if(c.grain<.57){g=glyphs.length+Math.floor(hash(c.grain*10000+flicker)*scrambled.length);p=c.grain>.18?6:7;}
  }
  if(impact>.025 && c.y>275 && c.y<885)x+=shiftedRows[c.j];
  if(effect.slit>.55&&(p===11||p===12))g=diskGlyphs[Math.min(4,Math.floor(c.grain*3+lum*2))];
  if(quiet&&p===6)p=3;
  const level=Math.max(1,Math.min(levels-1,Math.round(lum*(levels-1)+c.grain*.48)));
  let drawX=x===c.x?c.drawX:Math.round(x)-8,drawY=c.drawY,width=tile,height=tile;
  if(shaded.dx!==0||shaded.dy!==0||shaded.warpX!==0||shaded.warpY!==0){
   const dw=Math.round(shaded.warpX),dh=Math.round(shaded.warpY);
   drawX+=Math.round(shaded.dx-dw*.5);drawY+=Math.round(shaded.dy-dh*.5);
   width+=dw;height+=dh;
  }
  ctx.drawImage(atlas,g*tile,(p*levels+level)*tile,tile,tile,drawX,drawY,width,height);
 }
 finalSeam(effect.seam,py);
 drawCapturedCursor(age,irisX,irisY,lean,quiet);
 if(shake||impact)ctx.restore();
 paintHalo(effect.light*(1-effect.black),now,held);
 if(effect.black>0){
  ctx.fillStyle='rgba(0,0,0,'+effect.black+')';ctx.fillRect(0,0,W,H);
 }
}
// The opening is a one-shot phase of the same Canvas frame loop.
const INTRO_MS=3000, INTRO_TITLE='CRIMSON EYE_', INTRO_CREDIT='CREATED BY CRISTHIANG',
 INTRO_STATUS='SYSTEM INITIALIZING...';
let introActive=true,introStart=null,introTitleStrip=null;
// Pixel lettering drawn specifically for this title, independent of system fonts.
const INTRO_GRID={
 C:[62,99,96,96,96,96,96,99,62], R:[126,99,99,99,126,108,102,99,99],
 I:[62,12,12,12,12,12,12,12,62], M:[99,119,127,107,99,99,99,99,99],
 S:[62,99,96,96,62,3,3,99,62], O:[62,99,99,99,99,99,99,99,62],
 N:[99,115,115,123,107,111,103,103,99], E:[127,96,96,96,124,96,96,96,127],
 Y:[99,99,99,54,28,8,8,8,8], _:[0,0,0,0,0,0,0,0,0,0,127]
};
const INTRO_ADVANCE=9,INTRO_RASTER_H=33;
function makeIntroTitleStrip(){
 const c=document.createElement('canvas');
 c.width=INTRO_TITLE.length*INTRO_ADVANCE;c.height=INTRO_RASTER_H;
 const g=c.getContext('2d');
 for(let n=0;n<INTRO_TITLE.length;n++){
  const rows=INTRO_GRID[INTRO_TITLE[n]];
  if(!rows)continue;
  for(let j=0;j<rows.length;j++)for(let i=0;i<7;i++)if(rows[j]&(64>>i)){
   const x=n*INTRO_ADVANCE+i,y=j*3,grain=hash(297+n*61+j*9+i);
   g.fillStyle=grain>.82?'#ff2949':grain<.13?'#cf1032':'#ee1537';
   g.fillRect(x,y,1,2);
   g.fillStyle=grain>.86?'#db1639':'#ab112c';
   g.fillRect(x,y+2,1,1);
  }
 }
 return c;
}
function paintIntroTitle(value,x,y,unit){
 if(!introTitleStrip)introTitleStrip=makeIntroTitleStrip();
 const cursor=value.endsWith('_'),count=value.length-(cursor?1:0);
 const width=count*INTRO_ADVANCE,top=y-unit*4.5,rows=unit*11;
 if(count)ctx.drawImage(introTitleStrip,0,0,width,INTRO_RASTER_H,x,top,width*unit,rows);
 if(cursor)ctx.drawImage(introTitleStrip,(INTRO_TITLE.length-1)*INTRO_ADVANCE,0,7,INTRO_RASTER_H,
   x+width*unit,top,7*unit,rows);
}
const introBits=Array.from({length:36},(_,i)=>({
 x:hash(i+129)*2-1,y:hash(i+443)*2-1,drift:(hash(i+87)*2-1),
 delay:hash(i+282)*.50,shape:'._:-=+01#'[i%9]
}));
function introText(ms,quiet){
 if(ms<300||ms>=2370)return;
 // The Canvas can be narrower than a wide viewport, and wider than a phone.
 // Fit to their actual intersection, not just to the window.
 const box=canvas.getBoundingClientRect();
 const visibleW=W*Math.min(1,window.innerWidth/box.width);
 const visibleH=H*Math.min(1,window.innerHeight/box.height);
 const gridWidth=INTRO_TITLE.length*INTRO_ADVANCE-2;
 const titleWidth=Math.min(610,visibleW*.72,visibleH*1.02);
 const unit=titleWidth/gridWidth,fontSize=titleWidth/7.2;
 const credit=smooth(700,860,ms),status=smooth(1000,1140,ms);
 const wipe=smooth(1780,2150,ms);
 const crown=H*.465-fontSize*(.08+.31*credit+.36*status);
 const typing=Math.min(INTRO_TITLE.length-1,1+Math.floor((ms-300)/29));
 const blink=quiet||Math.floor((ms-300)/117)%2===0||ms>=1160;
 const title=INTRO_TITLE.slice(0,typing)+(blink?'_':'');
 const glitch=quiet?0:smooth(1400,1455,ms)*(1-smooth(1600,1790,ms));
 const breakup=quiet?0:smooth(1800,1890,ms)*(1-smooth(1950,2170,ms));
 const distortion=Math.max(glitch,breakup*.92);
 const sliceSeed=Math.floor(ms/38);
 ctx.save();
 ctx.textAlign='left';ctx.textBaseline='middle';
 ctx.imageSmoothingEnabled=false;
 const font=k=>`${Math.round(fontSize*k)}px "Courier New", monospace`;
 function line(value,whole,y,scale,color,alpha,pixel=false){
  if(alpha<=0)return;
  ctx.font=font(scale);
  const width=pixel?titleWidth:ctx.measureText(whole).width,left=(W-width)*.5;
  const paint=x=>pixel?paintIntroTitle(value,x,y,unit):ctx.fillText(value,x,y);
  ctx.fillStyle=color;ctx.globalAlpha=alpha*(1-distortion*.12);
  paint(left);
  if(distortion>.003){
   for(let i=0;i<(pixel?4:1);i++){
    const band=y+fontSize*scale*(hash(sliceSeed+53+i*23)*.72-.36);
    const h=1+fontSize*scale*(.045+.052*breakup)*hash(sliceSeed+24+i*29);
    const dx=(hash(sliceSeed+99+i*11)*2-1)*(pixel?22:12);
    ctx.save();
    ctx.beginPath();ctx.rect(left-32,band,width+64,h);ctx.clip();
    ctx.globalAlpha=distortion*.94;ctx.fillStyle='#150206';ctx.fillRect(left-32,band,width+64,h);
    ctx.globalAlpha=distortion*alpha;
    ctx.fillStyle=color;
    paint(left+dx*distortion);
    ctx.restore();
   }
  }
 }
 line(title,INTRO_TITLE,crown,1,'#ee1537',1-wipe,true);
 line(INTRO_CREDIT,INTRO_CREDIT,crown+fontSize*1.02,.46,'#d8d4d4',credit*(1-wipe),false);
 line(INTRO_STATUS,INTRO_STATUS,crown+fontSize*1.77,.365,'#ad2535',status*(1-wipe),false);
 if(!quiet){
  const tail=smooth(1760,1900,ms)*(1-smooth(2010,2370,ms));
  const interference=Math.max(tail*.68,glitch);
  if(interference>0){
   ctx.font=font(.14);ctx.fillStyle='#ce1c38';
   for(const [i,bit] of introBits.entries()){
    const fade=tail*smooth(bit.delay,bit.delay+.14,wipe);
    if(i%3===0||glitch>.45||breakup>.30){
     const x=W*.5+bit.x*fontSize*(3.9+.54*wipe)+bit.drift*fontSize*.29*wipe;
     const y=crown+fontSize*(.85+bit.y*(1.44+.25*wipe));
     ctx.globalAlpha=.59*Math.max(fade,glitch*.46)*(1-.43*bit.delay);
     ctx.fillText(bit.shape,x,y);
     if(i%5===0){ctx.globalAlpha=.13*interference;ctx.fillRect(x,y+2,3+fontSize*.12*(1+bit.drift),1);}
    }
   }
  }
 }
 ctx.restore();
}
function drawIntro(ms,now){
 const reveal=smooth(1800,2230,ms)*.70+.30*smooth(2190,2500,ms);
 if(reveal>0){
  // Render the original live eye with its startup animation clock,
  // ending at exactly t=0 when the original interactive loop takes over.
  const paused=t;t=(ms-INTRO_MS)/1000;
  draw(now);t=paused;
 }
 if(reveal<1){
  ctx.save();ctx.fillStyle='#000';ctx.globalAlpha=1-reveal;ctx.fillRect(0,0,W,H);ctx.restore();
 }
 introText(ms,reduced.matches);
}
function loop(now){
 if(introActive){
  if(introStart===null)introStart=now;
  const age=now-introStart;
  if(age<INTRO_MS)drawIntro(age,now);
  else {introActive=false;introTitleStrip=null;}
 }
 if(!introActive)animateEye(now);
 requestAnimationFrame(loop);
}
function animateEye(now){
 if(lastTime===undefined)lastTime=now;
 const delta=Math.min((now-lastTime)/1000,.07);lastTime=now;t+=delta;
 const alpha=1-Math.exp(-delta*(isActive?8:5));
 gx=mix(gx,targetX,alpha);gy=mix(gy,targetY,alpha);
 draw(now);
}
requestAnimationFrame(loop);
})();
