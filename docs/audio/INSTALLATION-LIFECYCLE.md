# Installation lifecycle foundation

The generic installer is designed for only exact, code-pinned artifacts. It checks allowlisted HTTPS source, filename/path safety, expected size, SHA-256, available disk space and the exact confirmed plan. Downloads use private temporary files, reject redirects, enforce size limits, clean partial files and only register verified artifacts after atomic promotion. It does not resume interrupted transfers; it discards the partial file safely. Startup marks in-flight operations interrupted and removes abandoned temporary directories.

Installation history is persisted separately from catalog entries and represented in global Jobs. The resulting generic state is `installed-unvalidated`. The verified generic lifecycle is testable with small synthetic fixtures; no model downloads were performed.

The existing Zonos installer and Whisper Small installer retain their prior behavior. VoiceStudio discovery follows upstream APIs, but its independently managed model storage and service lifecycle are not removed or controlled by the generic installer. Model updates, repair, relocation and a complete user confirmation flow remain later-phase work.
