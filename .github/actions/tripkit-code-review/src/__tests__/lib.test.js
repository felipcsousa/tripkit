import { describe, it, expect } from 'vitest'
import {
  matchesPattern,
  filterFiles,
  buildDiff,
  splitIntoChunks,
  fillTemplate,
  buildChunkPrompt,
  buildMetaPrompt,
  stripThinkBlock,
  sanitizeErrorBody,
  parsePositiveInt,
  MAX_RESPONSE_SIZE,
} from '../lib.js'

const makeFile = (filename, patch, status = 'modified') => ({ filename, status, patch })

describe('matchesPattern', () => {
  it('matches basename globs', () => {
    expect(matchesPattern('src/foo/bar.ts', '*.ts')).toBe(true)
    expect(matchesPattern('foo.ts', '*.ts')).toBe(true)
    expect(matchesPattern('foo.js', '*.ts')).toBe(false)
  })

  it('matches double-star globs across directories', () => {
    expect(matchesPattern('src/components/ui/button.tsx', 'src/components/ui/**')).toBe(true)
    expect(matchesPattern('src/lib/foo.ts', 'src/components/ui/**')).toBe(false)
  })

  it('escapes regex metacharacters', () => {
    expect(matchesPattern('foo.lock', '*.lock')).toBe(true)
    expect(matchesPattern('foo.lock', 'foo.lock')).toBe(true)
    expect(matchesPattern('fooXlock', 'foo.lock')).toBe(false)
  })
})

describe('filterFiles', () => {
  const files = [
    makeFile('src/a.ts', '+a'),
    makeFile('package-lock.json', '+b'),
    makeFile('src/__tests__/foo.test.ts', '+c'),
    makeFile('coverage/lcov.info', '+d'),
  ]

  it('returns all files when patterns is empty', () => {
    expect(filterFiles(files, [])).toHaveLength(4)
    expect(filterFiles(files, undefined)).toHaveLength(4)
  })

  it('excludes by exact filename', () => {
    const out = filterFiles(files, ['package-lock.json'])
    expect(out).toHaveLength(3)
    expect(out.find(f => f.filename === 'package-lock.json')).toBeUndefined()
  })

  it('excludes by glob', () => {
    const out = filterFiles(files, ['package-lock.json', 'coverage/**'])
    expect(out).toHaveLength(2)
    expect(out.map(f => f.filename)).toEqual(['src/a.ts', 'src/__tests__/foo.test.ts'])
  })
})

describe('buildDiff', () => {
  it('renders file entries with status header and diff block', () => {
    const out = buildDiff([makeFile('src/a.ts', '+x')], 0)
    expect(out).toContain('### src/a.ts (modified)')
    expect(out).toContain('```diff')
    expect(out).toContain('+x')
  })

  it('skips files that would exceed maxDiffChars', () => {
    const big = '+' + 'a'.repeat(500)
    const second = '+' + 'b'.repeat(200)
    const files = [makeFile('src/a.ts', big), makeFile('src/b.ts', second)]
    const out = buildDiff(files, 600)
    expect(out).toContain('### src/a.ts')
    expect(out).not.toContain('### src/b.ts')
    expect(out).toContain('excluded because the diff exceeded the `MAX_DIFF_CHARS` limit')
  })

  it('ignores files without a patch (binary, large)', () => {
    const out = buildDiff([makeFile('img.png', undefined), makeFile('src/a.ts', '+x')], 0)
    expect(out).toContain('src/a.ts')
    expect(out).not.toContain('img.png')
  })
})

describe('splitIntoChunks', () => {
  it('returns empty list when no patchable files', () => {
    expect(splitIntoChunks([], 1000)).toEqual([])
    expect(splitIntoChunks([makeFile('a.png', undefined)], 1000)).toEqual([])
  })

  it('packs files into chunks under the size limit', () => {
    const files = [
      makeFile('a.ts', '+' + 'a'.repeat(400)),
      makeFile('b.ts', '+' + 'b'.repeat(400)),
      makeFile('c.ts', '+' + 'c'.repeat(400)),
    ]
    const chunks = splitIntoChunks(files, 500)
    expect(chunks.length).toBe(3)
    expect(chunks[0]).toEqual([files[0]])
    expect(chunks[2]).toEqual([files[2]])
  })

  it('keeps an oversized file as its own chunk (never splits a file)', () => {
    const files = [makeFile('big.ts', '+' + 'x'.repeat(10_000)), makeFile('small.ts', '+y')]
    const chunks = splitIntoChunks(files, 1000)
    expect(chunks.length).toBe(2)
    expect(chunks[0]).toEqual([files[0]])
    expect(chunks[1]).toEqual([files[1]])
  })
})

