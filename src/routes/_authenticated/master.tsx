import { createFileRoute, redirect } from "@tanstack/react-router";
import { accessQuery } from "@/features/auth/queries";
import { masterQuery } from "@/features/master/queries";
import { MasterList } from "@/features/master/master-list";
export const Route = createFileRoute("/_authenticated/master")({
  loader: async ({ context }) => {
    const access = await context.queryClient.fetchQuery(accessQuery);
    if (!access.master) throw redirect({ to: "/access-denied" });
    await context.queryClient.ensureQueryData(masterQuery());
  },
  head: () => ({
    meta: [
      { title: "VEX Master — Workspaces" },
      { name: "description", content: "Administração central dos Workspaces da plataforma VEX." },
      { property: "og:title", content: "VEX Master — Workspaces" },
      { property: "og:description", content: "Ambiente administrativo da plataforma VEX." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MasterList,
});
