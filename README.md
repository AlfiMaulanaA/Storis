# Storis — Self-Hosted Personal NAS & Drive Workspace

**Storis** is a lightweight, single-owner **Network Attached Storage (NAS)** web application with a clean **Google Drive–inspired interface**, designed for local-network (LAN) homelabs and personal servers. It stores your files directly on disk (`/data`) and tracks metadata, trash retention, starred items, share links, and activity logs in an embedded SQLite database (`/meta/storis.db`).

---

## App Previews

### Workspace — Light Mode
![Storis Drive Light Mode](docs/screenshots/drive-light.png)

### Workspace — Dark Mode
![Storis Drive Dark Mode](docs/screenshots/drive-dark.png)

### Server Status & Activity Logs
![Storis Server Status Modal](docs/screenshots/server-status.png)

### Owner Sign-In
![Storis Login Page](docs/screenshots/login.png)

---

## Architecture

```mermaid
flowchart LR
    Client["LAN Clients (Browser / WebDAV)"] --> Proxy["Nginx Reverse Proxy (storis.local.server)"]
    Proxy --> App["Storis Next.js 15 App (:3095 -> :3000)"]
    App --> Auth["HMAC-SHA256 Session Cookie + scrypt Password"]
    App --> Guard["Path Traversal Guard & Disk Quota Cap"]
    Guard --> Disk["/data (Files, Uploads, Trash)"]
    App --> DB["/meta/storis.db (SQLite WAL)"]
```

- **Direct-to-Disk Storage**: Files and folders live as standard files under `STORIS_DATA_ROOT` (`/data` in Docker), so your data is never locked inside proprietary blobs and can be backed up with `rsync`, `restic`, or `borg`.
- **SQLite WAL Metadata**: Settings, password overrides, starred paths, file tags, smart filters, version history, trash metadata, upload sessions, share tokens, dropzone requests, and audit logs are stored in `STORIS_META_ROOT/storis.db`.
- **Encrypted Vault & Version Snapshots**: AES-256-GCM encrypted vault files (`STORIS_META_ROOT/vault/`) and file version snapshots (`STORIS_META_ROOT/versions/`) live in `STORIS_META_ROOT` so they remain isolated from regular `/data` folder listings.

---

## Features

### File & Folder Management
- **Grid & List Views**: Switch between visual card grid (with live image thumbnails) and compact detail table.
- **Full File Operations**: Create folders, create plain-text/Markdown files, **in-browser text editor** (for text/JSON/CSV/MD), rename, duplicate, drag-and-drop move into folders, or move via folder picker modal.
- **Media & Document Previews**: Inline preview modal for images (PNG, JPG, WebP, SVG, GIF), video/audio playback with HTTP Range streaming, PDFs, and text/code files with keyboard navigation (`←` / `→`, `Esc`).
- **Context Menu & Multi-Select**: 3-dot action menu on every item plus multi-select checkboxes and keyboard shortcuts (`/` to search, `Delete`/`Backspace` to trash, `Esc` to clear selection).

### Media, Rich Previews & Gallery Lightbox
- **Rich Text, Markdown, CSV & Code Preview**: Renders `.md` files with formatted headings, lists, blockquotes, links, and code blocks (with a `Rich` / `Raw` toggle), `.csv` files as interactive tables, and code/JSON files with line numbers.
- **Gallery Lightbox**: View images with `Fit` / `100%` zoom toggle, natural resolution (`W×H`), keyboard navigation (`←` / `→`), and a clickable thumbnail strip of sibling images.
- **Video, Audio & PDF Streaming**: HTTP Range streaming for video/audio playback and inline PDF viewing.

### Command Palette, Search, Tags & Smart Filters
- **Command Palette (`Ctrl+K` / `Cmd+K`)**: Instant keyboard-driven search across files/folders and quick actions (New Folder, Open Vault, Dropzone Links, Toggle Dark Mode, Server Status, etc.).
- **Instant Search & Filtering**: Filter by file type (Folders, Images, Videos, Audio, Documents, Archives), modified date range (Today, Last 7 days, Last 30 days, This year, Custom range), and sort order (Name A–Z/Z–A, Newest/Oldest, Largest/Smallest).
- **Tags & Smart Filters**: Assign `#tags` to any file/folder, filter by tag from the sidebar, and save search/filter combinations as one-click **Smart Filters**.
- **Rich Sidebar**: Quick access to **My Drive**, **All Files**, **Recent**, **Starred**, **Encrypted Vault**, **Upload Requests**, **Duplicate Files**, **Server Status**, **Categories**, **Smart Filters**, **Tags**, expandable **Folders**, plus **Trash** and **Sign out** pinned at the bottom.

