import { connectProjects } from "../src/desktop/project-client.mts";
import { watchChanges } from "../src/app/autosave.mts";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { app } from "electron";
import { openEditor } from "../src/desktop/window.mts";
import { runWorker } from "./sqlite-electron.mts";

app.disableHardwareAcceleration();
/** Otevře skutečný editor v testovacím profilu a při druhém startu načte oba obnovené projekty. */
async function verify(): Promise<void> {
  const profile = process.env.TECHNOLOG_RESTART_PROFILE;
  const mode = process.env.TECHNOLOG_RESTART_MODE;
  assert.ok(
    profile && (mode === "write" || mode === "recover" || mode === "read"),
  );
  app.setPath("userData", profile);
  assert.equal(resolve(app.getPath("userData")), resolve(profile));
  const win = await openEditor(false);
  assert.equal(
    await win.webContents.executeJavaScript(
      'typeof load==="function" && typeof process==="undefined" && typeof require==="undefined"',
    ),
    true,
  );
  await runWorker(profile, mode === "read" ? "history" : mode);
  if (mode === "write") {
    for (const label of ["B", "C", "X"] as const) {
      const input = readFileSync(
        join(profile, label === "B" ? "v32-45.tech" : "revision-B.tech"),
      ).toString("base64");
      const result: unknown = await win.webContents
        .executeJavaScript(`(async()=>{
      window.alert=message=>{throw Error(message)};
      window.confirm=()=>true;
      if(guided) document.getElementById("mode").click();
      await load(new File([Uint8Array.from(atob("${input}"),c=>c.charCodeAt(0))],"v32-45.tech"));
      if((projectData().opts.revision||"")!=="${label === "B" ? "" : "B"}") throw Error("WRONG_BASE");
      go(0);
      for(const [key,value] of [["revision","${label}"],["note","Zkouška revize ${label}"]]){
        const field=document.querySelector('input[onchange="opts.'+key+'=this.value"]');
        field.closest("details").open=true;
        field.value=value;
        field.dispatchEvent(new Event("change",{bubbles:true}));
      }
      return btoa(String.fromCharCode(...archive()));
    })()`);
      assert.ok(typeof result === "string");
      writeFileSync(
        join(profile, "revision-" + label + ".tech"),
        Buffer.from(result, "base64"),
        { flag: "wx" },
      );
      await runWorker(
        profile,
        label === "B" ? "appendB" : label === "C" ? "appendC" : "conflict",
      );
    }
  }
  if (mode === "write") {
    const input = readFileSync(join(profile, "revision-C.tech")).toString(
      "base64",
    );
    const snapshot: unknown = await win.webContents
      .executeJavaScript(`(async()=>{
      await load(new File([Uint8Array.from(atob("${input}"),c=>c.charCodeAt(0))],"v32-45.tech"));
      go(0);
      const note=document.querySelector('input[onchange="opts.note=this.value"]');
      note.closest("details").open=true;
      return new Promise((resolve,reject)=>{
        const stop=(${watchChanges.toString()})(document,()=>{
          stop();
          try{resolve(btoa(String.fromCharCode(...archive())))}catch(error){reject(error)}
        });
        for(const value of ["Změna","Rozpracováno po C"]){
          note.value=value;
          note.dispatchEvent(new Event("change",{bubbles:true}));
        }
      });
    })()`);
    assert.ok(typeof snapshot === "string");
    writeFileSync(
      join(profile, "draft.tech"),
      Buffer.from(snapshot, "base64"),
      { flag: "wx" },
    );
    await runWorker(profile, "autosave");
  }
  if (mode === "read") {
    for (const [name, width, revision, note] of [
      ["draft.tech", 66, "C", "Rozpracováno po C"],
      ["revision-X.tech", 66, "X", "Zkouška revize X"],
      ["revision-C.tech", 66, "C", "Zkouška revize C"],
      ["revision-B.tech", 66, "B", "Zkouška revize B"],
      ["v32-45.tech", 66, "", ""],
      ["v32-46.tech", 129, "", ""],
    ] as const) {
      const encoded = readFileSync(join(profile, "restored-" + name)).toString(
        "base64",
      );
      const loaded: unknown = await win.webContents
        .executeJavaScript(`(async()=>{
        window.alert=message=>{throw Error(message)};
        window.confirm=()=>true;
        const file=new File([Uint8Array.from(atob("${encoded}"), c=>c.charCodeAt(0))],"${name}");
        await load(file);
        const p=projectData();
        return [p.manual.B,p.manual.P,p.c.t,p.stops.length,p.actions.length,p.opts.library.length,p.opts.revision||"",p.opts.note||""];
      })()`);
      assert.deepEqual(loaded, [width, 93, 3, 3, 87, 1, revision, note]);
      console.log("SQLITE EDITOR LOAD OK", name, width);
    }
  }
  if (mode === "recover" || mode === "read") {
    const client = connectProjects(profile);
    try {
      if (mode === "recover") {
        await client.request({ kind: "setupLibrary" });
        const input = {
          code: "RESTART",
          title: "Zkouška knihovny",
          area: "14" as const,
          edition: "",
          publisher: "",
          year: "",
          url: "",
        };
        const created = await client.request<{ id: string; revision: number }>({
          kind: "addCitation",
          input,
        });
        await client.request({
          kind: "editCitation",
          ...created,
          input: { ...input, title: "Nové znění" },
        });
      } else {
        const rows = await client.request<
          { id: string; title: string; revision: number }[]
        >({ kind: "references", query: "RESTART" });
        assert.equal(rows.length, 1);
        assert.equal(rows[0]?.title, "Nové znění");
        assert.equal(rows[0]?.revision, 2);
        for (const [revision, title] of [
          [1, "Zkouška knihovny"],
          [2, "Nové znění"],
        ] as const) {
          const record: { data: { title: string } } = await client.request({
            kind: "reference",
            id: rows[0]!.id,
            revision,
          });
          assert.equal(record.data.title, title);
        }
        console.log("CITATION REVISION RESTART OK");
        assert.match(rows[0]!.id, /^personal:/);
        console.log("PERSONAL CITATION RESTART OK");
      }
    } finally {
      client.close();
    }
  }
  writeFileSync(join(profile, mode + ".ok"), String(process.pid), {
    flag: "wx",
  });
  app.quit();
}
void verify().catch((error: unknown) => {
  console.error(error);
  app.exit(1);
});
