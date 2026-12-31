import { createHash, randomUUID } from "node:crypto";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import type { DatabaseSync } from "node:sqlite";
import { readDraft, saveDraft } from "./drafts.mts";

interface Snapshot {
  name: string;
  versions: string[];
  drafts: {
    session: string;
    base: number;
    sequence: number;
    archive: string;
  }[];
  conflicts: { base: number; archive: string }[];
}
const limit = 128 * 1024 * 1024;
const header = "TECHNOLOG-PROJECTS/1";

/** Kontroluje formát verze 1 ještě před změnami cílové databáze. */
function validate(items: Snapshot[]): void {
  const names = new Set<string>();
  const text = (s: string) =>
    typeof s === "string" && s.trim().length > 0 && !s.includes("\0");
  const valid = (s: string) =>
    typeof s === "string" &&
    s.length > 0 &&
    Buffer.from(s, "base64").toString("base64") === s;
  if (!Array.isArray(items) || !items.length) throw Error("EMPTY_BACKUP");
  for (const item of items) {
    if (
      !text(item.name) ||
      names.has(item.name) ||
      !Array.isArray(item.versions) ||
      !item.versions.length ||
      !item.versions.every(valid) ||
      !Array.isArray(item.drafts) ||
      !Array.isArray(item.conflicts)
    )
      throw Error("INVALID_PROJECT");
    names.add(item.name);
    const sessions = new Set<string>();
    for (const row of [...item.drafts, ...item.conflicts]) {
      if (
        !Number.isSafeInteger(row.base) ||
        row.base < 1 ||
        row.base > item.versions.length ||
        !valid(row.archive)
      )
        throw Error("INVALID_SNAPSHOT");
    }
    for (const row of item.drafts) {
      if (
        !text(row.session) ||
        sessions.has(row.session) ||
        !Number.isSafeInteger(row.sequence) ||
        row.sequence < 1
      )
        throw Error("INVALID_SESSION");
      sessions.add(row.session);
    }
  }
}

/** Přenáší archivy jako bajty bez spouštění SQL z externího souboru. */
function collect(db: DatabaseSync, names: string[]): Snapshot[] {
  const encode = (value: unknown) => {
    if (!(value instanceof Uint8Array)) throw Error("MISSING_ARCHIVE");
    return Buffer.from(value).toString("base64");
  };
  return names.map((name) => {
    const versions = [
      encode(
        db.prepare("SELECT archive FROM projects WHERE name=?").get(name)
          ?.archive,
      ),
    ];
    for (const row of db
      .prepare(
        "SELECT revision,archive FROM revisions WHERE project=? ORDER BY revision",
      )
      .all(name)) {
      if (row.revision !== versions.length + 1)
        throw Error("INCOMPLETE_HISTORY");
      versions.push(encode(row.archive));
    }
    const drafts = db
      .prepare("SELECT session FROM drafts WHERE project=? ORDER BY session")
      .all(name)
      .map((row) => {
        const draft = readDraft(db, name, String(row.session));
        if (!draft) throw Error("MISSING_DRAFT");
        return {
          session: draft.session,
          base: draft.base,
          sequence: draft.sequence,
          archive: encode(draft.archive),
        };
      });
    const conflicts = db
      .prepare(
        "SELECT base,archive FROM conflicts WHERE project=? ORDER BY rowid",
      )
      .all(name)
      .map((row) => ({ base: Number(row.base), archive: encode(row.archive) }));
    return { name, versions, drafts, conflicts };
  });
}

