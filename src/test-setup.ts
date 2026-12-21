import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';
import { instrumented } from './test/timing';

// A test that waits for a chunk loaded on first use (play mode, a panel) waits for the instrumented import too, which
// can take longer than the default second.
if (instrumented) configure({ asyncUtilTimeout: 5000 });
