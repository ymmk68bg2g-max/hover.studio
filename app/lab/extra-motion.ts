/** Canvas renderer used by the three additional LAB⁺ experiments.
 * All state and observers belong to one mounted scene. No global input listeners.
 */
import { FrameBudget } from "./quality";
export type ExtraKind = "liquid-distortion" | "scroll-story" | "depth-motion";
type Locale = "ua" | "en";
export type ExtraState = { value: number; paused: boolean; suspended: boolean; locale: Locale };
type Options = ExtraState & {
  preview: boolean;
  change: (value: number) => void;
  interrupted: (lost: boolean) => void;
  asset?: (key: string) => string;
  initialPointer?: () => PointerEvent | undefined;
  painted?: () => void;
  failed: () => void;
};
type Ctx = CanvasRenderingContext2D;
const clamp = (x: number, a=0, b=1) => Math.min(b, Math.max(a,x));
const ease = (x: number) => clamp(x)**2 * (3-2*clamp(x));
const tau = 2*Math.PI;
const files: Record<ExtraKind, string[]> = {
  "liquid-distortion": ["mercury"],
  "scroll-story": ["optics-0","optics-1","optics-2","optics-3"],
  "depth-motion": ["peak-0","peak-1","peak-2","peak-3"],
};

function disk(g: Ctx, x: number,y: number,r: number,col: string) {
  g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,tau);g.fill();
}
function cover(g: Ctx, img: HTMLImageElement,w: number,h: number){
  const k=Math.max(w/img.naturalWidth,h/img.naturalHeight);
  const rw=img.naturalWidth*k,rh=img.naturalHeight*k;
  g.drawImage(img,(w-rw)/2,(h-rh)/2,rw,rh);
}

// A damped, two-buffer height field. Each output pixel samples a different
// location of the metal surface according to the local wave normal.
type Waves = { a: Float32Array; b: Float32Array; nx: number; ny: number };
function fluid(g: Ctx,img: HTMLImageElement,w: number,h: number,old?: Waves) {
  const stride=Math.max(4,Math.round(Math.max(w,h)/212));
  const nx=Math.ceil(w/stride)+4,ny=Math.ceil(h/stride)+4;
  let a=new Float32Array(nx*ny),b=new Float32Array(a.length);
  // Carry both height and velocity across quality changes and rotation.
  if(old){
    for(let j=1;j<ny-1;j++){
      const row=Math.round(j*(old.ny-1)/(ny-1))*old.nx;
      for(let i=1;i<nx-1;i++){
        const src=row+Math.round(i*(old.nx-1)/(nx-1));
        a[j*nx+i]=old.a[src];b[j*nx+i]=old.b[src];
      }
    }
  }
  const dx=new Float32Array(a.length),dy=new Float32Array(a.length);
  cover(g,img,w,h);
  const base=g.getImageData(0,0,w,h),source=new Uint32Array(base.data.buffer);
  const picture=g.createImageData(w,h),dest=new Uint32Array(picture.data.buffer);
  // Keep a single upload rectangle, including the previous wave's footprint
  // so pixels return to their original colour when the wave moves away.
  let prevL=w,prevT=h,prevR=0,prevB=0;
  function restore(){
    if(prevR>prevL)g.putImageData(base,0,0,prevL,prevT,prevR-prevL,prevB-prevT);
    prevL=w;prevT=h;prevR=prevB=0;
  }
  function impulse(x: number,y: number,r: number,power: number) {
    const u=x*w/stride+1,v=y*h/stride+1;
    for(let j=Math.max(1,Math.floor(v-r));j<=Math.min(ny-2,v+r);j++){
      for(let i=Math.max(1,Math.floor(u-r));i<=Math.min(nx-2,u+r);i++){
        const l=((u-i)**2+(v-j)**2)/(r*r);
        if(l>=1)continue;
        const n=i+j*nx;
        a[n]=clamp(a[n]+power*(1-l)**3,-9,9);
      }
    }
  }
  function advance(){
    for(let j=1;j<ny-1;j++){
      for(let i=1;i<nx-1;i++){
        const n=i+j*nx;
        b[n]=((a[n-1]+a[n+1]+a[n-nx]+a[n+nx])*.49+a[n]*.04-b[n])*.971;
      }
    }
    const tmp=a;a=b;b=tmp;
  }
  function paint(power: number){
    if(power<=0){restore();return;}
    const amplitude=power*Math.min(w,h)*.042;
    for(let i=nx+1;i<a.length-nx-1;i++){
      dx[i]=(a[i+1]-a[i-1])*amplitude;
      dy[i]=(a[i+nx]-a[i-nx])*amplitude;
    }
    let l=w,t=h,r=0,bottom=0;
    // Within each grid cell the displacement is bilinear. If all corners
    // round to the original pixel, the entire cell can be skipped exactly.
    for(let row=0,j=nx+1;row<h;row+=stride,j+=nx){
      const endY=Math.min(row+stride,h);
      for(let col=0,n=j;col<w;col+=stride,n++){
        if(Math.abs(dx[n])<.5 && Math.abs(dx[n+1])<.5 &&
           Math.abs(dx[n+nx])<.5 && Math.abs(dx[n+nx+1])<.5 &&
           Math.abs(dy[n])<.5 && Math.abs(dy[n+1])<.5 &&
           Math.abs(dy[n+nx])<.5 && Math.abs(dy[n+nx+1])<.5)continue;
        if(!r)dest.set(source);
        const end=Math.min(stride,w-col);
        l=Math.min(l,col);t=Math.min(t,row);r=Math.max(r,col+end);bottom=endY;
        for(let y=row;y<endY;y++){
          const fy=(y-row)/stride;
          const ox=dx[n]+(dx[n+nx]-dx[n])*fy,oy=dy[n]+(dy[n+nx]-dy[n])*fy;
          const sx=(dx[n+1]+(dx[n+1+nx]-dx[n+1])*fy-ox)/stride;
          const sy=(dy[n+1]+(dy[n+1+nx]-dy[n+1])*fy-oy)/stride;
          const u=col+ox+.5,v=y+oy+.5,offset=y*w+col;
          for(let k=0;k<end;k++){
            const X=Math.max(0,Math.min(w-1,(u+k+k*sx)|0));
            const Y=Math.max(0,Math.min(h-1,(v+k*sy)|0));
            dest[offset+k]=source[Y*w+X];
          }
        }
      }
    }
    if(!r){restore();return;}
    const left=Math.min(l,prevL),top=Math.min(t,prevT);
    g.putImageData(picture,0,0,left,top,Math.max(r,prevR)-left,Math.max(bottom,prevB)-top);
    prevL=l;prevT=t;prevR=r;prevB=bottom;
  }
  return { advance, impulse, paint, snapshot:()=>({a,b,nx,ny}), clear(){a.fill(0);b.fill(0);restore();} };
}

