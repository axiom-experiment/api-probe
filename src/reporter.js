import chalk from 'chalk';

/**
 * Print a final summary of all probe results.
 * @param {Array} results - Array of probe results
 */
export function printSummary(results) {
  const passed = results.filter(r => r.pass).length;
  const failed = results.filter(r => !r.pass).length;
  const total = results.length;
  const totalTime = results.reduce((sum, r) => sum + r.duration, 0);
  const avgTime = total > 0 ? Math.round(totalTime / total) : 0;

  console.log('\n' + chalk.dim('─'.repeat(52)));

  if (failed === 0) {
    console.log(
      chalk.green.bold(`✓ All ${total} probe${total !== 1 ? 's' : ''} passed`) +
      chalk.dim(`  (${avgTime}ms avg)`)
    );
  } else {
    console.log(
      chalk.green(`✓ ${passed} passed`) +
      '  ' +
      chalk.red.bold(`✗ ${failed} failed`) +
      chalk.dim(`  (${total} total · ${avgTime}ms avg)`)
    );
    console.log(chalk.dim('\n  Failed:'));
    for (const r of results.filter(r => !r.pass)) {
      console.log(chalk.red(`  ✗ ${r.name}`));
    }
  }

  console.log('');
}
