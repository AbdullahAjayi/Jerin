# Jerin — Shared Lists for Group Chats

Replace messy copy-pasted group chat lists with one live, conflict-free source of truth. Free to use. Open source.

Instead of circulating fragmented messages, overwriting names, or creating duplicate WhatsApp groups, Jerin gives any group a single link that anyone can open and update in seconds—with zero account registration—and cleanly export back into WhatsApp at any time.

---

## Core Promise

> **One link for the group chat. Pick a list type, share the link, and let everyone update it in one place.**

- **Two focused list modes:**
  1. **Open List:** Numbered attendance, excursions, waitlists, or group orders (with optional cap) — plus a **Paste from WhatsApp** importer to rescue an existing chat chain.
  2. **Claim List:** Create open items with per-item spot limits (`1` or more) for **group chat links** (so only one canonical WhatsApp invite link gets created per group), **volunteer roles**, **project topics**, or **lab batches**.
- **Zero account creation:** Participants simply open the link and add their name or claim an open item.
- **Conflict-free concurrency:** Atomic PostgreSQL row locking (`FOR UPDATE`) ensures simultaneous submissions never produce numbered gaps, duplicate claims, or over-subscription.
- **One entry per device (on by default):** Backed by a server-minted `HttpOnly` device cookie and browser participant token checked inside the database transaction—automatically unlocking if an entry is removed.
- **WhatsApp round-trip:** Instant one-tap formatted export:
  ```text
  *Excursion Sign-up*
  Bus leaves 8:00 AM Saturday from the main gate.

  1. Ada Okafor
  2. Tunde Bakare
  3. Emeka Obi

  _37 spots left_

  Join or view live list: https://jerin.app/l/x8k2m9p4
  ```
- **Live sync:** Background polling every 12 seconds keeps everyone synchronized without WebSockets or battery drain.
- **Participant self-removal & organizer controls:** Participants can remove their own entry (when enabled), while organizers get a private management link (saved in `localStorage` for recovery) to close/reopen, edit, bulk-import, or remove entries.
- **Dynamic Open Graph preview:** WhatsApp and social link previews dynamically show the list title, mode, status, and live count.

---

## Technology Stack

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript (strict mode)
- **Database:** Supabase PostgreSQL with custom row-locking RPC (`add_list_entry`)
- **Styling:** Tailwind CSS v4 configured with physical stone paper tokens ([`STYLE_GUIDE.md`](STYLE_GUIDE.md))
- **Validation:** Zod for all server-side request payloads
- **Icons:** Lucide React

---

## Security & Access Control

1. **Zero Client-Side Supabase Access:** Row Level Security (RLS) is enabled on all tables with **zero public/anon policies**. All reads and writes run exclusively server-side via `SUPABASE_SERVICE_ROLE_KEY`.
2. **Cryptographic Hashing:** Creator tokens (`management_token`), browser participant tokens (`participant_token`), and `HttpOnly` device tokens (`jerin_device_id`) are SHA-256 hashed before hitting the database. Hashes are never exposed in client bundles or public APIs.
3. **Strict URL & Input Validation:** All payloads are validated with Zod (`claimUrl` accepts `http://` and `https://` URLs only), and protected lists support optional access codes verified in constant time.
4. **In-Memory Rate Limiting:** Sliding-window IP rate limiting protects list creation, submissions, and access code attempts against spam and brute force.

---

## Quick Start & Setup

### 1. Clone & Install
```bash
git clone https://github.com/your-username/jerin.git
cd jerin
npm install
```

### 2. Configure Environment Variables
Create `.env.local` in the project root with your Supabase project credentials:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key-here
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 3. Run Database Migration
Open your Supabase project's **SQL Editor**, paste the contents of [`lib/db/schema.sql`](lib/db/schema.sql), and run it. The script is idempotent and sets up:
- The `lists` and `list_entries` tables and indexes
- Strict RLS locks
- The `add_list_entry` concurrency-safe RPC function
- A PostgREST schema cache reload (`NOTIFY pgrst, 'reload schema'`)

### 4. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Testing & Verification

Run the automated test suite covering crypto utils, name normalization, WhatsApp formatting, paste import, rate limiting, and concurrent submission / device-lock simulations:

```bash
# Run unit and concurrency tests
npm test

# Run ESLint check
npm run lint

# Run full Next.js production build
npm run build
```

---

## Design System

All components strictly follow [`STYLE_GUIDE.md`](STYLE_GUIDE.md):
- **Canvas:** Warm stone paper (`#FBF9F5`)
- **Ink:** Deep sumi soot (`#191716`) and secondary slate (`#635F5A`)
- **Accent:** Sealing-wax vermilion (`#C83E23`)
- **Numbers:** Tabular monospace (`font-mono tabular-nums`)
- **Mobile Ergonomics:** Single-column max 512px container (`max-w-lg`) with minimum 44px tap targets.
