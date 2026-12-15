"use client";

import { useEffect } from "react";

const ROTATION_SETTLE_MS = 500;

export function TabletViewportRecovery() {
  useEffect(() => {
    const { userAgent, platform, maxTouchPoints } = navigator;
    const isIPad = /iPad/.test(userAgent) || (platform === "MacIntel" && maxTouchPoints > 1);
    if (!isIPad || !/CriOS\//.test(userAgent)) return;

    const orientation = window.screen.orientation;
    let resizeTimeout = 0;
    let restoreFrame = 0;
    let restoreViewport: (() => void) | undefined;

    const checkViewport = () => {
      const visible = window.visualViewport;
      if (!visible || Math.abs(visible.scale - 1) > 0.02) return;
      if (document.activeElement?.closest("input, textarea, select, [contenteditable]")) return;

      const width = document.documentElement.clientWidth;
      const { width: screenWidth, height: screenHeight } = window.screen;
      const landscape = orientation?.type?.startsWith("landscape") ||
        Math.abs(window.orientation) === 90 || screenWidth > screenHeight;
      const stillAtPortraitWidth = landscape && Math.abs(width - Math.min(screenWidth, screenHeight)) <= 2;
      if (!stillAtPortraitWidth && Math.max(window.innerWidth, visible.width) - width <= 8) return;

      const viewport = document.querySelector('meta[name="viewport"]');
      const original = viewport?.getAttribute("content");
      if (!viewport || !original || /viewport-fit/i.test(original)) return;

      // Ask WKWebView to refresh its viewport configuration after rotation.
      // Keep device-width and the user's zoom settings throughout.
      const refresh = `${original}, viewport-fit=cover`;
      restoreViewport = () => {
        if (viewport.getAttribute("content") === refresh) viewport.setAttribute("content", original);
        restoreViewport = undefined;
      };
      viewport.setAttribute("content", refresh);
      restoreFrame = requestAnimationFrame(() => {
        restoreFrame = requestAnimationFrame(() => restoreViewport?.());
      });
    };

    // WKWebView can report the previous width in the rotation event and update it later.
    const schedule = () => {
      window.clearTimeout(resizeTimeout);
      resizeTimeout = window.setTimeout(checkViewport, ROTATION_SETTLE_MS);
    };

    schedule();
    window.addEventListener("orientationchange", schedule);
    window.addEventListener("pageshow", schedule);
    orientation?.addEventListener("change", schedule);
    return () => {
      window.clearTimeout(resizeTimeout);
      cancelAnimationFrame(restoreFrame);
      restoreViewport?.();
      window.removeEventListener("orientationchange", schedule);
      window.removeEventListener("pageshow", schedule);
      orientation?.removeEventListener("change", schedule);
    };
  }, []);

  return null;
}
