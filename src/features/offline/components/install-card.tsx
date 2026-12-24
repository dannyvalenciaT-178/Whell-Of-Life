"use client";

import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { t } from "@/i18n";
import { getInstallPrompt, onInstallPromptChange, setInstallPrompt } from "@/offline/install";

const STANDALONE = "(display-mode: standalone)";

function onDisplayChange(listener: () => void) {
  const query = window.matchMedia(STANDALONE);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

export function InstallCard() {
  const prompt = useSyncExternalStore(onInstallPromptChange, getInstallPrompt, () => null);
  const isInstalled = useSyncExternalStore(
    onDisplayChange,
    () => window.matchMedia(STANDALONE).matches,
    () => true,
  );
  if (isInstalled) return null;

  const text = t.offline.install;
  return (
    <Card className="flex flex-col items-start gap-4">
      <div>
        <h2 className="text-xl font-semibold">{text.title}</h2>
        <p className="mt-1 text-muted">{text.lead}</p>
      </div>
      {prompt ? (
        <Button
          variant="secondary"
          onClick={async () => {
            await prompt.prompt();
            setInstallPrompt(null);
          }}
        >
          {text.action}
        </Button>
      ) : (
        <ul className="list-disc pl-5 text-sm">
          {text.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ul>
      )}
    </Card>
  );
}
