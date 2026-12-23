const INK = "#1b1b1d";
const RAMP = [
  "#cce3fd",
  "#b6d5f8",
  "#9dc8f7",
  "#84b9f3",
  "#6aabf1",
  "#519ced",
  "#338ced",
  "#2370cd",
  "#1b64be",
  "#1757ac",
  "#0f4a96",
];
const FIRST_DARK = 7;

export function heatColor(score: number): { backgroundColor: string; color: string } {
  return { backgroundColor: RAMP[score], color: score < FIRST_DARK ? INK : "#ffffff" };
}
