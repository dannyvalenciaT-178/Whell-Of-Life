import type { WheelDraft, WheelMode } from "./draft";
import { EMPTY_SCORES, type Layer, type Score, type WheelScores } from "./types";

export type WheelState = {
  ready: boolean;
  scores: WheelScores;
  mode: WheelMode;
  selectedAreaId: string;
  activeLayer: Layer;
  visible: Record<"desired" | "goal", boolean>;
};

export type WheelAction =
  | { type: "loaded"; draft: WheelDraft | null }
  | { type: "score"; areaId: string; layer: Layer; score: Score }
  | { type: "select"; areaId: string }
  | { type: "mode"; mode: WheelMode }
  | { type: "layer"; layer: Layer }
  | { type: "visibility"; layer: "desired" | "goal"; visible: boolean }
  | { type: "reset"; firstAreaId: string };

export function initialState(firstAreaId: string): WheelState {
  return {
    ready: false,
    scores: {},
    mode: "free",
    selectedAreaId: firstAreaId,
    activeLayer: "current",
    visible: { desired: true, goal: true },
  };
}

export function wheelReducer(state: WheelState, action: WheelAction): WheelState {
  switch (action.type) {
    case "loaded":
      if (state.ready) return state;
      return { ...state, ...action.draft, ready: true };

    case "score": {
      if (!state.ready) return state;
      const previous = state.scores[action.areaId] ?? EMPTY_SCORES;
      const visible =
        action.layer === "current" ? state.visible : { ...state.visible, [action.layer]: true };
      return {
        ...state,
        visible,
        selectedAreaId: action.areaId,
        scores: { ...state.scores, [action.areaId]: { ...previous, [action.layer]: action.score } },
      };
    }

    case "select":
      return state.selectedAreaId === action.areaId
        ? state
        : { ...state, selectedAreaId: action.areaId };

    case "mode":
      return { ...state, mode: action.mode, activeLayer: "current" };

    case "layer":
      return {
        ...state,
        activeLayer: action.layer,
        visible:
          action.layer === "current" ? state.visible : { ...state.visible, [action.layer]: true },
      };

    case "visibility":
      return { ...state, visible: { ...state.visible, [action.layer]: action.visible } };

    case "reset":
      return { ...initialState(action.firstAreaId), ready: true, mode: state.mode };
  }
}
