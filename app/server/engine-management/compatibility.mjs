/** Conservative compatibility labels: installed or tested inference evidence is required for Compatible. */
export function assessCompatibility(entry, host, { validation = null } = {}) {
  if (!entry || !host) return { label: 'Unknown', explanation: 'Machine or catalog requirements are unavailable.' };
  if (!entry.operatingSystems?.length || !entry.architectures?.length)
    return { label: 'Unknown', explanation: 'Operating system or processor requirements are not documented.' };
  if (host.platform && !entry.operatingSystems.includes(host.platform))
    return { label: 'Incompatible', explanation: `Requires ${entry.operatingSystems.join(' or ')}; this host is ${host.platform}.` };
  const hostArch = host.arch ?? host.architecture;
  if (hostArch && !entry.architectures.includes(hostArch))
    return { label: 'Incompatible', explanation: `Requires ${entry.architectures.join(' or ')}; this host is ${hostArch}.` };
  if (entry.minimumRamBytes && Number.isFinite(host.totalMemoryBytes) && host.totalMemoryBytes < entry.minimumRamBytes)
    return { label: 'Incompatible', explanation: 'The host has less memory than the documented minimum.' };
  if (entry.minimumRamBytes && !Number.isFinite(host.totalMemoryBytes))
    return { label: 'Unknown', explanation: 'Host memory could not be read.' };
  if (validation?.recommended === true && validation.valid === true && validation.hostFingerprint === host.fingerprint && validation.catalogVersion === entry.supportedVersions?.[0])
    return { label: 'Recommended', explanation: 'This exact configuration passed the recorded quality and performance targets on this host.' };
  if (validation?.valid === true && validation.hostFingerprint === host.fingerprint && validation.catalogVersion === entry.supportedVersions?.[0])
    return { label: 'Compatible', explanation: 'Inference validation succeeded on this host and exact catalog version.' };
  if (host.platform && hostArch && entry.minimumRamBytes === null)
    return { label: 'Benchmark required', explanation: 'Known OS and architecture match, but resource requirements or inference suitability are not validated.' };
  return { label: 'Likely compatible', explanation: 'Known host requirements match; inference has not been validated on this machine.' };
}

export function compatibleFilter(entry, host) {
  const label = assessCompatibility(entry, host).label;
  return label === 'Compatible' || label === 'Recommended' || label === 'Likely compatible';
}
