import { afterEach, describe, expect, it, vi } from 'vitest';
import { quick } from './trip';

describe('quick (reads that never hang)', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  it('returns null at once with no signal, without calling the network', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    const read = vi.fn(() => Promise.resolve(1));
    expect(await quick(read)).toBeNull();
    expect(read).not.toHaveBeenCalled();
  });

  it('gives up on a read that hangs (e.g. a login token that can’t refresh)', async () => {
    vi.stubGlobal('navigator', { onLine: true });
    vi.useFakeTimers();
    const p = quick(() => new Promise<number>(() => {}), 8000);
    vi.advanceTimersByTime(8000);
    expect(await p).toBeNull();
  });

  it('returns the result when the read works, and null when it throws', async () => {
    vi.stubGlobal('navigator', { onLine: true });
    expect(await quick(() => Promise.resolve(42))).toBe(42);
    expect(await quick(() => Promise.reject(new Error('Failed to fetch')))).toBeNull();
  });
});
