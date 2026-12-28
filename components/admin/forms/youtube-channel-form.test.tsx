import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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

vi.mock("@/app/admin/youtube-channels/actions", () => ({
  fetchYoutubeChannelDetailsAction: vi.fn(),
}));

vi.mock("@/components/admin/fields/organization-dropdown", () => ({
  default: ({
    value,
    onValueChange,
    placeholder,
  }: {
    value?: string;
    onValueChange: (val: string) => void;
    placeholder?: string;
  }) => (
    <button
      type="button"
      data-testid="mock-league-dropdown"
      onClick={() => onValueChange("org-psp")}
    >
      {value || placeholder}
    </button>
  ),
}));

import YoutubeChannelForm, {
  formatCompactChannelMetric,
} from "./youtube-channel-form";

describe("formatCompactChannelMetric", () => {
  it("formats subscriber and view counts compactly without trailing .0", () => {
    expect(formatCompactChannelMetric(617000)).toBe("617K");
    expect(formatCompactChannelMetric(11608499)).toBe("11.6M");
    expect(formatCompactChannelMetric(1000000)).toBe("1M");
    expect(formatCompactChannelMetric(71)).toBe("71");
    expect(formatCompactChannelMetric(0)).toBe("0");
  });
});

describe("YoutubeChannelForm (edit mode)", () => {
  const baseValues = {
    id: "db-chan-1",
    channel_id: "UCAJhsVUnMdR6GuUCK6AP_AA",
    channel_title: "PSP ENTERTAINMENT",
    channel_handle: "@pspentertainmentofficial",
    description: null,
    thumbnail_url: "https://cdn.test/psp.jpg",
    subscriber_count: 617000,
    view_count: 11608499,
    video_count: 71,
    battle_video_count: 49,
    published_at: "2021-05-20T00:00:00Z",
    updated_at: "2026-12-28T00:00:00Z",
    status: "inactive",
    organization_id: null,
    auto_discover: false,
    auto_create_battles: false,
    auto_transcribe_battles: false,
  };

  it("renders YouTube-synced fields as read-only snapshot with no editable inputs/textareas/selects", () => {
    const { container } = render(
      <YoutubeChannelForm
        mode="edit"
        initialValues={baseValues}
        action={vi.fn()}
      />
    );

    // Zero visible text/number/date inputs, textareas, or native selects in edit mode
    expect(
      container.querySelectorAll('input:not([aria-hidden="true"])')
    ).toHaveLength(0);
    expect(container.querySelectorAll("textarea")).toHaveLength(0);
    expect(container.querySelectorAll("select")).toHaveLength(0);

    // Read-only formatted stats & metadata
    expect(screen.getByTestId("stat-subscribers")).toHaveTextContent("617K");
    expect(screen.getByTestId("stat-views")).toHaveTextContent("11.6M");
    expect(screen.getByTestId("stat-videos")).toHaveTextContent("71");
    expect(screen.getByTestId("stat-battles")).toHaveTextContent("49");
    expect(screen.getByText("@pspentertainmentofficial")).toBeInTheDocument();
    expect(screen.getByText("UCAJhsVUnMdR6GuUCK6AP_AA")).toBeInTheDocument();
    expect(screen.getByText(/May 20, 2021/)).toBeInTheDocument();

    // Empty description block is omitted completely
    expect(
      screen.queryByTestId("channel-description-block")
    ).not.toBeInTheDocument();
  });

  it("renders collapsible description when non-empty and triggers onSync from snapshot header", () => {
    const onSync = vi.fn();
    render(
      <YoutubeChannelForm
        mode="edit"
        initialValues={{
          ...baseValues,
          description: "Official battle rap channel.\n".repeat(10),
        }}
        onSync={onSync}
        action={vi.fn()}
      />
    );

    expect(screen.getByTestId("channel-description-block")).toBeInTheDocument();
    const toggleBtn = screen.getByRole("button", { name: /show more/i });
    fireEvent.click(toggleBtn);
    expect(
      screen.getByRole("button", { name: /show less/i })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /sync now/i }));
    expect(onSync).toHaveBeenCalledTimes(1);
  });

  it("shows inactive+auto-discover warning and submits only admin-owned configuration fields", async () => {
    const actionMock = vi.fn();
    render(
      <YoutubeChannelForm
        mode="edit"
        initialValues={baseValues}
        action={actionMock}
      />
    );

    // Turn on Auto-Discover while Inactive -> displays guardrail notice
    const discoverSwitch = screen.getByRole("switch", {
      name: /auto-discover new videos/i,
    });
    fireEvent.click(discoverSwitch);
    expect(
      screen.getByTestId("inactive-discover-warning")
    ).toBeInTheDocument();

    // Switch status to Active -> clears guardrail notice
    fireEvent.click(screen.getByRole("button", { name: /^active$/i }));
    expect(
      screen.queryByTestId("inactive-discover-warning")
    ).not.toBeInTheDocument();

    // Link League
    fireEvent.click(screen.getByTestId("mock-league-dropdown"));

    // Save Changes
    fireEvent.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => {
      expect(actionMock).toHaveBeenCalledTimes(1);
    });

    const submitted = actionMock.mock.calls[0][0] as FormData;
    expect(submitted.get("id")).toBe("db-chan-1");
    expect(submitted.get("organization_id")).toBe("org-psp");
    expect(submitted.get("status")).toBe("active");
    expect(submitted.get("auto_discover")).toBe("true");
    expect(submitted.get("auto_create_battles")).toBe("false");
    expect(submitted.get("auto_transcribe_battles")).toBe("false");

    // YouTube-synced columns are NOT submitted in edit mode
    expect(submitted.get("channel_title")).toBeNull();
    expect(submitted.get("subscriber_count")).toBeNull();
    expect(submitted.get("view_count")).toBeNull();
    expect(submitted.get("published_at")).toBeNull();
  });
});
