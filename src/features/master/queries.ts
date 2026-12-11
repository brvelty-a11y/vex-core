import { queryOptions } from "@tanstack/react-query";
import { getMasterData, getWorkspace } from "./master.functions";
export const masterQuery = (
  page = 0,
  search = "",
  status: "all" | "active" | "suspended" = "all",
) =>
  queryOptions({
    queryKey: ["master", page, search, status],
    queryFn: () => getMasterData({ data: { page, search, status } }),
  });
export const workspaceQuery = (id: string) =>
  queryOptions({
    queryKey: ["master", "workspace", id],
    queryFn: () => getWorkspace({ data: { id } }),
  });
