-- ==============================================================================
-- Jerin Database Schema & Concurrency Strategy
-- PostgreSQL / Supabase Migration
--
-- Supports Open Lists (signup) and Claim Lists (slots).
-- Idempotent: safe to run on a fresh project or re-run on an existing DB.
-- ==============================================================================

-- 1. Enable pgcrypto for UUID generation if not already active
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. Lists Table
CREATE TABLE IF NOT EXISTS lists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  public_id TEXT NOT NULL UNIQUE,
  creator_name TEXT,
  title TEXT NOT NULL,
  description TEXT,
  access_code TEXT,
  management_token_hash TEXT NOT NULL,
  max_entries INTEGER CHECK (max_entries IS NULL OR max_entries > 0),
  allow_duplicates BOOLEAN NOT NULL DEFAULT false,
  allow_self_removal BOOLEAN NOT NULL DEFAULT true,
  one_per_device BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'CLOSED', 'DELETED')) DEFAULT 'ACTIVE',
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2b. List kind, config & device limit
--   kind   : 'signup' (Open List) | 'slots' (Claim List)
--   config : for 'slots' -> { "requireLink": false, "slots": [{ "key": "s1", "label": "Group 1", "capacity": 1 }] }
ALTER TABLE lists ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'signup';
ALTER TABLE lists ADD COLUMN IF NOT EXISTS config JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE lists ADD COLUMN IF NOT EXISTS one_per_device BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE lists ALTER COLUMN one_per_device SET DEFAULT true;

ALTER TABLE lists DROP CONSTRAINT IF EXISTS lists_kind_check;
ALTER TABLE lists
  ADD CONSTRAINT lists_kind_check CHECK (kind IN ('signup', 'slots'));

-- Index for ultra-fast lookup by public_id
CREATE INDEX IF NOT EXISTS idx_lists_public_id ON lists (public_id);

