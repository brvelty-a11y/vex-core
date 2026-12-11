import { createFileRoute } from "@tanstack/react-router";
import { LoginPage } from "@/features/auth/login";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "VEX — Acesse seu Workspace" },
      {
        name: "description",
        content: "Acesso seguro à plataforma VEX de gestão de equipes e Workspaces.",
      },
      { property: "og:title", content: "VEX — Acesse seu Workspace" },
      { property: "og:description", content: "Entre no seu espaço de trabalho VEX." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginPage,
});
