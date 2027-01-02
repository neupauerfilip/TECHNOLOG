import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { createProjectStore } from "./projects.mts";
import {
  pendingConflicts,
  saveConflictAs,
  saveRevisionOrConflict,
} from "./conflicts.mts";
import { readDraft, saveDraft, type Draft } from "./drafts.mts";
import {
  exportProjects,
  previewProjects,
  restoreProjects,
  type RestoreChoice,
} from "./backup.mts";

import {
  findReferences,
  readReference,
  hasLibrary,
  saveReference,
} from "./library.mts";
import {
  personalCitation,
  searchTerms,
  type ReferenceResult,
  reviseCitation,
  type Citation,
  type Area,
} from "../core/library.mts";

import {
  encodeMaterialSnapshot,
  type MaterialSelection,
} from "../core/material-snapshot.mts";
import { validateMaterialInput, type MaterialCard } from "../core/material.mts";
import {
  readMaterial,
  saveMaterial,
  hasMaterialStore,
  materialIndex,
  materialHistory,
  materialDetail,
} from "./material.mts";
export type Source =
  | { project: string; kind: "version"; number: number }
  | { project: string; kind: "draft"; session: string };
export type Command =
  | { kind: "materialStatus" }
  | { kind: "materialSnapshot"; selection: MaterialSelection }
  | { kind: "addMaterial"; card: MaterialCard }
  | { kind: "editMaterial"; card: MaterialCard; id: string; revision: number }
  | { kind: "materialIndex" }
  | { kind: "materialHistory"; id: string }
  | { kind: "materialDetail"; id: string; revision: number }
  | { kind: "editCitation"; id: string; revision: number; input: Citation }
  | { kind: "addCitation"; input: Citation }
  | { kind: "libraryStatus" }
  | { kind: "referenceIndex" }
  | { kind: "references"; query?: string; area?: Area }
  | { kind: "reference"; id: string; revision: number }
  | { kind: "list" }
  | { kind: "open"; source: Source }
  | { kind: "save"; project: string; base: number; archive: Uint8Array }
  | { kind: "draft"; value: Draft }
  | { kind: "copy"; id: string; name: string }
  | { kind: "export"; path: string; selection?: string[] }
  | { kind: "preview"; path: string }
  | {
      kind: "restore";
      path: string;
      hash: string;
      choices: RestoreChoice[];
      safetyPath?: string;
    };

/** Načte metadata pro nabídku, bez přenosu archivů jednotlivých projektů. */
function list(db: DatabaseSync) {
  return db
    .prepare("SELECT name FROM projects ORDER BY name")
    .all()
    .map((row) => {
      const project = String(row.name);
      const versions = db
        .prepare(
          "SELECT revision FROM revisions WHERE project=? ORDER BY revision DESC",
        )
        .all(project)
        .map((r) => Number(r.revision));
      const drafts = db
        .prepare(
          "SELECT session,base FROM drafts WHERE project=? ORDER BY rowid DESC",
        )
        .all(project)
        .map((r) => ({ session: String(r.session), base: Number(r.base) }));
      return {
        project,
        versions: [...versions, 1],
        drafts,
        conflicts: pendingConflicts(db, project),
      };
    });
}
export type ProjectList = ReturnType<typeof list>;

