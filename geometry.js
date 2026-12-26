    const edges = (p) => p.map((v, i) => [v, p[(i + 1) % p.length]]),
      len = (p) =>
        edges(p).reduce(
          (s, [a, b]) => s + Math.hypot(a[0] - b[0], a[1] - b[1]),
          0,
        ),
      area = (p) =>
        Math.abs(
          edges(p).reduce((s, [a, b]) => s + a[0] * b[1] - a[1] * b[0], 0),
        ) / 2;
    const net = () =>
      area(G.outer) - G.holes.reduce((s, h) => s + Math.PI * h.r * h.r, 0);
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
          Math.min(
            1,
            ((p.x - a[0]) * x + (p.y - a[1]) * y) / (x * x + y * y || 1),
          ),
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
    function partAt(a, x, y) {
      let p = G.outer.map((v) => rotate(v, a)),
        b = bounds(p);
      return {
        p: p.map((v) => [v[0] - b.x + x, v[1] - b.y + y]),
        h: G.holes.map((h) => {
          let q = rotate([h.x, h.y], a);
          return { x: q[0] - b.x + x, y: q[1] - b.y + y, r: h.r };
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
