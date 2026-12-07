import { z } from 'zod';

const slotSchema = z.object({
  key: z.string().trim().min(1).max(16).regex(/^[a-zA-Z0-9_-]+$/),
  label: z
    .string()
    .trim()
    .min(1, 'Every item needs a name')
    .max(60, 'Item names cannot exceed 60 characters'),
  capacity: z
    .number()
    .int()
    .positive('Capacity must be greater than 0')
    .max(500)
    .nullable(),
});

export const listConfigSchema = z.object({
  slots: z.array(slotSchema).max(40, 'A Claim List can have at most 40 items').optional(),
  requireLink: z.boolean().optional(),
});

export const createListSchema = z
  .object({
    kind: z.enum(['signup', 'slots']).default('signup'),
    config: listConfigSchema.default({}),
    creatorName: z
      .string()
      .trim()
      .min(1, 'Your name is required')
      .max(70, 'Name cannot exceed 70 characters'),
    title: z
      .string()
      .trim()
      .min(1, 'Title is required')
      .max(100, 'Title cannot exceed 100 characters'),
    description: z
      .string()
      .trim()
      .max(500, 'Description cannot exceed 500 characters')
      .optional()
      .nullable(),
    maxEntries: z
      .number()
      .int('Maximum entries must be an integer')
      .positive('Maximum entries must be greater than 0')
      .max(1000, 'Maximum entries cannot exceed 1000')
      .optional()
      .nullable(),
    allowSelfRemoval: z.boolean().default(true),
    onePerDevice: z.boolean().default(true),
    requireAccessCode: z.boolean().default(false),
    customAccessCode: z
      .string()
      .trim()
      .toUpperCase()
      .min(3, 'Access code must be at least 3 characters')
      .max(10, 'Access code cannot exceed 10 characters')
      .regex(/^[A-Z0-9]+$/, 'Access code can only contain letters and numbers')
      .optional()
      .nullable(),
    expiresAt: z
      .string()
      .datetime({ message: 'Invalid expiration date' })
      .optional()
      .nullable(),
    /** Names pasted from an existing WhatsApp chain, to seed an Open List. */
    seedNames: z.array(z.string().trim().min(1).max(70)).max(300).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.kind === 'slots' && (!data.config.slots || data.config.slots.length === 0)) {
      ctx.addIssue({
        code: 'custom',
        path: ['config', 'slots'],
        message: 'Add at least one item people can claim.',
      });
    }
  });

export type CreateListInput = z.input<typeof createListSchema>;

export const joinListSchema = z.object({
  publicId: z
    .string()
    .trim()
    .min(4)
    .max(32)
    .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid public ID format'),
  name: z
    .string()
    .trim()
    .min(1, 'Name is required')
    .max(70, 'Name cannot exceed 70 characters'),
  participantToken: z
    .string()
    .trim()
    .min(16, 'Participant token is required')
    .max(128),
  accessCode: z.string().trim().toUpperCase().optional().nullable(),
  slotKey: z.string().trim().max(16).optional().nullable(),
  claimUrl: z
    .string()
    .trim()
    .max(300, 'Link cannot exceed 300 characters')
    .refine(
      (val) => {
        if (!val) return true;
        try {
          const parsed = new URL(val);
          return parsed.protocol === 'http:' || parsed.protocol === 'https:';
        } catch {
          return false;
        }
      },
      { message: 'Enter a valid link starting with https:// or http://' }
    )
    .optional()
    .nullable(),
});

export type JoinListInput = z.input<typeof joinListSchema>;

export const updateListSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Title is required')
    .max(100, 'Title cannot exceed 100 characters')
    .optional(),
  description: z
    .string()
    .trim()
    .max(500, 'Description cannot exceed 500 characters')
    .optional()
    .nullable(),
  maxEntries: z
    .number()
    .int()
    .positive('Maximum entries must be greater than 0')
    .max(1000)
    .optional()
    .nullable(),
  expiresAt: z.string().datetime().optional().nullable(),
  status: z.enum(['ACTIVE', 'CLOSED']).optional(),
  onePerDevice: z.boolean().optional(),
  config: listConfigSchema.optional(),
});

export type UpdateListInput = z.input<typeof updateListSchema>;

export const FEATURE_CATEGORIES = ['list_rule', 'whatsapp', 'organizer', 'other'] as const;
export type FeatureCategory = (typeof FEATURE_CATEGORIES)[number];

export const featureSuggestionSchema = z.object({
  category: z.enum(FEATURE_CATEGORIES).default('list_rule'),
  message: z
    .string()
    .trim()
    .min(8, 'Please share a bit more detail (at least 8 characters).')
    .max(500, 'Suggestion cannot exceed 500 characters.'),
  authorName: z
    .string()
    .trim()
    .max(70, 'Name cannot exceed 70 characters.')
    .optional()
    .nullable(),
  contact: z
    .string()
    .trim()
    .max(120, 'Contact cannot exceed 120 characters.')
    .optional()
    .nullable(),
  pagePath: z.string().trim().max(120).optional().nullable(),
});

export type FeatureSuggestionInput = z.input<typeof featureSuggestionSchema>;
