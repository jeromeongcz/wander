/** The same blockers drive the button, its visible explanation and confirmation. */
export function creativeGenerationBlockers(gate:{
  offline:boolean; starting:boolean; running:boolean; /** Two other videos are using the AI. */ aiFull?:boolean; locked:boolean; scriptLocked:boolean;
  stale:boolean; configDirty:boolean; dirtyNotes:boolean; manual:boolean;
  structuredEdit:boolean; routeMissing:boolean; routeLimited:boolean;
}):string[]{
  const checks:[boolean,string][]=[
    [gate.offline,'Reconnect to WanderHub to generate a script.'],
    [gate.starting,'Wait for the current Creative Studio action to finish.'],
    [gate.running,'Wait for the active AI request of this project to finish.'],
    [!!gate.aiFull,'Two other videos are using the AI. Wait for one of those requests to finish.'],
    [gate.locked,'Unlock the approved plan before regenerating.'],
    [!gate.locked&&gate.scriptLocked,'Unlock the approved script in Script Writing before regenerating.'],
    [gate.stale,'Load the latest saved version before generating.'],
    [gate.configDirty,'Save your brief in Research & Ideas.'],
    [gate.dirtyNotes,'Save your story notes in Research & Ideas.'],
    [gate.manual,'Change Workflow mode from Manual to Guided or Automatic to use AI.'],
    [gate.structuredEdit,'Save or discard the structured draft edits before generating.'],
    [gate.routeMissing,'Choose a route for creative planning in AI settings.'],
    [gate.routeLimited,'The provider is paused after a usage limit. Review it in AI settings.'],
  ];
  return checks.filter(([blocked])=>blocked).map(([,reason])=>reason);
}