/** Zpracuje požadavek hlavního procesu. Databáze patří jedinému profilu a nepřijímá cesty z webu. */
export function executeProject(path: string, c: Command) {
  if (
    c.kind === "materialSnapshot" ||
    c.kind === "materialStatus" ||
    c.kind === "materialIndex" ||
    c.kind === "materialHistory" ||
    c.kind === "materialDetail" ||
    c.kind === "libraryStatus" ||
    c.kind === "referenceIndex" ||
    c.kind === "references" ||
    c.kind === "reference"
  ) {
    const reader = new DatabaseSync(path, { readOnly: true, timeout: 5000 });
    try {
      reader.exec("PRAGMA trusted_schema=OFF; BEGIN");
      if (c.kind === "materialSnapshot") {
        const { id, revision } = c.selection;
        if (!hasLibrary(reader)) throw Error("LIBRARY_REQUIRED");
        const card = readMaterial(reader, id, revision);
        if (!card) throw Error("MATERIAL_MISSING");
        return encodeMaterialSnapshot(
          c.selection,
          card,
          (key, version) => readReference(reader, key, version)?.data,
        );
      }
      if (c.kind === "materialStatus")
        return hasLibrary(reader) && hasMaterialStore(reader);
      if (c.kind === "materialHistory") return materialHistory(reader, c.id);
      if (c.kind === "materialIndex") return materialIndex(reader);
      if (c.kind === "materialDetail")
        return materialDetail(reader, c.id, c.revision);
      if (c.kind === "libraryStatus") return hasLibrary(reader);
      if (c.kind === "reference") {
        if (!Number.isSafeInteger(c.revision) || c.revision < 1)
          throw Error("INVALID_REVISION");
        return readReference(reader, c.id, c.revision);
      }
      if (c.kind === "referenceIndex")
        return findReferences(reader).map<ReferenceResult>(
          ({ id, revision, data }) => ({
            id,
            revision,
            code: data.code,
            title: data.title,
            areas: data.areas,
            edition: data.edition,
            year: data.year,
            publisher: data.publisher,
            terms: searchTerms(data),
          }),
        );
      return findReferences(reader, c.query, c.area).map(
        ({ id, revision, data }) => ({
          id,
          revision,
          code: data.code,
          title: data.title,
          areas: data.areas,
        }),
      );
    } finally {
      reader.close();
    }
  }
  const db = new DatabaseSync(path, {
    enableForeignKeyConstraints: true,
    timeout: 5000,
  });
  try {
    const version = db.prepare("PRAGMA user_version").get()?.user_version;
    if (c.kind === "addMaterial" || c.kind === "editMaterial") {
      db.exec("PRAGMA trusted_schema=OFF");
      if (!hasLibrary(db) || !hasMaterialStore(db))
        throw Error("MATERIAL_STORE_REQUIRED");
      validateMaterialInput(c.card);
      if (
        c.kind === "editMaterial" &&
        (!Number.isSafeInteger(c.revision) || c.revision < 1)
      )
        throw Error("MATERIAL_KEY");
      const id = c.kind === "editMaterial" ? c.id : "personal:" + randomUUID();
      return {
        id,
        revision: saveMaterial(
          db,
          id,
          c.kind === "editMaterial" ? c.revision : 0,
          c.card,
        ),
      };
    }
    if (c.kind === "addCitation" || c.kind === "editCitation") {
      db.exec("PRAGMA trusted_schema=OFF; BEGIN IMMEDIATE");
      try {
        if (!hasLibrary(db)) throw Error("LIBRARY_REQUIRED");
        if (c.kind === "editCitation") {
          if (
            !/^personal:[a-zA-Z0-9_-]+$/.test(c.id) ||
            !Number.isSafeInteger(c.revision) ||
            c.revision < 1
          )
            throw Error("INVALID_REFERENCE_KEY");
          const latest = db
            .prepare(
              "SELECT max(revision) AS revision FROM library_sources WHERE id=?",
            )
            .get(c.id);
          if (latest?.revision !== c.revision)
            throw Error("REFERENCE_CONFLICT");
          const current = readReference(db, c.id, c.revision);
          if (!current) throw Error("REFERENCE_MISSING");
          const edited = reviseCitation(current.data, c.input);
          const revision =
            edited === current.data
              ? c.revision
              : saveReference(db, c.id, c.revision, edited);
          db.exec("COMMIT");
          return { id: c.id, revision };
        }
        const data = personalCitation(c.input);
        const id = "personal:" + randomUUID();
        const revision = saveReference(db, id, 0, data);
        db.exec("COMMIT");
        return { id, revision };
      } catch (error) {
        if (db.isTransaction) db.exec("ROLLBACK");
        throw error;
      }
    }
    if (version === 0) createProjectStore(db);
    else if (version !== 4) throw Error("UNKNOWN_SCHEMA");
    switch (c.kind) {
      case "list":
        return list(db);
      case "save": {
        if (!c.project.trim() || !c.archive.length)
          throw Error("INVALID_PROJECT");
        if (c.base === 0) {
          db.prepare("INSERT INTO projects VALUES(?,?)").run(
            c.project,
            c.archive,
          );
          return { kind: "revision" as const, revision: 1 };
        }
        return saveRevisionOrConflict(db, c.project, c.base, c.archive);
      }
      case "draft":
        return saveDraft(db, c.value);
      case "copy":
        return saveConflictAs(db, c.id, c.name);
      case "open": {
        const s = c.source;
        if (s.kind === "draft") {
          const d = readDraft(db, s.project, s.session);
          if (!d) throw Error("MISSING_DRAFT");
          return d;
        }
        const row =
          s.number === 1
            ? db
                .prepare("SELECT archive FROM projects WHERE name=?")
                .get(s.project)
            : db
                .prepare(
                  "SELECT archive FROM revisions WHERE project=? AND revision=?",
                )
                .get(s.project, s.number);
        if (!(row?.archive instanceof Uint8Array))
          throw Error("MISSING_REVISION");
        return { archive: row.archive, base: s.number };
      }
      case "export":
        return exportProjects(db, c.path, c.selection);
      case "preview":
        return previewProjects(db, c.path);
      case "restore":
        return restoreProjects(db, c.path, c.hash, c.choices, c.safetyPath);
    }
  } finally {
    db.close();
  }
}