// The four transparent components are modelled at the same orthographic
// scale. The center of each part travels along the optical axis.
function optics(g:Ctx, images:HTMLImageElement[],w:number,h:number,p:number,preview:boolean,locale:Locale,pixelRatio:number) {
  const bg=g.createLinearGradient(0,0,w,h);
  bg.addColorStop(0,"#f7f6f1");bg.addColorStop(.56,"#dededb");bg.addColorStop(1,"#babbb8");
  g.fillStyle=bg;g.fillRect(0,0,w,h);
  const short=Math.min(w,h),isNarrow=w/h<1.3;
  const spacing=[.192+.62*ease((p-.46)/.54),.124+.60*ease((p-.21)/.61),.116+.64*ease(p/.52)];
  const positions=[0,spacing[0],spacing[0]+spacing[1],spacing[0]+spacing[1]+spacing[2]];
  const full=positions[3],angle=isNarrow?-.21:0;
  const ux=Math.sin(1.105+angle),uy=Math.cos(1.105+angle);
  const box=Math.min((preview?.90:.86)*w/(.73+ux*full),(preview?.93:.83)*h/(.79+uy*full));
  const cx=w*.5,cy=h*(preview?.485:.46);
  g.save();
  g.translate(cx,cy);
  const shadow=g.createRadialGradient(0,0,0,0,0,1);
  shadow.addColorStop(0,"rgba(16,15,12,.28)");shadow.addColorStop(1,"rgba(16,15,12,0)");
  g.save();g.translate(.09*box,box*(.47+uy*full*.48));
  g.scale(box*(.59+.15*full),box*.067);
  g.fillStyle=shadow;g.fillRect(-1,-1,2,2);g.restore();
  if(p>.18){
    g.save();g.globalAlpha=ease((p-.18)/.4)*.47;
    g.strokeStyle="#282825";g.lineWidth=Math.max(1,short*.0015);g.setLineDash([box*.019,box*.015]);
    g.beginPath();g.moveTo(-ux*box*(full*.5+.41),-uy*box*(full*.5+.41));
    g.lineTo(ux*box*(full*.5+.41),uy*box*(full*.5+.41));g.stroke();g.restore();
  }
  for(let i=0;i<4;i++){
    const k=(full/2-positions[i])*box;
    g.save();g.translate(k*ux,k*uy);g.rotate(-angle);
    g.drawImage(images[i],-box/2,-box/2,box,box);
    g.restore();
  }
  g.restore();
  if(preview)return;
  const phase=p<.22?0:p<.52?1:p<.78?2:3;
  const label=locale==="ua"?["Об’єктив","Передня лінза","Кільце","Діафрагма"]:["Lens assembly","Front element","Index ring","Aperture"];
  const pad=short*.052,sz=Math.max(13*pixelRatio,Math.min(w/24,short*.047)),y=h-pad;
  g.fillStyle="#151515";g.textBaseline="bottom";
  g.font='500 '+sz+'px "Inter Tight", Arial, sans-serif';g.fillText(label[phase],pad,y,w*.48);
  const width=short*.061,x=w-pad-4*width;
  for(let j=0;j<4;j++){
    g.fillStyle=j===phase?"#ff4a17":"#3434326b";
    g.fillRect(x+j*width,y-sz*.7,width*.8,Math.max(2,sz*.14));
  }
}

