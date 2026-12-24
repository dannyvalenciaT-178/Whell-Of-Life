export type InstallPrompt = Event & { prompt: () => Promise<unknown> };

let prompt: InstallPrompt | null = null;
const listeners = new Set<() => void>();

export function setInstallPrompt(value: InstallPrompt | null): void {
  prompt = value;
  listeners.forEach((listener) => listener());
}

export function getInstallPrompt(): InstallPrompt | null {
  return prompt;
}

export function onInstallPromptChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
