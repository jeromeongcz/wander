"""Fixed local SAM 2.1 image/video predictor bridge. It accepts data only over stdin."""
import json
import sys


def main():
    request = json.load(sys.stdin)
    import numpy as np
    import torch
    from PIL import Image
    device = request["device"]
    if device == "cuda" and not torch.cuda.is_available():
        raise RuntimeError("CUDA was requested but is unavailable; choose an available device explicitly.")
    if device == "mps" and not (getattr(torch.backends, "mps", None) and torch.backends.mps.is_available()):
        raise RuntimeError("Metal was requested but is unavailable; choose an available device explicitly.")
    if device not in ("cpu", "cuda", "mps"):
        raise RuntimeError("Unsupported inference device.")
    config = request["config"]
    if request.get("mode") == "track":
        from pathlib import Path
        from sam2.build_sam import build_sam2_video_predictor

        frames_dir = Path(request["framesDir"])
        output_dir = Path(request["outputDir"])
        frames_dir.mkdir(parents=True, exist_ok=True)
        output_dir.mkdir(parents=True, exist_ok=True)
        for index, source in enumerate(request["sourceFrames"]):
            with Image.open(source) as image:
                image.convert("RGB").save(frames_dir / f"{index:05d}.jpg", format="JPEG", quality=95)
        predictor = build_sam2_video_predictor(config, request["checkpoint"], device=device)
        state = predictor.init_state(video_path=str(frames_dir))
        anchor = request["anchorIndex"]
        with Image.open(request["sourceFrames"][anchor]) as image:
            width, height = image.size
        points = np.asarray([[p["x"] * width, p["y"] * height] for p in request["points"]], dtype=np.float32)
        labels = np.asarray([1 if p["label"] == "include" else 0 for p in request["points"]], dtype=np.int32)
        with torch.inference_mode():
            predictor.add_new_points_or_box(state, frame_idx=anchor, obj_id=1, points=points, labels=labels)
            scores = {}
            def save_propagated(sequence):
                for frame_index, object_ids, logits in sequence:
                    if 1 not in object_ids:
                        continue
                    position = list(object_ids).index(1)
                    mask = (logits[position] > 0).detach().cpu().numpy().squeeze().astype(np.uint8) * 255
                    with Image.open(request["sourceFrames"][frame_index]) as image:
                        frame_width, frame_height = image.size
                    if mask.shape != (frame_height, frame_width):
                        mask = np.asarray(Image.fromarray(mask).resize((frame_width, frame_height), Image.Resampling.NEAREST))
                    rgba = np.empty((frame_height, frame_width, 4), dtype=np.uint8)
                    rgba[:, :, :3] = 255
                    rgba[:, :, 3] = mask
                    Image.fromarray(rgba, mode="RGBA").save(output_dir / f"{frame_index:05d}.png", format="PNG", optimize=True)
                    scores[int(frame_index)] = float(torch.sigmoid(logits[position]).mean().item())
            save_propagated(predictor.propagate_in_video(state, start_frame_idx=anchor))
            if anchor > 0:
                save_propagated(predictor.propagate_in_video(state, start_frame_idx=anchor, reverse=True))
        predictor.reset_state(state)
        result = [{"score": scores.get(index, 0.0)} for index in range(len(request["sourceFrames"]))]
        if any(frame["score"] == 0.0 for frame in result):
            raise RuntimeError("SAM 2 did not track the selected subject through every saved frame.")
        print(json.dumps({"frames": result, "device": device}))
        return

    from sam2.sam2_image_predictor import SAM2ImagePredictor
    from sam2.build_sam import build_sam2
    predictor = SAM2ImagePredictor(build_sam2(config, request["checkpoint"], device=device))
    with Image.open(request["image"]) as image:
        image = image.convert("RGB")
        width, height = image.size
        predictor.set_image(np.asarray(image))
        points = np.asarray([[p["x"] * width, p["y"] * height] for p in request["points"]], dtype=np.float32)
        labels = np.asarray([1 if p["label"] == "include" else 0 for p in request["points"]], dtype=np.int32)
        with torch.inference_mode():
            masks, scores, _ = predictor.predict(point_coords=points, point_labels=labels, multimask_output=True)
        best = int(np.argmax(scores))
        alpha = masks[best].astype(np.uint8) * 255
        rgba = np.empty((height, width, 4), dtype=np.uint8)
        rgba[:, :, :3] = 255
        rgba[:, :, 3] = alpha
        Image.fromarray(rgba, mode="RGBA").save(request["output"], format="PNG", optimize=True)
        print(json.dumps({"width": width, "height": height, "score": float(scores[best]), "device": device}))


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(str(error)[:500], file=sys.stderr)
        sys.exit(1)
