import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Field } from "@/components/ui/field";

it("enlaza etiqueta, ayuda y error con el campo", () => {
  render(<Field label="Nombres" hint="Como en tu documento" error="Escribe tus nombres" />);
  const input = screen.getByLabelText("Nombres");
  expect(input).toBeInvalid();
  expect(input).toHaveAccessibleDescription("Como en tu documento Escribe tus nombres");
});
