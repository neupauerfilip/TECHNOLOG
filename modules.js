// Optional, read-only module entry. No module shares references with the editor.
const technologModules = (() => {
  if (new URLSearchParams(location.search).get("moduly") !== "1") return null;

  function freezeTree(value, seen = new WeakSet()) {
    if (!value || typeof value !== "object" || seen.has(value)) return value;
    seen.add(value);
    for (const child of Object.values(value)) freezeTree(child, seen);
    return Object.freeze(value);
  }

  const readers = new Map([
    ["cutting", snapshot => {
      if (snapshot.module !== "cutting" || snapshot.version !== 32)
        throw new Error("Nepodporovaný projekt stříhání.");
      return {id: "cutting", name: "Stříhání", project: snapshot};
    }],
  ]);

  return Object.freeze({
    ids: Object.freeze([...readers.keys()]),
    read(id) {
      const reader = readers.get(id);
      if (!reader) throw new Error("Neznámý technologický modul.");
      return freezeTree(reader(structuredClone(projectData())));
    },
  });
})();
