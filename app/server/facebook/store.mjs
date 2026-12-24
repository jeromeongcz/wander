// Posts, numbers and comments from Facebook live in a file of their own. Other people's names and words so never enter WanderHub's backups or packages, and one delete removes them all.
import {DatabaseSync} from 'node:sqlite';

export function openFacebookStore(file){
  const db=new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=DELETE; PRAGMA secure_delete=ON;
    CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS posts(id TEXT PRIMARY KEY, project_id TEXT NOT NULL, title TEXT NOT NULL, export_id TEXT NOT NULL, page_id TEXT NOT NULL, page_name TEXT NOT NULL, kind TEXT NOT NULL, draft INTEGER NOT NULL,
      state TEXT NOT NULL, detail TEXT, video_id TEXT, link TEXT, text TEXT NOT NULL, facts TEXT NOT NULL, job_id TEXT, created INTEGER NOT NULL, updated INTEGER NOT NULL, posted INTEGER);
    CREATE INDEX IF NOT EXISTS posts_project ON posts(project_id,created);
    CREATE TABLE IF NOT EXISTS videos(id TEXT PRIMARY KEY, page_id TEXT NOT NULL, title TEXT NOT NULL, text TEXT NOT NULL, created INTEGER NOT NULL, seconds REAL, link TEXT, numbers TEXT, measured INTEGER, comments_read INTEGER);
    CREATE TABLE IF NOT EXISTS snapshots(subject TEXT NOT NULL, day TEXT NOT NULL, numbers TEXT NOT NULL, PRIMARY KEY(subject,day));
    CREATE TABLE IF NOT EXISTS comments(id TEXT PRIMARY KEY, page_id TEXT NOT NULL, video_id TEXT NOT NULL, parent_id TEXT, person TEXT, name TEXT, text TEXT NOT NULL, created INTEGER NOT NULL, mine INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0,
      state TEXT NOT NULL, reason TEXT, checked INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS comments_video ON comments(video_id,created);
    CREATE TABLE IF NOT EXISTS outbox(id TEXT PRIMARY KEY, kind TEXT NOT NULL, page_id TEXT NOT NULL, video_id TEXT, post_row TEXT, comment_id TEXT, person TEXT, text TEXT NOT NULL, link TEXT, author TEXT NOT NULL,
      state TEXT NOT NULL, detail TEXT, due INTEGER, after_minutes INTEGER, late TEXT NOT NULL DEFAULT 'send', remote_id TEXT, created INTEGER NOT NULL, updated INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS outbox_state ON outbox(state,due);`);
  // A comment gets one waiting or sent answer from the automation, whatever happens in between.
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS outbox_one_automatic ON outbox(comment_id) WHERE kind='auto'");
  const all=(sql,...args)=>db.prepare(sql).all(...args),get=(sql,...args)=>db.prepare(sql).get(...args),run=(sql,...args)=>db.prepare(sql).run(...args);
  const setting=(key,fallback)=>{const row=get('SELECT value FROM settings WHERE key=?',key);return row?JSON.parse(row.value):fallback;};
  return {all,get,run,setting,set:(key,value)=>run('INSERT OR REPLACE INTO settings VALUES (?,?)',key,JSON.stringify(value)),
    /** Everything that came from or went to Facebook, and every choice about it. */
    forget(){for(const t of ['comments','outbox','snapshots','videos','posts','settings'])db.exec('DELETE FROM '+t);db.exec('VACUUM');},close:()=>db.close()};
}
