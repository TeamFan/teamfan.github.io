// The surface, the contours and the paths all use the same illustrative objective.
(() => {
  'use strict';
  const canvas=document.getElementById('surface');
  const ctx=canvas?.getContext('2d');
  if(!ctx)return;
  const wrap=canvas.closest('.landscape');
  const place=document.getElementById('place-start');
  const counter=document.getElementById('iteration');
  const help=document.querySelector('#point-help span');
  const status=document.getElementById('path-result');
  const views=[...wrap.querySelectorAll('[data-view]')];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const W=660,H=380,X=1.31,Y=1.11,S=2;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const hills=[
    [1.27,-.42,-.23,.19,.20],[.87,.7,-.28,.16,.20],
    [.41,-.92,.55,.15,.16],[-.40,.3,.33,.27,.22],[-.35,-.96,.06,.108,.15]
  ];
  const starts=[[-.44,-.155],[-.49,-.145],[.75,-.35],[.735,-.29],[-.49,-.27],[-1.14,.69],[.80,-.35]];
  let preset=0,origin=starts[0],view='surface',frame=0,previewFrame=0;
  let dark,background,points,hover,runId=0;
  let explored=false,hint='Pick a starting point';
  const cache=new Map();
  canvas.width=W*S;canvas.height=H*S;ctx.scale(S,S);

  function evaluate(x,y){
    let z=.07*(x*x+y*y)+.065*(x**4+y**4);
    let dx=.14*x+.26*x**3,dy=.14*y+.26*y**3;
    for(const [h,a,b,s,t] of hills){
      const v=h*Math.exp(-((x-a)**2/s+(y-b)**2/t));
      z+=v;
      dx-=2*(x-a)*v/s;
      dy-=2*(y-b)*v/t;
    }
    return {x,y,z,dx,dy};
  }
  function project(x,y,flat=view==='contour'){
    const p=evaluate(x,y);
    p.u=flat?330+207*x:330+172*x-89*y;
    p.v=flat?202+145*y:220+32*x+95*y-119*p.z;
    return p;
  }
  function descent([x,y]){
    const points=[];
    for(let i=0;i<=600;i++){
      const p=project(x,y),prev=points.at(-1);
      p.distance=prev?prev.distance+Math.hypot(p.u-prev.u,p.v-prev.v):0;
      points.push(p);
      if(Math.hypot(p.dx,p.dy)<.002)break;
      x-=.065*p.dx;
      y-=.065*p.dy;
    }
    return points;
  }

  // Intersect the viewing ray with the visible sheet, starting on the near edge.
  function pick(event){
    const rect=canvas.getBoundingClientRect();
    const u=(event.clientX-rect.left)*W/rect.width;
    const v=(event.clientY-rect.top)*H/rect.height;
    if(view==='contour')return project(clamp((u-330)/207,-X,X),clamp((v-202)/145,-Y,Y));
    const xFor=y=>clamp((u-330+89*y)/172,-X,X);
    let near,best,score=Infinity;
    for(let j=0;j<=144;j++){
      const y=Y*(1-j/72),p=project(xFor(y),y);
      const d=(p.u-u)**2+(p.v-v)**2;
      if(d<score){score=d;best=p}
      if(near&&Math.abs(p.u-u)<.01&&Math.abs(near.u-u)<.01&&p.v<=v&&near.v>=v){
        let lo=y,hi=near.y;
        for(let k=0;k<11;k++){
          const mid=(lo+hi)/2;
          if(project(xFor(mid),mid).v>v)hi=mid;else lo=mid;
        }
        return project(xFor(lo),lo);
      }
      near=p;
    }
    return best;
  }
  const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
  const rgb=a=>'rgb('+a.join(',')+')';
  function tone(x,z){
    const t=clamp(.43+.26*x+.31*z,0,1);
    const stops=dark?[[41,211,215],[91,151,255],[175,138,255]]:
      [[0,146,166],[32,94,227],[103,54,207]];
    return t<.5?mix(stops[0],stops[1],t*2):mix(stops[1],stops[2],2*t-1);
  }
  function fade(c,flat=false){
    c.globalCompositeOperation='destination-in';
    c.save();
    c.translate(330,195);c.scale(1,flat ? .62 : .74);
    const g=c.createRadialGradient(0,0,105,0,0,335);
    g.addColorStop(0,'#000');g.addColorStop(.56,'#000');
    g.addColorStop(.84,'rgba(0,0,0,.68)');g.addColorStop(1,'transparent');
    c.fillStyle=g;c.fillRect(-340,-360,680,720);
    c.restore();
  }
  function mesh(c){
    const paper=dark?[11,17,32]:[252,253,255];
    const nx=204,ny=57;
    const rows=Array.from({length:ny+1},(_,j)=>Array.from({length:nx+1},(_,i)=>{
      const p=project(2*X*(i/nx-.5),2*Y*(j/ny-.5),false);
      p.tone=tone(p.x,p.z);
      return p;
    }));
    c.lineJoin=c.lineCap='round';
    for(let j=1;j<=ny;j++){
      const back=rows[j-1],front=rows[j];
      for(let i=1;i<=nx;i++){
        const a=back[i-1],b=back[i],p=front[i],q=front[i-1];
        const len=Math.hypot(1,p.dx,p.dy);
        const shade=1-(-.64*p.dx+.18*p.dy+.74)/len;
        const ink=.014+shade*.25+.088*Math.abs(p.z);
        c.beginPath();c.moveTo(a.u,a.v);c.lineTo(b.u,b.v);
        c.lineTo(p.u,p.v);c.lineTo(q.u,q.v);c.closePath();
        c.lineWidth=.54;
        c.fillStyle=c.strokeStyle=rgb(mix(paper,p.tone,ink));
        c.fill();c.stroke();
      }
      for(let i=0;i<=nx;i+=3){
        const p=back[i],q=front[i];
        c.beginPath();c.moveTo(p.u,p.v);c.lineTo(q.u,q.v);
        c.strokeStyle=rgb(mix(paper,p.tone,.67));c.lineWidth=.86;c.stroke();
      }
      const grad=c.createLinearGradient(back[0].u,0,back[nx].u,0);
      c.beginPath();
      for(let i=0;i<=nx;i++){
        const p=back[i];
        if(i%12===0)grad.addColorStop(i/nx,rgb(mix(paper,p.tone,.93)));
        if(i===0)c.moveTo(p.u,p.v);else c.lineTo(p.u,p.v);
      }
      c.strokeStyle=grad;c.lineWidth=1.04;c.stroke();
    }
    fade(c);
  }

  function contours(c){
    const nx=168,ny=126;
    const grid=Array.from({length:ny+1},(_,j)=>Array.from({length:nx+1},(_,i)=>
      project((2*i/nx-1)*X,(2*j/ny-1)*Y,true)));
    const paper=dark?[11,17,32]:[252,253,255];
    const shade=document.createElement('canvas');
    shade.width=nx+1;shade.height=ny+1;
    const draw=shade.getContext('2d');
    const pixels=draw.createImageData(nx+1,ny+1);
    let n=0;
    for(const row of grid)for(const p of row){
      const t=.01+.23*Math.pow(Math.abs(p.z),.83);
      const color=mix(paper,tone(p.x,p.z),t);
      pixels.data[n++]=color[0];pixels.data[n++]=color[1];pixels.data[n++]=color[2];pixels.data[n++]=255;
    }
    draw.putImageData(pixels,0,0);
    c.drawImage(shade,330-X*207,202-Y*145,X*414,Y*290);
    // March through the grid once. Each cell contributes to the levels it crosses.
    const levels=Array.from({length:43},(_,k)=>({z:(k-8)*.04,path:new Path2D()}));
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const corners=[grid[j][i],grid[j][i+1],grid[j+1][i+1],grid[j+1][i]];
      const values=corners.map(p=>p.z);
      const bottom=Math.max(0,Math.ceil(Math.min(...values)/.04)+8);
      const top=Math.min(levels.length-1,Math.floor(Math.max(...values)/.04)+8);
      for(let k=bottom;k<=top;k++){
        const {z,path}=levels[k];
        const hits=[];
        for(let t=0;t<4;t++){
          const a=corners[t],b=corners[(t+1)%4];
          if((a.z<z)===(b.z<z))continue;
          const w=(z-a.z)/(b.z-a.z);
          hits.push([a.u+w*(b.u-a.u),a.v+w*(b.v-a.v)]);
        }
        if(hits.length===4&&((values.reduce((a,b)=>a+b)/4<z)===(values[0]<z)))hits.unshift(hits.pop());
        for(let a=0;a+1<hits.length;a+=2){
          path.moveTo(...hits[a]);path.lineTo(...hits[a+1]);
        }
      }
    }
    c.lineCap='round';
    levels.forEach(({z,path},i)=>{
      const grad=c.createLinearGradient(59,0,601,0);
      for(let j=0;j<=4;j++)grad.addColorStop(j/4,rgb(tone((j-2)*X/2,z)));
      c.strokeStyle=grad;c.globalAlpha=i%4===0 ? .93 : .69;c.lineWidth=i%4===0?1.65:1.05;
      c.stroke(path);
    });
    c.globalAlpha=1;
    fade(c,true);
  }
  function layer(){
    const key=String(dark)+view;
    if(!cache.has(key)){
      const layer=document.createElement('canvas');
      layer.width=canvas.width;layer.height=canvas.height;
      const c=layer.getContext('2d');c.scale(S,S);
      if(view==='surface')mesh(c);else contours(c);
      cache.set(key,layer);
    }
    return cache.get(key);
  }
  function paint(t=1){
    const last=points.at(-1),distance=t*last.distance;
    let k=0;
    while(k+1<points.length&&points[k+1].distance<=distance)k++;
    const a=points[k],b=points[k+1]||a;
    const alpha=(distance-a.distance)/Math.max(1e-9,b.distance-a.distance);
    const finish={u:a.u+(b.u-a.u)*alpha,v:a.v+(b.v-a.v)*alpha};
    ctx.clearRect(0,0,W,H);
    ctx.drawImage(background,0,0,W,H);
    const ink=dark?'#ffab68':'#f35c29';
    const edge=dark?'#131d2f':'#fff';
    function circle(p,r,fill,stroke,w){
      ctx.beginPath();ctx.arc(p.u,p.v,r,0,2*Math.PI);
      ctx.fillStyle=fill;ctx.fill();
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.stroke()}
    }
    ctx.beginPath();ctx.moveTo(points[0].u,points[0].v);
    for(let i=1;i<=k;i++)ctx.lineTo(points[i].u,points[i].v);
    ctx.lineTo(finish.u,finish.v);
    ctx.lineCap=ctx.lineJoin='round';
    ctx.strokeStyle=edge;ctx.lineWidth=4.8;ctx.stroke();
    ctx.strokeStyle=ink;ctx.lineWidth=2.7;ctx.stroke();
    let prev;
    for(let i=0;i<=k;i++){
      const p=points[i];
      if(prev&&p.distance-prev.distance<15||Math.hypot(p.u-finish.u,p.v-finish.v)<12)continue;
      circle(p,i===0?5.3:3.25,edge,ink,1.85);prev=p;
    }
    circle(finish,14,ink+'38');
    circle(finish,6.9,ink,edge,2.8);
    const text=k+(k===1?' step':' steps');
    if(counter.textContent!==text)counter.textContent=text;
    if(hover){
      circle(hover,10,ink+'28',ink,1.3);
      circle(hover,3.4,ink,edge,1.4);
    }
  }
  function clearHover(){
    cancelAnimationFrame(previewFrame);hover=null;
    help.textContent=hint;
    if(!frame&&background)paint();
  }
  function run(animate){
    cancelAnimationFrame(frame);frame=0;
    cancelAnimationFrame(previewFrame);hover=null;
    help.textContent=hint;
    explored=explored||animate;
    if(explored)help.textContent='Running…';
    points=descent(origin);
    background=layer();
    const current=++runId;
    const done=()=>{
      frame=0;paint();
      const end=points.at(-1);
      if(explored){
        hint=(counter.offsetWidth?'':counter.textContent+' · ')+'f = '+end.z.toFixed(3).replace('-','−');
        help.textContent=hint;
      }
      status.textContent=(view==='surface'?'3D surface. ':'2D contours. ')+
        'From ('+origin[0].toFixed(2)+', '+origin[1].toFixed(2)+'), '+
        counter.textContent+' to ('+end.x.toFixed(2)+', '+end.y.toFixed(2)+'). Final value '+end.z.toFixed(3)+'.';
    };
    if(!animate||reduced.matches||points.length<2){done();return}
    const start=performance.now();
    const duration=clamp(540+points.at(-1).distance*2.8,600,1580);
    function draw(now){
      if(current!==runId)return;
      const t=clamp((now-start)/duration,0,1);
      if(t>=1){done();return}
      paint(1-(1-t)**1.6);
      frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
  }

  function next(){
    preset=(preset+1)%starts.length;
    origin=starts[preset];
    run(true);
  }
  function update(){
    dark=document.documentElement.dataset.theme==='dark';
    run(false);
  }
  document.getElementById('new-path').addEventListener('click',next);
  views.forEach(button=>button.addEventListener('click',()=>{
    if(view===button.dataset.view)return;
    view=button.dataset.view;
    views.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    run(false);
    if(!reduced.matches&&canvas.animate)canvas.animate([{opacity:.55},{opacity:1}],{duration:240,easing:'ease-out'});
  }));
  place.addEventListener('pointermove',event=>{
    if(event.pointerType!=='mouse'||frame)return;
    cancelAnimationFrame(previewFrame);
    previewFrame=requestAnimationFrame(()=>{
      hover=pick(event);
      help.textContent='f(x, y) = '+hover.z.toFixed(3);
      paint();
    });
  });
  place.addEventListener('pointerleave',clearHover);
  place.addEventListener('click',event=>{
    if(!event.detail){next();return}
    const p=pick(event);
    origin=[p.x,p.y];run(true);
  });
  place.addEventListener('keydown',event=>{
    const d={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,-.1],ArrowDown:[0,.1]}[event.key];
    if(!d)return;
    event.preventDefault();
    origin=[clamp(origin[0]+d[0],-X,X),clamp(origin[1]+d[1],-Y,Y)];
    run(!event.repeat);
  });
  document.addEventListener('themechange',update);
  reduced.addEventListener('change',()=>run(false));
  wrap.classList.add('interactive');
  update();
})();
