import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/auth")({
  beforeLoad: () => {
    throw redirect({ to: "/" });
  },
  head: () => ({
    meta: [
      { title: "VEX — Login" },
      { name: "description", content: "Faça login na plataforma VEX." },
      { property: "og:title", content: "VEX — Login" },
      { property: "og:description", content: "Acesso à plataforma VEX." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});
