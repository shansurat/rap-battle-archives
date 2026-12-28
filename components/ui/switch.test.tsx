import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Switch } from "./switch";

describe("Switch", () => {
  it("renders aligned sm track/thumb geometry with emerald active color", () => {
    const { container } = render(
      <Switch size="sm" checked aria-label="Fade not yet uploaded" />
    );

    const root = screen.getByRole("switch", { name: "Fade not yet uploaded" });
    expect(root).toHaveAttribute("data-size", "sm");
    expect(root).toHaveAttribute("data-state", "checked");
    expect(root.className).toContain("p-[2px]");
    expect(root.className).toContain("h-4 w-7");
    expect(root.className).toContain("data-[state=checked]:bg-emerald-500");

    const thumb = container.querySelector('[data-slot="switch-thumb"]')!;
    expect(thumb.className).toContain("size-3");
    expect(thumb.className).toContain("data-[state=checked]:translate-x-3");
    expect(thumb.className).toContain("data-[state=checked]:bg-white");
  });

  it("renders default size with exact 14px thumb travel and allows custom checked track override", () => {
    const { container } = render(
      <Switch
        checked={false}
        className="data-[state=checked]:bg-purple-500"
        aria-label="Enable notifications"
      />
    );

    const root = screen.getByRole("switch", { name: "Enable notifications" });
    expect(root).toHaveAttribute("data-size", "default");
    expect(root).toHaveAttribute("data-state", "unchecked");
    expect(root.className).toContain("h-[18px] w-8");
    expect(root.className).toContain("data-[state=checked]:bg-purple-500");

    const thumb = container.querySelector('[data-slot="switch-thumb"]')!;
    expect(thumb.className).toContain("size-[14px]");
    expect(thumb.className).toContain(
      "data-[state=checked]:translate-x-[14px]"
    );
  });
});
