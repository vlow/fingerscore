// @vitest-environment node
import { describeIssues, loggable, targetOf } from './check-sonar.mjs';

it('reports nothing when there are no open issues', () => {
  expect(describeIssues({ total: 0, issues: [] })).toEqual([]);
});

it('names each open issue with rule, file, line and message', () => {
  const lines = describeIssues({
    total: 2,
    issues: [
      { rule: 'typescript:S2871', severity: 'CRITICAL', type: 'BUG', component: 'vlow_fingerscore:scripts/bundle-layers/layers.ts', line: 79, message: 'Provide a compare function.' },
      { rule: 'typescript:S1135', severity: 'INFO', type: 'CODE_SMELL', component: 'vlow_fingerscore:src/a.ts', message: 'Complete the task.' },
    ],
  });
  expect(lines).toEqual([
    'BUG CRITICAL typescript:S2871 scripts/bundle-layers/layers.ts:79 Provide a compare function.',
    'CODE_SMELL INFO typescript:S1135 src/a.ts Complete the task.',
  ]);
});

it('says how many are not listed when the page holds fewer than the total', () => {
  const issue = { rule: 'r', severity: 'MINOR', type: 'CODE_SMELL', component: 'k:f.ts', line: 1, message: 'm' };
  expect(describeIssues({ total: 3, issues: [issue] }).at(-1)).toBe('… and 2 more');
});

it('loggable keeps a branch name and replaces anything else, line breaks included', () => {
  expect(loggable('claude/bundle-size-performance-20141b')).toBe('claude/bundle-size-performance-20141b');
  expect(loggable('main\ncheck-sonar: no open issues')).toBe('main_check-sonar__no_open_issues');
});

it('takes no line break or control character from the server into the log', () => {
  const [line] = describeIssues({
    total: 1,
    issues: [{ rule: 'r\nx', severity: 'MAJOR', type: 'BUG', component: 'k:f.ts', line: 3, message: 'one\r\ncheck-sonar: no open issues\u001b[0m' }],
  });
  expect(line).toBe('BUG MAJOR r x f.ts:3 one  check-sonar: no open issues [0m');
});

it('checks a pull request by its number, or a branch by its name', () => {
  expect(targetOf({ SONAR_PULL_REQUEST: '42' })).toEqual({
    query: 'pullRequest=42',
    name: 'pull request 42',
    page: 'https://sonarcloud.io/project/issues?id=vlow_fingerscore&pullRequest=42&resolved=false',
  });
  expect(targetOf({ SONAR_BRANCH: 'main' })?.query).toBe('branch=main');
  // A pull request wins over a branch; anything but a number is refused, and so is nothing at all.
  expect(targetOf({ SONAR_PULL_REQUEST: '7', SONAR_BRANCH: 'main' })?.query).toBe('pullRequest=7');
  expect(targetOf({ SONAR_PULL_REQUEST: '7&branch=x' })).toBeNull();
  expect(targetOf({})).toBeNull();
});
