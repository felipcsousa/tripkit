const MAX_RESPONSE_SIZE = 1024 * 1024;

function matchesPattern(filename, pattern) {
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*/g, '\x00')
    .replace(/\*/g, '[^/]*')
    .replace(/\x00/g, '.*');
  const regex = new RegExp(`^${escaped}$`);
  const basename = filename.split('/').pop();
  return regex.test(filename) || regex.test(basename);
}

function filterFiles(files, excludePatterns) {
  if (!excludePatterns || excludePatterns.length === 0) {
    return files;
  }
  return files.filter(f => !excludePatterns.some(p => matchesPattern(f.filename, p)));
}

function renderFileEntry(f) {
  return `### ${f.filename} (${f.status})\n\`\`\`diff\n${f.patch}\n\`\`\``;
}

function buildDiff(files, maxDiffChars) {
  const patchableFiles = files.filter(f => f.patch);
  const includedDiffs = [];
  const skippedFiles = [];
  let totalChars = 0;

  for (const f of patchableFiles) {
    const entry = renderFileEntry(f);
    if (maxDiffChars > 0 && totalChars + entry.length > maxDiffChars) {
      skippedFiles.push(f.filename);
    } else {
      includedDiffs.push(entry);
      totalChars += entry.length;
    }
  }

  let diffs = includedDiffs.join('\n\n');

  if (skippedFiles.length > 0) {
    diffs += `\n\n> **Note:** The following files were excluded because the diff exceeded the \`MAX_DIFF_CHARS\` limit:\n${skippedFiles.map(f => `> - ${f}`).join('\n')}`;
  }

  return diffs;
}

function splitIntoChunks(files, chunkSizeChars) {
  const patchableFiles = files.filter(f => f.patch);
  if (patchableFiles.length === 0) return [];

  const chunks = [];
  let current = [];
  let currentChars = 0;

  for (const f of patchableFiles) {
    const entry = renderFileEntry(f);
    const wouldExceed = current.length > 0 && currentChars + entry.length > chunkSizeChars;
    if (wouldExceed) {
      chunks.push(current);
      current = [];
      currentChars = 0;
    }
    current.push(f);
    currentChars += entry.length;
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

function fillTemplate(template, vars) {
  return template.replace(/\{(\w+)\}/g, (_, key) => (key in vars ? String(vars[key]) : `{${key}}`));
}

function buildChunkPrompt(template, files, chunkSizeChars, totalChunks, chunkIndex) {
  const diff = buildDiff(files, chunkSizeChars);
  const context = totalChunks > 1
    ? `chunk ${chunkIndex + 1} of ${totalChunks} of this PR. Focus on the files below; do not invent issues from files you cannot see`
    : `this PR`;
  return fillTemplate(template, { context, diff });
}

function buildMetaPrompt(template, partialReviews) {
  const reviews = partialReviews
    .map((r, i) => `### Review of chunk ${i + 1} of ${partialReviews.length}\n\n${r}`)
    .join('\n\n');
  return fillTemplate(template, { N: partialReviews.length, reviews });
}

function stripThinkBlock(text) {
  return text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
}

function sanitizeErrorBody(body, maxLen = 200) {
  if (!body) return '';
  return String(body)
    .replace(/Bearer\s+[A-Za-z0-9._\-+/=]+/g, 'Bearer [REDACTED]')
    .replace(/(['"]?(?:api[_-]?key|token|secret|password)['"]?\s*[:=]\s*['"]?)[A-Za-z0-9._\-+/=]{6,}/gi, '$1[REDACTED]')
    .replace(/\bhttps?:\/\/\S+/g, '[URL]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function isPositiveInt(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0;
}

function parsePositiveInt(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 ? n : fallback;
}

module.exports = {
  MAX_RESPONSE_SIZE,
  matchesPattern,
  filterFiles,
  renderFileEntry,
  buildDiff,
  splitIntoChunks,
  fillTemplate,
  buildChunkPrompt,
  buildMetaPrompt,
  stripThinkBlock,
  sanitizeErrorBody,
  isPositiveInt,
  parsePositiveInt,
};
