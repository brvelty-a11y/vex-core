<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## VEX application rules
- Keep authentication, Master operations, Workspace views and shared UI in focused feature folders; this separates trust boundaries without a generic administration framework.
- Use authenticated TanStack server functions for application reads and administrative writes with user-scoped RLS clients; this keeps permissions effective outside the UI.
- Put signed-in pages under the client-only `_authenticated` layout and keep login/recovery public; browser sessions cannot be validated by SSR route guards.
- Store platform roles separately from profiles and Workspace membership; editable identity fields must never grant platform privileges.
- Apply schema changes through Lovable migrations and test tenant isolation through real authenticated Data API calls; visual hiding is not an authorization test.
- Grant the first Master only through the backend-only database function that locks `platform_state`, from a link-opened session of the authorized account; a single atomic step prevents a second Master and nothing in app code may reopen initialization.
- Keep public auth endpoints answering identically for every e-mail and state; differing answers would reveal accounts or the platform's administrative state.
