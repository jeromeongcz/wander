type RecordValue = Record<string, unknown>;
const record = (value: unknown): RecordValue => value && typeof value === 'object' && !Array.isArray(value) ? value as RecordValue : {};
const string = (value: unknown): string | null => typeof value === 'string' && value.trim() ? value.trim() : null;
const humanize = (value: string) => value.replace(/[_-]+/g, ' ').replace(/^./, c => c.toUpperCase());
const licenseName = (value: string) => ({ 'apache-2.0': 'Apache 2.0', 'mit': 'MIT', 'bsd-3-clause': 'BSD 3-Clause' }[value.toLowerCase()] ?? value);
export function voiceLicenseSummary(info: unknown, acceptance?: unknown) {
  const data = record(info), consent = record(acceptance);
  const name = string(info) ?? string(data.license);
  const status = string(data.review_status);
  const blockers = Array.isArray(data.blockers) ? data.blockers.flatMap(v => string(v) ? [humanize(string(v)!)] : []) : [];
  const source = string(data.source_url) ?? string(data.evidence_url);
  let sourceUrl: string | null = null;
  try { const url = new URL(source ?? ''); if (url.protocol === 'https:') sourceUrl = url.href; } catch {}
  return {
    name: name ? licenseName(name) : 'Unknown',
    review: status ? humanize(status) : null,
    commercial: data.commercial_inference === 'allowed' ? 'Reported allowed' :
      data.commercial_inference === 'denied' ? 'Reported restricted' :
      data.commercial_use === true ? 'Reported allowed' : data.commercial_use === false ? 'Reported restricted' : 'Unverified',
    blockers, sourceUrl, notes: string(data.notes),
    acceptance: consent.required === true ? (consent.accepted === true ? 'Required · accepted upstream' : 'Required · not accepted') :
      consent.required === false ? 'Not required by VoiceStudio' : null,
  };
}
