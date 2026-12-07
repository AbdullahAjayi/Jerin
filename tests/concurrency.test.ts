import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeName } from '../lib/utils/crypto.ts';

interface SimulatedList {
  id: string;
  status: 'ACTIVE' | 'CLOSED' | 'DELETED';
  max_entries: number | null;
  allow_duplicates: boolean;
  one_per_device: boolean;
  expires_at: Date | null;
  entries: Array<{
    id: number;
    name: string;
    normalized_name: string;
    participant_token_hash: string;
    device_token_hash: string | null;
  }>;
}

// Emulates Postgres atomic row-locking execution of add_list_entry
class AtomicListDatabase {
  private lists = new Map<string, SimulatedList>();
  private nextId = 1;
  // Mutex lock to simulate Postgres SELECT ... FOR UPDATE
  private locks = new Map<string, Promise<void>>();

  createList(id: string, options: Partial<SimulatedList>) {
    this.lists.set(id, {
      id,
      status: options.status || 'ACTIVE',
      max_entries: options.max_entries ?? null,
      allow_duplicates: options.allow_duplicates ?? false,
      one_per_device: options.one_per_device ?? false,
      expires_at: options.expires_at ?? null,
      entries: [],
    });
  }

  async addEntry(
    listId: string,
    name: string,
    tokens: { participantHash?: string; deviceHash?: string | null } = {}
  ): Promise<{ success: boolean; error?: string; entryId?: number }> {
    const participantHash = tokens.participantHash ?? `pt_${this.nextId}`;
    const deviceHash = tokens.deviceHash ?? null;

    // Acquire mutex (equivalent to Postgres FOR UPDATE row lock)
    while (this.locks.has(listId)) {
      await this.locks.get(listId);
    }

    let releaseLock: () => void = () => {};
    const lockPromise = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });
    this.locks.set(listId, lockPromise);

    try {
      const list = this.lists.get(listId);
      if (!list || list.status === 'DELETED') {
        return { success: false, error: 'LIST_NOT_FOUND' };
      }
      if (list.status === 'CLOSED') {
        return { success: false, error: 'LIST_CLOSED' };
      }
      if (list.expires_at && list.expires_at <= new Date()) {
        return { success: false, error: 'LIST_EXPIRED' };
      }
      if (list.one_per_device) {
        const already = list.entries.some(
          (e) =>
            e.participant_token_hash === participantHash ||
            (deviceHash !== null && e.device_token_hash === deviceHash)
        );
        if (already) {
          return { success: false, error: 'DEVICE_ALREADY_JOINED' };
        }
      }
      if (list.max_entries !== null && list.entries.length >= list.max_entries) {
        return { success: false, error: 'LIST_FULL' };
      }

      const normalized = normalizeName(name);
      if (!list.allow_duplicates) {
        const exists = list.entries.some((e) => e.normalized_name === normalized);
        if (exists) {
          return { success: false, error: 'DUPLICATE_NAME' };
        }
      }

      // Atomic insert
      const newEntry = {
        id: this.nextId++,
        name,
        normalized_name: normalized,
        participant_token_hash: participantHash,
        device_token_hash: deviceHash,
      };
      list.entries.push(newEntry);
      return { success: true, entryId: newEntry.id };
    } finally {
      this.locks.delete(listId);
      releaseLock();
    }
  }

  removeEntry(listId: string, entryId: number) {
    const list = this.lists.get(listId);
    if (!list) return;
    list.entries = list.entries.filter((e) => e.id !== entryId);
  }

  getEntries(listId: string) {
    return this.lists.get(listId)?.entries || [];
  }
}

test('Concurrency Simulation: Prevents over-subscription when max_entries is capped', async () => {
  const db = new AtomicListDatabase();
  const listId = 'capped-list-1';
  db.createList(listId, { max_entries: 5, allow_duplicates: true });

  // Simulate 15 people simultaneously submitting names at the exact same millisecond
  const submissionPromises = Array.from({ length: 15 }, (_, i) =>
    db.addEntry(listId, `Participant ${i + 1}`)
  );

  const results = await Promise.all(submissionPromises);

  const successes = results.filter((r) => r.success);
  const fullErrors = results.filter((r) => !r.success && r.error === 'LIST_FULL');

  assert.equal(successes.length, 5, 'Exactly 5 entries should be admitted');
  assert.equal(fullErrors.length, 10, 'Remaining 10 submissions should receive LIST_FULL');
  assert.equal(db.getEntries(listId).length, 5);
});

test('Concurrency Simulation: Duplicate rejection under simultaneous submissions', async () => {
  const db = new AtomicListDatabase();
  const listId = 'dedup-list-1';
  db.createList(listId, { max_entries: 50, allow_duplicates: false });

  // 4 identical submissions with varied casing and whitespace sent concurrently
  const names = ['Ada Okafor', '  ada   okafor  ', 'ADA OKAFOR', 'ada okafor'];
  const results = await Promise.all(names.map((n) => db.addEntry(listId, n)));

  const successes = results.filter((r) => r.success);
  const duplicateErrors = results.filter((r) => !r.success && r.error === 'DUPLICATE_NAME');

  assert.equal(successes.length, 1, 'Only one of the duplicate variations should succeed');
  assert.equal(duplicateErrors.length, 3, 'Other 3 should receive DUPLICATE_NAME');
  assert.equal(db.getEntries(listId).length, 1);
});

test('Concurrency Simulation: Rejects submissions when list is CLOSED or EXPIRED', async () => {
  const db = new AtomicListDatabase();
  const closedListId = 'closed-list-1';
  db.createList(closedListId, { status: 'CLOSED' });

  const expiredListId = 'expired-list-1';
  db.createList(expiredListId, { expires_at: new Date(Date.now() - 1000) });

  const closedRes = await db.addEntry(closedListId, 'Late Comer');
  assert.equal(closedRes.success, false);
  assert.equal(closedRes.error, 'LIST_CLOSED');

  const expiredRes = await db.addEntry(expiredListId, 'Late Comer');
  assert.equal(expiredRes.success, false);
  assert.equal(expiredRes.error, 'LIST_EXPIRED');
});

test('Concurrency Simulation: One entry per device blocks repeats and unlocks after removal', async () => {
  const db = new AtomicListDatabase();
  const listId = 'device-lock-1';
  db.createList(listId, { one_per_device: true });

  // Concurrent submissions from the same device (even with different names)
  const [first, second] = await Promise.all([
    db.addEntry(listId, 'Ada Okafor', { participantHash: 'p1', deviceHash: 'd1' }),
    db.addEntry(listId, 'Friend Name', { participantHash: 'p1', deviceHash: 'd1' }),
  ]);

  assert.equal(first.success, true);
  assert.equal(second.success, false);
  assert.equal(second.error, 'DEVICE_ALREADY_JOINED');

  // Clearing localStorage (new participantHash) while HttpOnly device cookie stays is still blocked
  const clearedLocal = await db.addEntry(listId, 'Another Name', {
    participantHash: 'p_new',
    deviceHash: 'd1',
  });
  assert.equal(clearedLocal.success, false);
  assert.equal(clearedLocal.error, 'DEVICE_ALREADY_JOINED');

  // Removing the original entry immediately unlocks the device
  db.removeEntry(listId, first.entryId!);
  const afterRemoval = await db.addEntry(listId, 'Ada Fixed', {
    participantHash: 'p1',
    deviceHash: 'd1',
  });
  assert.equal(afterRemoval.success, true);
});
