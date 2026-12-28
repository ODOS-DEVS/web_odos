"use client";

import { useEffect, useState, type ComponentType } from "react";
import { MapPinOff } from "lucide-react";
import type { LiveMapProps } from "./live-map-canvas";

function webglWorks(): boolean {
  try {
    const context = document.createElement("canvas").getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(context);
  } catch {
    return false;
  }
}

/**
 * The live map, fetched only when a rider is there to be shown: nothing else on the site loads the
 * map library. When the browser can't draw it, or the map doesn't arrive, a line says so and the
 * status beside it carries on.
 */
export function LiveMap({
  failed,
  onRetry,
  ...props
}: LiveMapProps & { failed: boolean; onRetry: () => void }) {
  const [Canvas, setCanvas] = useState<ComponentType<LiveMapProps> | null>(null);
  const { onFail } = props;

  useEffect(() => {
    if (failed) return;
    let current = true;
    const load = webglWorks() ? import("./live-map-canvas") : Promise.reject(new Error("WebGL is not available"));
    load.then(
      (module) => current && setCanvas(() => module.LiveMapCanvas),
      () => current && onFail(),
    );
    return () => {
      current = false;
    };
  }, [failed, onFail]);

  if (failed) {
    return (
      <div className="flex items-center gap-3 bg-surface-muted px-4 py-3 text-sm sm:px-5">
        <MapPinOff className="size-4 shrink-0 text-muted" aria-hidden />
        <p className="min-w-0 flex-1">The map couldn&apos;t load. The details below stay up to date.</p>
        <button
          type="button"
          className="press -my-2 inline-flex min-h-11 shrink-0 items-center rounded-md px-1 font-semibold text-accent"
          onClick={onRetry}
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="size-full bg-surface-muted">
      {Canvas ? <Canvas {...props} /> : <div className="size-full animate-pulse" />}
    </div>
  );
}
