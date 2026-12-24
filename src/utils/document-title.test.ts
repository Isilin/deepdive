import { describe, expect, it } from 'vite-plus/test';

import { formatDocumentTitle } from './document-title';

describe('formatDocumentTitle', () => {
  it('names the page before the app', () => {
    expect(formatDocumentTitle('Programmes')).toBe('Programmes · DC DeepDive');
  });

  it('falls back to the app name', () => {
    expect(formatDocumentTitle()).toBe('DC DeepDive');
    expect(formatDocumentTitle('')).toBe('DC DeepDive');
  });
});
