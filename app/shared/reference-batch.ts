/** Reference counts for the chosen scope. */
export type ReferenceScope='required'|'background'|'character'|'object';
import {needsGeneration} from './reference-eligibility.ts';
export type ReferenceBatchRow={key:string;kind:string;name:string;stage:string};

export function scopedReferences(rows:ReferenceBatchRow[],scope:ReferenceScope){
  return rows.filter(r=>scope==='required'||r.kind===scope);
}

/** Counts for the scope selector. */
export function referenceCounts(rows:ReferenceBatchRow[],scope:ReferenceScope){
  const scoped=scopedReferences(rows,scope);
  return {
    missing:scoped.filter(r=>needsGeneration(r.stage)).length,
    outdated:scoped.filter(r=>r.stage==='outdated').length,
    drafts:scoped.filter(r=>r.stage==='review').length,
    approved:scoped.filter(r=>r.stage==='approved').length,
    all:scoped.length,
  };
}
