const core = require('@actions/core');
const github = require('@actions/github');

const MINIMAX_API_URL = 'https://api.minimaxi.chat/v1/chat/completions';
const COMMENT_MARKER = '<!-- minimax-code-review -->';
const MAX_RESPONSE_SIZE = 1024 * 1024;
const REQUEST_TIMEOUT_MS = parseInt(core.getInput('REQUEST_TIMEOUT_MS'), 10) || 900_000;

const META_USER_PROMPT = `You produced {N} partial reviews of the same PR. Merge them into ONE concise review.

Strict output rules:
- Verdict: 1 emoji + label, on a single line. No preamble.
- Findings: one line each, format "**file:line — issue**". No sub-bullets (no Risk/Why it matters/Suggested fix/Test required sections). Group by severity using these exact section headings: ### BLOCKER, ### MAJOR, ### MINOR, ### QUESTIONS. Omit a section if it has no entries.
- Positive notes: at most 5, one line each. Omit the section entirely if there are none.
- Final recommendation: 1-2 sentences max.
- Output ONLY the final review. No chain-of-thought, no <think> blocks, no meta-commentary.

Merge logic:
- Deduplicate findings (same issue across chunks → one entry, list all affected files).
- Worst verdict wins: any BLOCKER→"❌ Request changes", else any MAJOR→"🟠 Needs attention", else only MINOR/QUESTION→"⚠️ Approve with comments", else no findings→"✅ Approve".

Partial reviews:
`;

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

async function getChangedFiles(octokit, owner, repo, pullNumber) {
  const files = [];
  let page = 1;
  while (true) {
    const { data } = await octokit.rest.pulls.listFiles({
      owner,
      repo,
      pull_number: pullNumber,
      per_page: 100,
      page,
    });
    files.push(...data);
    if (data.length < 100) {
      break;
    }
    page++;
  }
  return files;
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

function buildChunkPrompt(files, chunkSizeChars, totalChunks, chunkIndex) {
  const diff = buildDiff(files, chunkSizeChars);
  const header = totalChunks > 1
    ? `Review chunk ${chunkIndex + 1} of ${totalChunks} of this PR. Focus on the files below; do not invent issues from files you cannot see. Be concise: one line per finding (file:line — issue), at most 5 positive notes (omit if none), 1-2 sentence final recommendation. No chain-of-thought, no preamble.\n\n`
    : `Review this PR. Be concise: one line per finding (file:line — issue), at most 5 positive notes (omit if none), 1-2 sentence final recommendation. No chain-of-thought, no preamble.\n\n`;
  return header + diff;
}

async function callMiniMax(apiKey, model, systemPrompt, userPrompt) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(MINIMAX_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('MiniMax API request timed out.');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`MiniMax API error ${response.status}: ${error.slice(0, 200)}`);
  }

  const text = await response.text();
  if (text.length > MAX_RESPONSE_SIZE) {
    throw new Error('MiniMax API response exceeded size limit.');
  }

  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('MiniMax API returned invalid JSON.');
  }

  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('MiniMax API returned an empty response.');
  }
  return content;
}

async function reviewChunksInParallel(apiKey, model, systemPrompt, chunks, parallel) {
  const userPrompts = chunks.map((c, i) => buildChunkPrompt(c, 0, chunks.length, i));

  if (!parallel || chunks.length === 1) {
    const results = [];
    for (let i = 0; i < chunks.length; i++) {
      const content = await callMiniMax(apiKey, model, systemPrompt, userPrompts[i]);
      results.push({ status: 'fulfilled', content, chunkIndex: i });
    }
    return results;
  }

  const settled = await Promise.allSettled(
    userPrompts.map((p, i) => callMiniMax(apiKey, model, systemPrompt, p).then(c => ({ content: c, chunkIndex: i })))
  );
  return settled.map((s, i) => {
    if (s.status === 'fulfilled') {
      return { status: 'fulfilled', content: s.value.content, chunkIndex: s.value.chunkIndex };
    }
    return { status: 'rejected', reason: s.reason?.message ?? String(s.reason), chunkIndex: i };
  });
}

function buildMetaPrompt(partialReviews) {
  return META_USER_PROMPT.replace('{N}', String(partialReviews.length))
    + partialReviews.map((r, i) => `### Review of chunk ${i + 1} of ${partialReviews.length}\n\n${r}`).join('\n\n');
}

function stripThinkBlock(text) {
  return text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
}

