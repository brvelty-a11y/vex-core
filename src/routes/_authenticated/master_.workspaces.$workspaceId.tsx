import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { accessQuery } from "@/features/auth/queries";
import { workspaceQuery } from "@/features/master/queries";
import { WorkspaceDetail } from "@/features/master/workspace-detail";
export const Route = createFileRoute("/_authenticated/master_/workspaces/$workspaceId")({
  loader: async ({ context, params }) => {
    if (!z.string().uuid().safeParse(params.workspaceId).success) throw notFound();
    const access = await context.queryClient.fetchQuery(accessQuery);
    if (!access.master) throw redirect({ to: "/access-denied" });
    await context.queryClient.ensureQueryData(workspaceQuery(params.workspaceId));
  },
  head: () => ({
    meta: [
      { title: "VEX Master — Detalhes do Workspace" },
      { name: "description", content: "Dados, responsável e situação de um Workspace do VEX." },
      { property: "og:title", content: "VEX Master — Detalhes do Workspace" },
      { property: "og:description", content: "Administração de um Workspace na plataforma VEX." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  errorComponent: () => <p className="p-8">Não foi possível carregar o Workspace.</p>,
  notFoundComponent: () => <p className="p-8">Workspace não encontrado.</p>,
  component: Page,
});
function Page() {
  const { workspaceId } = Route.useParams();
  return <WorkspaceDetail id={workspaceId} />;
}
