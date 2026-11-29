import { describe, expect, it } from "vitest";

import type { ReviewItem } from "@/api/client";

import { decisionForKey, grouped, groupOf, moveFrom, nextToDecide } from "./reviewGroups";

function item(id: number, over: Partial<ReviewItem> = {}): ReviewItem {
  return {
    id,
    grant_id: `g${id}`,
    scope: "/subscriptions/s1",
    scope_name: "prod",
    scope_level: "subscription",
    principal_id: `p${id}`,
    principal_name: null,
    principal_type: "User",
    role_definition_id: "r",
    role_name: "Reader",
    level: "view",
    moved_from_scope: null,
    moved_from_name: null,
    decision: null,
    suggested: null,
    note: null,
    decided_by_name: null,
    decided_at: null,
    carried: false,
    ask_remind_at: null,
    gone_at: null,
    remove_command: "",
    ...over,
  };
}

describe("review groups", () => {
  it("sort items by what they ask of the reviewer", () => {
    expect(groupOf(item(1, { suggested: "remove" }))).toBe("needs");
    expect(groupOf(item(2))).toBe("needs"); // no advice: an owner, say
    expect(groupOf(item(3, { suggested: "keep" }))).toBe("keep");
    expect(groupOf(item(4, { decision: "ask" }))).toBe("asked");
    expect(groupOf(item(5, { decision: "keep" }))).toBe("decided");
    expect(groupOf(item(6, { gone_at: "2026-11-02T00:00:00Z" }))).toBe("gone");
    expect(groupOf(item(7, { decision: "remove", gone_at: "2026-11-02T00:00:00Z" }))).toBe("decided");
    expect(grouped([item(1, { suggested: "keep" }), item(2)]).needs.map((i) => i.id)).toEqual([2]);
  });

  it("move on to the next item that needs you, wrapping to the first one left", () => {
    const items = [item(1), item(2, { suggested: "keep" }), item(3), item(4)];
    expect(nextToDecide(items, 1)).toBe(3);
    expect(nextToDecide(items, 4)).toBe(1);
    expect(nextToDecide([item(1)], 1)).toBeNull();
  });

  it("move up and down the list, stopping at the ends", () => {
    expect(moveFrom([5, 6, 7], 6, 1)).toBe(7);
    expect(moveFrom([5, 6, 7], 7, 1)).toBe(7);
    expect(moveFrom([5, 6, 7], 5, -1)).toBe(5);
    expect(moveFrom([5, 6, 7], null, 1)).toBe(5);
    expect(moveFrom([], 1, 1)).toBeNull();
  });

  it("map keys 1 to 4 to the decisions an item can take", () => {
    expect(decisionForKey("2", item(1))).toBe("remove");
    expect(decisionForKey("3", item(1, { kind: "owner" }))).toBeNull(); // an owner has no Change
    expect(decisionForKey("9", item(1))).toBeNull();
  });
});
