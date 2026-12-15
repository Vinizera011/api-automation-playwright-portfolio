import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase,
} from '@playwright/test/reporter';

interface Counts {
  passed: number;
  failed: number;
  flaky: number;
  skipped: number;
}

/** Counts each test once using its final outcome, not every retry attempt. */
class SummaryReporter implements Reporter {
  private total = 0;

  onBegin(_config: FullConfig, suite: Suite): void {
    this.tests = suite.allTests();
    this.total = this.tests.length;
    process.stdout.write(`\nAPI portfolio suite: ${this.total} tests discovered\n`);
  }

  onEnd(_result: FullResult): void {
    const counts: Counts = { passed: 0, failed: 0, flaky: 0, skipped: 0 };
    // The suite is attached to each test; use the final per-test outcome.
    const tests = this.tests;
    for (const test of tests) {
      switch (test.outcome()) {
        case 'expected': counts.passed += 1; break;
        case 'unexpected': counts.failed += 1; break;
        case 'flaky': counts.flaky += 1; break;
        case 'skipped': counts.skipped += 1; break;
      }
    }

    process.stdout.write('\n========== TEST SUMMARY ==========\n');
    process.stdout.write(`Total: ${this.total}\n`);
    process.stdout.write(`Passed: ${counts.passed}\n`);
    process.stdout.write(`Failed: ${counts.failed}\n`);
    process.stdout.write(`Flaky: ${counts.flaky}\n`);
    process.stdout.write(`Skipped: ${counts.skipped}\n`);
    process.stdout.write('==================================\n\n');
  }

  private tests: TestCase[] = [];

}

export default SummaryReporter;
