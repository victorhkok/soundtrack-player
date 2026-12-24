"""LX 落雪音源接入：同步自 tfappstore/lx-music-source，经 Node 运行器解析播放直链。"""
import json
import os
import subprocess

BASE = os.path.dirname(os.path.abspath(__file__))
SOURCE_DIR = os.path.join(BASE, "lx_sources")
RUNNER = os.path.join(BASE, "lx_runner.js")


def list_sources():
    if not os.path.isdir(SOURCE_DIR):
        return []
    return sorted(f[:-3] for f in os.listdir(SOURCE_DIR) if f.endswith(".js"))


def resolve_url(source_name, platform, music_info, quality="320k", timeout=30):
    script = os.path.join(SOURCE_DIR, f"{source_name}.js")
    if not os.path.isfile(script):
        return None, f"音源不存在: {source_name}"
    payload = json.dumps({
        "script": script, "action": "musicUrl", "source": platform,
        "quality": quality, "musicInfo": music_info,
    })
    try:
        proc = subprocess.run(
            ["node", RUNNER], input=payload, capture_output=True,
            text=True, timeout=timeout, cwd=BASE)
        out = json.loads(proc.stdout.strip().splitlines()[-1])
    except Exception as e:
        return None, str(e)
    if out.get("ok") and out.get("url"):
        return out["url"], None
    return None, out.get("error") or "解析失败"
