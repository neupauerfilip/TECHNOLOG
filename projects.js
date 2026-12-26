    async function addDocs(files) {
      for (let file of files) {
        let data = await new Promise((ok, no) => {
          let r = new FileReader();
          r.onload = () => ok(r.result);
          r.onerror = no;
          r.readAsDataURL(file);
        });
        opts.library.push({ name: file.name, data });
      }
      render();
    }
    function downloadDoc(i) {
      let a = document.createElement("a");
      a.href = opts.library[i].data;
      a.download = opts.library[i].name;
      a.click();
    }
    function save() {
      let a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob(
          [
            JSON.stringify({
              version: 30,
              angleStep,
              moveStep,
              variants,
              cursor,
              sel,
              fullNest,
              c,
              G,
              actions,
              stops,
              selectedSections,
              detail,
              manual,
              stockMode,
              opts,
            }),
          ],
          { type: "application/json" },
        ),
      );
      a.download = "projekt.tech";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    async function load(file) {
      try {
        let o = JSON.parse(await file.text());
        if (![27, 30].includes(o.version)) {
          if (![10, 26].includes(o.version))
            throw Error("Neznámá verze projektu");
          chosenPart = 0;
          clearHistory();
          opts = structuredClone(defaultOptions);
          angleStep = 5;
          moveStep = 1;
          fullNest = false;
          c=o.c;G=o.G;actions=o.actions||[];stops=o.stops||[];detail=o.detail||'full';selectedSections=o.selectedSections||sections.slice();manual=o.manual||plan(c.mode,c.a);stockMode=o.stockMode||'sheet';cursor=0;sel=stops[0]?.id||0;
          suggestPlans();
          render();
          return;
        }
        checkProject(o);
        c = o.c;
        G = o.G;
        actions = o.actions;
        stops = o.stops;
        selectedSections = o.selectedSections;
        detail = o.detail;
        manual = o.manual;
        stockMode = o.stockMode;
        opts = o.opts;
        angleStep = o.angleStep || 5;
        moveStep = o.moveStep || 1;
        fullNest = !!o.fullNest;
        sel = stops.find((d) => d.id === o.sel)?.id || stops[0]?.id || 0;
        placing = "";
        clearHistory();
        suggestPlans();
        cursor = Math.min(actions.length, o.cursor || 0);
        chosenPart = 0;
        render();
      } catch (e) {
        alert("Projekt nelze načíst: " + e.message);
      }
    };
