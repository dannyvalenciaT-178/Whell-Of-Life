import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Wheel } from "@/components/wheel/wheel";
import { EMPTY_SCORES, type WheelScores } from "@/features/wheel/types";
import { makeAreas } from "./fixtures";

function Harness({ count = 10, onScore = () => {} }: { count?: number; onScore?: (s: unknown) => void }) {
  const [scores, setScores] = useState<WheelScores>({});
  const areas = makeAreas(count);
  return (
    <Wheel
      areas={areas}
      scores={scores}
      layer="current"
      showDesired
      showGoal
      selectedAreaId="area-0"
      onSelect={() => {}}
      onScore={(id, score) => {
        onScore(score);
        setScores((all) => ({ ...all, [id]: { ...EMPTY_SCORES, current: score } }));
      }}
    />
  );
}

describe("Wheel", () => {
  it.each([8, 10, 12])("dibuja %i áreas como controles con nombre", (count) => {
    const { container } = render(<Harness count={count} />);
    expect(screen.getAllByRole("slider")).toHaveLength(count);
    expect(screen.getByRole("slider", { name: `Área ${count - 1}, actual` })).toBeVisible();
    expect(container.innerHTML).not.toContain("NaN");
  });

  it("anuncia las áreas vacías como sin puntuar", () => {
    render(<Harness />);
    expect(screen.getAllByRole("slider")[0]).toHaveAttribute("aria-valuetext", "Sin puntuar");
  });

  it.each([
    ["7", "7 de 10"],
    ["{ArrowUp}{ArrowUp}{ArrowDown}", "1 de 10"],
    ["{ArrowDown}", "0 de 10"],
    ["{End}{ArrowUp}", "10 de 10"],
    ["{End}{Home}", "0 de 10"],
    ["10", "10 de 10"],
    ["110", "10 de 10"],
    ["20", "0 de 10"],
    ["5{Delete}", "Sin puntuar"],
  ])("con las teclas %s queda en %s", async (keys, text) => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.tab();
    await user.keyboard(keys);
    expect(screen.getAllByRole("slider")[0]).toHaveAttribute("aria-valuetext", text);
  });

  it("no captura otras teclas ni atajos del navegador", async () => {
    const onScore = vi.fn();
    const user = userEvent.setup();
    render(<Harness onScore={onScore} />);
    await user.tab();
    await user.keyboard("a{Enter}{Control>}5{/Control}");
    expect(onScore).not.toHaveBeenCalled();
    await user.tab();
    expect(screen.getAllByRole("slider")[1]).toHaveFocus();
  });
});