### File Version History, Encrypted Vault & Dropzone
- **File Version History & Rollback**: Automatically snapshots previous file versions (up to 10 per file) whenever a file is edited in-browser, overwritten via upload, or updated via WebDAV `PUT` — with one-click reversible restore.
- **Encrypted Vault (`AES-256-GCM`)**: Dedicated locked storage protected by a second PIN/passphrase (`scrypt` key derivation per file, 30-minute sliding in-memory unlock session).
- **Upload Request Links (Dropzone)**: Generate shareable `/drop/<token>` links with optional PIN and expiration so anyone on your LAN can upload files into a target folder without seeing anything else in your Drive (collisions auto-rename).

### Chunked Uploads & ZIP Import / Export
- **Resumable 5 MB Chunked Uploads**: Upload large files, entire folders, or drag-and-drop files directly into the workspace with real-time progress tracking.
- **ZIP Export & Import**: Export any folder or multi-selection as a streaming `.zip` archive, or import `.zip` archives with Zip-Slip path validation.

### Trash, Starred, Duplicates & Share Links
- **Soft-Delete Trash**: Deleted items move to `.storis-trash` with original path metadata, one-click Restore, Permanent Delete, Empty Trash, and configurable auto-purge retention (`0`, `7`, `14`, `30`, or `90` days).
- **Starred Favorites**: Pin important files and folders with a visual star badge and dedicated **Starred** view.
- **Duplicate File Scanner**: SHA-256 content hashing groups identical files across your drive so you can reclaim space safely.
- **Share Links**: Generate time-limited download links (`/share/<token>`) with optional PIN protection and one-click copy (works on both HTTPS and local HTTP LAN origins via `navigator.clipboard` + `execCommand` fallback).

### NAS Administration, WebDAV & Localization
- **Configurable Storage Quota**: Cap usable storage (default `80%`, adjustable up to `100%` in Settings) based on host filesystem `statfs`.
- **Owner Password Management**: Change the login password directly from **Settings** (stored as salted `scrypt` hash in SQLite).
- **Server Health & Audit Logs**: View container hostname, platform, memory usage, CPU load average, uptime, storage breakdown by category, and recent activity logs.
- **Built-in WebDAV Endpoint**: Mount `/api/webdav` as a network drive on macOS, Windows, or Linux.
- **Light / Dark Mode & Bilingual UI**: Instant Light/Dark theme toggle (`storis_theme`) and English / Indonesian (`EN` / `ID`, `storis_locale`) persisted in `localStorage`.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 15 (App Router + Pages API for WebDAV), React 19, TypeScript |
| Styling | Tailwind CSS v4 (class-based `dark:` mode) |
| Database | SQLite (`better-sqlite3` in WAL mode) |
| Archives | `archiver` (streaming ZIP export), `yauzl` (safe ZIP import) |
| Auth & Crypto | Node `crypto` (`scryptSync`, `timingSafeEqual`, HMAC-SHA256 cookies) |
| Testing | Vitest |
| Deployment | Docker (`node:24-slim` multi-stage standalone build) + Nginx |

---

## Directory Structure

```text
├── deploy/
│   └── nginx-storis.conf       # Reverse proxy config for storis.local.server
├── docs/
│   └── screenshots/            # UI preview screenshots
├── src/
│   ├── app/
│   │   ├── api/                # REST API routes (auth, files, versions, vault, tags, smart-filters, drop, share, trash, uploads, zip)
│   │   ├── drop/[token]/       # Public LAN upload dropzone page
│   │   ├── login/page.tsx      # Owner login page
│   │   ├── share/[token]/      # Public/PIN-protected share download page
│   │   └── page.tsx            # Main Drive workspace
│   ├── components/             # UI components (TopBar, Sidebar, FileWorkspace, RichPreview, Vault, Dropzone, CommandPalette, modals)
│   ├── lib/                    # Core services (fs-guard, file-service, version, vault, tag, dropzone, quota, auth, db, webdav, zip)
│   ├── pages/api/webdav/       # WebDAV handler (/api/webdav)
│   └── middleware.ts           # Edge session verification & route protection
├── tests/lib/                  # Vitest unit & integration test suites
├── docker-compose.yml          # Local Docker NAS service definition
└── Dockerfile                  # Multi-stage production container build
```

---

## API Endpoints

