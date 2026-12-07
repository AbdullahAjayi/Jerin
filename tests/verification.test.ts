import test from 'node:test';
import assert from 'node:assert/strict';

import {
  generatePublicId,
  generateAccessCode,
  generateManagementToken,
  hashToken,
  normalizeName,
  secureCompare,
} from '../lib/utils/crypto.ts';

import { checkRateLimit } from '../lib/utils/rate-limit.ts';
import { featureSuggestionSchema } from '../lib/utils/validation.ts';
import {
  capacityLabel,
  computeStats,
  formatListForWhatsApp,
  getWhatsAppShareUrl,
  parsePastedList,
} from '../lib/lists/logic.ts';

test('Crypto Utils: generatePublicId creates short unique non-guessable IDs', () => {
  const id1 = generatePublicId();
  const id2 = generatePublicId();
  assert.equal(id1.length, 5);
  assert.equal(id2.length, 5);
  assert.notEqual(id1, id2);
  // Ensure no ambiguous characters (0, O, 1, I, L)
  assert.match(id1, /^[23456789abcdefghjkmnpqrstuvwxyz]+$/);
});

test('Crypto Utils: generateAccessCode creates clean uppercase code', () => {
  const code = generateAccessCode(5);
  assert.equal(code.length, 5);
  assert.match(code, /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]+$/);
});

test('Crypto Utils: generateManagementToken produces compact 16-char base64url token', () => {
  const token = generateManagementToken();
  assert.equal(token.length, 16);
  assert.match(token, /^[A-Za-z0-9_-]{16}$/);
});

test('Crypto Utils: hashToken produces consistent SHA-256 hex string', () => {
  const token = 'my-secret-token-123';
  const hash1 = hashToken(token);
  const hash2 = hashToken('  my-secret-token-123  ');
  assert.equal(hash1.length, 64);
  assert.equal(hash1, hash2);
});

test('Crypto Utils: secureCompare behaves correctly', () => {
  assert.equal(secureCompare('secret123', 'secret123'), true);
  assert.equal(secureCompare('secret123', 'wrong'), false);
  assert.equal(secureCompare('secret123', 'secret124'), false);
});

test('Name Normalization: correctly trims, lowercases and collapses internal spaces', () => {
  assert.equal(normalizeName('  Ada   Okafor  '), 'ada okafor');
  assert.equal(normalizeName('TUNDE    BAKARE'), 'tunde bakare');
  assert.equal(normalizeName('John   Fitzgerald   Kennedy'), 'john fitzgerald kennedy');
  assert.equal(normalizeName('chidi'), 'chidi');
});

test('WhatsApp Formatter: produces valid WhatsApp markdown with sequential numbering', () => {
  const formatted = formatListForWhatsApp({
    title: 'CSC 301 Excursion List',
    description: 'Bus departs at 8:00 AM sharp.',
    entries: [
      { name: 'Ada Okafor' },
      { name: 'Tunde Bakare' },
      { name: 'Emeka Obi' },
    ],
    publicUrl: 'https://jerin.app/l/x8k2m9p4',
  });

  const expected = [
    '*CSC 301 Excursion List*',
    'Bus departs at 8:00 AM sharp.',
    '',
    '1. Ada Okafor',
    '2. Tunde Bakare',
    '3. Emeka Obi',
    '',
    'Join or view live list: https://jerin.app/l/x8k2m9p4',
  ].join('\n');

  assert.equal(formatted, expected);

  const shareUrl = getWhatsAppShareUrl(formatted);
  assert.ok(shareUrl.startsWith('https://wa.me/?text='));
  assert.ok(shareUrl.includes(encodeURIComponent('*CSC 301 Excursion List*')));
});

test('WhatsApp Formatter: handles empty entries gracefully', () => {
  const formatted = formatListForWhatsApp({
    title: 'Empty List',
    entries: [],
    publicUrl: 'https://jerin.app/l/empty123',
  });

  assert.ok(formatted.includes('*Empty List*'));
  assert.ok(formatted.includes('(No names added yet)'));
  assert.ok(formatted.includes('https://jerin.app/l/empty123'));
});

