const fs = require('fs');
const core = require('@actions/core');
const github = require('@actions/github');
const { filterFiles, splitIntoChunks, buildChunkPrompt, buildMetaPrompt, stripThinkBlock, parsePositiveInt } = require('./lib');
const { callMiniMax, getChangedFiles } = require('./api');

const COMMENT_MARKER = '<!-- minimax-code-review -->';

const DEFAULT_API_URL = 'https://api.minimaxi.chat/v1/chat/completions';

const DEFAULT_SYSTEM_PROMPT = 'You are an expert code reviewer. Review the provided code changes and give clear, actionable feedback.';

const DEFAULT_CHUNK_PROMPT = [
  'Review {context}. Be concise: one line per finding (file:line — issue),',
  'at most 5 positive notes (omit if none), 1-2 sentence final recommendation.',
  'No chain-of-thought, no preamble.',
  '',
  '{diff}',
].join('\n');

const DEFAULT_META_PROMPT = [
  'You produced {N} partial reviews of the same PR. Merge them into ONE concise review.',
  '',
  'Strict output rules:',
  '- Verdict: 1 emoji + label, on a single line. No preamble.',
  '- Findings: one line each, format "**file:line — issue**". No sub-bullets (no Risk/Why it matters/Suggested fix/Test required sections). Group by severity using these exact section headings: ### BLOCKER, ### MAJOR, ### MINOR, ### QUESTIONS. Omit a section if it has no entries.',
  '- Positive notes: at most 5, one line each. Omit the section entirely if there are none.',
  '- Final recommendation: 1-2 sentences max.',
  '- Output ONLY the final review. No chain-of-thought, no <think> blocks, no meta-commentary.',
  '',
  'Merge logic:',
  '- Deduplicate findings (same issue across chunks → one entry, list all affected files).',
  '- Worst verdict wins: any BLOCKER→"❌ Request changes", else any MAJOR→"🟠 Needs attention", else only MINOR/QUESTION→"⚠️ Approve with comments", else no findings→"✅ Approve".',
  '',
  'Partial reviews:',
  '',
  '{reviews}',
].join('\n');

function readPromptFile(path) {
  if (!fs.existsSync(path)) {
    throw new Error(`Prompt file not found: ${path}`);
  }
  return fs.readFileSync(path, 'utf8').replace(/\r\n/g, '\n').trim();
}

function resolveSystemPrompt() {
  const fromFile = core.getInput('MINIMAX_SYSTEM_PROMPT_FILE');
  const fromInline = core.getInput('MINIMAX_SYSTEM_PROMPT');
  if (fromFile) {
    if (fromInline && fromInline !== DEFAULT_SYSTEM_PROMPT) {
      core.warning('Both MINIMAX_SYSTEM_PROMPT_FILE and MINIMAX_SYSTEM_PROMPT were provided. MINIMAX_SYSTEM_PROMPT_FILE wins.');
    }
    return readPromptFile(fromFile);
  }
  if (!fromInline || fromInline === DEFAULT_SYSTEM_PROMPT) {
    core.warning('Using the generic default system prompt. Provide MINIMAX_SYSTEM_PROMPT or MINIMAX_SYSTEM_PROMPT_FILE for meaningful reviews.');
  }
  return fromInline || DEFAULT_SYSTEM_PROMPT;
}

function buildUserPrompts(chunks, template) {
  return chunks.map((c, i) => buildChunkPrompt(template, c, 0, chunks.length, i));
}

async function reviewChunksInParallel(params, parallel) {
  const { apiKey, apiUrl, model, systemPrompt, timeoutMs, retryAttempts, retryBackoffMs, chunks, template } = params;
  const userPrompts = buildUserPrompts(chunks, template);

  if (!parallel || chunks.length === 1) {
    const results = [];
    for (let i = 0; i < chunks.length; i++) {
      try {
        const content = await callMiniMax({ apiKey, apiUrl, model, systemPrompt, userPrompt: userPrompts[i], timeoutMs, retryAttempts, retryBackoffMs });
        results.push({ status: 'fulfilled', content, chunkIndex: i });
      } catch (err) {
        results.push({ status: 'rejected', reason: err?.message ?? String(err), chunkIndex: i });
      }
    }
    return results;
  }

  const settled = await Promise.allSettled(
    userPrompts.map((p, i) => callMiniMax({ apiKey, apiUrl, model, systemPrompt, userPrompt: p, timeoutMs, retryAttempts, retryBackoffMs }).then(content => ({ content, chunkIndex: i })))
  );
  return settled.map((s, i) => {
    if (s.status === 'fulfilled') {
      return { status: 'fulfilled', content: s.value.content, chunkIndex: s.value.chunkIndex };
    }
    return { status: 'rejected', reason: s.reason?.message ?? String(s.reason), chunkIndex: i };
  });
}

