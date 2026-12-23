# MCSManager-MCP

[MCP (Model Context Protocol)](https://modelcontextprotocol.io/) server for **MCSManager Panel**. It lets AI clients inspect and manage an MCSManager deployment through the Panel HTTP API using a Panel API key.

> **Security model**: this server does **not** connect to daemons directly, does **not** read local `data/` files or the host filesystem, and never bypasses Panel permissions. Every action is sent to Panel with `x-request-api-key`; instance ownership, role checks, path validation and operation audit logs are enforced by Panel itself.

## Features

- Two transports from one codebase:
  - **stdio** — for local AI clients (opencode, Claude Desktop, etc.)
  - **Streamable HTTP** (`POST/GET/DELETE /mcp`) — for remote/multi-user clients
- **15 domain-grouped tools** covering Panel capabilities (instances, files, nodes, users, settings, schedules, Java, Mods, Docker environment, upgrades, exchange API, audit logs).
- **Per-action risk levels** (`read` / `write` / `destructive`):
  - `read` is always allowed.
  - `write` is disabled in read-only mode (`MCSM_READONLY=true`).
  - `destructive` is **disabled by default** and requires `MCSM_ALLOW_DESTRUCTIVE=true`.
- Tool allow-list via `MCSM_TOOLS`.
- Sensitive response fields (`apiKey`, `passWord`, `secret`, `salt`, `token`, `ssoClientSecret`, `rconPassword`, `openFrpToken`, ...) are recursively redacted before returning results to the AI.
- Large tool outputs are truncated to `MCSM_MAX_OUTPUT_CHARS`.
- All logs go to **stderr** (stdout is reserved for the MCP stdio protocol).

## Prerequisites

1. A running MCSManager Panel (default `http://127.0.0.1:23333`).
2. In Panel settings, enable API key access (`enableApiKey`: `true`, or `"ONLY_ADMIN"` for stricter access).
3. Generate a Panel API key for a user/administrator account (Panel UI → user settings → API key). Grant the API key owner only the permissions/instances the AI should be able to manage. It is recommended to enable Panel operation logs.
4. Node.js **>= 18** (Node 22 is recommended, matching MCSManager).

## Install & Build

```bash
cd /home/apnf/MCSManager-MCP
npm install --no-audit --no-fund
npm run build
```

## Standalone (stdio)

```bash
MCSM_PANEL_URL=http://127.0.0.1:23333 \
MCSM_API_KEY=your_panel_api_key \
node dist/index.js
```

Or with CLI arguments:

```bash
node dist/index.js --panel-url http://127.0.0.1:23333 --api-key your_key
```

### Client configuration example

```json
{
  "mcpServers": {
    "mcsmanager": {
      "command": "node",
      "args": ["/home/apnf/MCSManager-MCP/dist/index.js"],
      "env": {
        "MCSM_PANEL_URL": "http://127.0.0.1:23333",
        "MCSM_API_KEY": "your_panel_api_key"
      }
    }
  }
}
```

To allow destructive operations or restrict the visible tool set:

```json
"env": {
  "MCSM_PANEL_URL": "http://127.0.0.1:23333",
  "MCSM_API_KEY": "your_panel_api_key",
  "MCSM_ALLOW_DESTRUCTIVE": "true",
  "MCSM_TOOLS": "overview,instance_query,instance_control,file_manager"
}
```

## Streamable HTTP

```bash
MCSM_PANEL_URL=http://127.0.0.1:23333 \
MCSM_HTTP_HOST=127.0.0.1 \
MCSM_HTTP_PORT=3100 \
node dist/http-main.js
```

Endpoints:

- `POST/GET/DELETE http://<host>:<port>/mcp` — MCP Streamable HTTP endpoint
- `GET http://<host>:<port>/healthz` — health check (no auth)

Authentication:

- **Per-request API key (recommended for multi-user)**: send `Authorization: Bearer <panel_api_key>` or `x-request-api-key: <panel_api_key>`. Each request uses its own identity and Panel enforces that user's permissions.
- **Static fallback key**: set `MCSM_API_KEY`; requests without a header use this key.
- If neither is present, the request is rejected with HTTP 401.

> HTTP mode defaults to binding `127.0.0.1`. For remote access, put it behind a TLS reverse proxy and use per-request API keys. Requests carrying an `Origin` header are validated against an allow-list (defaults to `http(s)://localhost:<port>` and `http(s)://127.0.0.1:<port>`); set `MCSM_HTTP_ALLOWED_ORIGINS` to a comma-separated list (or `*`) if a browser-based client needs a different origin. `MCSM_HTTP_CORS_ORIGIN` is kept as a backward-compatible alias.

## Configuration

| Environment variable | CLI flag | Default | Description |
| --- | --- | --- | --- |
| `MCSM_PANEL_URL` | `--panel-url` | — (required) | Panel base URL, supports path prefix, e.g. `http://127.0.0.1:23333` |
| `MCSM_API_KEY` | `--api-key` | — | Panel API key. Required for stdio; optional static fallback for HTTP |
| `MCSM_READONLY` | `--readonly` | `false` | Block all `write` and `destructive` actions |
| `MCSM_ALLOW_DESTRUCTIVE` | `--allow-destructive` | `false` | Enable `destructive` actions (delete/update settings/upgrade/...) |
| `MCSM_TOOLS` | `--tools` | all tools | Comma-separated tool allow-list, e.g. `overview,file_manager` |
| `MCSM_TIMEOUT_MS` | `--timeout-ms` | `30000` | Default Panel HTTP request timeout |
| `MCSM_MAX_OUTPUT_CHARS` | `--max-output-chars` | `20000` | Max characters returned per tool result |
| `MCSM_HTTP_HOST` | `--http-host` | `127.0.0.1` | HTTP listen address (HTTP mode) |
| `MCSM_HTTP_PORT` | `--http-port` | `3100` | HTTP listen port (HTTP mode) |
| `MCSM_HTTP_ALLOWED_ORIGINS` | — | local origins | Comma-separated allowed `Origin` values for HTTP mode (`*` allows all) |
| `MCSM_HTTP_CORS_ORIGIN` | — | unset | Backward-compatible alias for `MCSM_HTTP_ALLOWED_ORIGINS` |
| `MCSM_DEBUG` | `--debug` | `false` | Verbose debug logs on stderr |

Boolean env values accept `true/false`, `1/0`, `yes/no`, `on/off`.

## Tools

Each tool has an `action` argument plus action-specific parameters. Every tool call is executed against the Panel API (`/api/...`).

| Tool | Actions | Notes |
| --- | --- | --- |
| `overview` | `get`, `operation_logs`, `search_operation_logs` | Admin; Panel overview and audit logs |
| `daemon` | `list`, `instances`, `global_instances`, `system`, `overview`, `connect`, `add`, `update`, `delete` | Admin; `add/update/delete` destructive |
| `instance_query` | `get`, `quick_install_list`, `output_log`, `process_config_list`, `process_config_get`, `async_query` | Read-only inspection |
| `instance_control` | `start`, `stop`, `restart`, `command`, `stop_async`, `run_async`, `kill`, `install_instance` | `kill`/`install_instance` destructive |
| `instance_config` | `update_protected`, `process_config_set` | Write low-privilege config and process config files |
| `instance_admin` | `create`, `update`, `delete`, `multi_start`, `multi_stop`, `multi_restart`, `multi_kill` | Admin; all destructive |
| `file_manager` | `status`, `list`, `read_text`, `write_text`, `mkdir`, `touch`, `copy`, `move`, `delete`, `chmod`, `chmod_batch`, `compress`, `download_from_url`, `stop_download_from_url` | `delete` destructive; paths validated by daemon |
| `schedule` | `list`, `create`, `delete` | `delete` destructive |
| `user_manager` | `list`, `search`, `me`, `create`, `update`, `delete`, `update_self` | `create/update/delete/update_self` destructive |
| `system_settings` | `get`, `update`, `layout_get`, `layout_set`, `layout_reset`, `refresh_business_mode` | `update` destructive |
| `upgrade` | `panel_info`, `daemon_info`, `panel`, `daemon` | `panel/daemon` destructive |
| `environment` | `images`, `containers`, `network_modes`, `progress`, `image_platforms`, `dockerhub_image_platforms`, `create_image`, `delete_image` | Docker; `delete_image` destructive |
| `java_manager` | `list`, `add`, `download`, `using`, `delete` | `delete` destructive |
| `mod_manager` | `mc_versions`, `info`, `search`, `versions`, `list`, `config_files`, `batch_info`, `download`, `stop_transfer`, `toggle`, `delete` | `delete` destructive |
| `exchange` | `ping`, `query_instance`, `buy`, `renew`, `request_buy_instance` | Commercial exchange API; buy/renew destructive |

Use each tool's description in the MCP client to see per-action parameter names. Panels' existing permission checks apply even if `MCSM_ALLOW_DESTRUCTIVE=true`; a non-admin API key cannot call admin endpoints.

### Intentionally not exposed

These Panel routes are excluded for security or because they require binary/streaming/auth flows:

- Session/auth flows: `/auth/login`, `/auth/logout`, `/auth/token`, API key rotation (`/auth/api`), 2FA (`/auth/bind2fa`, `/auth/confirm2fa`), SSO routes
- Install wizard (`/auth/install`, `/overview/install`)
- Arbitrary HTTP proxy/forward (`/instance/forward`, `/auth/proxy`) — avoids SSRF/generic proxy abuse
- Binary upload/download endpoints (`/files/upload`, `/files/download`, `/instance/upload`, `/overview/upload_assets`) — they return daemon websocket credentials; use `file_manager.download_from_url` inside an instance instead
- Real-time terminal WebSocket (`/protected_instance/stream_channel`) — use `instance_query.output_log` and `instance_control.command` instead
- Exchange SSO token generation (`sso_token`, `/exchange/sso`)

## Development

```bash
npm run type-check   # tsc --noEmit
npm test             # vitest run (unit + MCP stdio/HTTP protocol tests)
npm run build        # tsc -> dist/
npm run dev          # tsx src/index.ts (stdio)
npm run dev:http     # tsx src/http-main.ts (HTTP)
```

Project layout:

```
src/
  index.ts           # stdio entry
  http-main.ts       # HTTP entry
  http.ts            # Streamable HTTP handler/server
  server.ts          # McpServer registration (tool schemas/annotations)
  executor.ts        # action dispatch, risk gating, per-action validation
  panel-client.ts    # Panel HTTP client (API key, timeout, error mapping)
  config.ts          # env/CLI config
  polyfill.ts        # Node 18 WebCrypto polyfill for MCP SDK
  utils/             # redaction, formatting/truncation
  tools/             # domain tools (one file per domain) + registry
test/                # vitest tests
```

## License

MIT
