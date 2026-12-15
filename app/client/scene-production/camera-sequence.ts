import type {Shot} from './production-types.ts';

/** The shot's planned camera movement, the only one a manual camera setting applies to. */
export const cameraSequence=(shot:Shot|undefined)=>shot?.sequences.find(item=>item.kind==='camera'&&item.method==='procedural');
