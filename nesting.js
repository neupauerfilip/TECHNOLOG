    function plan(mode, a) {
      let q = partAt(a, 0, 0),
        P = q.w + c.m,
        B = q.height + 2 * c.b + c.cutter * c.trim,
        base = c.b + (c.cutter === 2 ? c.trim : 0),
        parts = [{ a, x: c.m / 2, y: base }];
      if (mode === "double") {
        parts.push({ a, x: c.m / 2, y: base + q.height + c.m });
        B += q.height + c.m;
      }
      if (mode === "reverse") {
        P *= 2;
        parts.push({ a: a + 180, x: P / 2 + c.m / 2, y: B-base-q.height });
      }
      return { mode, P, B, parts };
    }
    function suggestPlans() {
      variants = ["single", "double", "reverse"].map((mode) => {
        let best = null;
        for (let a = 0; a < 180; a += angleStep) {
          let z = plan(mode, a);
          if (!best || score(z) > score(best)) best = z;
        }
        return best;
      });
    }
    function optimize() {
      suggestPlans();
      manual = structuredClone(
        variants.filter(v=>!toolingIssue(v)&&v.mode!=="reverse").reduce((a, b) => (score(a) >= score(b) ? a : b)),
      );
      applyPlan();
    }
    function applyPlan() {
      c.mode = manual.mode;
      c.a = manual.parts[0].a;
      resetCycle();
    }
    function current() {
      return manual || plan(c.mode, c.a);
    }
    function nestSVG(full = false) {
      let z = current(),
        n = full
          ? stockMode === "coil"
            ? 12
            : Math.min(12, stock(z).groups)
          : 1,
        W = z.P * Math.max(1, n),
        h = "";
      for (let j = 0; j < Math.max(1, n); j++)
        z.parts.forEach((p, i) => {
          let q = partAt(p.a, p.x + j * z.P, p.y);
          h += `<g data-part="${i}" style="cursor:move"><polygon points="${q.p.map((v) => [v[0], z.B - v[1]].join(",")).join(" ")}" fill="${i === chosenPart ? "#81e0cc" : "#dce8f0"}" stroke="#126b68" stroke-width=".6"/>${q.h.map((a) => `<circle cx="${a.x}" cy="${z.B - a.y}" r="${a.r}" fill="white" stroke="#126b68" stroke-width=".5"/>`).join("")}</g>`;
        });
      return `<svg id="nestCanvas" viewBox="-5 -12 ${W + 10} ${z.B + 24}" style="max-height:420px;touch-action:none"><rect width="${W}" height="${z.B}" fill="#eef2f5" stroke="#718596" stroke-width=".5"/>${h}<text x="0" y="-3" font-size="4">B = ${f(z.B)} mm · perioda ${f(z.P)} mm</text></svg>`;
    }
    function validPlan(z = current()) {
      let a = z.parts.map((p) => partAt(p.a, p.x, p.y)),
        err = [];
      if (!(z.P > 0 && z.B > 0)) return ["Neplatné rozměry"];
      for (let p of a)
        if (
          p.x < 0 ||
          p.x + p.w > z.P + 1e-7 ||
          p.y < c.b + (c.cutter === 2 ? c.trim : 0) - 1e-7 ||
          p.y + p.height > z.B - c.b - (c.cutter ? c.trim : 0) + 1e-7
        )
          err.push("Nedostatečný okraj");
      for (let i = 0; i < a.length; i++)
        for (let j = i; j < a.length; j++)
          for (let k of [-1, 0, 1])
            if (
              (i !== j || k) &&
              a[i].x + a[i].w + c.m + 1e-7 >= a[j].x + k * z.P &&
              a[j].x + k * z.P + a[j].w + c.m + 1e-7 >= a[i].x &&
              a[i].y + a[i].height + c.m + 1e-7 >= a[j].y &&
              a[j].y + a[j].height + c.m + 1e-7 >= a[i].y
            )
              if (
                separation(
                  a[i].p,
                  a[j].p.map(([x, y]) => [x + k * z.P, y]),
                ) <
                Math.max(c.m, 1e-7) - 1e-8
              )
                err.push("Kolize nebo nedostatečný můstek");
      return [...new Set(err)];
    };
    function stock(z) {
      const sheet = stockMode === "sheet",
        continuous = stockMode === "coil";
      const length = sheet && opts.turn ? c.W : c.L;
      const width = sheet ? (opts.turn ? c.L : c.W) : opts.stripWidth;
      const available = length - (opts.startWaste || 0) - (opts.endWaste || 0);
      const strips = sheet
        ? Math.floor((width + 1e-8) / z.B)
        : Number(width + 1e-8 >= z.B);
      const groups = continuous
        ? 1
        : Math.max(0, Math.floor((available + 1e-8) / z.P));
      const pieces = groups * strips * z.parts.length;
      return {
        groups,
        strips,
        pieces,
        width,
        length,
        continuous,
        eta: (100 * net() * pieces) / (width * (continuous ? z.P : length)),
      };
    }
    const score = (z) => stock(z).eta;

function layout(){
 const z=current(),n=feedPattern(z).tools.length
 return {P:feedPattern(z).step,B:z.B,n,rows:n,eta:score(z),count:stock(z).pieces,mode:z.mode}
}
    function geom() {
      let z = current();
      return feedPattern(z).tools
        .map((p) => {
          let q = partAt(p.a, p.x, p.y);
          return { p: q.p, h: q.h };
        });
    };
