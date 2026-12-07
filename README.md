# Jerin — Shared Lists for Group Chats

**Jerin** is a fast, mobile-first utility designed to solve the chaos of maintaining shared lists in messaging platforms like WhatsApp.

Instead of circulating fragmented messages, overwriting entries, or copying outdated lists, Jerin gives groups a single, conflict-free source of truth that anyone can join in seconds with zero account registration—and cleanly copy back into WhatsApp at any time.

---

## ⚡ Core Promise

> **One link for the group chat. Pick a list type, share the link, and let everyone update it in one place.**

- **Two focused list modes:**
  1. **Open List:** Numbered attendance, excursions, football squads, or waitlists (with optional cap) — plus a **Paste from WhatsApp** importer to rescue an existing chat chain.
  2. **Claim List:** Create open positions or roles (volunteer roles, potluck items, shift/presentation slots) and set how many people can claim each one before it fills up.
- **Zero account creation:** Participants simply open the link and add their entry.
- **Conflict-free concurrency:** Atomic PostgreSQL row locking ensures that simultaneous submissions never produce numbered gaps, collisions, or over-subscription.
- **WhatsApp round-trip:** Instant one-tap formatted export:
  ```text
  *CSC 301 Excursion List*
  Bus departs at 8:00 AM sharp.

  1. Ada Okafor
  2. Tunde Bakare
  3. Emeka Obi

  Join or view live list: https://jerin.app/l/x8k2m9p4
  ```
- **Live sync:** Gentle background polling every 12 seconds keeps participants synchronized without WebSockets or battery drain.
- **Participant self-removal:** Devices retain a private browser token allowing participants to remove their own entries if enabled, without hard-locking them from adding friends.
- **Creator recovery:** Stored in `localStorage` so organizers never lose their private management links.
- **Dynamic Open Graph preview:** High-trust WhatsApp and social media preview card dynamically displaying list title, capacity count, and open/closed status.

---

## 🛠️ Technology Stack

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript (strict mode)
- **Database:** Supabase PostgreSQL with custom row-locking RPC
- **Styling:** Tailwind CSS v4 configured with physical stone paper tokens (`STYLE_GUIDE.md`)
- **Validation:** Zod for all server-side request payloads
- **Icons:** Lucide React (tactile, minimalist)

---

## 🔒 Security & Access Control

1. **Zero Client-Side Supabase Access:** Row Level Security (RLS) is enabled on all tables with **zero public/anon policies**. All reads and writes are strictly executed server-side via `SUPABASE_SERVICE_ROLE_KEY`.
2. **Cryptographic Hashing:** Private creator tokens (`management_token`) and device tokens (`participant_token`) are SHA-256 hashed before hitting the database. Hashes are never exposed in client bundles or public APIs.
3. **In-Memory Rate Limiting:** Self-contained sliding-window IP rate limiting protects list creation, name submission, and access code attempts against automated spam and brute force.

---

## 🚀 Quick Start & Setup

### 1. Clone & Install
```bash
git clone https://github.com/your-username/jerin.git
cd jerin
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```
Fill in your Supabase project credentials:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key-here
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 3. Run Database Migration
Open your Supabase project's **SQL Editor**, paste the contents of [`lib/db/schema.sql`](file:///Users/linuxabdul/codes/jerin/lib/db/schema.sql), and run it. This creates:
- The `lists` table and index
- The `list_entries` table and compound index
- Strict RLS locks
- The `add_list_entry` concurrency-safe RPC function

### 4. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## 🧪 Testing & Verification

Run the automated test suite covering crypto utils, name normalization, WhatsApp markdown formatting, rate limiting, and concurrent submission simulations:

```bash
# Run unit and concurrency tests
npm test

# Run ESLint check
npm run lint

# Run full Next.js production build
npm run build
```

---

## 🎨 Design System

All components strictly follow [`STYLE_GUIDE.md`](file:///Users/linuxabdul/codes/jerin/STYLE_GUIDE.md):
- **Canvas:** Warm stone paper (`#FBF9F5`)
- **Ink:** Deep sumi soot (`#191716`) and secondary slate (`#635F5A`)
- **Accent:** Sealing-wax vermilion (`#C83E23`)
- **Numbers:** Tabular monospace (`font-mono tabular-nums`)
- **Mobile Ergonomics:** Single-column max 512px container (`max-w-lg`) with minimum 44px tap targets.