describe('fillTemplate', () => {
  it('replaces known placeholders', () => {
    expect(fillTemplate('Hello {name}, you have {n} items', { name: 'Ana', n: 3 })).toBe('Hello Ana, you have 3 items')
  })

  it('leaves unknown placeholders intact', () => {
    expect(fillTemplate('a {x} b {y}', { x: '1' })).toBe('a 1 b {y}')
  })
})

describe('buildChunkPrompt', () => {
  const template = 'Review {context}.\n\n{diff}'

  it('uses single-chunk context', () => {
    const out = buildChunkPrompt(template, [makeFile('a.ts', '+x')], 0, 1, 0)
    expect(out).toMatch(/^Review this PR\./)
    expect(out).toContain('### a.ts')
  })

  it('uses multi-chunk context with index and total', () => {
    const out = buildChunkPrompt(template, [makeFile('a.ts', '+x')], 0, 3, 1)
    expect(out).toMatch(/^Review chunk 2 of 3 of this PR\./)
  })
})

describe('buildMetaPrompt', () => {
  const template = 'Merging {N} reviews:\n\n{reviews}'

  it('embeds N and the formatted reviews', () => {
    const out = buildMetaPrompt(template, ['review 1 content', 'review 2 content'])
    expect(out).toContain('Merging 2 reviews:')
    expect(out).toContain('### Review of chunk 1 of 2')
    expect(out).toContain('review 1 content')
    expect(out).toContain('### Review of chunk 2 of 2')
  })
})

describe('stripThinkBlock', () => {
  it('removes <think>…</think> blocks', () => {
    expect(stripThinkBlock('<think>reasoning</think>Final answer')).toBe('Final answer')
  })

  it('handles multiline think blocks', () => {
    expect(stripThinkBlock('a<think>line1\nline2\nline3</think>b')).toBe('ab')
  })

  it('passes through text without think blocks', () => {
    expect(stripThinkBlock('no think here')).toBe('no think here')
  })
})

describe('sanitizeErrorBody', () => {
  it('redacts Bearer tokens', () => {
    expect(sanitizeErrorBody('Authorization: Bearer abc123def456ghi789jkl012mno')).toContain('Bearer [REDACTED]')
  })

  it('redacts api_key style values', () => {
    const body = '{"api_key": "sk-supersecret-12345"}'
    expect(sanitizeErrorBody(body)).toContain('[REDACTED]')
    expect(sanitizeErrorBody(body)).not.toContain('supersecret')
  })

  it('does not redact "Bearer" after Authorization header is sanitized', () => {
    const out = sanitizeErrorBody('Authorization: Bearer abc123def456ghi789jkl012mno')
    expect(out).toContain('Bearer [REDACTED]')
    expect(out).not.toContain('abc123def456')
  })

  it('redacts URLs', () => {
    const out = sanitizeErrorBody('Failed at https://internal.example.com/secret/path')
    expect(out).toContain('[URL]')
    expect(out).not.toContain('internal.example.com')
  })

  it('truncates very long bodies', () => {
    const long = 'x'.repeat(1000)
    expect(sanitizeErrorBody(long, 50).length).toBeLessThanOrEqual(53)
  })

  it('returns empty string for empty input', () => {
    expect(sanitizeErrorBody('')).toBe('')
    expect(sanitizeErrorBody(null)).toBe('')
  })
})

describe('parsePositiveInt', () => {
  it('returns fallback for missing input', () => {
    expect(parsePositiveInt(undefined, 100)).toBe(100)
    expect(parsePositiveInt('', 100)).toBe(100)
  })

  it('parses numeric strings', () => {
    expect(parsePositiveInt('42', 100)).toBe(42)
    expect(parsePositiveInt('0', 100)).toBe(0)
  })

  it('returns fallback for invalid input', () => {
    expect(parsePositiveInt('abc', 100)).toBe(100)
    expect(parsePositiveInt('-5', 100)).toBe(100)
    expect(parsePositiveInt('1.5', 100)).toBe(100)
  })
})

describe('MAX_RESPONSE_SIZE', () => {
  it('is 1MB', () => {
    expect(MAX_RESPONSE_SIZE).toBe(1024 * 1024)
  })
})