// The ridge images are independent terrain renders. A nearer plane travels
// farther than a distant one. Draw the cabin and wires at their own depth.
function cabin(g:Ctx, x:number, y:number, size:number, tangent:number, swing:number){
  g.save();g.translate(x,y);g.scale(size/100,size/100);
  const rect=(x:number,y:number,w:number,h:number,c:string,r=0)=>{
    g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
  };
  const steel="#141617",paint="#ff4a17";
  g.save();g.rotate(tangent);
  rect(-16,-2,32,4,steel,1);rect(-8,2,16,3,steel);
  for(const a of [-13,-8,8,13])disk(g,a,-2,2,steel);
  g.restore();g.rotate(swing);
  g.lineWidth=3.3;g.strokeStyle=steel;g.beginPath();g.moveTo(0,0);g.lineTo(-6,19);g.lineTo(-6,32);g.lineTo(1,38);g.stroke();
  rect(-10,37,20,7,steel,2);rect(-31,42,62,6,steel,2);
  rect(-43,46,86,64,"#ad2c06",10);rect(-44,45,88,61,paint,10);
  rect(-46,52,92,36,steel,5);
  const pane=g.createLinearGradient(0,51,0,86);
  pane.addColorStop(0,"#252728");pane.addColorStop(1,"#5e6263");
  for(const a of [-42,-20,2,24]){
    rect(a,55,18,30,"#343638",2);g.fillStyle=pane;g.fillRect(a+1,56,16,27);
    g.fillStyle="#ffffff27";g.beginPath();g.moveTo(a+1,56);g.lineTo(a+13,56);g.lineTo(a+1,75);g.fill();
  }
  rect(-43,88,86,1.3,"#ffac74");rect(-32,109,64,2.7,steel,1);
  rect(-39,101,78,2,"#db3509");rect(-22,87,.9,19,"#b7340b");rect(21,87,.9,19,"#b7340b");
  g.fillStyle="#161616";g.textAlign="center";g.font='bold 7.1px Arial,sans-serif';g.fillText("HOVER",0,98);
  g.restore();
}
function createValley(g:Ctx,images:HTMLImageElement[],w:number,h:number) {
  const s=Math.min(w,h);
  const bg=g.createLinearGradient(0,0,0,h*.68);
  bg.addColorStop(0,"#d5d6d1");bg.addColorStop(.66,"#faf4e6");bg.addColorStop(1,"#f1ede4");
  const iw=Math.max(w*1.22,h*1.77),ih=iw*1010/2320;
  const Y=h*.495-ih*.478;
  // Skip transparent sky and terrain hidden by the next opaque ridge.
  // These bounds include the maximum relative travel between layers.
  const layers=images.map((img,i)=>{
    const k=[.014,.036,.067,.104][i];
    const start=[.18,.30,.415,.34][i],end=[.70,.74,.79,1][i];
    return {img,k,sy:start*img.naturalHeight,sh:(end-start)*img.naturalHeight,
      dy:start*ih,dh:(end-start)*ih};
  });
  // The forest has one parallax depth. Rasterize once, only allocating
  // the bottom area and the margin swept out by lateral/vertical travel.
  const pad=Math.ceil(s*.185)+2,base=Math.floor(h*.64-s*.34);
  const forest=document.createElement("canvas");
  forest.width=w+2*pad;forest.height=h-base+Math.ceil(s*.073)+2;
  const trees=forest.getContext("2d");
  if(trees){
    trees.translate(pad,-base);
    drawForest(trees,w,h,s);
  }
  return function valley(x:number,y:number,depth:number) {
    g.fillStyle=bg;g.fillRect(0,0,w,h);
    const mx=x*depth,my=y*depth;
    disk(g,w*.385-mx*.006*s,h*.345-my*.006*s,s*.186,"#ff4a17");
    for(let i=0;i<layers.length;i++){
      const {img,k,sy,sh,dy,dh}=layers[i],left=(w-iw)/2-mx*s*k,top=Y-my*s*k*.55;
      g.drawImage(img,0,sy,img.naturalWidth,sh,left,top+dy,iw,dh);
      if(i===3&&top+ih<h)g.drawImage(img,0,img.naturalHeight-3,img.naturalWidth,3,left,top+ih-1,iw,h-top-ih+1);
    }
    const h0=h*.171-my*.075*s, rise=h*.195;
    const cable=(t:number)=>h0+rise*(t-.35)+s*.17*t*(1-t);
    g.strokeStyle="#1a1c1d";g.lineWidth=Math.max(.9,s*.0034);
    for(const d of [0,-s*.014]){
      g.beginPath();g.moveTo(-1,cable(0)+d);g.quadraticCurveTo(w*.5,h0+rise*.15+s*.085+d,w+1,cable(1)+d);g.stroke();
    }
    const t=.659-mx*.174*s/w;
    cabin(g,w*t,cable(t),s*.188,Math.atan((rise+s*.17*(1-2*t))/w),mx*.062);
    for(let i=0;i<5;i++){
      const bx=w*.206+[-.093,-.05,.01,.062,.098][i]*s-.135*s*mx;
      const by=h*.258+[.024,-.017,.019,-.025,-.001][i]*s-.074*s*my;
      const b=s*(i%2?.009:.014);
      g.lineWidth=Math.max(1,s*.0024);g.beginPath();g.moveTo(bx-b,by-b*.39);g.quadraticCurveTo(bx,by-b*.25,bx,by+b*.21);
      g.quadraticCurveTo(bx+b*.36,by-b*.5,bx+b,by-b*.6);g.stroke();
    }
    if(trees)g.drawImage(forest,-mx*s*.185-pad,-my*s*.073+base);
    else {
      g.save();g.translate(-mx*s*.185,-my*s*.073);
      drawForest(g,w,h,s);g.restore();
    }
  };
}

