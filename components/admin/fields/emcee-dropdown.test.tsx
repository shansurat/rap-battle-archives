import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";

const { rpcMock, fromMock, createDraftEmceeActionMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  fromMock: vi.fn(),
  createDraftEmceeActionMock: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    rpc: rpcMock,
    from: fromMock,
  }),
}));

vi.mock("@/app/admin/emcees/actions", () => ({
  createDraftEmceeAction: createDraftEmceeActionMock,
}));

vi.mock("next/image", () => ({
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={props.alt || ""} src={typeof props.src === "string" ? props.src : ""} />
  ),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

import EmceeDropdown from "./emcee-dropdown";
import EmceeMultiSelect from "./emcee-multi-select";
import { FavoriteEmceeSlot } from "@/app/settings/profile/favorite-emcee-slot";
import type { EmceeOption } from "@/lib/utils/emcee-search";

function renderWithFreshSWR(ui: React.ReactElement) {
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      {ui}
    </SWRConfig>,
  );
}

describe("Emcee selectors search & ranking", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    class ResizeObserverMock {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    globalThis.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    cleanup();
  });

  it("calls search_emcee_options RPC on open and keeps exact RA #1 without Create Draft flash", async () => {
    rpcMock.mockImplementation(async (_fn: string, params: { p_query: string; p_limit: number }) => {
      if (params.p_query === "ra") {
        return {
          data: [
            {
              id: "emc-ra",
              stage_name: "RA",
              real_name: null,
              slug: "ra",
              aliases: [],
              status: "published",
              avatar_url: null,
              avatar_alt_text: null,
              battle_count: 6,
              crew_count: 1,
              match_rank: 0,
              total_count: 42,
            },
            {
              id: "emc-rapido",
              stage_name: "Rapido",
              real_name: null,
              slug: "rapido",
              aliases: [],
              status: "published",
              avatar_url: null,
              avatar_alt_text: null,
              battle_count: 25,
              crew_count: 1,
              match_rank: 4,
              total_count: 42,
            },
            {
              id: "emc-abra",
              stage_name: "Abra",
              real_name: "Raymond Abracosa",
              slug: "abra",
              aliases: [],
              status: "published",
              avatar_url: null,
              avatar_alt_text: null,
              battle_count: 45,
              crew_count: 2,
              match_rank: 8,
              total_count: 42,
            },
          ],
          error: null,
        };
      }

      return {
        data: [
          {
            id: "emc-loonie",
            stage_name: "Loonie",
            real_name: null,
            slug: "loonie",
            aliases: [],
            status: "published",
            avatar_url: null,
            avatar_alt_text: null,
            battle_count: 50,
            crew_count: 1,
            match_rank: 0,
            total_count: 500,
          },
        ],
        error: null,
      };
    });

    const onValueChange = vi.fn();
    renderWithFreshSWR(<EmceeDropdown value="" onValueChange={onValueChange} />);

    // Closed dropdown should not eagerly query options
    expect(rpcMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("combobox"));
    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith("search_emcee_options", {
        p_query: "",
        p_limit: 30,
        p_offset: 0,
        p_published_only: false,
      });
    });

    const input = screen.getByPlaceholderText("Search emcees...");
    fireEvent.change(input, { target: { value: "RA" } });

    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith("search_emcee_options", {
        p_query: "ra",
        p_limit: 30,
        p_offset: 0,
        p_published_only: false,
      });
    });

    const options = await screen.findAllByRole("option");
    expect(options[0]).toHaveTextContent("RA");
    expect(options[1]).toHaveTextContent("Rapido");
    expect(options[2]).toHaveTextContent("Abra (Raymond Abracosa)");
    expect(screen.queryByText(/Create .* as Draft/i)).not.toBeInTheDocument();

    fireEvent.click(options[0]);
    expect(onValueChange).toHaveBeenCalledWith("emc-ra");
  });

  it("falls back cleanly to multi-query PostgREST when search_emcee_options RPC is missing", async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: { code: "PGRST202", message: "Could not find the function public.search_emcee_options" },
    });

    const alphabeticalDistractors = Array.from({ length: 25 }, (_, i) => ({
      id: `dist-${i}`,
      stage_name: `${String.fromCharCode(65 + (i % 15))}ra-${i}`,
      real_name: `Abraham ${i}`,
      slug: `dist-${i}`,
      aliases: [],
      status: "published",
      images: null,
      battle_participants: Array.from({ length: 5 }, (_, b) => ({ id: `bp-${i}-${b}` })),
      emcee_crews: [],
    }));

    const exactRaRow = {
      id: "emc-ra-fallback",
      stage_name: "RA",
      real_name: null,
      slug: "ra",
      aliases: [],
      status: "published",
      images: null,
      battle_participants: [{ id: "bp-ra-1" }],
      emcee_crews: [],
    };

    fromMock.mockImplementation(() => {
      let isPrefix = false;
      let isBroad = false;
      const builder = {
        select: () => builder,
        neq: () => builder,
        eq: () => builder,
        ilike: () => {
          isPrefix = true;
          return builder;
        },
        or: () => {
          isBroad = true;
          return builder;
        },
        order: () => builder,
        limit: () => {
          if (isPrefix) {
            return Promise.resolve({ data: [exactRaRow], error: null });
          }
          if (isBroad) {
            return Promise.resolve({
              data: alphabeticalDistractors,
              error: null,
              count: alphabeticalDistractors.length + 1,
            });
          }
          return Promise.resolve({ data: alphabeticalDistractors.slice(0, 10), error: null, count: 100 });
        },
      };
      return builder;
    });

    renderWithFreshSWR(<EmceeDropdown value="" onValueChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("combobox"));

    const input = await screen.findByPlaceholderText("Search emcees...");
    fireEvent.change(input, { target: { value: "RA" } });

    await waitFor(async () => {
      const options = await screen.findAllByRole("option");
      expect(options[0]).toHaveTextContent("RA");
    });
  });

  it("ranks exact match RA above already-selected substring matches and shows >7 options in EmceeMultiSelect", () => {
    const options: EmceeOption[] = [
      {
        id: "emc-abra",
        stage_name: "Abra",
        real_name: null,
        battle_count: 50,
        organization_count: 0,
        crew_count: 1,
      },
      ...Array.from({ length: 8 }, (_, i) => ({
        id: `emc-ra-${i}`,
        stage_name: `Ra${i}`,
        real_name: null,
        battle_count: 10 - i,
        organization_count: 0,
        crew_count: 0,
      })),
      {
        id: "emc-ra",
        stage_name: "RA",
        real_name: null,
        battle_count: 3,
        organization_count: 0,
        crew_count: 0,
      },
    ];

    renderWithFreshSWR(
      <EmceeMultiSelect
        values={["emc-abra"]}
        onValueChange={vi.fn()}
        options={options}
      />,
    );

    fireEvent.click(screen.getByRole("combobox"));
    const input = screen.getByPlaceholderText("Search emcees...");
    fireEvent.change(input, { target: { value: "RA" } });

    const renderedOptions = screen.getAllByRole("option");
    expect(renderedOptions.length).toBe(10);
    expect(renderedOptions[0]).toHaveTextContent("RA");
    expect(renderedOptions[renderedOptions.length - 1]).toHaveTextContent("Abra");
  });

  it("queries publishedOnly=true and ranks RA first in FavoriteEmceeSlot", async () => {
    rpcMock.mockResolvedValue({
      data: [
        {
          id: "emc-abra",
          stage_name: "Abra",
          real_name: null,
          slug: "abra",
          aliases: [],
          status: "published",
          avatar_url: null,
          avatar_alt_text: null,
          battle_count: 50,
          crew_count: 1,
          match_rank: 8,
          total_count: 2,
        },
        {
          id: "emc-ra",
          stage_name: "RA",
          real_name: null,
          slug: "ra",
          aliases: [],
          status: "published",
          avatar_url: null,
          avatar_alt_text: null,
          battle_count: 4,
          crew_count: 0,
          match_rank: 0,
          total_count: 2,
        },
      ],
      error: null,
    });

    const onValueChange = vi.fn();
    renderWithFreshSWR(<FavoriteEmceeSlot value="" onValueChange={onValueChange} />);

    fireEvent.click(screen.getByRole("button"));
    const input = await screen.findByRole("textbox");

    // Whitespace-only input should keep prompt instead of showing "No emcees found."
    fireEvent.change(input, { target: { value: "   " } });
    expect(screen.getByText("Type an emcee name to search...")).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "RA" } });
    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith("search_emcee_options", {
        p_query: "ra",
        p_limit: 20,
        p_offset: 0,
        p_published_only: true,
      });
    });

    await waitFor(() => {
      const buttons = screen
        .getAllByRole("button")
        .filter((b) => b.textContent?.includes("battle"));
      expect(buttons[0]).toHaveTextContent("RA");
      expect(buttons[1]).toHaveTextContent("Abra");
    });
  });
});
