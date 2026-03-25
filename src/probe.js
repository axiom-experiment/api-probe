import chalk from 'chalk';

/**
 * Run a single probe against an API endpoint.
 * @param {object} probe - Probe configuration
 * @param {boolean} verbose - Print response body excerpt
 * @returns {object} result - { name, url, pass, checks, duration }
 */
export async function runProbe(probe, verbose = false) {
  const {
    name,
    url,
    method = 'GET',
    status: expectedStatus = 200,
    keys = [],
    timeout = 5000,
    contentType: expectedContentType,
    headers = {},
    body,
  } = probe;

  const result = { name: name || url, url, pass: true, checks: [], duration: 0 };

  const displayName = name && name !== url
    ? chalk.white.bold(name) + ' ' + chalk.dim(url)
    : chalk.cyan(url);
  console.log(`\n  ${chalk.dim('→')} ${displayName}`);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  const start = Date.now();

  let response = null;

  try {
    const fetchOptions = {
      method: method.toUpperCase(),
      headers: {
        'User-Agent': 'api-probe/1.0 (https://github.com/yonderzenith/api-probe)',
        ...headers,
      },
      signal: controller.signal,
    };

    if (body) {
      fetchOptions.body = body;
      if (!fetchOptions.headers['Content-Type'] && !fetchOptions.headers['content-type']) {
        fetchOptions.headers['Content-Type'] = 'application/json';
      }
    }

    response = await fetch(url, fetchOptions);
    result.duration = Date.now() - start;
    clearTimeout(timeoutId);

    // ── Check 1: Status code ──────────────────────────────────────────────
    const statusPass = response.status === expectedStatus;
    addCheck(result, `Status ${response.status} (expected ${expectedStatus})`, statusPass);

    // ── Check 2: Response time ────────────────────────────────────────────
    const timePass = result.duration <= timeout;
    addCheck(result, `Response time ${result.duration}ms ≤ ${timeout}ms`, timePass);

    // ── Check 3: Content-Type ─────────────────────────────────────────────
    if (expectedContentType) {
      const ct = response.headers.get('content-type') || '';
      const ctPass = ct.toLowerCase().includes(expectedContentType.toLowerCase());
      addCheck(result, `Content-Type contains "${expectedContentType}"`, ctPass, ct || '(none)');
    }

    // ── Check 4: JSON key assertions ──────────────────────────────────────
    if (keys.length > 0) {
      let parsed = null;
      try {
        const text = await response.text();
        parsed = JSON.parse(text);
        if (verbose) {
          const preview = JSON.stringify(parsed).slice(0, 300);
          console.log(chalk.dim(`     Body: ${preview}${preview.length >= 300 ? '…' : ''}`));
        }
      } catch {
        addCheck(result, 'Response body is valid JSON', false);
      }

      if (parsed !== null) {
        for (const key of keys) {
          const found = resolvePath(parsed, key);
          addCheck(result, `JSON key "${key}" exists`, found);
        }
      }
    }

  } catch (err) {
    clearTimeout(timeoutId);
    result.duration = Date.now() - start;
    const isAbort = err.name === 'AbortError';
    addCheck(
      result,
      isAbort ? `Timed out after ${timeout}ms` : `Request error: ${err.message}`,
      false
    );
  }

  return result;
}

/**
 * Add a check result to the probe result and print it.
 */
function addCheck(result, label, pass, detail) {
  result.checks.push({ label, pass, detail });
  if (!pass) result.pass = false;
  const icon = pass ? chalk.green('  ✓') : chalk.red('  ✗');
  const text = pass ? chalk.dim(label) : chalk.white(label);
  const extra = detail ? chalk.dim(` → ${detail}`) : '';
  console.log(`${icon} ${text}${extra}`);
}

/**
 * Resolve a dot-notation path in an object.
 * Supports array index notation: "data.0.id"
 */
function resolvePath(obj, path) {
  if (obj === null || obj === undefined) return false;
  const parts = path.split('.');
  let current = obj;
  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== 'object') return false;
    if (!(part in current)) return false;
    current = current[part];
  }
  return true;
}
