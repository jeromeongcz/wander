import test from 'node:test';
import assert from 'node:assert/strict';
import {scenePlanningPrompt,scenePlanningSchema} from '../app/server/creative/staged.mjs';
import {motionPlanningDefaults} from '../app/shared/motion-planning.ts';
import {p,config,fixture} from './fixtures/adaptive-motion-scene.mjs';

// Phase 3: the planner lists every significant visible movement with its text-only steps, when motion planning is on.
// Legacy projects keep their exact schema and prompt.

