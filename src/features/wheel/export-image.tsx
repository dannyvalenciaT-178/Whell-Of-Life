import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { WHEEL_VIEWBOX, WheelGraphic } from "@/components/wheel/wheel-graphic";
import { t } from "@/i18n";
import { LAYERS, type Area, type WheelScores } from "./types";

const WIDTH = 1080;
const HEIGHT = 1280;

type ExportOptions = {
  areas: readonly Area[];
  scores: WheelScores;
  showDesired: boolean;
  showGoal: boolean;
  date: Date;
};

export function ExportSheet({ areas, scores, showDesired, showGoal, date }: ExportOptions) {
  const layers = LAYERS.filter(
    (layer) =>
      layer === "current" ||
      ((layer === "desired" ? showDesired : showGoal) &&
        areas.some((area) => (scores[area.id]?.[layer] ?? null) !== null)),
  );
  const step = 200;
  const left = WIDTH / 2 - ((layers.length - 1) * step) / 2;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={WIDTH}
      height={HEIGHT}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    >
      <rect width={WIDTH} height={HEIGHT} fill="#fff" />
      <text x={WIDTH / 2} y={92} textAnchor="middle" fontSize={48} fontWeight={700} fill="#1b1b1d">
        {t.exportImage.title}
      </text>
      <text x={WIDTH / 2} y={138} textAnchor="middle" fontSize={26} fill="#5a5a5f">
        {new Intl.DateTimeFormat("es", { dateStyle: "long" }).format(date)}
      </text>
      <svg x={40} y={160} width={1000} height={1000} viewBox={WHEEL_VIEWBOX}>
        <WheelGraphic
          areas={areas}
          scores={scores}
          idPrefix="export"
          showDesired={showDesired}
          showGoal={showGoal}
        />
      </svg>
      {layers.length > 1 &&
        layers.map((layer, index) => {
          const x = left + index * step - 70;
          return (
            <g key={layer}>
              {layer === "current" ? (
                <rect x={x} y={1171} width={40} height={18} rx={4} fill="#8a8a86" />
              ) : (
                <line
                  x1={x}
                  y1={1180}
                  x2={x + 40}
                  y2={1180}
                  stroke="#1b1b1d"
                  strokeWidth={4}
                  strokeDasharray={layer === "desired" ? "10 6" : undefined}
                />
              )}
              {layer === "goal" && <circle cx={x + 20} cy={1180} r={9} fill="#1b1b1d" />}
              <text x={x + 52} y={1189} fontSize={26} fill="#1b1b1d">
                {t.layers[layer].name}
              </text>
            </g>
          );
        })}
      <text
        x={WIDTH / 2}
        y={1246}
        textAnchor="middle"
        fontSize={22}
        fontWeight={600}
        letterSpacing={3}
        fill="#5a5a5f"
      >
        {t.brand}
      </text>
    </svg>
  );
}

export async function renderWheelPng(options: ExportOptions): Promise<Blob> {
  const url = URL.createObjectURL(
    new Blob([renderSvg(options)], { type: "image/svg+xml;charset=utf-8" }),
  );
  try {
    const image = new Image();
    image.src = url;
    await image.decode();

    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    canvas.getContext("2d")!.drawImage(image, 0, 0);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("PNG vacío"))), "image/png");
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function renderSvg(options: ExportOptions): string {
  const host = document.createElement("div");
  const root = createRoot(host);
  flushSync(() => root.render(<ExportSheet {...options} />));
  const markup = new XMLSerializer().serializeToString(host.firstElementChild!);
  root.unmount();
  return markup;
}

export async function downloadWheelPng(options: ExportOptions): Promise<void> {
  const url = URL.createObjectURL(await renderWheelPng(options));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${t.exportImage.fileName}-${localIsoDate(options.date)}.png`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function localIsoDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