function drawForest(g:Ctx,w:number,h:number,s:number){
  const tree=(u:number)=>h*(.79+.13*Math.cos((u-.45)*Math.PI*1.92)+.018*Math.sin(u*41));
  g.fillStyle="#111314";
  g.beginPath();g.moveTo(-s*.23,h*1.16);
  for(let j=-24;j<=124;j++)g.lineTo(j*w/100,tree(j/100));
  g.lineTo(w+s*.23,h*1.16);g.fill();
  let rand=2389;
  const rnd=()=>{rand=(rand*16807)%2147483647;return rand/2147483647;};
  const ct=Math.floor(200*w/s);
  for(let i=-45;i<ct+45;i++){
    const u=i/ct,px=u*w,z=tree(u)+s*.016;
    const tall=s*(.03+(.11+.2*Math.abs(u-.46))*rnd()**3)*(.28+1.12*Math.abs(u-.46));
    g.beginPath();g.moveTo(px,z-tall);
    for(const dir of [-1,1]){
      if(dir>0)g.moveTo(px,z-tall);
      for(let j=1;j<=7;j++){
        const r=tall*(.012+j*.011)*dir;
        g.lineTo(px+r*(.69+rnd()*.7),z-tall+tall*j/7);
        g.lineTo(px+r*.37,z-tall+tall*(j-.25)/7);
      }
      g.lineTo(px,z);g.lineTo(px,z-tall);
    }
    g.fill();
  }
}

