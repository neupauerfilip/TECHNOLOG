import {
  measurementReport,
  renderMeasurement,
} from "../exports/measurement.mjs";
import { cs, en } from "../i18n/desktop.mjs";
import type { Measures } from "../geometry/protocol.mts";
declare const opts: {
  library: { name: string; original?: boolean; data: string }[];
};
declare const G: { name?: string };
type Reader = (bytes: Uint8Array) => Promise<unknown>;
declare let engine: Promise<{ ReadStepFile: Reader; ReadIgesFile: Reader }>;
declare const geometryBridge: {
  mesh: (bytes: Uint8Array, iges: boolean) => Promise<unknown>;
  measure: (bytes: Uint8Array) => Promise<Measures | null>;
  cancel: () => void;
};
engine ??= Promise.resolve({
  /** Předá STEP lokálnímu importéru. */
  ReadStepFile: (bytes) => geometryBridge.mesh(bytes, false),
  /** Předá IGES lokálnímu importéru. */
  ReadIgesFile: (bytes) => geometryBridge.mesh(bytes, true),
});
const language = document.documentElement.lang;
const text = language === "en" ? en : cs;
let outputLanguage: "cs" | "en" = language === "en" ? "en" : "cs";
const status = document.getElementById("offlineState");
if (status) status.textContent = text.offline;
let running: HTMLButtonElement | null = null;

/**
 * Doplní do projektu kontrolu původního tělesa pouze při existenci jeho STEP přílohy.
 * @remarks Sleduje výměnu panelu původní aplikace bez přepisu G a výpočtů stříhání.
 */
function refresh(): void {
  if (running && !running.isConnected) {
    geometryBridge.cancel();
    running = null;
  }
  const host = document.getElementById("cadStatus");
  if (!host || document.getElementById("measureStep")) return;
  const source = opts.library.find(
    (d) => d.original && d.name === G.name && /\.st(e)?p$/i.test(d.name),
  );
  if (!source) return;
  const button = document.createElement("button");
  button.id = "measureStep";
  button.textContent = text.measure;
  const result = document.createElement("p");
  result.id = "solidMeasures";
  result.setAttribute("role", "status");
  const help = document.createElement("details");
  help.id = "stepHelp";
  const title = document.createElement("summary");
  title.textContent = "? " + text.help;
  const intro = document.createElement("p");
  intro.textContent = text.intro;
  const example = document.createElement("p");
  example.textContent = text.example;
  const method = document.createElement("details");
  const caption = document.createElement("summary");
  caption.textContent = text.details;
  const explanation = document.createElement("p");
  explanation.textContent = text.explanation + " · " + text.method;
  method.append(caption, explanation);
  help.append(title, intro, example, method);
  const preview = document.createElement("details");
  preview.hidden = true;
  const summary = document.createElement("summary");
  summary.textContent = text.preview;
  const label = document.createElement("label");
  label.textContent = text.outputLanguage + " ";
  const selector = document.createElement("select");
  selector.id = "stepReportLanguage";
  selector.add(new Option("Čeština", "cs"));
  selector.add(new Option("English", "en"));
  selector.value = outputLanguage;
  label.append(selector);
  const documentView = document.createElement("div");
  documentView.id = "stepReport";
  preview.append(summary, label, documentView);
  host.after(button, help, result, preview);
  button.onclick = async () => {
    if (running === button) {
      geometryBridge.cancel();
      return;
    }
    running = button;
    button.textContent = text.cancel;
    result.textContent = "";
    preview.hidden = true;
    documentView.replaceChildren();
    try {
      const encoded = source.data.slice(source.data.indexOf(",") + 1);
      if (encoded.length > Math.ceil((32 * 1024 * 1024) / 3) * 4) {
        result.textContent = text.limit;
        return;
      }
      const bytes = Uint8Array.from(atob(encoded), (ch) => ch.charCodeAt(0));
      const m = await geometryBridge.measure(bytes);
      if (
        !m ||
        !button.isConnected ||
        source.name !== G.name ||
        !opts.library.includes(source)
      )
        return;
      const report = measurementReport(source.name, m);
      result.textContent = renderMeasurement(
        report,
        language === "en" ? "en" : "cs",
      ).lines.join(" · ");
      const updatePreview = () => {
        outputLanguage = selector.value === "en" ? "en" : "cs";
        const data = renderMeasurement(report, outputLanguage);
        documentView.lang = outputLanguage;
        documentView.replaceChildren(
          ...[data.source, ...data.lines, data.scope, data.method].map(
            (value) => {
              const row = document.createElement("p");
              row.textContent = value;
              return row;
            },
          ),
        );
      };
      selector.onchange = updatePreview;
      updatePreview();
      preview.hidden = false;
    } catch {
      result.textContent = text.failure;
    } finally {
      if (running === button) running = null;
      button.textContent = text.measure;
    }
  };
}
const content = document.getElementById("content");
if (content)
  new MutationObserver(refresh).observe(content, {
    childList: true,
    subtree: true,
  });
refresh();
