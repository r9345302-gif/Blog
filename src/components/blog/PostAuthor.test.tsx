import { render, cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PostByline } from "./PostAuthor";
import type { Post } from "@/lib/types";

vi.mock("@tanstack/react-router", () => ({ Link: ({ params, children }: { params: { slug: string }; children: React.ReactNode }) => <a href={`/autor/${params.slug}`}>{children}</a> }));
afterEach(cleanup);
const post = { author_name: "Autor anterior", author_id: null } as Post;
describe("assinatura opcional", () => {
  it("post sem author_id mantém a assinatura anterior e não oferece navegação para autor", () => {
    render(<PostByline post={post} />);
    expect(screen.getByText(post.author_name)).toBeVisible();
    expect(screen.queryByRole("link")).toBeNull();
  });
  it("perfil vinculado oferece navegação à página correta", () => {
    render(<PostByline post={{ ...post, author_id: "a1", author: { slug: "equipe-cultura", name: "Equipe Cultura", kind: "equipe_editorial", role_label: "Cultura", avatar_url: null } }} />);
    expect(screen.getByRole("link", { name: "Equipe Cultura" })).toHaveAttribute("href", "/autor/equipe-cultura");
  });
  it("perfil inacessível ou excluído não apaga a assinatura antiga", () => {
    render(<PostByline post={{ ...post, author_id: "a1", author: null }} />);
    expect(screen.getByText(post.author_name)).toBeVisible();
    expect(screen.queryByRole("link")).toBeNull();
  });
});