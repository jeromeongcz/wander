"""Offline VoxCPM2 CPU inference. One process per job, with atomic WAV outputs."""
import json
import os
import sys
import time

for key in ("HF_HUB_OFFLINE", "TRANSFORMERS_OFFLINE", "HF_DATASETS_OFFLINE"):
    os.environ[key] = "1"
job = json.load(sys.stdin)
import numpy as np
import soundfile as sf
import torch
from voxcpm import VoxCPM


def event(kind, **fields):
    print(json.dumps({"event": kind, **fields}), flush=True)


torch.set_num_threads(4)
torch.set_num_interop_threads(2)
torch.set_default_dtype(torch.bfloat16)
started = time.monotonic()
model = VoxCPM.from_pretrained(job["model"], device="cpu", optimize=False,
                               load_denoiser=False, local_files_only=True)
torch.set_default_dtype(torch.float32)
event("loaded", load_s=round(time.monotonic() - started, 2))
event("ref_embedding")
for item in job["items"]:
    started = time.monotonic()
    event("speaking", out=item["out"])
    torch.manual_seed(item.get("seed", 23))
    try:
        wav = model.generate(text=item["text"], reference_wav_path=item.get("ref") or job["ref"],
                             max_len=min(1500, max(180, item.get("max_tokens", 180))),
                             retry_badcase=False)
        wav = np.asarray(wav)
        if not wav.size or not np.isfinite(wav).all():
            raise ValueError("The engine produced invalid audio.")
    except Exception as error:
        # One bad sentence must not lose the others: report it and go on.
        event("failed", out=item["out"], error=f"{type(error).__name__}: {str(error)[:160]}")
        continue
    part = item["out"] + ".part"
    sf.write(part, wav, model.tts_model.sample_rate, format="WAV", subtype="PCM_16")
    os.replace(part, item["out"])
    length = len(wav) / model.tts_model.sample_rate
    elapsed = time.monotonic() - started
    event("done", out=item["out"], audio_s=round(length, 2), gen_s=round(elapsed, 2),
          rtf=round(elapsed / length, 2))
