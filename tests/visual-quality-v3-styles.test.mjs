// V3 Phase 8: every rendering style produces usable reference prompts within the compact budget. Text only; no picture is judged.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {renderingStyles} from '../app/shared/rendering-styles.ts';
import {compileReferencePrompt} from '../app/shared/reference-prompt.ts';