function chunkResultsEqual(partialReviews) {
  if (partialReviews.length < 2) return false;
  const first = partialReviews[0];
  return partialReviews.every(r => r === first);
}

async function run() {
  const apiKey = core.getInput('MINIMAX_API_KEY', { required: true });
  core.setSecret(apiKey);
  const model = core.getInput('MINIMAX_MODEL') || 'MiniMax-M2.5';
  const reviewerName = core.getInput('MINIMAX_REVIEWER_NAME') || 'MiniMax Code Review';
  const apiUrl = core.getInput('MINIMAX_API_URL') || DEFAULT_API_URL;
  const systemPrompt = resolveSystemPrompt();
  const chunkPromptTemplate = core.getInput('MINIMAX_CHUNK_PROMPT') || DEFAULT_CHUNK_PROMPT;
  const metaPromptTemplate = core.getInput('MINIMAX_META_PROMPT') || DEFAULT_META_PROMPT;
  const excludePatterns = core.getInput('EXCLUDE_PATTERNS')
    .split(',')
    .map(p => p.trim())
    .filter(p => p.length > 0);
  const maxDiffChars = parsePositiveInt(core.getInput('MAX_DIFF_CHARS'), 0);
  const chunkSizeChars = parsePositiveInt(core.getInput('CHUNK_SIZE_CHARS'), 8000);
  const requestTimeoutMs = parsePositiveInt(core.getInput('REQUEST_TIMEOUT_MS'), 900_000);
  const retryAttempts = parsePositiveInt(core.getInput('RETRY_ATTEMPTS'), 2);
  const retryBackoffMs = parsePositiveInt(core.getInput('RETRY_BACKOFF_MS'), 2000);
  const chunkParallel = (core.getInput('CHUNK_PARALLEL') || 'true').toLowerCase() !== 'false';
  const token = core.getInput('GITHUB_TOKEN');
  core.setSecret(token);

  if (maxDiffChars === 0) {
    core.warning('MAX_DIFF_CHARS=0 means unlimited diff. This may exceed the API input cap and time out.');
  }
  if (requestTimeoutMs < 30_000) {
    core.warning(`REQUEST_TIMEOUT_MS=${requestTimeoutMs} is very low; the API may not have time to respond.`);
  }
  if (chunkSizeChars < 1000) {
    core.warning(`CHUNK_SIZE_CHARS=${chunkSizeChars} is very small; expect many chunks and a higher META merge cost.`);
  }

  const octokit = github.getOctokit(token);
  const { context } = github;

  if (context.eventName !== 'pull_request') {
    core.setFailed('This action only works on pull_request events.');
    return;
  }

  const { owner, repo } = context.repo;
  const pull_number = context.payload.pull_request.number;

  core.info(`Reviewing PR #${pull_number} with model ${model} on ${apiUrl}...`);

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

  const chunkResults = await reviewChunksInParallel(
    {
      apiKey,
      apiUrl,
      model,
      systemPrompt,
      timeoutMs: requestTimeoutMs,
      retryAttempts,
      retryBackoffMs,
      chunks,
      template: chunkPromptTemplate,
    },
    chunkParallel
  );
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
  } else if (chunkResultsEqual(partialReviews)) {
    review = partialReviews[0];
    core.info('All chunk reviews are identical; skipping META merge.');
  } else {
    core.info(`Running META merge of ${fulfilled.length} partial review(s)...`);
    try {
      review = await callMiniMax({
        apiKey,
        apiUrl,
        model,
        systemPrompt,
        userPrompt: buildMetaPrompt(metaPromptTemplate, partialReviews),
        timeoutMs: requestTimeoutMs,
        retryAttempts,
        retryBackoffMs,
      });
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
