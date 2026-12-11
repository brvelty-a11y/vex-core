import { queryOptions } from "@tanstack/react-query";
import { getAccess } from "./auth.functions";
export const accessQuery = queryOptions({
  queryKey: ["access"],
  queryFn: () => getAccess(),
  staleTime: 0,
});
