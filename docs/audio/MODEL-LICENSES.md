# Model and engine license status

WanderHub records license disclosures separately from commercial eligibility and does not infer model rights from engine code licensing. The existing catalog describes Zonos code as MIT and weights as Apache-2.0, Whisper code as MIT with the Whisper model license called out separately, and VoiceStudio application as AGPL-3.0-only with model licenses varying.

VoiceStudio's `/models` catalog supplies model-level disclosures and dependency-license information. WanderHub presents these in the install confirmation and requires explicit acknowledgment before forwarding an install to VoiceStudio. That acknowledgment records that the user reviewed the disclosures; it is not upstream assent, a grant of rights, or commercial permission. Unknown and unreviewed disclosures remain visible. The model installation UI does not enable commercial production rights.

The pinned VoiceStudio `model_licenses.json` calls out OmniVoice and several other weights as noncommercial or unreviewed; it also records dependency licenses. The current API does not expose every resolved artifact revision, so exact model/revision rights must be reviewed in VoiceStudio and the model publisher before commercial use. WanderHub does not copy VoiceStudio implementation code into the repository; integration remains through its optional local API.
