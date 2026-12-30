/** Bez potvrzeného ukončení nelze předat profil jiné instalaci. */
export class UnconfirmedExit extends Error {}
/** Překročení časového limitu mimo proces aplikace. */
export class StartupTimeout extends Error {}

/**
 * Omezí čekání i v případě, že proces editoru neodpovídá.
 * @param action - Čekání na odpověď nebo ukončení.
 * @param ms - Maximální doba v milisekundách.
 * @returns Výsledek dokončené operace.
 * @throws StartupTimeout při vypršení limitu.
 */
export async function bounded<T>(action: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      action,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new StartupTimeout("Deadline exceeded")),
          ms,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Nejdřív požádá o zavření, potom případně ukončí jen vlastní testovací proces.
 * @param child - Řízení a nezávislé potvrzení ukončení z operačního systému.
 * @param grace - Limit řádného ukončení v ms.
 * @param limit - Limit potvrzení po vynuceném ukončení v ms.
 * @throws UnconfirmedExit pokud stav profilu zůstává nejistý.
 */
export async function stopBeforeRetry(
  child: {
    close: () => Promise<void>;
    exited: Promise<void>;
    force: () => void;
  },
  grace = 3000,
  limit = 10000,
): Promise<void> {
  try {
    void child.close().catch(() => {});
    await bounded(child.exited, grace);
    return;
  } catch {
    try {
      child.force();
    } catch {
      // I při souběhu s přirozeným koncem vyžadujeme potvrzení systému.
    }
    try {
      await bounded(child.exited, limit);
    } catch (cause) {
      throw new UnconfirmedExit("Profile may be in use", { cause });
    }
  }
}
