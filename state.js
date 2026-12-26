const $=id=>document.getElementById(id);let tab=0;
    let c = {
      t: 3,
      rm: 500,
      k: 1.4,
      m: 3,
      b: 3,
      trim: 3,
      cutter: 0,
      L: 2000,
      W: 1000,
      mode: "single",
      a: 0,
      material: "11 525",
      stops: [],
    };
    let G = {
      outer: [
        [0, 0],
        [90, 0],
        [90, 25],
        [60, 25],
        [60, 60],
        [15, 60],
        [0, 45],
      ],
      holes: [
        { x: 18, y: 18, r: 6 },
        { x: 44, y: 44, r: 5 },
      ],
    };
    const f = (x) => Number(x.toFixed(2)).toLocaleString("cs-CZ");
    const sections = [
      "Zadání a výstřižek",
      "Nástřihový plán",
      "Pracovní cyklus a dorazy",
      "Výpočty",
      "Konstrukční parametry a omezení",
    ];
    let selectedSections = sections.slice(),
      detail = "full",
      actions = [],
      stops = [],
      cursor = 0,
      playing = 0,
      placing = "",
      sel = 1;
    const esc = (s) =>
      String(s).replace(
        /[&<>"']/g,
        (x) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[x],
      );
    let manual = null,
      variants = [],
      chosenPart = 0,
      angleStep = 5,
      stockMode = "sheet";
    let fullNest = false;
    let opts = {
      student: "",
      guide: 1,
      kv: 0.05,
      stripWidth: 1000,
      role: "teacher",
      formula: "auto",
      library: [],
      reportItems: null,
    };
    let reportNames = [
      "Identifikace a materiál",
      "Výkres výstřižku",
      "Zvolený nástřih a parametry",
      "Porovnání variant",
      "Pracovní cyklus – všechny obrázky",
      "Tabulka dorazů",
      "Výpočty",
      "Rozměry kruhových střižníků",
      "Kontroly a omezení",
      "Použité podklady",
    ];
    opts.reportItems = [...reportNames];
    opts.strength = { E: 210000, L: 20, n: 2, allow: 800 };
    opts.tolerances = {};
    opts.constraints = [];
    reportNames.push("Pevnostní kontrola kruhových střižníků");
    opts.reportItems.push(reportNames.at(-1));
    const defaultOptions = structuredClone(opts);
