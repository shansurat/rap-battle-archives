import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

vi.mock("next/image", () => ({
  default: ({
    src,
    alt,
    fill: _fill,
    ...rest
  }: {
    src: string;
    alt: string;
    fill?: boolean;
    [key: string]: unknown;
  }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} {...rest} />
  ),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { BattleCardPoster } from "./battle-card-poster";

const baseParticipants = [
  { teamSide: "A", emceeName: "GL" },
  { teamSide: "B", emceeName: "Vitrum" },
];

describe("BattleCardPoster", () => {
  it("renders standard poster image with 5-column responsive sizes, aria-label (no native title), Pulso tooltip on focus, and tournament purple border", async () => {
    const { container } = render(
      <BattleCardPoster
        battle={{
          id: "b-1",
          slug: "gl-vs-vitrum",
          title: "GL vs Vitrum",
          battleClass: "tournament",
          posterUrl: "https://cdn.test/poster.jpg",
          yearInt: 2024,
        }}
        participantsWithLabels={baseParticipants}
      />
    );

    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/battle/gl-vs-vitrum");
    expect(link).toHaveAttribute("aria-label", "GL vs Vitrum");
    expect(link).not.toHaveAttribute("title");

    fireEvent.focus(link);
    const tooltip = await screen.findByTestId("poster-pulso-tooltip");
    expect(tooltip.textContent).toContain("GL vs Vitrum");
    expect(tooltip.textContent).toContain("2024");
    expect(screen.getByTestId("poster-tooltip-caret")).toBeInTheDocument();

    const img = screen.getByAltText("GL vs Vitrum");
    expect(img).toHaveAttribute("src", "https://cdn.test/poster.jpg");
    expect(img).toHaveAttribute(
      "sizes",
      "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 20vw"
    );

    const article = container.querySelector("article")!;
    expect(article.className).toContain("border-purple-500/40");
  });

  it("uses dense 8-column responsive image sizes when dense=true", () => {
    render(
      <BattleCardPoster
        dense
        battle={{
          id: "b-2",
          slug: "gl-vs-vitrum",
          title: "GL vs Vitrum",
          battleClass: "judged",
          posterUrl: "https://cdn.test/poster.jpg",
          yearInt: 2024,
        }}
        participantsWithLabels={baseParticipants}
      />
    );

    expect(screen.getByAltText("GL vs Vitrum")).toHaveAttribute(
      "sizes",
      "(max-width: 640px) 33vw, (max-width: 1024px) 25vw, (max-width: 1280px) 17vw, 13vw"
    );
  });

  it("tightens fallback typography and padding when posterUrl is missing in dense mode", () => {
    render(
      <BattleCardPoster
        dense
        battle={{
          id: "b-3",
          slug: "gl-vs-vitrum",
          title: "GL vs Vitrum",
          battleClass: "judged",
          posterUrl: null,
          yearInt: 2024,
        }}
        participantsWithLabels={baseParticipants}
      />
    );

    const fallback = screen.getByTestId("poster-fallback-container");
    expect(fallback.className).toContain("p-2");

    const heading = screen.getByRole("heading", { level: 2 });
    expect(heading.className).toContain("text-[10px] sm:text-xs");
    expect(screen.getByText("vs").className).toContain("text-[8px]");
    expect(screen.getByText("2024").className).toContain("text-[9px]");
  });
});
