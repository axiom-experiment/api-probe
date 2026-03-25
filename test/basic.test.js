/**
 * Basic integration tests for api-probe
 * Uses jsonplaceholder.typicode.com as a public test API
 * Run: node test/basic.test.js
 */
import { runProbe } from '../src/probe.js';
import chalk from 'chalk';

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(chalk.green(`✓ ${name}`));
    passed++;
  } catch (err) {
    console.log(chalk.red(`✗ ${name}: ${err.message}`));
    failed++;
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

console.log(chalk.bold('\napi-probe test suite\n'));

// Test 1: Successful probe with correct status
await test('passes when status code matches', async () => {
  const result = await runProbe({
    name: 'JSONPlaceholder Todo',
    url: 'https://jsonplaceholder.typicode.com/todos/1',
    status: 200,
    timeout: 8000,
  });
  assert(result.pass === true, 'Expected probe to pass');
  assert(result.checks.some(c => c.label.includes('Status 200')), 'Expected status check');
});

// Test 2: Fails on wrong status code
await test('fails when status code does not match', async () => {
  const result = await runProbe({
    name: 'Wrong Status',
    url: 'https://jsonplaceholder.typicode.com/todos/1',
    status: 201,
    timeout: 8000,
  });
  assert(result.pass === false, 'Expected probe to fail');
  assert(result.checks.some(c => !c.pass && c.label.includes('Status')), 'Expected status failure');
});

// Test 3: JSON key assertion — key present
await test('passes JSON key assertion when key exists', async () => {
  const result = await runProbe({
    name: 'Key Present',
    url: 'https://jsonplaceholder.typicode.com/todos/1',
    status: 200,
    keys: ['id', 'title', 'completed'],
    timeout: 8000,
  });
  assert(result.pass === true, 'Expected probe to pass');
  assert(result.checks.filter(c => c.label.includes('JSON key')).length === 3, 'Expected 3 key checks');
});

// Test 4: JSON key assertion — key missing
await test('fails JSON key assertion when key is missing', async () => {
  const result = await runProbe({
    name: 'Key Missing',
    url: 'https://jsonplaceholder.typicode.com/todos/1',
    status: 200,
    keys: ['nonExistentKey'],
    timeout: 8000,
  });
  assert(result.pass === false, 'Expected probe to fail');
});

// Test 5: Dot-notation nested key
await test('resolves dot-notation nested keys', async () => {
  const result = await runProbe({
    name: 'Nested Key',
    url: 'https://jsonplaceholder.typicode.com/users/1',
    status: 200,
    keys: ['address.city', 'company.name'],
    timeout: 8000,
  });
  assert(result.pass === true, 'Expected probe to pass with nested keys');
});

// Test 6: Timeout enforcement
await test('fails when timeout is too short (simulated)', async () => {
  // Use a 1ms timeout which should always fail
  const result = await runProbe({
    name: 'Timeout Test',
    url: 'https://jsonplaceholder.typicode.com/todos/1',
    status: 200,
    timeout: 1,
  });
  assert(result.pass === false, 'Expected timeout probe to fail');
});

// Test 7: 404 endpoint
await test('correctly identifies 404 response', async () => {
  const result = await runProbe({
    name: '404 Check',
    url: 'https://jsonplaceholder.typicode.com/todos/99999',
    status: 404,
    timeout: 8000,
  });
  assert(result.pass === true, 'Expected 404 probe configured for 404 to pass');
});

console.log(`\n${chalk.bold('Results:')} ${chalk.green(passed + ' passed')} · ${failed > 0 ? chalk.red(failed + ' failed') : chalk.dim(failed + ' failed')}\n`);
process.exit(failed > 0 ? 1 : 0);