async function run() {
  const apiKey = core.getInput('MINIMAX_API_KEY', { required: true });
  core.setSecret(apiKey);
  const model = core.getInput('MINIMAX_MODEL');
  const systemPrompt = core.getInput('MINIMAX_SYSTEM_PROMPT');
  const reviewerName = core.getInput('MINIMAX_REVIEWER_NAME');
  const excludePatterns = core.getInput('EXCLUDE_PATTERNS')
    .split(',')
    .map(p => p.trim())
    .filter(p => p.length > 0);
  const maxDiffChars = parseInt(core.getInput('MAX_DIFF_CHARS'), 10) || 0;
  const chunkSizeChars = parseInt(core.getInput('CHUNK_SIZE_CHARS'), 10) || 8000;
  const chunkParallel = (core.getInput('CHUNK_PARALLEL') || 'true').toLowerCase() !== 'false';
  const token = core.getInput('GITHUB_TOKEN');
  core.setSecret(token);

  const octokit = github.getOctokit(token);
  const { context } = github;

  if (context.eventName !== 'pull_request') {
    core.setFailed('This action only works on pull_request events.');
    return;
  }

  const { owner, repo } = context.repo;
  const pull_number = context.payload.pull_request.number;

  core.info(`Reviewing PR #${pull_number} with model ${model}...`);

  const files = await getChangedFiles(octokit, owner, repo, pull_number);
  const filteredFiles = filterFiles(files, excludePatterns);

  if (excludePatterns.length > 0) {
    const excluded = files.length - filteredFiles.length;
    if (excluded > 0) {
      core.info(`Excluded ${excluded} file(s) matching EXCLUDE_PATTERNS.`);
    }
  }

  if (!filteredFiles.some(f => f.patch)) {
    core.info('No diff found — skipping review.');
    return;
  }

  const chunks = splitIntoChunks(filteredFiles, chunkSizeChars);
  core.info(`Split into ${chunks.length} chunk(s) of ≤${chunkSizeChars} chars each.`);
  if (maxDiffChars > 0) {
    core.info(`Note: MAX_DIFF_CHARS=${maxDiffChars} still applies within each chunk.`);
  }

  const chunkResults = await reviewChunksInParallel(apiKey, model, systemPrompt, chunks, chunkParallel);
  const fulfilled = chunkResults.filter(r => r.status === 'fulfilled');
  const rejected = chunkResults.filter(r => r.status === 'rejected');

  if (rejected.length > 0) {
    core.warning(`${rejected.length} of ${chunks.length} chunk(s) failed:`);
    for (const r of rejected) {
      core.warning(`  chunk ${r.chunkIndex + 1}: ${r.reason}`);
    }
  }

  if (fulfilled.length === 0) {
    throw new Error(`All ${chunks.length} chunk review(s) failed. See warnings above.`);
  }

  const partialReviews = fulfilled
    .sort((a, b) => a.chunkIndex - b.chunkIndex)
    .map(r => r.content);

  let review;
  if (fulfilled.length === 1) {
    review = partialReviews[0];
    core.info('Single-chunk review (no META merge needed).');
  } else {
    core.info(`Running META merge of ${fulfilled.length} partial review(s)...`);
    try {
      review = await callMiniMax(apiKey, model, systemPrompt, buildMetaPrompt(partialReviews));
    } catch (err) {
      core.warning(`META merge failed (${err.message}). Falling back to concatenation.`);
      const header = `> **Note:** The META merge call failed (${err.message}). Falling back to raw concatenation of ${partialReviews.length} partial review(s).\n\n`;
      review = header + partialReviews
        .map((r, i) => `## Chunk ${i + 1} of ${partialReviews.length}\n\n${r}`)
        .join('\n\n---\n\n');
    }
  }

  review = stripThinkBlock(review);
  const body = `## ${reviewerName}\n\n${review}\n\n${COMMENT_MARKER}`;

  const { data: comments } = await octokit.rest.issues.listComments({
    owner,
    repo,
    issue_number: pull_number,
  });

  const existing = comments.find(c => c.body?.includes(COMMENT_MARKER));

  if (existing) {
    await octokit.rest.issues.updateComment({
      owner,
      repo,
      comment_id: existing.id,
      body,
    });
  } else {
    await octokit.rest.issues.createComment({
      owner,
      repo,
      issue_number: pull_number,
      body,
    });
  }

  core.info('Code review posted successfully.');
}

run().catch(err => core.setFailed(err.message));
