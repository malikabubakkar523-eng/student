import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAssignmentExplainPrompt,
  buildAssistantStarterPrompts,
  consumeSseChunk,
  isSafeAssistantHref,
  parseAssistantMarkdownBlocks,
  parseInlineMarkdownTokens,
} from './assistantChatLogic.js';

test('consumeSseChunk decodes complete frames and preserves trailing partial frames', () => {
  const first = consumeSseChunk('', 'data: {"type":"meta","batchName":"WMA B5"}\n\ndata: {"type":"delta"');
  assert.equal(first.events.length, 1);
  assert.equal(first.events[0].type, 'meta');
  assert.equal(first.remainder, 'data: {"type":"delta"');

  const second = consumeSseChunk(first.remainder, ',"text":"Hello"}\n\ndata: {"type":"done"}\n\n');
  assert.equal(second.events.length, 2);
  assert.equal(second.events[0].text, 'Hello');
  assert.equal(second.events[1].type, 'done');
  assert.equal(second.remainder, '');
});

test('parseAssistantMarkdownBlocks splits headings, fenced code blocks, lists, and paragraphs safely', () => {
  const sample = [
    '### Step 1: Project Setup',
    '',
    'Build the **Weather Card** using `useEffect`.',
    '',
    '- Create `src/App.jsx`',
    '- Deploy to https://vercel.com',
    '',
    '```js',
    'const x = 1;',
    'console.log(x);',
    '```',
  ].join('\n');

  const blocks = parseAssistantMarkdownBlocks(sample);
  assert.equal(blocks[0].kind, 'heading');
  assert.equal(blocks[1].kind, 'paragraph');
  assert.equal(blocks[2].kind, 'list');
  assert.equal(blocks[2].items.length, 2);
  assert.equal(blocks[3].kind, 'code');
  assert.equal(blocks[3].lang, 'js');
  assert.match(blocks[3].value, /console\.log\(x\)/);
});

test('parseInlineMarkdownTokens blocks unsafe javascript: URLs and preserves bold/code/https links', () => {
  assert.equal(isSafeAssistantHref('javascript:alert(1)'), false);
  assert.equal(isSafeAssistantHref('https://github.com/smit'), true);

  const tokens = parseInlineMarkdownTokens(
    'Check **Step 1** with `npm run build`, visit [Docs](https://react.dev) and [Bad](javascript:alert(1)).'
  );
  assert.equal(tokens.some((t) => t.kind === 'bold' && t.value === 'Step 1'), true);
  assert.equal(tokens.some((t) => t.kind === 'code' && t.value === 'npm run build'), true);
  assert.equal(tokens.some((t) => t.kind === 'link' && t.href === 'https://react.dev'), true);
  assert.equal(tokens.some((t) => t.href && t.href.includes('javascript:')), false);
});

test('buildAssistantStarterPrompts adapts when focusedAssignment is active', () => {
  const focused = { id: 'a1', title: 'Expense Tracker App' };
  const focusedPrompts = buildAssistantStarterPrompts({ focusedAssignment: focused });
  assert.equal(focusedPrompts.length, 4);
  assert.match(focusedPrompts[0].prompt, /Expense Tracker App/);
  assert.equal(buildAssignmentExplainPrompt(focused).includes('Expense Tracker App'), true);

  const generalPrompts = buildAssistantStarterPrompts({
    assignments: [{ id: 'a1', title: 'React Portfolio' }],
    submissions: [],
    attendanceRate: 92,
  });
  assert.equal(generalPrompts.length, 4);
  assert.match(generalPrompts[0].label, /React Portfolio/);
  assert.match(generalPrompts[2].label, /92%/);
});
