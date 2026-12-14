// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import UnauthorizedPage from "../../unauthorized/page";

vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));

// Composant serveur : la langue vient du cookie de la requête (`getRequestLocale`).
const request = vi.hoisted(() => ({ locale: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (request.locale ? { value: request.locale } : undefined) }),
  headers: async () => ({ get: () => null }),
}));

describe("page /unauthorized", () => {
  beforeEach(() => {
    request.locale = undefined;
  });

  it("affiche le refus et le retour a l'accueil avec les jetons de theme (lisible en theme sombre)", async () => {
    const { container } = render(await UnauthorizedPage());
    expect(screen.getByRole("heading", { level: 1, name: "Accès refusé" }).className).toContain("text-foreground");
    expect(screen.getByRole("link", { name: "Retour à l'accueil" }).getAttribute("href")).toBe("/");
    // Aucune teinte fixe claire (gray-900 / gray-600 / purple-600) : invisible sur le fond sombre.
    expect(container.innerHTML).not.toMatch(/text-gray-|text-purple-/);
  });

  it("suit la langue de la requête", async () => {
    request.locale = "en";
    render(await UnauthorizedPage());
    expect(screen.getByRole("heading", { level: 1, name: "Access denied" })).toBeTruthy();
  });
});
