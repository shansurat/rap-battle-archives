"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface UseImageZoomPanOptions {
  imageUrl: string | null;
  enabled: boolean;
  minZoom?: number;
  maxZoom?: number;
}

export function useImageZoomPan({
  imageUrl,
  enabled,
  minZoom = 0.5,
  maxZoom = 5,
}: UseImageZoomPanOptions) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState<boolean>(false);

  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const panRef = useRef(pan);
  panRef.current = pan;

  const clampZoom = useCallback(
    (z: number) => Math.min(maxZoom, Math.max(minZoom, +z.toFixed(3))),
    [minZoom, maxZoom]
  );

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  // Automatically reset zoom & pan whenever a new image is loaded or cleared
  useEffect(() => {
    resetView();
  }, [imageUrl, resetView]);

  const zoomAtPoint = useCallback(
    (nextZoomRaw: number, clientX?: number, clientY?: number) => {
      const prevZoom = zoomRef.current;
      const nextZoom = clampZoom(nextZoomRaw);
      if (nextZoom === prevZoom) return;

      const el = viewportRef.current;
      if (el && typeof clientX === "number" && typeof clientY === "number") {
        const rect = el.getBoundingClientRect();
        const ox = clientX - (rect.left + rect.width / 2);
        const oy = clientY - (rect.top + rect.height / 2);
        const ratio = nextZoom / prevZoom;
        const prevPan = panRef.current;
        setPan({
          x: ox - (ox - prevPan.x) * ratio,
          y: oy - (oy - prevPan.y) * ratio,
        });
      }

      setZoom(nextZoom);
    },
    [clampZoom]
  );

  // Non-passive native wheel listener so scroll/pinch reliably zooms toward cursor without scrolling the sheet
  useEffect(() => {
    const el = viewportRef.current;
    if (!el || !enabled) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const prevZoom = zoomRef.current;
      // Trackpad pinch sets ctrlKey; regular wheel uses discrete deltaY steps
      const factor = e.ctrlKey
        ? Math.exp(-e.deltaY * 0.01)
        : e.deltaY < 0
          ? 1.15
          : 1 / 1.15;

      zoomAtPoint(prevZoom * factor, e.clientX, e.clientY);
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [enabled, zoomAtPoint]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!enabled) return;
      if (e.button !== 0 && e.pointerType === "mouse") return;
      e.preventDefault();
      e.stopPropagation();

      const startX = e.clientX;
      const startY = e.clientY;
      const initialPanX = panRef.current.x;
      const initialPanY = panRef.current.y;

      setIsPanning(true);

      const onPointerMove = (moveEvent: PointerEvent) => {
        setPan({
          x: initialPanX + (moveEvent.clientX - startX),
          y: initialPanY + (moveEvent.clientY - startY),
        });
      };

      const onPointerUp = () => {
        setIsPanning(false);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", onPointerUp);
      };

      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
      window.addEventListener("pointercancel", onPointerUp);
    },
    [enabled]
  );

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!enabled) return;
      e.stopPropagation();
      if (zoomRef.current <= 1.25) {
        zoomAtPoint(2.5, e.clientX, e.clientY);
      } else {
        resetView();
      }
    },
    [enabled, zoomAtPoint, resetView]
  );

  const zoomIn = useCallback(() => {
    setZoom((z) => clampZoom(z + 0.25));
  }, [clampZoom]);

  const zoomOut = useCallback(() => {
    setZoom((z) => clampZoom(z - 0.25));
  }, [clampZoom]);

  return {
    viewportRef,
    zoom,
    pan,
    isPanning,
    minZoom,
    maxZoom,
    zoomIn,
    zoomOut,
    resetView,
    handlePointerDown,
    handleDoubleClick,
  };
}
