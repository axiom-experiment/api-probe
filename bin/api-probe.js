#!/usr/bin/env node
import { Command } from 'commander';
import chalk from 'chalk';
import { readFileSync, existsSync } from 'fs';
import { runProbe } from '../src/probe.js';
import { printSummary } from '../src/reporter.js';

function collect(val, arr) {
  arr.push(val);
  return arr;
}

const program = new Command();

program
  .name('api-probe')
  .description('Lightweight API endpoint smoke-test CLI — no OpenAPI spec required')
  .version('1.0.0')
  .argument('[urls...]', 'API endpoint URLs to probe')
  .option('-c, --config <file>', 'path to .probe.json config file', '.probe.json')
  .option('-s, --status <code>', 'expected HTTP status code', '200')
  .option('-k, --key <key>', 'assert JSON response contains this key (dot-notation, repeatable)', collect, [])
  .option('-t, --timeout <ms>', 'max response time threshold in milliseconds', '5000')
  .option('-H, --header <header>', 'add request header "Key: Value" (repeatable)', collect, [])
  .option('--content-type <type>', 'assert that Content-Type header contains this string')
  .option('--method <method>', 'HTTP method to use', 'GET')
  .option('--body <body>', 'request body (use with --method POST/PUT)')
  .option('--fail-fast', 'exit immediately after first failing probe')
  .option('--verbose', 'print response body excerpt on each probe')
  .action(async (urls, options) => {
    let probes = [];

    if (urls.length === 0) {
      const configPath = options.config;
      if (!existsSync(configPath)) {
        console.error(chalk.red(`\n✗ No URLs provided and no config file found at "${configPath}"\n`));
        console.error(chalk.dim('  Quick start:  api-probe https://api.example.com/health'));
        console.error(chalk.dim('  With keys:    api-probe -k id -k email https://api.example.com/users/1'));
        console.error(chalk.dim('  Config file:  api-probe --config .probe.json\n'));
        process.exit(1);
      }
      let config;
      try {
        config = JSON.parse(readFileSync(configPath, 'utf8'));
      } catch (err) {
        console.error(chalk.red(`✗ Failed to parse ${configPath}: ${err.message}`));
        process.exit(1);
      }
      probes = config.probes || [];
      if (probes.length === 0) {
        console.error(chalk.red(`✗ No probes defined in ${configPath}`));
        process.exit(1);
      }
    } else {
      const headers = {};
      for (const h of options.header) {
        const colonIdx = h.indexOf(':');
        if (colonIdx === -1) {
          console.warn(chalk.yellow(`⚠ Ignoring malformed header (missing ":"): ${h}`));
          continue;
        }
        headers[h.slice(0, colonIdx).trim()] = h.slice(colonIdx + 1).trim();
      }
      probes = urls.map(url => ({
        name: url,
        url,
        method: options.method.toUpperCase(),
        status: parseInt(options.status, 10),
        keys: options.key,
        timeout: parseInt(options.timeout, 10),
        contentType: options.contentType,
        headers,
        body: options.body,
      }));
    }

    console.log(chalk.bold.cyan('\n⚡ api-probe') + chalk.dim(` — running ${probes.length} probe${probes.length !== 1 ? 's' : ''}`));

    const results = [];
    for (const probe of probes) {
      const result = await runProbe(probe, options.verbose);
      results.push(result);
      if (options.failFast && !result.pass) {
        console.log(chalk.yellow('\n⚠ Stopping early (--fail-fast)'));
        break;
      }
    }

    printSummary(results);
    const failed = results.filter(r => !r.pass).length;
    process.exit(failed > 0 ? 1 : 0);
  });

program.parse();
