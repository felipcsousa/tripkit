const { MAX_RESPONSE_SIZE, sanitizeErrorBody } = require('./lib');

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

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function callMiniMax({ apiKey, apiUrl, model, systemPrompt, userPrompt, timeoutMs, retryAttempts, retryBackoffMs }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const attempts = Math.max(1, retryAttempts);
    let lastError;

    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        const response = await fetch(apiUrl, {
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

        if (!response.ok) {
          const errText = await response.text();
          const sanitized = sanitizeErrorBody(errText, 200);
          throw Object.assign(new Error(`MiniMax API error ${response.status}: ${sanitized}`), {
            transient: response.status >= 500,
          });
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
      } catch (err) {
        lastError = err;
        const transient = err.transient !== false;
        const isLast = attempt === attempts;
        if (isLast || !transient) {
          if (err.name === 'AbortError') {
            throw new Error('MiniMax API request timed out.');
          }
          throw err;
        }
        await sleep(retryBackoffMs * attempt);
      }
    }

    throw lastError ?? new Error('MiniMax API call failed without a captured error.');
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { callMiniMax, getChangedFiles };
