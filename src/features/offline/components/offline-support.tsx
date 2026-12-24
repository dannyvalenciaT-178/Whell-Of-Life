"use client";

import { useEffect } from "react";
import { openOfflineDb } from "@/features/wheel/draft-store";
import { setInstallPrompt, type InstallPrompt } from "@/offline/install";

const VERSION = process.env.NEXT_PUBLIC_BUILD;

function saveLoadedAssets() {
  const seen = new Set<string>();
  new PerformanceObserver((list) => {
    for (const { name } of list.getEntries()) {
      if (seen.has(name) || !name.startsWith(`${location.origin}/_next/static/`)) continue;
      seen.add(name);
      fetch(name).catch(() => undefined);
    }
  }).observe({ type: "resource", buffered: true });
}

function untilControlled(): Promise<void> {
  const { serviceWorker } = navigator;
  if (serviceWorker.controller) return Promise.resolve();
  return new Promise((resolve) =>
    serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true }),
  );
}

async function prepare() {
  const isFirstVisit = !navigator.serviceWorker.controller;
  await navigator.serviceWorker.register(`/sw.js?v=${VERSION}`);
  await untilControlled();
  await openOfflineDb();
  if (isFirstVisit) saveLoadedAssets();
}

export function OfflineSupport() {
  useEffect(() => {
    const onPrompt = (event: Event) => setInstallPrompt(event as InstallPrompt);
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const start = () => void prepare().catch((error: unknown) => console.warn(error));
    if (document.readyState === "complete") {
      start();
      return;
    }
    window.addEventListener("load", start, { once: true });
    return () => window.removeEventListener("load", start);
  }, []);

  return null;
}
