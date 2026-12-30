import { measureStep } from "../geometry/step.mts";

// Komunikuje jen s rodičem, vrací pevný kód místo obsahu cizího souboru.
process.parentPort.once("message", async ({ data }: Electron.MessageEvent) => {
  try {
    const input: unknown = data;
    process.parentPort.postMessage(await measureStep(input));
  } catch {
    process.parentPort.postMessage({ error: "STEP_FAILED" });
  }
});