test('Rate Limiter: enforces window and limit per key', () => {
  const key = 'test-ip-1';
  const config = { limit: 3, windowMs: 1000 };

  // First 3 calls should be allowed
  assert.equal(checkRateLimit(key, config).allowed, true);
  assert.equal(checkRateLimit(key, config).allowed, true);
  assert.equal(checkRateLimit(key, config).allowed, true);

  // 4th call should be blocked
  const blocked = checkRateLimit(key, config);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);

  // Different key should not be blocked
  assert.equal(checkRateLimit('test-ip-2', config).allowed, true);
});

test('Paste Importer: extracts clean deduplicated names from WhatsApp chain', () => {
  const raw = [
    '*Excursion List:*',
    '1. Ada Okafor ✅',
    '2) Tunde   Bakare',
    '3.',
    '4. Emeka Obi',
    '5. ada okafor',
    '6. ',
  ].join('\n');

  const names = parsePastedList(raw);
  assert.deepEqual(names, ['Ada Okafor', 'Tunde Bakare', 'Emeka Obi']);
});

test('Claim List (slots): computes remaining spots and formats WhatsApp summary', () => {
  const config = {
    slots: [
      { key: 's1', label: 'Registration desk', capacity: 1 },
      { key: 's2', label: 'Ushering', capacity: 3 },
    ],
  };
  const entries = [{ id: 1, name: 'Ada', createdAt: '', isOwn: false, slotKey: 's1' }];
  const stats = computeStats('slots', config, entries, null);

  assert.equal(stats.slots[0].isFull, true);
  assert.equal(stats.slots[1].remaining, 3);
  assert.equal(stats.isFull, false);
  assert.equal(capacityLabel('slots', config, stats, null), '1 / 4 claimed');

  const text = formatListForWhatsApp({
    title: 'Volunteer Roles',
    entries,
    publicUrl: 'https://jerin.app/l/vol1',
    kind: 'slots',
    config,
  });
  assert.ok(text.includes('*Registration desk* (1/1) - filled'));
  assert.ok(text.includes('Still open: Ushering (3 left)'));
});

test('Claim List (group links): includes claimUrl in WhatsApp export', () => {
  const config = {
    requireLink: true,
    slots: [
      { key: 's1', label: 'Group 1', capacity: 1 },
      { key: 's2', label: 'Group 2', capacity: 1 },
    ],
  };
  const entries = [
    {
      id: 1,
      name: 'Ada Okafor',
      createdAt: '',
      isOwn: false,
      slotKey: 's1',
      claimUrl: 'https://chat.whatsapp.com/AbCdEf',
    },
  ];
  const text = formatListForWhatsApp({
    title: 'Group WhatsApp Links',
    entries,
    publicUrl: 'https://jerin.app/l/grp1',
    kind: 'slots',
    config,
  });

  assert.ok(text.includes('Ada Okafor -> https://chat.whatsapp.com/AbCdEf'));
  assert.ok(text.includes('Still open: Group 2 (1 left)'));
});

test('Feature Suggestion Validation: enforces minimum detail and sanitizes fields', () => {
  const tooShort = featureSuggestionSchema.safeParse({
    category: 'list_rule',
    message: 'csv',
  });
  assert.equal(tooShort.success, false);

  const valid = featureSuggestionSchema.safeParse({
    category: 'organizer',
    message: '  Allow exporting the attendance ledger as CSV for lecturers  ',
    authorName: '  Ada Okafor ',
    contact: ' @ada ',
    pagePath: '/manage/k8m2p',
  });
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(
      valid.data.message,
      'Allow exporting the attendance ledger as CSV for lecturers'
    );
    assert.equal(valid.data.authorName, 'Ada Okafor');
    assert.equal(valid.data.contact, '@ada');
  }
});
