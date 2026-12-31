/** Po sérii změn vyžádá jediný snímek. Při přepnutí projektu musí volající sledování ukončit. */
export function watchChanges(
  target: EventTarget,
  request: () => void,
  delay = 750,
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const changed = () => {
    clearTimeout(timer);
    timer = setTimeout(request, delay);
  };
  const events = ["input", "change", "pointerup"];
  for (const event of events) target.addEventListener(event, changed);
  return () => {
    clearTimeout(timer);
    for (const event of events) target.removeEventListener(event, changed);
  };
}
