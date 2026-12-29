import { z } from 'zod';

export const updateAssetSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  content: z.record(z.any(), {
    required_error: 'Asset content object is required.',
  }),
});
