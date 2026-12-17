import { z } from 'zod';
import { NeedsClarificationError } from '../../domain/errors/domain-errors.js';
import type { FaqEntry } from '../../domain/ports/types.js';
import { defineTool } from './tool.types.js';

const STOP_WORDS = new Set([
  'a',
  'an',
  'the',
  'is',
  'are',
  'was',
  'were',
  'do',
  'does',
  'did',
  'how',
  'what',
  'when',
  'where',
  'why',
  'who',
  'which',
  'can',
  'could',
  'i',
  'my',
  'me',
  'we',
  'our',
  'you',
  'your',
  'in',
  'on',
  'at',
  'to',
  'for',
  'of',
  'with',
  'and',
  'or',
  'if',
  'it',
  'this',
  'that',
  'there',
]);

function tokenize(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0);
  const meaningful = words.filter((w) => !STOP_WORDS.has(w));
  return meaningful.length > 0 ? meaningful : words;
}

const SearchFaqsArgsSchema = z
  .object({
    query: z
      .string()
      .trim()
      .describe('Natural-language question or keywords to search the Alcovia FAQ knowledge base.'),
  })
  .strict();

export const searchFaqsTool = defineTool({
  name: 'search_faqs',
  description:
    'Search Alcovia program FAQs by keyword/question. Automatically filters out internal-only entries for teen and parent callers, and prefers newer updated_at entries when policies have been updated. Returns an empty results list with a message when no FAQ matches (never guesses). Errors: needs_clarification (empty / no searchable terms), not_found (unknown caller).',
  argsSchema: SearchFaqsArgsSchema,
  requiredAccess: { kind: 'authenticated' },
  handler: (ctx, args) => {
    if (args.query.length === 0) {
      throw new NeedsClarificationError('Please provide a search term so I can find the right FAQ.');
    }

    const tokens = tokenize(args.query);
    if (tokens.length === 0) {
      throw new NeedsClarificationError('Please provide a search term so I can find the right FAQ.');
    }

    const includeInternal = ctx.authz.canSeeInternalFaqs(ctx.caller);
    const visibleFaqs = ctx.repos.faqs
      .findAll()
      .filter((faq) => includeInternal || faq.audience === 'all');

    // Deduplicate identical questions by keeping the most recently updated entry
    const latestByQuestion = new Map<string, FaqEntry>();
    for (const faq of visibleFaqs) {
      const key = faq.question.toLowerCase().trim();
      const existing = latestByQuestion.get(key);
      if (!existing || faq.updated_at > existing.updated_at) {
        latestByQuestion.set(key, faq);
      }
    }

    const scored: Array<{ faq: FaqEntry; score: number }> = [];
    for (const faq of latestByQuestion.values()) {
      const qLower = faq.question.toLowerCase();
      const aLower = faq.answer.toLowerCase();
      const cLower = faq.category.toLowerCase();

      let score = 0;
      let matchedTokens = 0;
      for (const token of tokens) {
        const inQ = qLower.includes(token);
        const inA = aLower.includes(token);
        const inC = cLower.includes(token);
        if (inQ || inA || inC) {
          matchedTokens += 1;
          if (inQ) score += 3;
          if (inA) score += 1;
          if (inC) score += 1;
        }
      }

      // Require at least half of query tokens (min 1) to avoid spurious nearest-guess hits
      const minRequired = Math.max(1, Math.ceil(tokens.length / 2));
      if (matchedTokens >= minRequired) {
        scored.push({ faq, score });
      }
    }

    scored.sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return b.faq.updated_at.localeCompare(a.faq.updated_at);
    });

    if (scored.length === 0) {
      return {
        results: [],
        message: 'No matching FAQ entries found for your query.',
      };
    }

    return {
      results: scored.map(({ faq }) => ({
        faq_id: faq.faq_id,
        question: faq.question,
        answer: faq.answer,
        updated_at: faq.updated_at,
      })),
    };
  },
});
