import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AuthorsTab } from "./AuthorsTab";
import { NichesTab } from "./NichesTab";
import { sampleNiches } from "@/lib/sample-data";

const state = vi.hoisted(() => ({ tables: {} as Record<string, any[]>, writes: [] as { table: string; payload: any }[] }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/supabase", () => ({ supabase: { from(table: string) {
  let action = "select", payload: any, filters: [string, any][] = [], ids: any[] | undefined;
  const q: any = {
    select: () => q, order: () => q, limit: () => q,
    eq: (k: string, v: any) => { filters.push([k, v]); return q; },
    in: (_k: string, list: any[]) => { ids = list; return q; },
    insert: (p: any) => { action = "insert"; payload = p; return q; },
    update: (p: any) => { action = "update"; payload = p; return q; },
    upsert: (p: any) => { action = "upsert"; payload = p; return q; },
    delete: () => { action = "delete"; return q; },
    then: (resolve: any) => {
      const rows = state.tables[table] ??= [];
      const matches = (r: any) => filters.every(([k, v]) => r[k] === v) && (!ids || ids.includes(r.author_id));
      if (action !== "select") state.writes.push({ table, payload });
      if (action === "insert") rows.push({ ...payload, id: "author-new" });
      if (action === "update") rows.filter(matches).forEach((r) => Object.assign(r, payload));
      if (action === "delete") state.tables[table] = rows.filter((r) => !matches(r));
      if (action === "upsert") for (const p of payload) {
        const existing = rows.find((r) => r.niche_id === p.niche_id && r.author_id === p.author_id);
        if (existing) Object.assign(existing, p); else rows.push(p);
      }
      return Promise.resolve({ data: state.tables[table].filter(matches).map((r) => ({ ...r })), error: null }).then(resolve);
    },
  };
  return q;
}, auth: {} } }));

const rows = (table: string) => state.tables[table] ?? [];
const mount = (component: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{component}</QueryClientProvider>);
beforeEach(() => {
  state.tables = { authors: [], niches: [{ ...sampleNiches[0], author_mode: "fixo", paused_reason: "motivo do robô" }], niche_authors: [], posts: [], ideas: [], subtopics: [] };
  state.writes = [];
});
afterEach(cleanup);

it("admin cadastra, edita, desativa, reativa e exclui um perfil sem tocar nos posts", async () => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  mount(<AuthorsTab />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Novo perfil" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Novo perfil" }));
  fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Equipe Teste" } });
  fireEvent.change(screen.getByLabelText("Biografia"), { target: { value: "Equipe editorial de teste" } });
  fireEvent.change(screen.getByLabelText("Transparência sobre IA"), { target: { value: "Produzido com IA, sem revisão individual" } });
  fireEvent.click(screen.getByRole("button", { name: /^Salvar$/ }));
  await screen.findByRole("button", { name: "Editar Equipe Teste" });
  expect(rows("authors")[0].slug).toBe("equipe-teste");
  fireEvent.click(screen.getByRole("button", { name: "Editar Equipe Teste" }));
  fireEvent.change(screen.getByLabelText("Ordem"), { target: { value: "7" } });
  fireEvent.click(screen.getByRole("button", { name: /^Salvar$/ }));
  await screen.findByRole("button", { name: "Editar Equipe Teste" });
  expect(rows("authors")[0].sort_order).toBe(7);
  fireEvent.click(screen.getByLabelText("Ativo"));
  await waitFor(() => expect(rows("authors")[0].active).toBe(false));
  await waitFor(() => expect(screen.getByLabelText("Ativo")).not.toBeChecked());
  fireEvent.click(screen.getByLabelText("Ativo"));
  await waitFor(() => expect(rows("authors")[0].active).toBe(true));
  fireEvent.click(screen.getByRole("button", { name: "Excluir Equipe Teste" }));
  await waitFor(() => expect(rows("authors")).toHaveLength(0));
  expect(state.writes.some((w) => w.table === "posts")).toBe(false);
});

it("salvar perfis do nicho mantém agenda e pausa; adicionar e remover funciona no mesmo formulário", async () => {
  rows("authors").push({ id: "a1", name: "Equipe Teste", slug: "equipe", active: true, sort_order: 0 });
  mount(<NichesTab />);
  fireEvent.click(await screen.findByRole("button", { name: new RegExp(rows("niches")[0].name) }));
  const checkbox = await screen.findByLabelText("Equipe Teste");
  fireEvent.click(checkbox);
  fireEvent.change(screen.getByLabelText("Peso"), { target: { value: "3" } });
  fireEvent.change(screen.getByLabelText("Modo de escolha"), { target: { value: "rodar" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar perfis e projeto" }));
  await waitFor(() => expect(rows("niche_authors")[0]?.weight).toBe(3));
  const write = state.writes.find((w) => w.table === "niches");
  expect(write?.payload.author_mode).toBe("rodar");
  expect(write?.payload).not.toHaveProperty("next_run_at");
  expect(write?.payload).not.toHaveProperty("paused_reason");
  await waitFor(() => expect(screen.getByLabelText("Equipe Teste")).toBeChecked());
  fireEvent.click(screen.getByLabelText("Equipe Teste"));
  fireEvent.click(screen.getByRole("button", { name: "Salvar perfis e projeto" }));
  await waitFor(() => expect(rows("niche_authors")).toHaveLength(0));
});