export function mountExtra(canvas:HTMLCanvasElement,kind:ExtraKind,opt:Options){
  const liquid=kind==="liquid-distortion",story=kind==="scroll-story",preview=opt.preview;
  const g=canvas.getContext("2d",{alpha:false,willReadFrequently:liquid});
  if(!g){opt.failed();return;}
  const budget=new FrameBudget();
  let painted=false, pendingImpact=false;
  let state:ExtraState=opt,started=false,ready=false,visible=false,disposed=false,dirty=true;
  let w=0,h=0,raf=0,last=0,taps=0,ttl=0,held:number|null=null,pressX=0,pressY=0,at=0;
  let pixelRatio=1;
  let moved=false,x=.5,y=.5,tx=x,ty=y,p=preview&&story?.87:state.value/100,goal=p;
  let ripple:ReturnType<typeof fluid>|undefined;
  let valley:ReturnType<typeof createValley>|undefined;
  const images:HTMLImageElement[]=[];
  const events=new AbortController(),signal=events.signal;
  let lost=false;
  const active=()=>visible&&!lost&&!state.suspended&&!document.hidden&&!disposed;
  const fail=()=>{if(!disposed)opt.failed();};
  function queue(){
    if(!active()||raf)return;
    if(!started){
      started=true;
      const assets=files[kind].map(async key=>{
        const img=new Image();
        const url=preview ? "/lab/thumb/"+(liquid?kind:key)+".webp" : "/lab/extra/"+key+".webp";
        img.decoding="async";
        img.src=opt.asset?.(key)??url;
        await img.decode();
        return img;
      });
      void Promise.all(assets).then(loaded=>{
        if(disposed)return;
        images.push(...loaded);ready=true;queue();
      }).catch(fail);
    }
    if(ready)raf=requestAnimationFrame(tick);
  }
  function tick(now:number){
    raf=0;
    if(!active())return;
    try{
      if(!preview&&!story&&last&&!state.paused&&budget.sample(now))dirty=true;
      if(dirty){
        const cw=canvas.clientWidth,ch=canvas.clientHeight;
        if(!cw||!ch)return;
        const limit=preview?355000:liquid?520000:story?2000000:1100000;
        const d=Math.min(devicePixelRatio||1,2,Math.sqrt(limit/(cw*ch)))*budget.scale;
        w=canvas.width=Math.max(1,Math.round(cw*d));h=canvas.height=Math.max(1,Math.round(ch*d));
        pixelRatio=w/cw;
        if(liquid)ripple=fluid(g!,images[0],w,h,ttl>0?ripple?.snapshot():undefined);
        else if(!story)valley=createValley(g!,images,w,h);
        dirty=false;
      }
      if(!painted){
        const pointer=opt.initialPointer?.();
        if(pointer)point(pointer);
        if(pendingImpact)nudge(tx,ty,true);
      }
      const dt=last?Math.min(55,now-last):16.7;last=now;
      const k = state.paused || (liquid && state.value === 0) ? 1 : 1 - Math.exp(-dt * .014);
      p+=(goal-p)*k;x+=(tx-x)*k;y+=(ty-y)*k;
      const settling=Math.abs(p-goal)+Math.abs(x-tx)+Math.abs(y-ty)>.0008;
      if(!settling){p=goal;x=tx;y=ty;}
      if(ripple){
        if(ttl>0&&!state.paused){
          const steps=clamp(Math.round(dt*.105),1,6);
          for(let i=0;i<steps;i++)ripple.advance();
          ttl=Math.max(0,ttl-dt);
        }
        if(ttl>0)ripple.paint(p*Math.min(1,ttl/450));else ripple.clear();
      }else if(story)optics(g!,images,w,h,p,preview,state.locale,pixelRatio);
      else valley?.(x*2-1,y*2-1,p);
      if(!painted){painted=true;opt.painted?.();}
      if(!state.paused&&(settling||ttl>0))queue();
      else {last=0;budget.reset();}
    }catch{fail();}
  }
  function nudge(u:number,v:number,impact=false){
    if(liquid&&state.value===0)return;
    tx=clamp(u);ty=clamp(v);
    if(liquid&&!ripple)pendingImpact=true;
    if(ripple){
      if(state.paused)ripple.clear();
      ripple.impulse(tx,ty,impact?10:7,impact?4.6:1.24);
      ttl=2250;
    }
    queue();
  }
  function change(t:number){
    const q=Math.round(100*clamp(t));
    if(q===Math.round(goal*100))return;
    goal=q/100;opt.change(q);queue();
  }
  function point(e:PointerEvent,impact=false){
    if(!active()||!e.isPrimary)return;
    if(e.pointerType!=="mouse"&&held!==e.pointerId)return;
    const r=canvas.getBoundingClientRect();
    if(!r.width||!r.height)return;
    const u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height;
    if(story){
      if(preview){goal=state.paused?.87:clamp(.24+.76*u);queue();return;}
      if(held===null)return;
      const dx=e.clientX-pressX,dy=pressY-e.clientY;
      // Leave vertical swipes to the dialog even before pointercancel arrives.
      if(e.pointerType==="touch"&&Math.abs(dy)>Math.abs(dx))return;
      if(Math.abs(dx)+Math.abs(dy)>3)moved=true;
      if(moved)change(at+(Math.abs(dx)>=Math.abs(dy)?dx/(r.width*.76):dy/(r.height*.75)));
    }else{
      if(preview&&state.paused)return;
      if(!impact&&liquid&&e.timeStamp-taps<18)return;
      taps=e.timeStamp;nudge(u,v,impact);
    }
  }
  canvas.addEventListener("pointermove",e=>point(e),{signal});
  canvas.addEventListener("pointerleave",e=>{
    // Touch browsers fire pointerleave on lift. Keep the chosen viewpoint.
    if(held!==null||e.pointerType==="touch")return;
    if(preview&&story)goal=.87;
    else if(!story&&!liquid){tx=.5;ty=.5;}
    queue();
  },{signal});
  if(!preview){
    canvas.addEventListener("pointerdown",e=>{
      // A second finger belongs to browser zoom, not lens disassembly.
      if(story&&held!==null&&e.pointerType==="touch"&&!e.isPrimary){
        held=null;
        change(at);
        return;
      }
      if(!e.isPrimary||e.button!==0)return;
      held=e.pointerId;pressX=e.clientX;pressY=e.clientY;at=goal;moved=false;
      canvas.setPointerCapture(e.pointerId);point(e,true);
    },{signal});
    for(const name of ["pointerup","pointercancel","lostpointercapture"] as const){
      canvas.addEventListener(name,e=>{
        if(held!==e.pointerId)return;
        if(name==="pointercancel"&&story&&e.pointerType==="touch")change(at);
        if(name==="pointerup"&&story&&!moved){
          const r=canvas.getBoundingClientRect();change((e.clientX-r.left)/r.width);
        }
        held=null;
      },{signal});
    }
    if(story)canvas.addEventListener("wheel",e=>{
      if(e.ctrlKey||e.metaKey||!active())return;
      const delta=Math.abs(e.deltaY)>=Math.abs(e.deltaX)?e.deltaY:e.deltaX;
      if(!delta||(delta>0&&goal>=1)||(delta<0&&goal<=0))return;
      const unit=e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1;
      if(e.cancelable)e.preventDefault();
      change(goal+Math.sign(delta)*clamp(Math.abs(delta)*unit/860,.01,.19));
    },{passive:false,signal});
    canvas.addEventListener("keydown",e=>{
      if(e.ctrlKey||e.altKey||e.metaKey)return;
      const a=Number(e.key==="ArrowRight")-Number(e.key==="ArrowLeft");
      const b=Number(e.key==="ArrowUp")-Number(e.key==="ArrowDown");
      if(story&&(e.key==="Home"||e.key==="End")){e.preventDefault();change(e.key==="End"?1:0);return;}
      if(!a&&!b)return;
      e.preventDefault();
      if(story)change(goal+(a-b)*.05);else nudge(tx+a*.08,ty-b*.08,true);
    },{signal});
  }
  const resize=new ResizeObserver(()=>{budget.restart();dirty=true;queue();});
  resize.observe(canvas);
  function sync(){
    if(active())queue();else{cancelAnimationFrame(raf);raf=0;last=0;budget.reset();}
  }
  const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;sync();});
  io.observe(canvas);
  canvas.addEventListener("contextlost",()=>{
    lost=true;
    sync();
    opt.interrupted(true);
  },{signal});
  canvas.addEventListener("contextrestored",()=>{
    lost=false;
    dirty=true;
    opt.interrupted(false);
    sync();
  },{signal});
  document.addEventListener("visibilitychange",sync,{signal});
  return {
    update(next:ExtraState){
      const changed=next.value!==state.value;
      state=next;
      if(!preview||!story)goal=clamp(next.value/100);
      if(changed&&liquid&&!preview){
        if(next.value===0)ttl=0;
        else nudge(tx,ty,true);
      }
      sync();
    },
    dispose(){
      disposed=true;events.abort();io.disconnect();resize.disconnect();
      cancelAnimationFrame(raf);images.length=0;ripple=undefined;valley=undefined;
    }
  };
}
