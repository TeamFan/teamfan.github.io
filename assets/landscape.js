// A smooth nonconvex example. Work in the (x,y) plane, then project the surface.
(() => {
  const canvas = document.getElementById('surface');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const controls = document.getElementById('new-path');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const W = 660, H = 380;
  const hills = [
    [1.27, -.42, -.23, .19, .20], [.87, .70, -.28, .16, .20],
    [.41, -.92, .55, .15, .16], [-.40, .30, .33, .27, .22]
  ];
  const starts = [[-.44,-.155],[.65,-.16],[-.82,.60],[-.32,-.195],[.95,.70],[-.66,.38]];
  let pathId = 0, frame, points, surface, dark;
  function evaluate(x, y) {
    let z = .07 * (x*x + y*y), dx = .14*x, dy = .14*y;
    for (const [h, a, b, s, t] of hills) {
      const f = h * Math.exp(-((x-a)**2 / s + (y-b)**2 / t));
      z += f;
      dx -= 2*(x-a)/s*f;
      dy -= 2*(y-b)/t*f;
    }
    return {z,dx,dy};
  }
  function project(x,y) {
    const {z,dx,dy} = evaluate(x,y);
    return {u:330+172*x-89*y,v:215+32*x+96*y-120*z,z,dx,dy};
  }
  function pathFrom([x,y]) {
    const result = [];
    for(let i=0;i<44;i++) {
      const p = project(x,y);
      result.push(p);
      if (Math.hypot(p.dx,p.dy)<.002) break;
      x -= .065*p.dx;
      y -= .065*p.dy;
    }
    return result;
  }
  const accent = [23, 77, 217];
  function plot() {
    surface = document.createElement('canvas');
    const scale = 2.5;
    surface.width = W*scale;
    surface.height = H*scale;
    const c = surface.getContext('2d');
    c.scale(scale, scale);
    const paper = dark ? [16,21,31] : [252,252,251];
    const tone = dark ? [108, 157, 255] : accent;
    const color = t => 'rgb('+paper.map((v,i)=> Math.round(v+(tone[i]-v)*t)).join(',')+')';
    c.lineJoin = 'round';
    c.lineCap = 'round';
    const nx = 210, ny = 59;
    const rows = Array.from({length:ny+1},(_,j) => Array.from({length:nx+1},(_,i) => {
      const x=2.62*(i/nx-.5), y=2.22*(j/ny-.5);
      return project(x,y);
    }));
    const poly = (...ps) => {
      c.beginPath();
      ps.forEach((p,i)=>i ? c.lineTo(p.u,p.v) : c.moveTo(p.u,p.v));
    };
    for (let j=1;j<=ny;j++) {
      const front=rows[j], back=rows[j-1];
      for (let i=1;i<=nx;i++) {
        const p=front[i];
        const d=Math.sqrt(1+p.dx*p.dx+p.dy*p.dy);
        const shade=1-(-.58*p.dx+.15*p.dy+.78)/d;
        const ink=.025+.30*shade+.024*Math.abs(p.z);
        poly(back[i-1], back[i], p, front[i-1]);
        c.closePath();
        c.fillStyle=c.strokeStyle=color(ink);
        c.lineWidth=.48;
        c.fill(); c.stroke();
      }
      for(let i=0;i<=nx;i+=3) {
        poly(back[i], front[i]);
        c.strokeStyle = color(.75);
        c.lineWidth=.82; c.stroke();
      }
      poly(...back);
      c.strokeStyle=color(.82);
      c.lineWidth=.82; c.stroke();
    }
    c.globalCompositeOperation='destination-in';
    const g=c.createRadialGradient(W*.5,H*.54,50,W*.5,H*.54,339);
    g.addColorStop(0,'#000');g.addColorStop(.55,'rgba(0,0,0,.98)');g.addColorStop(.86,'rgba(0,0,0,.55)');g.addColorStop(1,'transparent');
    c.fillStyle=g;c.fillRect(0,0,W,H);
  }
  function paint(t=1) {
    ctx.clearRect(0,0,W,H);
    ctx.drawImage(surface,0,0,W,H);
    const until = t * (points.length-1);
    const n = Math.floor(until), a=points[n], b=points[n+1]||a;
    const end={u:a.u+(until-n)*(b.u-a.u),v:a.v+(until-n)*(b.v-a.v)};
    ctx.lineJoin=ctx.lineCap='round';
    const ink = dark ? '#ffab77' : '#ed592c';
    const paper = dark ? '#1a1c26' : '#fff';
    function dot(p,r,fill,stroke,width) {
      ctx.beginPath();ctx.arc(p.u,p.v,r,0,Math.PI*2);
      ctx.fillStyle=fill;ctx.fill();
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
    }
    ctx.beginPath();
    points.slice(0,n+1).forEach((p,i)=> i ? ctx.lineTo(p.u,p.v):ctx.moveTo(p.u,p.v));
    ctx.lineTo(end.u,end.v);
    ctx.strokeStyle=paper;ctx.lineWidth=4;ctx.stroke();
    ctx.strokeStyle=ink;ctx.lineWidth=2.3;ctx.stroke();
    let prev;
    for(let i=0;i<=n;i++){
      const p=points[i];
      if(prev && Math.hypot(prev.u-p.u,prev.v-p.v)<13)continue;
      if(Math.hypot(p.u-end.u,p.v-end.v)<12)continue;
      dot(p,i===0?5:3.25,paper,ink,1.9);prev=p;
    }
    dot(end,12,ink+'30');
    dot(end,6.4,ink,paper,2.6);
  }
  function run(animate){
    cancelAnimationFrame(frame);
    points=pathFrom(starts[pathId]);
    if(reduced.matches||!animate){paint();return}
    const begin=performance.now();
    function draw(time){
      const t=Math.min(1,Math.max((time-begin)/1650,0));
      paint(t);
      if(t<1)frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
  }
  function update(){
    dark=document.documentElement.dataset.theme==='dark';
    canvas.width=W*2.5;canvas.height=H*2.5;ctx.scale(2.5,2.5);
    plot();run(false);
  }
  function next(){
    pathId=(pathId+1)%starts.length;run(true);
  }
  controls?.addEventListener('click',next);
  document.addEventListener('themechange',update);
  update();
})();
