"use client";

import { useEffect, useRef } from "react";

import "./racine.css";
import { makeScene } from "./scene";
import type { View } from "./service";

/** Vignette fixe du début d'un défi. */
export function RootThumb({ view }: { view: View }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const scene = makeScene(ref.current!, { still: true });
    scene.set(view, view.decor);
    return () => scene.stop();
  }, [view]);
  return <canvas ref={ref} aria-hidden className="racine-vignette" />;
}
