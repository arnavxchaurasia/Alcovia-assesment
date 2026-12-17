import { z } from 'zod';

export const ToolCallEnvelopeSchema = z
  .object({
    caller_id: z.string().trim().min(1, 'caller_id is required'),
    role: z.enum(['teen', 'parent', 'coach']),
    args: z.record(z.unknown()).default({}),
  })
  .strict();

export type ToolCallEnvelope = z.infer<typeof ToolCallEnvelopeSchema>;