| Endpoint | Methods | Purpose |
| --- | --- | --- |
| `/api/auth/login`, `/api/auth/logout` | `POST` | Authenticate owner password & manage session cookie |
| `/api/files` | `GET`, `POST`, `PATCH`, `DELETE` | List directory, create folder/file, rename/move, move to trash |
| `/api/files/content` | `GET`, `PUT` | Stream/download file (with Range support) or save edited text |
| `/api/files/search` | `GET` | Search & filter by query, type, date range, and sort order |
| `/api/files/duplicate`, `/api/files/duplicates` | `POST`, `GET` | Duplicate an item or scan drive for SHA-256 duplicates |
| `/api/uploads`, `/api/uploads/[uploadId]` | `POST`, `PUT`, `DELETE` | Initialize, stream 5 MB chunks, and finalize/abort uploads |
| `/api/zip/export`, `/api/zip/import` | `POST` | Stream multi-item ZIP download or extract uploaded ZIP |
| `/api/trash` | `GET`, `POST`, `DELETE` | List trash, restore items, or permanently delete / empty trash |
| `/api/starred` | `GET`, `POST` | List or toggle starred paths |
| `/api/share`, `/api/share/[token]` | `GET`, `POST`, `DELETE` | Create/revoke share links & verify PIN / download |
| `/api/drop`, `/api/drop/[token]` | `GET`, `POST`, `DELETE` | Create/revoke upload request links & receive Dropzone uploads |
| `/api/versions` | `GET`, `POST`, `DELETE` | List file version snapshots, restore previous version, or delete |
| `/api/vault`, `/api/vault/[id]` | `GET`, `POST`, `PUT`, `DELETE` | Setup/unlock/lock AES-256-GCM Vault & upload/download/delete items |
| `/api/tags`, `/api/smart-filters` | `GET`, `POST`, `DELETE` | Manage file `#tags`, filter by tag, and save/delete Smart Filters |
| `/api/quota`, `/api/settings`, `/api/server/status` | `GET`, `PATCH` | Disk quota stats, quota/retention/password settings, host health |
| `/api/webdav` | WebDAV | `OPTIONS`, `PROPFIND`, `GET`, `PUT`, `MKCOL`, `DELETE`, `MOVE`, `COPY` |

---

## Security Model

1. **Authentication**: Single-owner password verified with `scrypt` + `crypto.timingSafeEqual`. Sessions use `HttpOnly`, `SameSite=Lax` HMAC-SHA256 signed cookies (`storis_session`) verified in Next.js Edge middleware.
2. **Path Traversal Protection**: `src/lib/fs-guard.ts` canonicalizes paths with `path.resolve` + `fs.realpathSync`, rejects null bytes, `..`, reserved internal folders (`.storis-trash`, `.storis-tmp`), and symlinks escaping `STORIS_DATA_ROOT`.
3. **Quota Enforcement**: `src/lib/quota.ts` checks disk capacity before uploads, folder creation, file duplication, and ZIP imports so the host disk cannot be accidentally filled past the configured cap.
4. **LAN-Only Binding**: By default `docker-compose.yml` binds `127.0.0.1:3095:3000`, intended to be exposed on your LAN via Nginx (`storis.local.server`) or Tailscale/WireGuard.

---

## Getting Started

### 1. Local Development (Node.js)

```bash
npm install
export STORIS_DATA_ROOT=./dev-storage
export STORIS_META_ROOT=./dev-meta
export STORIS_PASSWORD=storis-local-pass
export STORIS_SESSION_SECRET=$(openssl rand -hex 32)
npm run dev
```

Open `http://localhost:3000`.

### 2. Docker Compose (Recommended for NAS / Homelab)

Edit `docker-compose.yml` to point `./dev-storage:/data` and `./dev-meta:/meta` to your NAS storage paths and set a strong `STORIS_PASSWORD` and `STORIS_SESSION_SECRET`, then run:

```bash
docker compose up -d --build
```

The container listens on `127.0.0.1:3095` by default.

### 3. Local LAN Domain (`storis.local.server`) via Nginx

A ready-to-use Nginx configuration is provided at [`deploy/nginx-storis.conf`](deploy/nginx-storis.conf) with `client_max_body_size 0` for large uploads and WebDAV support:

```bash
sudo cp deploy/nginx-storis.conf /etc/nginx/sites-available/storis.conf
sudo ln -s /etc/nginx/sites-available/storis.conf /etc/nginx/sites-enabled/storis.conf
sudo nginx -t && sudo systemctl reload nginx
```

Add `127.0.0.1 storis.local.server` (or your server's LAN IP) to `/etc/hosts` or your local router DNS, then visit `http://storis.local.server`.

### 4. Mounting via WebDAV

Use your server URL `http://storis.local.server/api/webdav` (username: `owner`, password: your Storis password):
- **macOS Finder**: `Cmd + K` -> `http://storis.local.server/api/webdav`
- **Linux (GNOME Files / Nautilus)**: Connect to Server -> `dav://storis.local.server/api/webdav`
- **Windows**: Map Network Drive -> `http://storis.local.server/api/webdav` (requires BasicAuth enabled for HTTP or an HTTPS reverse proxy)

---

## Verification & Testing

Run TypeScript type-checking and the Vitest suite:

```bash
npx tsc --noEmit --incremental false
npm test
```
