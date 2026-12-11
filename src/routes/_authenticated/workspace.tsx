import { createFileRoute, redirect } from "@tanstack/react-router";
import { accessQuery } from "@/features/auth/queries";
import { WorkspacePage } from "@/features/workspace/workspace-page";
export const Route = createFileRoute("/_authenticated/workspace")({
  loader: async ({ context }) => {
    const access = await context.queryClient.fetchQuery(accessQuery);
    if (!access.workspace || access.workspace.status !== "active")
      throw redirect({ to: "/access-denied" });
  },
  head: () => ({
    meta: [
      { title: "VEX — Meu Workspace" },
      { name: "description", content: "Seu ambiente de trabalho na plataforma VEX." },
      { property: "og:title", content: "VEX — Meu Workspace" },
      { property: "og:description", content: "Ambiente de trabalho da sua equipe." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WorkspacePage,
});
