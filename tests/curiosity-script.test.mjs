import test from 'node:test';
import assert from 'node:assert/strict';
import { narrativePrompt } from '../app/server/creative/staged.mjs';
import { briefPreset } from '../app/shared/creative-v2.ts';
import { configDefault } from '../app/shared/creative.ts';

const p = { title: 'Letter', title_custom: 1, premise: 'A letter arrives late', kind: 'Original short story', format: '16:9' };
const prompt = (kind, project = p) => narrativePrompt(project, { ...configDefault, duration: 60, details: briefPreset(kind) }, null, null);

test('the script request opens on a question, holds the main answer back and pays it off', () => {
  const sent = prompt('story');
  assert.match(sent, /Open the first scene on one specific unanswered question/);
  assert.match(sent, /main answer comes near the end/);
  assert.match(sent, /Answer every important question by the end, unless the brief asks for a cliffhanger/);
});

test('the default story structure does not cancel the opening question, and a chosen ending still counts', () => {
  const sent = prompt('series');
  assert.match(sent, /Keep the story structure the brief gives, with the question inside its first part/);
  assert.match(sent, /ending the brief asks for comes first/);
  assert.match(sent.slice(sent.lastIndexOf('\n')), /Setup, escalation, resolution.*Cliffhanger/);
});

test('factual scripts are told not to invent or mislead', () => {
  assert.match(prompt('factual', { ...p, kind: 'History & documentary' }), /Never invent facts, mislead/);
});
