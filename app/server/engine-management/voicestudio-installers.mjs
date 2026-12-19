// Official desktop release assets. Update hashes and sizes together when upgrading.
const version = '0.6.1';
const release = 'https://github.com/debpalash/VoiceStudio/releases/download/v' + version + '/';
const builds = {
  'win32-x64': ['win-x64.exe', 174583702, '2c56871905b4a163a348ed244fc6dd0c3ba5fb8bdefc588f66d4260ae145ae8b', 'Windows x64', false],
  'win32-arm64': ['win-arm64.exe', 169158816, '4dcf2d83ea1f77935cbebe6481d46b871a54b38dc02449e44b60ec95f2bb4ce6', 'Windows ARM64 (experimental)', false],
  'darwin-arm64': ['mac-arm64.dmg', 191533729, 'f52e265c589a478ae488009830d64222b44e49ce87d18a5b75e37667ab3d5280', 'macOS Apple Silicon', true],
  'darwin-x64': ['mac-x64.dmg', 197813027, '8ed08598b7e647f0e34126b6f0a822e0811b9fa1ea2738cc224cfb18ea9d5e55', 'macOS Intel', true],
  'linux-x64': ['linux-x64.AppImage', 198463975, '6d432fecd4b7c5d40fb4c5d7698d487d5aad45f7179a2a1d0239e7262b8098e5', 'Linux x64', false],
};

export function voiceStudioInstaller(platform, architecture) {
  const build = builds[platform + '-' + architecture];
  if (!build) return null;
  const [suffix, bytes, sha256, platformLabel, signed] = build;
  const filename = `VoiceStudio-${version}-${suffix}`;
  return { version, filename, url: release + filename, bytes, sha256, platformLabel, signed };
}
