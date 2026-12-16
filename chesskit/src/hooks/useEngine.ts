import { ENGINE_PATHS, LocalEngine } from "@/constants";
import { isWasmSupported } from "@/lib/engine/shared";
import { UciEngine } from "@/lib/engine/uciEngine";
import { useEffect, useState } from "react";

export const useEngine = (engineName: LocalEngine) => {
  const [engine, setEngine] = useState<UciEngine | null>(null);

  useEffect(() => {
    let isMounted = true;
    let openedEngine: UciEngine | undefined;
    setEngine(null);

    if (!isWasmSupported()) {
      return;
    }

    UciEngine.create(engineName, ENGINE_PATHS[engineName]).then((newEngine) => {
      if (!isMounted) {
        newEngine.shutdown();
        return;
      }

      openedEngine = newEngine;
      setEngine(newEngine);
    });

    return () => {
      isMounted = false;
      openedEngine?.shutdown();
    };
  }, [engineName]);

  return engine?.name === engineName ? engine : null;
};
