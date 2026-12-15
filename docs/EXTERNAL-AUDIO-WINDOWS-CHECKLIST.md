# External audio on Windows: what to check

Nothing in the external-audio feature has been run on a real Windows PC by the author. GitHub's Windows runner runs the unit tests (see the "External audio tests" step in `.github/workflows/ci.yml`), but a person must check the parts below. Everything here works without speech recognition; recognition is optional.

## Setup
1. Install Node 24 and FFmpeg (`ffmpeg -version` must work in a new terminal).
2. `git clone` the repository, then `npm ci` and `npm run build`.
3. Start it with `npm start` and open the address it prints.

## Without speech recognition
- Copy an audio prompt (Audio & Effects → Prompt for an outside audio tool) and paste it somewhere: the text should be intact.
- Upload a WAV and an MP3 under "Upload a whole recording": progress shows, "Analysed" appears, a waveform and silences are drawn, the recording plays.
- Suggest windows, save, confirm one that cuts through speech, create takes: the cue gets a take and the report shows its status.
- Open the Synchronization report: "Fix all safe timing issues" only appears active when a take runs past its slot because of silence.
- Close and reopen the app: recordings, windows and takes are still there.

## With speech recognition (optional)
1. Install whisper.cpp so that `whisper-cli.exe` is on the PATH (or set `WANDERHUB_WHISPER_PATH` to its full path).
2. Either press "Download model" in the app (it names `ggml-small.bin`, about 466 MiB, huggingface.co) or point `WANDERHUB_WHISPER_MODEL` at a model you already have.
3. Align a recording to the script. Note the time it takes and the memory in Task Manager.
4. English and Filipino are supported by the app; Filipino accuracy has not been measured anywhere yet.

## Report back
Which step failed, the exact message on screen, and the Windows version. If the app stops, the last lines of its terminal window are the most useful thing to send.