/** Vytvoří úplnou nebo vybranou zálohu projektů a odmítne přepsat starší soubor. */
export function exportProjects(
  db: DatabaseSync,
  path: string,
  selection?: string[],
): void {
  db.exec("BEGIN");
  let items: Snapshot[];
  try {
    if (db.prepare("PRAGMA user_version").get()?.user_version !== 4)
      throw Error("UNKNOWN_SCHEMA");
    const names =
      selection ??
      db
        .prepare("SELECT name FROM projects ORDER BY name")
        .all()
        .map((row) => String(row.name));
    items = collect(db, names);
    validate(items);
    db.exec("COMMIT");
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
  writeBackup(path, items);
}

/** Ověří také čitelnost skutečně zapsaných dat. */
function writeBackup(path: string, items: Snapshot[]) {
  validate(items);
  const body = JSON.stringify(items);
  const hash = createHash("sha256").update(body).digest("hex");
  const file = [header, hash, body].join("\n");
  if (Buffer.byteLength(file) > limit) throw Error("BACKUP_TOO_LARGE");
  writeFileSync(path, file, { flag: "wx", mode: 0o600, flush: true });
  if (openBackup(path).hash !== hash) throw Error("BACKUP_WRITE_ERROR");
}

/** Ověří podporovanou verzi, velikost, otisk a návaznost snímků. */
function openBackup(path: string) {
  if (statSync(path).size > limit) throw Error("BACKUP_TOO_LARGE");
  const [format, hash, body, ...extra] = readFileSync(path, "utf8").split("\n");
  if (
    format !== header ||
    !hash ||
    !body ||
    extra.length ||
    createHash("sha256").update(body).digest("hex") !== hash
  )
    throw Error("INVALID_BACKUP");
  const items: Snapshot[] = JSON.parse(body);
  validate(items);
  return { items, hash };
}

/** Vrátí náhled obsahu a kolizí bez zápisu do databáze. */
export function previewProjects(db: DatabaseSync, path: string) {
  const { items, hash } = openBackup(path);
  const exists = db.prepare("SELECT 1 FROM projects WHERE name=?");
  return {
    hash,
    projects: items.map((item) => ({
      name: item.name,
      versions: item.versions.length,
      drafts: item.drafts.length,
      conflicts: item.conflicts.length,
      exists: !!exists.get(item.name),
    })),
  };
}

export interface RestoreChoice {
  source: string;
  target: string;
  replace?: boolean;
}

/** Přenese vybrané projekty v jedné transakci. Před náhradou vyžaduje ověřenou zálohu přepisovaných projektů. */
export function restoreProjects(
  db: DatabaseSync,
  path: string,
  expectedHash: string,
  choices: RestoreChoice[],
  safetyPath?: string,
): void {
  const { items, hash } = openBackup(path);
  if (hash !== expectedHash || !choices.length) throw Error("PREVIEW_REQUIRED");
  const targets = choices.map((c) => c.target.trim());
  if (
    targets.some((t) => !t || t.includes("\0")) ||
    new Set(targets).size !== targets.length
  )
    throw Error("INVALID_TARGET");
  db.exec("BEGIN IMMEDIATE");
  try {
    if (db.prepare("PRAGMA user_version").get()?.user_version !== 4)
      throw Error("UNKNOWN_SCHEMA");
    const existing = targets.filter((name) =>
      db.prepare("SELECT 1 FROM projects WHERE name=?").get(name),
    );
    if (existing.length) {
      if (
        !safetyPath ||
        choices.some((c) => existing.includes(c.target.trim()) && !c.replace)
      )
        throw Error("PROJECT_EXISTS");
      writeBackup(safetyPath, collect(db, existing));
      for (const name of existing) {
        for (const table of ["conflicts", "drafts", "revisions"])
          db.prepare("DELETE FROM " + table + " WHERE project=?").run(name);
        db.prepare("DELETE FROM projects WHERE name=?").run(name);
      }
    }
    for (const choice of choices) {
      const item = items.find((i) => i.name === choice.source);
      if (!item) throw Error("UNKNOWN_PROJECT");
      const name = choice.target.trim();
      for (const [index, bytes] of item.versions.entries()) {
        const data = Buffer.from(bytes, "base64");
        if (index === 0)
          db.prepare("INSERT INTO projects(name,archive) VALUES(?,?)").run(
            name,
            data,
          );
        else
          db.prepare(
            "INSERT INTO revisions(project,revision,archive) VALUES(?,?,?)",
          ).run(name, index + 1, data);
      }
      for (const row of item.drafts) {
        if (
          !saveDraft(db, {
            ...row,
            project: name,
            archive: Buffer.from(row.archive, "base64"),
          })
        )
          throw Error("DRAFT_CONFLICT");
      }
      for (const row of item.conflicts)
        db.prepare(
          "INSERT INTO conflicts(id,project,base,archive) VALUES(?,?,?,?)",
        ).run(randomUUID(), name, row.base, Buffer.from(row.archive, "base64"));
    }
    if (db.prepare("PRAGMA foreign_key_check").get())
      throw Error("BROKEN_REFERENCE");
    db.exec("COMMIT");
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}
