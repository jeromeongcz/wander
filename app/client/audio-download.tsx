/** A link to a library file that saves it to the person's computer under its own name. */
export function DownloadLink({ id, label = 'Download', name }: { id: string; label?: string; name?: string }) {
  return <a className="download-link" href={'/api/audio-production/library/' + id + '/file?download=1'} download aria-label={name ? `${label} ${name}` : label}>
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 2v8m0 0L5 7m3 3 3-3M3 13h10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>{label}</a>;
}

/** Save text made in the page (a report, a script, a record) as a file. Nothing is sent anywhere. */
export function TextDownload({ filename, text, label = 'Download', type = 'text/plain' }: { filename: string; text: string | (() => string); label?: string; type?: string }) {
  const save = () => {
    const url = URL.createObjectURL(new Blob([typeof text === 'function' ? text() : text], { type: type + ';charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = filename; document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <button type="button" className="download-link" onClick={save}>
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 2v8m0 0L5 7m3 3 3-3M3 13h10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>{label}</button>;
}
