"""Local Turkish hearing for short Antalia commands.

The transducer writes the text it decoded. That text is not edited here.
A separate acoustic comparison identifies which known Antalia phrase the
clip is closest to, and only when the distance and the margin both clear
the threshold measured on a held-out render.
"""
import json
import sys
import wave
import audioop
from pathlib import Path

import numpy as np

MAX_DISTANCE = 0.11
MIN_MARGIN = 0.04
# gümrük kontrol stays farther from its own Antalia renders than the other
# phrases. Four held-out noisy renders landed between 0.125 and 0.158, all
# nearest to this phrase, with margin at least 0.042. The nearest other clip
# that pointed at it was ordinary speech at 0.210 with a margin of 0.005.
GUMRUK_DISTANCE = 0.17
GUMRUK_LABEL = "gümrük kontrol"


def pcm16(path):
    with wave.open(path) as handle:
        rate, width, channels = handle.getframerate(), handle.getsampwidth(), handle.getnchannels()
        pcm = handle.readframes(handle.getnframes())
    if channels != 1:
        pcm = audioop.tomono(pcm, width, 0.5, 0.5)
    if rate != 16000:
        pcm, _ = audioop.ratecv(pcm, 2, 1, rate, 16000, None)
    return np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768.0


def melf(samples, n_mels=40, n_fft=512, hop=160, win=400):
    if len(samples) < win:
        samples = np.pad(samples, (0, win - len(samples)))
    emphasized = np.append(samples[0], samples[1:] - 0.97 * samples[:-1])
    frames = 1 + (len(emphasized) - win) // hop
    window = np.hamming(win).astype(np.float32)
    spectrum = np.empty((frames, n_fft // 2 + 1), np.float32)
    for index in range(frames):
        frame = emphasized[index * hop:index * hop + win] * window
        spectrum[index] = np.abs(np.fft.rfft(frame, n_fft))

    def hz_to_mel(hz):
        return 2595 * np.log10(1 + hz / 700)

    def mel_to_hz(mel):
        return 700 * (10 ** (mel / 2595) - 1)

    edges = mel_to_hz(np.linspace(hz_to_mel(20), hz_to_mel(7600), n_mels + 2))
    bins = np.floor((n_fft + 1) * edges / 16000).astype(int)
    bank = np.zeros((n_mels, n_fft // 2 + 1), np.float32)
    for mel_index in range(n_mels):
        left, center = bins[mel_index], bins[mel_index + 1]
        right = max(bins[mel_index + 2], bins[mel_index + 1] + 1)
        if center <= left:
            center = left + 1
        for bin_index in range(left, center):
            if 0 <= bin_index < bank.shape[1]:
                bank[mel_index, bin_index] = (bin_index - left) / max(center - left, 1)
        for bin_index in range(center, right):
            if 0 <= bin_index < bank.shape[1]:
                bank[mel_index, bin_index] = (right - bin_index) / max(right - center, 1)
    mel = np.log(np.maximum(spectrum @ bank.T, 1e-6))
    mel -= mel.mean(axis=0, keepdims=True)
    return mel


def dtw(left, right):
    left_norm = left / np.maximum(np.linalg.norm(left, axis=1, keepdims=True), 1e-6)
    right_norm = right / np.maximum(np.linalg.norm(right, axis=1, keepdims=True), 1e-6)
    cost = 1 - left_norm @ right_norm.T
    rows, cols = len(left), len(right)
    table = np.full((rows + 1, cols + 1), 1e9, np.float32)
    table[0, 0] = 0
    for row in range(1, rows + 1):
        row_cost = cost[row - 1]
        for col in range(1, cols + 1):
            table[row, col] = row_cost[col - 1] + min(table[row - 1, col], table[row, col - 1], table[row - 1, col - 1])
    return float(table[rows, cols] / (rows + cols))


def load_ear(ear_path):
    payload = np.load(ear_path, allow_pickle=False)
    labels = json.loads(str(payload["labels"][0]))
    grouped = {}
    for index, label in enumerate(labels):
        grouped.setdefault(label, []).append(payload[f"f{index}"])
    return grouped


def acoustic_match(samples, grouped):
    heard = melf(samples)
    scores = []
    for label, exemplars in grouped.items():
        scores.append((min(dtw(heard, exemplar) for exemplar in exemplars), label))
    scores.sort(key=lambda item: item[0])
    best, second = scores[0], scores[1]
    margin = second[0] - best[0]
    limit = GUMRUK_DISTANCE if best[1] == GUMRUK_LABEL else MAX_DISTANCE
    accepted = best[0] <= limit and margin >= MIN_MARGIN
    return {
        "label": best[1],
        "distance": round(best[0], 4),
        "margin": round(margin, 4),
        "second": second[1],
        "accepted": accepted,
    }


def transcribe(samples, model_dir):
    model = Path(model_dir)
    needed = ["encoder.int8.onnx", "decoder.int8.onnx", "joiner.int8.onnx", "tokens.txt", "hotwords.txt"]
    if any(not (model / name).exists() for name in needed):
        return None, False
    import sherpa_onnx
    recognizer = sherpa_onnx.OfflineRecognizer.from_transducer(
        tokens=str(model / "tokens.txt"),
        encoder=str(model / "encoder.int8.onnx"),
        decoder=str(model / "decoder.int8.onnx"),
        joiner=str(model / "joiner.int8.onnx"),
        num_threads=1,
        sample_rate=16000,
        feature_dim=80,
        decoding_method="modified_beam_search",
        max_active_paths=8,
        hotwords_file=str(model / "hotwords.txt"),
        hotwords_score=1.5,
        modeling_unit="bpe",
        bpe_vocab=str(model / "tokens.txt"),
    )
    stream = recognizer.create_stream()
    stream.accept_waveform(16000, samples)
    recognizer.decode_stream(stream)
    return stream.result.text, True


def build(manifest_path, ear_path):
    rows = json.loads(Path(manifest_path).read_text(encoding="utf-8"))
    labels = []
    arrays = {}
    for index, row in enumerate(rows):
        labels.append(row["text"])
        arrays[f"f{index}"] = melf(pcm16(row["file"]))
    Path(ear_path).parent.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(ear_path, labels=np.array([json.dumps(labels)]), **arrays)


def hear(wav_path, ear_path, model_dir):
    samples = pcm16(wav_path)
    transcript, present = transcribe(samples, model_dir)
    acoustic = acoustic_match(samples, load_ear(ear_path))
    return {
        "transcript": transcript,
        "modelPresent": present,
        "model": "oayk/zipformer-asr-turkish-v1" if present else None,
        "acoustic": acoustic,
    }


def main():
    action = sys.argv[1]
    if action == "build":
        build(sys.argv[2], sys.argv[3])
        print(json.dumps({"ok": True}))
        return
    print(json.dumps(hear(sys.argv[2], sys.argv[3], sys.argv[4]), ensure_ascii=False))


if __name__ == "__main__":
    main()
