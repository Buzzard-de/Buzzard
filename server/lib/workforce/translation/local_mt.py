"""Local translation process. Loads only files that already exist. Never downloads weights."""

import json
import os
import sys


def emit(payload):
    json.dump(payload, sys.stdout, ensure_ascii=False)
    return 0


def token_plan(provider, source_locale, target_locale, text):
    source = source_locale or "de"
    target = target_locale or ""
    body = text or ""
    if provider == "opus-mt":
        return {
            "provider": provider,
            "sourcePrefix": f">>{target}<<",
            "prefixedText": f">>{target}<< {body}",
            "targetPrefix": None,
        }
    if provider == "m2m100-418M":
        return {
            "provider": provider,
            "sourcePrefix": f"__{source}__",
            "prefixedText": body,
            "targetPrefix": f"__{target}__",
        }
    return None


def translate(request):
    model_dir = str(request.get("modelDir") or "").strip()
    text = str(request.get("text") or "").strip()
    provider = str(request.get("provider") or "").strip()
    source_locale = str(request.get("sourceLocale") or "de").strip()
    target_locale = str(request.get("targetLocale") or "").strip()
    if not text or not target_locale:
        return {"performed": False, "code": "TRANSLATION_INPUT_REQUIRED", "text": None}
    plan = token_plan(provider, source_locale, target_locale, text) if provider else None
    if provider and plan is None:
        return {"performed": False, "code": "NO_QUALIFIED_PROVIDER", "text": None, "provider": provider}
    if not model_dir or not os.path.isdir(model_dir) or not os.path.isfile(os.path.join(model_dir, "model.bin")):
        return {"performed": False, "code": "MODEL_NOT_INSTALLED", "text": None, "provider": provider or None}
    try:
        import ctranslate2
        import sentencepiece
    except Exception:
        return {"performed": False, "code": "MODEL_RUNTIME_MISSING", "text": None, "provider": provider or None}

    sp_path = None
    for name in ("sentencepiece.bpe.model", "spm.model", "source.spm"):
        candidate = os.path.join(model_dir, name)
        if os.path.isfile(candidate):
            sp_path = candidate
            break
    if not sp_path:
        return {"performed": False, "code": "MODEL_NOT_INSTALLED", "text": None, "provider": provider or None}

    try:
        processor = sentencepiece.SentencePieceProcessor(model_file=sp_path)
        translator = ctranslate2.Translator(model_dir, device="cpu")
        if provider == "opus-mt":
            source_tokens = processor.encode(plan["prefixedText"], out_type=str)
            result = translator.translate_batch([source_tokens])
            hypothesis = result[0].hypotheses[0]
        elif provider == "m2m100-418M":
            source_tokens = [plan["sourcePrefix"]] + processor.encode(text, out_type=str)
            result = translator.translate_batch([source_tokens], target_prefix=[[plan["targetPrefix"]]])
            hypothesis = [token for token in result[0].hypotheses[0] if token != plan["targetPrefix"]]
        else:
            source_code = str(request.get("sourceCode") or "").strip()
            target_code = str(request.get("targetCode") or "").strip()
            source_tokens = processor.encode(text, out_type=str)
            if source_code:
                source_tokens = [source_code] + source_tokens
            result = translator.translate_batch([source_tokens], target_prefix=[[target_code]] if target_code else None)
            hypothesis = [token for token in result[0].hypotheses[0] if token != target_code]
        output = processor.decode(hypothesis).strip()
    except Exception:
        return {"performed": False, "code": "TRANSLATION_ADAPTER_FAILED", "text": None, "provider": provider or None}
    if not output:
        return {"performed": False, "code": "EMPTY_MODEL_RESPONSE", "text": None, "provider": provider or None}
    return {"performed": True, "text": output, "provider": provider or "ctranslate2"}


def main():
    request = json.load(sys.stdin)
    return emit(translate(request))


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except SystemExit:
        raise
    except Exception:
        emit({"performed": False, "code": "TRANSLATION_ADAPTER_FAILED", "text": None})
        raise SystemExit(1)
