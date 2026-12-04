import { FIELDS, OPTIONAL, isPlaceholder, placeholders, type Operator } from './operator';

const filled: Operator = {
  name: 'A. Person',
  address: ['Street 1', '12345 Town'],
  email: 'a@example.org',
  representedBy: '',
  register: '',
  vatId: '',
  responsibleForContent: 'A. Person',
  hostName: 'Host',
  hostAddress: 'Host street',
  logRetention: '7 days',
  repositoryUrl: '',
  aboutLead: 'Lead.',
  authorName: 'A.',
  authorBio: 'Bio.',
  story: ['One.'],
  pullQuote: '',
  supportIntro: '',
};

it('lists every required field that holds a placeholder and none of the optional ones', () => {
  const todo: Operator = { ...filled, repositoryUrl: '' };
  for (const [key, kind] of Object.entries(FIELDS)) {
    if (OPTIONAL.has(key)) continue;
    (todo as unknown as Record<string, unknown>)[key] = kind === 'lines' ? ['TODO: x'] : 'TODO: x';
  }
  const open = placeholders(todo);
  for (const f of ['name', 'address', 'email', 'responsibleForContent', 'hostName', 'hostAddress', 'logRetention', 'aboutLead', 'authorName', 'authorBio', 'story']) {
    expect(open).toContain(f);
  }
  for (const f of ['representedBy', 'register', 'vatId', 'repositoryUrl', 'pullQuote', 'supportIntro']) expect(open).not.toContain(f);
});

it('lists nothing for filled details', () => {
  expect(placeholders(filled)).toEqual([]);
});

it('counts an array with one placeholder entry or no entry', () => {
  expect(placeholders({ ...filled, address: ['Street 1', 'TODO: city'] })).toEqual(['address']);
  expect(placeholders({ ...filled, story: [] })).toEqual(['story']);
});

it('counts a filled optional field only when it is a placeholder', () => {
  expect(placeholders({ ...filled, vatId: 'DE123' })).toEqual([]);
  expect(placeholders({ ...filled, vatId: 'TODO: VAT ID' })).toEqual(['vatId']);
});

it('recognises a placeholder by its prefix', () => {
  expect(isPlaceholder('TODO: x')).toBe(true);
  expect(isPlaceholder('x TODO: y')).toBe(false);
});
