export type AccessDecision = { master: boolean; workspace: { id: string; status: string } | null };
export function accessDestination(
  access: AccessDecision,
): "/master" | "/workspace" | "/access-denied" {
  if (access.master) return "/master";
  if (access.workspace?.status === "active") return "/workspace";
  return "/access-denied";
}
