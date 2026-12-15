import { randomUUID } from 'node:crypto';

/** Progress for work that belongs to no scene: rows in the shared jobs table with scope 'global', so Jobs and the header show them like any other job. */
export function createGlobalJobs({ store, publish = () => {}, now = () => Date.now() }) {
  const { run } = store;
  return {
    startJob(name, stage, total) {
      const id = randomUUID(), at = now();
      run("INSERT INTO jobs(id,scene_id,name,state,stage,done,total,created,updated,detail,scope) VALUES (?,NULL,?,'running',?,0,?,?,?,NULL,'global')", id, name, stage, total, at, at);
      publish(); return id;
    },
    moveJob: (id, done) => run("UPDATE jobs SET done=?, updated=? WHERE id=? AND state='running'", done, now(), id),
    stageJob(id, stage, done, total) {
      run("UPDATE jobs SET stage=?, done=?, total=COALESCE(?,total), updated=? WHERE id=? AND state='running'", stage, done, total ?? null, now(), id); publish();
    },
    endJob(id, state, stage, detail = null, done = null) {
      run('UPDATE jobs SET state=?, stage=?, detail=?, done=COALESCE(?,done), updated=? WHERE id=?', state, stage, detail, done, now(), id); publish();
    },
  };
}
