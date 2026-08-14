#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
批量把 21 张蘑菇 2D 立绘(assets/textures/mushrooms/*.png)通过混元「图生 3D」
转成 .glb 模型,保存到 assets/models/mushrooms/<蘑菇名>.glb(中文命名)。
- 用 --no-poll 模式批量提交,避免每次等 5 分钟串行
- ThreadPoolExecutor 5 并发
- 自动跳过已下载 .glb(支持断点续跑)
- 单个失败重试 1 次,仍失败则记录并继续
- tempToken 在脚本开头获取(有效期 ~24h),本批任务复用同一个
"""
import subprocess, re, os, json, base64, time, shutil, sys
from concurrent.futures import ThreadPoolExecutor, as_completed
import urllib.request, urllib.parse

PYTHON = "/Users/eve/.workbuddy/binaries/python/versions/3.13.12/bin/python3"
SCRIPT = "/Users/eve/.workbuddy/plugins/cache/workbuddy-builtin/skill-buddy-multimodal-generation/0.1.0/scripts/buddy-cloud.py"
SRC_DIR = "/Users/eve/.workbuddy/cache/dreamina/mushroom-3d-src"  # 640px jpg,给图生3D
OUT_DIR = "/Users/eve/Desktop/游戏/采蘑菇的小姑娘/assets/models/mushrooms"
TOKEN = "tk_AYRgsvNjjP5YSJx4qDFMYWXtqUB3bycX"  # tempToken (24h 内有效)
GEN_TYPE = "LowPoly"
MODEL = "3.0"
MAX_WORKERS = 1  # 混元 3D 并发槽位上限为 2,串行最稳(避免孤儿任务占槽导致 429)
POLL_INTERVAL = 15  # 秒
MAX_POLL_TIME = 600  # 单任务最大等 10 分钟
RETRY = 1


def run(cmd_list, stdin_text=None, timeout=120):
    """Run command, optionally with stdin. Return (returncode, stdout, stderr)."""
    proc = subprocess.run(
        cmd_list, input=stdin_text, capture_output=True, text=True, timeout=timeout
    )
    return proc.returncode, proc.stdout or "", proc.stderr or ""


def submit(name):
    """提交图生3D 任务(--no-poll),返回 job_id 或 None"""
    src = f"{SRC_DIR}/{name}.jpg"
    if not os.path.exists(src):
        return name, None, "JPG not found"
    with open(src, "rb") as f:
        b64 = base64.b64encode(f.read()).decode()
    cmd = [PYTHON, SCRIPT, "3d",
           "--image-base64", b64,
           "--generate-type", GEN_TYPE, "--model", MODEL,
           "--no-poll", "--token-stdin"]
    for _ in range(20):
        rc, out, err = run(cmd, stdin_text=TOKEN, timeout=120)
        m = re.search(r'"job_id"\s*:\s*"([^"]+)"', out)
        if m:
            return name, m.group(1), "ok"
        # 并发槽位超限(429):等待更久后重试(等孤儿任务/其他任务释放槽位)
        if "429" in out or "concurr" in out or "slot limit" in out:
            time.sleep(60)
            continue
        return name, None, out[-300:]
    return name, None, "concurrency_retry_exhausted"


def poll_once(job_id):
    """查询任务状态,返回 dict(含 status + urls) 或 None"""
    cmd = [PYTHON, SCRIPT, "status", job_id, "--type", "3d", "--token-stdin"]
    rc, out, err = run(cmd, stdin_text=TOKEN, timeout=30)
    try:
        # 输出可能含 [INFO] 日志行,取最后一行 JSON
        lines = [ln for ln in out.splitlines() if ln.strip().startswith("{")]
        if not lines:
            return None
        return json.loads(lines[-1])
    except Exception as e:
        return None


def wait_done(job_id, name):
    """轮询等到 DONE 或超时,返回 raw_result dict 或 None(失败)"""
    start = time.time()
    while time.time() - start < MAX_POLL_TIME:
        data = poll_once(job_id)
        if data:
            st = data.get("status") or data.get("raw_result", {}).get("Status")
            if st == "DONE" or st == "success":
                return data
            if st in ("FAIL", "FAILED") or data.get("error"):
                return data
        time.sleep(POLL_INTERVAL)
    return None


def download_one(name, data):
    """从 DONE 结果里下载 GLB + preview 到 OUT_DIR"""
    raw = data.get("raw_result", {})
    files = raw.get("ResultFile3Ds", [])
    glb_url = None
    prev_url = None
    for f in files:
        if f.get("Type") == "GLB":
            glb_url = f.get("Url")
            prev_url = f.get("PreviewImageUrl") or prev_url
        elif f.get("Type") == "OBJ" and not glb_url:
            # OBJ 通常是 zip,先跳过,优先 GLB
            pass
    if not glb_url:
        return name, "no_glb_url"
    glb_path = os.path.join(OUT_DIR, f"{name}.glb")
    try:
        urllib.request.urlretrieve(glb_url, glb_path)
    except Exception as e:
        return name, f"glb_dl_err: {e}"
    if prev_url:
        try:
            urllib.request.urlretrieve(prev_url, os.path.join(OUT_DIR, f"{name}_preview.png"))
        except Exception:
            pass
    return name, "ok"


def process_one(name):
    """完整流程:submit -> poll -> download,失败重试 1 次"""
    if os.path.exists(os.path.join(OUT_DIR, f"{name}.glb")):
        return name, "skip_exists"
    last_err = "unknown"
    for attempt in range(RETRY + 1):
        _, job_id, msg = submit(name)
        if not job_id:
            last_err = f"submit_fail: {msg}"
            continue
        data = wait_done(job_id, name)
        if not data:
            last_err = f"poll_timeout job={job_id}"
            continue
        if data.get("error") or data.get("raw_result", {}).get("Status") == "FAIL":
            last_err = f"gen_fail: {data.get('error') or data.get('raw_result', {}).get('ErrorMessage')}"
            continue
        name2, status = download_one(name, data)
        if status == "ok":
            return name, "ok"
        last_err = status
    return name, f"failed_after_retry: {last_err}"


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    # 列出所有蘑菇名(从 OUT_DIR 已有 .glb 文件名反推)
    all_names = sorted([
        os.path.splitext(f)[0] for f in os.listdir(SRC_DIR)
        if f.lower().endswith(".jpg")
    ])
    # 支持命令行指定蘑菇名(如 python3 xxx.py 鸡油菌 牛肝菌),不指定则全部
    args = sys.argv[1:]
    if args:
        names = [n for n in args if n in all_names]
        print(f"指定 {len(names)} 个: {'、'.join(names)}", flush=True)
    else:
        names = all_names
    print(f"待处理 {len(names)} 个,{MAX_WORKERS} 并发,跳过已存在 GLB", flush=True)
    results = []
    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as ex:
        futs = {ex.submit(process_one, n): n for n in names}
        for fut in as_completed(futs):
            name, status = fut.result()
            results.append((name, status))
            print(f"[{status}] {name}", flush=True)
    ok = [n for n, s in results if s in ("ok", "skip_exists")]
    bad = [(n, s) for n, s in results if s not in ("ok", "skip_exists")]
    print(f"\n完成:成功 {len(ok)}/{len(results)},失败 {len(bad)}", flush=True)
    for n, s in bad:
        print(f"  {n}: {s}", flush=True)


if __name__ == "__main__":
    main()
