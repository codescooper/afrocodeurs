// @vitest-environment jsdom
import { createElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

let pathname = "/forum";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

import { MobileNav, mobileMenuSections } from "../components/layout/mobile-nav";
import { isActivePath } from "../lib/navigation";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  pathname = "/forum";
});

describe("isActivePath", () => {
  it("matches a page and its sub-pages only", () => {
    expect(isActivePath("/", "/")).toBe(true);
    expect(isActivePath("/forum", "/")).toBe(false);
    expect(isActivePath("/dashboard/settings", "/dashboard")).toBe(false);
    expect(isActivePath("/knowledge/mon-article", "/knowledge")).toBe(true);
    expect(isActivePath("/eventsx", "/events")).toBe(false);
  });
});

describe("mobileMenuSections", () => {
  it("shows only the site sections to visitors", () => {
    expect(mobileMenuSections("/", {}).map((s) => s.label)).toEqual(["Rubriques"]);
  });

  it("adds the member space, first when the member is in it, and moderation for staff", () => {
    const user = { username: "ama" };
    expect(mobileMenuSections("/forum", { user }).map((s) => s.label)).toEqual(["Rubriques", "Mon espace", "Compte"]);
    expect(mobileMenuSections("/dashboard/saved", { user, isStaff: true }).map((s) => s.label)).toEqual([
      "Mon espace",
      "Compte",
      "Modération",
      "Rubriques",
    ]);
  });

  it("never lists the same destination twice", () => {
    const hrefs = mobileMenuSections("/messages", { user: { username: "ama" }, isStaff: true }).flatMap((s) =>
      s.items.map((i) => i.href),
    );
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});

describe("MobileNav", () => {
  it("marks the current page in the bar and opens an accessible menu that Escape closes", () => {
    pathname = "/knowledge/mon-article";
    render(createElement(MobileNav));

    expect(screen.getByRole("link", { name: "Ressources" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Accueil" }).getAttribute("aria-current")).toBeNull();

    const trigger = screen.getByRole("button", { name: /Menu/ });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "Menu" });
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(dialog.querySelector('a[href="/login"]')).not.toBeNull();
    expect(dialog.querySelector('a[href="/opportunities"]')).not.toBeNull();
    expect(dialog.querySelector('a[aria-current="page"]')?.getAttribute("href")).toBe("/knowledge");

    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes the menu when a link is followed and lists the member space with unread notifications", () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false })));
    render(createElement(MobileNav, { user: { username: "ama" }, isStaff: true, unreadCount: 3 }));
    fireEvent.click(screen.getByRole("button", { name: /Menu/ }));

    const dialog = screen.getByRole("dialog", { name: "Menu" });
    expect(dialog.querySelector('a[href="/login"]')).toBeNull();
    expect(dialog.querySelector('a[href="/admin"]')).not.toBeNull();
    expect(dialog.querySelector('a[href="/dashboard/notifications"]')?.textContent).toContain("3");

    // jsdom ne sait pas naviguer : on annule la navigation après les gestionnaires React.
    const stop = (event: Event) => event.preventDefault();
    window.addEventListener("click", stop);
    fireEvent.click(dialog.querySelector('a[href="/dashboard/saved"]')!);
    window.removeEventListener("click", stop);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
