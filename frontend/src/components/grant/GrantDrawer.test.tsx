import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { GrantDetail } from "@/api/client";
import { ToastProvider } from "@/components/Toast";

const grant = {
  assignment_id: 1,
  principal_id: "ada-id",
  principal_name: "ada@example.org",
  principal_type: "User",
  kind: "person",
  member_count: null,
  role_name: "Owner",
  role_definition_id: "r",
  role_type: "BuiltInRole",
  level: "access",
  powers: [{ key: "access", label: "Change who has access", allowed: true, detail: null }],
  scope: "/subscriptions/s1",
  scope_name: "prod",
  scope_level: "subscription",
  ancestors: [],
  inside_count: 3,
  activated: false,
  until: null,
  access_as_of: null,
  last_activity_at: null,
  window_days: 90,
  observed_op_count: null,
  top_operations: [],
  findings: [],
  since: null,
  given_by_id: null,
  given_by_name: null,
  given_by_type: null,
} as unknown as GrantDetail;

vi.mock("@/api/client", async (original) => ({
  ...(await original<typeof import("@/api/client")>()),
  api: { grants: { detail: vi.fn(async () => grant) } },
}));

import { GrantDrawerProvider, GrantLink } from "./GrantDrawer";

function show() {
  render(
    <ToastProvider>
      <MemoryRouter>
        <GrantDrawerProvider>
          <GrantLink grantId="g1">Owner on prod</GrantLink>
        </GrantDrawerProvider>
      </MemoryRouter>
    </ToastProvider>,
  );
}

afterEach(cleanup);

describe("the grant side panel", () => {
  it("opens beside the page on a click, and closes on Escape", async () => {
    show();
    fireEvent.click(screen.getByText("Owner on prod"));
    const panel = await screen.findByRole("dialog");
    await waitFor(() => expect(panel.textContent).toContain("ada@example.org"));
    expect(panel.textContent).toContain("Change who has access");
    expect(screen.getByText("Full grant page ↗").getAttribute("target")).toBe("_blank");
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("leaves a Ctrl or Cmd click to the browser: the full page in a new tab", () => {
    show();
    const link = screen.getByText("Owner on prod");
    expect(link.getAttribute("href")).toBe("/grants/g1");
    fireEvent.click(link, { ctrlKey: true });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
