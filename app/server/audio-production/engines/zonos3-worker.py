# ZONOS3-Mini worker for WanderHub (MLX, speaker-embedding mode). One process per job: when it exits, the model is unloaded and its memory returns to the Mac.
# It never downloads anything. It reads the local .gguf files it is given and writes only the output files it is told to, finishing each with an atomic rename.
import os, sys, json, time, resource
for key, value in {"HF_HUB_OFFLINE": "1", "TRANSFORMERS_OFFLINE": "1", "UV_OFFLINE": "1", "OMP_NUM_THREADS": "2"}.items():
    os.environ[key] = value
job = json.loads(sys.argv[1])
from pathlib import Path
import mlx.core as mx
import numpy as np
import soundfile as sf
import torch
from zonos3.generation import SAMPLE_RATE
from zonos3.tts.plan import Speaker
from zonos3_mlx.audio_io import decode_pcm
from zonos3_mlx.engine import Engine
from zonos3_mlx.scheduler import Scheduler
torch.set_num_threads(2)
peak_rss = lambda: resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1e9
say = lambda event, **fields: print(json.dumps({"event": event, **fields}), flush=True)
started = time.time()
engine = Engine.load(Path(job["gguf"]) / "backbone-ptq.gguf")
say("loaded", load_s=round(time.time() - started, 2), mlx_peak_gb=round(mx.get_peak_memory() / 1e9, 2), peak_rss_gb=round(peak_rss(), 2))
embeddings = {}
def embed(path):
    # One embedding per reference voice: a dialogue may speak in several voices in one run, and each voice is read once.
    if path not in embeddings:
        began = time.time()
        vector = engine.speaker_encoder.embed(decode_pcm(Path(path).read_bytes()))
        assert np.isfinite(vector).all() and np.linalg.norm(vector) > 0, "the reference voice could not be read"
        embeddings[path] = vector
        say("ref_embedding", seconds=round(time.time() - began, 2))
    return embeddings[path]
embed(job["ref"])
scheduler = Scheduler(engine, batch=1)
scheduler.start(warmup=False)
try:
    for item in job["items"]:
        started = time.time()
        say("speaking", out=item["out"])
        result = scheduler.synthesize({"text": item["text"], "language": item["language"], "stream": False, "seed": item.get("seed", 23),
                                       "speaker_mode": "embedding", "max_tokens": item["max_tokens"]}, Speaker("embedding", embedding=embed(item.get("ref") or job["ref"])))
        pcm = np.asarray(result.pcm)
        assert pcm.size > 0 and np.isfinite(pcm).all(), "the engine produced no audio"
        part = item["out"] + ".part"
        sf.write(part, pcm, SAMPLE_RATE, subtype="PCM_16", format="WAV")
        os.replace(part, item["out"])
        spent, length = time.time() - started, len(pcm) / SAMPLE_RATE
        say("done", out=item["out"], ref=item.get("ref") or job["ref"], gen_s=round(spent, 2), audio_s=round(length, 2), rtf=round(spent / length, 2), mlx_peak_gb=round(mx.get_peak_memory() / 1e9, 2), peak_rss_gb=round(peak_rss(), 2))
finally:
    scheduler.stop()