-- 3. List Entries Table
CREATE TABLE IF NOT EXISTS list_entries (
  id BIGSERIAL PRIMARY KEY,
  list_id UUID NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  normalized_name TEXT NOT NULL,
  participant_token_hash TEXT NOT NULL,
  device_token_hash TEXT,
  claim_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE list_entries ADD COLUMN IF NOT EXISTS slot_key TEXT;
ALTER TABLE list_entries ADD COLUMN IF NOT EXISTS device_token_hash TEXT;
ALTER TABLE list_entries ADD COLUMN IF NOT EXISTS claim_url TEXT;

-- Compound index for deterministic, gap-free chronological ordering
CREATE INDEX IF NOT EXISTS idx_list_entries_list_id_order ON list_entries (list_id, created_at ASC, id ASC);

-- Index for normalized name duplicate checks within a list
CREATE INDEX IF NOT EXISTS idx_list_entries_normalized ON list_entries (list_id, normalized_name);

-- Index for per-item capacity checks
CREATE INDEX IF NOT EXISTS idx_list_entries_slot ON list_entries (list_id, slot_key);

-- Indexes for one-per-device checks
CREATE INDEX IF NOT EXISTS idx_list_entries_participant ON list_entries (list_id, participant_token_hash);
CREATE INDEX IF NOT EXISTS idx_list_entries_device ON list_entries (list_id, device_token_hash);

-- 4. Row Level Security (RLS) - Explicit Zero Public/Anon Policies
ALTER TABLE lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE list_entries ENABLE ROW LEVEL SECURITY;

-- 5. Atomic Insertion RPC Function
DROP FUNCTION IF EXISTS add_list_entry(TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS add_list_entry(TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS add_list_entry(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS add_list_entry(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INTEGER, NUMERIC, TEXT);

CREATE OR REPLACE FUNCTION add_list_entry(
  p_public_id TEXT,
  p_name TEXT,
  p_normalized_name TEXT,
  p_participant_token_hash TEXT,
  p_slot_key TEXT DEFAULT NULL,
  p_device_token_hash TEXT DEFAULT NULL,
  p_claim_url TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_list lists%ROWTYPE;
  v_current_count INTEGER;
  v_new_entry list_entries%ROWTYPE;
  v_slot JSONB;
  v_slot_capacity INTEGER;
  v_slot_count INTEGER;
BEGIN
  -- A. Lock the parent list row with FOR UPDATE to prevent race conditions
  SELECT * INTO v_list
  FROM lists
  WHERE public_id = p_public_id
  FOR UPDATE;

  IF NOT FOUND OR v_list.status = 'DELETED' THEN
    RETURN jsonb_build_object('success', false, 'error', 'LIST_NOT_FOUND');
  END IF;

  IF v_list.status = 'CLOSED' THEN
    RETURN jsonb_build_object('success', false, 'error', 'LIST_CLOSED');
  END IF;

  -- B. Dynamic expiration evaluation
  IF v_list.expires_at IS NOT NULL AND v_list.expires_at <= now() THEN
    RETURN jsonb_build_object('success', false, 'error', 'LIST_EXPIRED');
  END IF;

  -- C. One-entry-per-device check (when enabled by the organizer)
  IF v_list.one_per_device THEN
    PERFORM 1 FROM list_entries
    WHERE list_id = v_list.id
      AND (
        participant_token_hash = p_participant_token_hash
        OR (p_device_token_hash IS NOT NULL AND device_token_hash = p_device_token_hash)
      )
    LIMIT 1;

    IF FOUND THEN
      RETURN jsonb_build_object('success', false, 'error', 'DEVICE_ALREADY_JOINED');
    END IF;
  END IF;

  SELECT count(*) INTO v_current_count FROM list_entries WHERE list_id = v_list.id;

  -- D. Mode-specific rules
  IF v_list.kind = 'slots' THEN
    SELECT s INTO v_slot
    FROM jsonb_array_elements(COALESCE(v_list.config -> 'slots', '[]'::jsonb)) AS s
    WHERE s ->> 'key' = p_slot_key
    LIMIT 1;

    IF v_slot IS NULL THEN
      RETURN jsonb_build_object('success', false, 'error', 'INVALID_SLOT');
    END IF;

    IF COALESCE((v_list.config ->> 'requireLink')::BOOLEAN, false) = true
       AND NULLIF(btrim(COALESCE(p_claim_url, '')), '') IS NULL THEN
      RETURN jsonb_build_object('success', false, 'error', 'INVALID_LINK');
    END IF;

    v_slot_capacity := NULLIF(v_slot ->> 'capacity', '')::INTEGER;
    SELECT count(*) INTO v_slot_count
    FROM list_entries WHERE list_id = v_list.id AND slot_key = p_slot_key;

    IF v_slot_capacity IS NOT NULL AND v_slot_count >= v_slot_capacity THEN
      RETURN jsonb_build_object('success', false, 'error', 'SLOT_FULL');
    END IF;

    IF NOT v_list.allow_duplicates THEN
      PERFORM 1 FROM list_entries
      WHERE list_id = v_list.id AND slot_key = p_slot_key AND normalized_name = p_normalized_name;
      IF FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'DUPLICATE_NAME');
      END IF;
    END IF;
  ELSE
    -- Open List (signup)
    IF v_list.max_entries IS NOT NULL AND v_current_count >= v_list.max_entries THEN
      RETURN jsonb_build_object('success', false, 'error', 'LIST_FULL');
    END IF;

    IF NOT v_list.allow_duplicates THEN
      PERFORM 1 FROM list_entries
      WHERE list_id = v_list.id AND normalized_name = p_normalized_name;
      IF FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'DUPLICATE_NAME');
      END IF;
    END IF;
  END IF;

  -- E. Insert entry deterministically
  INSERT INTO list_entries (
    list_id, name, normalized_name, participant_token_hash, device_token_hash, claim_url, created_at, slot_key
  )
  VALUES (
    v_list.id, p_name, p_normalized_name, p_participant_token_hash, p_device_token_hash,
    CASE WHEN v_list.kind = 'slots' THEN NULLIF(btrim(p_claim_url), '') END,
    clock_timestamp(),
    CASE WHEN v_list.kind = 'slots' THEN p_slot_key END
  )
  RETURNING * INTO v_new_entry;

  RETURN jsonb_build_object(
    'success', true,
    'entry', jsonb_build_object(
      'id', v_new_entry.id,
      'name', v_new_entry.name,
      'created_at', v_new_entry.created_at,
      'slot_key', v_new_entry.slot_key,
      'claim_url', v_new_entry.claim_url
    ),
    'current_count', v_current_count + 1
  );
END;
$$;

-- Refresh PostgREST schema cache so new columns & RPC parameters work immediately
-- 6. Feature Requests / Suggestion Slips Table
CREATE TABLE IF NOT EXISTS feature_requests (
  id BIGSERIAL PRIMARY KEY,
  category TEXT NOT NULL CHECK (category IN ('list_rule', 'whatsapp', 'organizer', 'other')) DEFAULT 'other',
  message TEXT NOT NULL,
  author_name TEXT,
  contact TEXT,
  page_path TEXT,
  device_token_hash TEXT,
  status TEXT NOT NULL CHECK (status IN ('NEW', 'PLANNED', 'SHIPPED', 'ARCHIVED')) DEFAULT 'NEW',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_feature_requests_created_at ON feature_requests (created_at DESC);

CREATE TABLE IF NOT EXISTS feature_request_votes (
  request_id BIGINT NOT NULL REFERENCES feature_requests(id) ON DELETE CASCADE,
  device_token_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (request_id, device_token_hash)
);

-- Strict RLS: zero anon/public policies (server-side service role only)
ALTER TABLE feature_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE feature_request_votes ENABLE ROW LEVEL SECURITY;

-- Refresh PostgREST schema cache so new tables, columns & RPC parameters work immediately
NOTIFY pgrst, 'reload schema';
