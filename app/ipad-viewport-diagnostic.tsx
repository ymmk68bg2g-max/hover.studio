"use client";

import { useEffect, useState } from "react";

function readViewport() {
  const viewport = window.visualViewport;
  const root = document.documentElement;
  const size = (width: number, height: number) => Math.round(width) + " × " + Math.round(height);
  const width = (selector: string) => {
    const element = document.querySelector(selector);
    return element ? String(Math.round(element.getBoundingClientRect().width)) : "—";
  };
  const chrome = navigator.userAgent.match(/CriOS\/([\d.]+)/)?.[1];
  return [
    ["Екран", size(screen.width, screen.height)],
    ["Вікно", size(window.innerWidth, window.innerHeight)],
    ["Видима область", viewport ? size(viewport.width, viewport.height) : "—"],
    ["Ширина сторінки", String(root.clientWidth)],
    ["Шапка / Про студію", width(".site-header") + " / " + width("#about")],
    ["Ширина прокрутки", String(root.scrollWidth)],
    ["Масштаб", String(viewport?.scale ?? 1)],
    ["Орієнтація сторінки", matchMedia("(orientation: landscape)").matches ? "horizontal" : "vertical"],
    ["Chrome iOS", chrome ?? "—"],
  ].map(([label, value]) => label + "  " + value).join("\n");
}

export function IpadViewportDiagnostic() {
  const [snapshot, setSnapshot] = useState("");

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("viewport-check") !== "1") return;

    function update() {
      if (!document.hidden) setSnapshot(readViewport());
    }

    const frame = window.requestAnimationFrame(update);
    const interval = window.setInterval(update, 500);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(interval);
    };
  }, []);

  if (!snapshot) return null;

  return (
    <aside aria-label="Діагностика повороту" style={{
      position: "fixed",
      zIndex: 10000,
      insetInlineStart: 12,
      insetBlockStart: 88,
      maxWidth: "calc(100% - 24px)",
      padding: "12px 14px",
      border: "1px solid #353531",
      background: "#f4f4f0",
      color: "#101010",
    }}>
      <p style={{ margin: "0 0 6px", fontWeight: 600 }}>Діагностика повороту · CSS px</p>
      <pre style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: 13, lineHeight: 1.45 }}>{snapshot}</pre>
    </aside>
  );
}
