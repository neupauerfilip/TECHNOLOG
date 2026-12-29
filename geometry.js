const edges = (p) => p.map((v, i) => [v, p[(i + 1) % p.length]]),
  len = (p) =>
    edges(p).reduce((s, [a, b]) => s + Math.hypot(a[0] - b[0], a[1] - b[1]), 0),
  area = (p) =>
    Math.abs(edges(p).reduce((s, [a, b]) => s + a[0] * b[1] - a[1] * b[0], 0)) /
    2;
const net = () =>
  area(G.outer) - G.holes.reduce((s, h) => s + holeArea(h), 0);
function rotate(p, a) {
  let r = (a * Math.PI) / 180;
  return [
    p[0] * Math.cos(r) - p[1] * Math.sin(r),
    p[0] * Math.sin(r) + p[1] * Math.cos(r),
  ];
}
function dist(p, a, b) {
  let x = b[0] - a[0],
    y = b[1] - a[1],
    q = Math.max(
      0,
      Math.min(1, ((p.x - a[0]) * x + (p.y - a[1]) * y) / (x * x + y * y || 1)),
    );
  return Math.hypot(p.x - a[0] - q * x, p.y - a[1] - q * y);
}
function hit(d, p) {
  let inside = false;
  for (let [a, b] of edges(p)) {
    if (dist(d, a, b) <= d.r) return true;
    if (
      a[1] > d.y != b[1] > d.y &&
      d.x < ((b[0] - a[0]) * (d.y - a[1])) / (b[1] - a[1]) + a[0]
    )
      inside = !inside;
  }
  return inside;
}
function bounds(p) {
  return {
    x: Math.min(...p.map((v) => v[0])),
    y: Math.min(...p.map((v) => v[1])),
    w: Math.max(...p.map((v) => v[0])) - Math.min(...p.map((v) => v[0])),
    h: Math.max(...p.map((v) => v[1])) - Math.min(...p.map((v) => v[1])),
  };
}
function partAt(a, x, y, flip=false) {
  function transform(v){const [u,w]=rotate(v,a);return [flip?-u:u,w]}
  let p = G.outer.map(transform),
    b = bounds(p);
  return {
    p: p.map((v) => [v[0] - b.x + x, v[1] - b.y + y]),
    h: G.holes.map((h) => {
      let q = transform([h.x, h.y]);
      return { x: q[0] - b.x + x, y: q[1] - b.y + y, r: h.r,axis:h.axis?transform(h.axis):undefined };
    }),
    a,
    x,
    y,
    w: b.w,
    height: b.h,
  };
}
function cross(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}
function inside(p, poly) {
  let v = false;
  for (let [a, b] of edges(poly))
    if (
      a[1] > p[1] !== b[1] > p[1] &&
      p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]
    )
      v = !v;
  return v;
}
function separation(a, b) {
  if (inside(a[0], b) || inside(b[0], a)) return 0;
  let m = Infinity;
  for (let [p, q] of edges(a))
    for (let [r, t] of edges(b)) {
      if (
        cross(p, q, r) * cross(p, q, t) < 0 &&
        cross(r, t, p) * cross(r, t, q) < 0
      )
        return 0;
      m = Math.min(
        m,
        dist({ x: p[0], y: p[1] }, r, t),
        dist({ x: q[0], y: q[1] }, r, t),
        dist({ x: r[0], y: r[1] }, p, q),
        dist({ x: t[0], y: t[1] }, p, q),
      );
    }
  return m;
}

// A round-ended slot is a segment dilated by a disk. axis is half the segment.
function spine(h){
 const [dx,dy]=h.axis||[0,0]
 return [[h.x-dx,h.y-dy],[h.x+dx,h.y+dy]]
}
function span(h){return h.axis?2*Math.hypot(...h.axis):0}
function holeLength(h){return 2*Math.PI*h.r+2*span(h)}
function holeArea(h){return Math.PI*h.r*h.r+2*h.r*span(h)}
function holeLabel(h){return h.axis?'Drážka '+f(span(h)+2*h.r)+' × '+f(2*h.r):'Ø'+f(2*h.r)}
function holeSVG(h,X,Y,s,style){
 if(!h.axis)return `<circle cx="${X(h.x)}" cy="${Y(h.y)}" r="${h.r*s}" ${style}/>`
 const [a,b]=spine(h),x=X(a[0]),y=Y(a[1]),angle=Math.atan2(Y(b[1])-y,X(b[0])-x)*180/Math.PI
 return `<rect transform="translate(${x} ${y}) rotate(${angle})" x="${-h.r*s}" y="${-h.r*s}" width="${(span(h)+2*h.r)*s}" height="${2*h.r*s}" rx="${h.r*s}" ${style}/>`
}
function lineGap([a,b],[u,v]){
 if(cross(a,b,u)*cross(a,b,v)<0&&cross(u,v,a)*cross(u,v,b)<0)return 0
 const d=([x,y],p,q)=>dist({x,y},p,q)
 return Math.min(d(a,u,v),d(b,u,v),d(u,a,b),d(v,a,b))
}
function intersectsHole(h,poly){
 return inside([h.x,h.y],poly)||edges(poly).some(e=>lineGap(spine(h),e)<=h.r)
}
