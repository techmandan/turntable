#!/usr/bin/env python3
"""Live end-to-end test suite for Turntable + YouTube Music Chrome extension.

Requires:
  - Omarchy shell running with the Turntable plugin enabled
  - YouTube Music open and playing in Chrome with the Turntable YTM Bridge extension loaded
  - At least 5 tracks ahead in the active YouTube Music queue
"""
import json
import os
import subprocess
import sys
import time

LIVE_PATH = os.path.expanduser("~/.cache/turntable/ytm_live_queue.json")
BIN = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "target/release/turntable")


def read_live():
    with open(LIVE_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def read_media():
    return json.loads(subprocess.check_output(["omarchy-shell", "media", "status"], text=True).strip())


def cur_title(d):
    items = d.get("items", [])
    idx = d.get("currentIndex", -1)
    return items[idx]["title"] if 0 <= idx < len(items) else ""


def wait_for(pred, timeout=4.5, step=0.25):
    deadline = time.time() + timeout
    while time.time() < deadline:
        if pred():
            return True
        time.sleep(step)
    return False


def run_cmd(args):
    return subprocess.check_output(args, text=True).strip()


def main():
    if not os.path.exists(LIVE_PATH):
        print(f"ERROR: {LIVE_PATH} not found. Is YouTube Music open with the extension loaded?")
        return 1

    base = read_live()
    items = base.get("items", [])
    bidx = base.get("currentIndex", -1)
    if bidx < 0 or len(items) < bidx + 5:
        print(f"ERROR: Need at least 5 tracks ahead in queue (currentIndex={bidx}, total={len(items)})")
        return 1

    results = []

    def test_jump(label, cmd_args, expected_title):
        run_cmd(cmd_args)
        wait_for(lambda: cur_title(read_live()) == expected_title)
        actual = cur_title(read_live())
        passed = actual == expected_title
        results.append((label, passed, f"expected={expected_title!r}, actual={actual!r}"))

    test_jump("jump +2", ["omarchy-shell", "turntable", "jump", "2"], items[bidx + 2]["title"])
    test_jump("shiftPrev -1", ["omarchy-shell", "turntable", "shiftPrev"], items[bidx + 1]["title"])
    test_jump("jump +3", ["omarchy-shell", "turntable", "jump", "3"], items[bidx + 4]["title"])
    test_jump("jump -2", ["omarchy-shell", "turntable", "jump", "-2"], items[bidx + 2]["title"])
    test_jump("shiftNext +1", ["omarchy-shell", "turntable", "shiftNext"], items[bidx + 3]["title"])

    m0 = read_media()
    run_cmd(["omarchy-shell", "media", "playPause"])
    wait_for(lambda: read_media().get("playing") != m0.get("playing"), timeout=3.0)
    m1 = read_media()
    run_cmd(["omarchy-shell", "media", "playPause"])
    wait_for(lambda: read_media().get("playing") == m0.get("playing"), timeout=3.0)
    m2 = read_media()
    results.append((
        "playPause",
        (m1.get("playing") != m0.get("playing")) and (m2.get("playing") == m0.get("playing")),
        f"{m0.get('playing')} -> {m1.get('playing')} -> {m2.get('playing')}",
    ))

    r0 = read_live().get("rating")
    run_cmd(["omarchy-shell", "turntable", "like"])
    wait_for(lambda: read_live().get("rating") != r0, timeout=3.0)
    r1 = read_live().get("rating")
    run_cmd(["omarchy-shell", "turntable", "like"])
    wait_for(lambda: read_live().get("rating") == r0, timeout=3.0)
    r2 = read_live().get("rating")
    results.append(("like", (r1 != r0) and (r2 == r0), f"{r0} -> {r1} -> {r2}"))

    d0 = read_live().get("rating")
    run_cmd(["omarchy-shell", "turntable", "dislike"])
    wait_for(lambda: read_live().get("rating") != d0, timeout=3.0)
    d1 = read_live().get("rating")
    run_cmd(["omarchy-shell", "turntable", "dislike"])
    wait_for(lambda: read_live().get("rating") == d0, timeout=3.0)
    d2 = read_live().get("rating")
    results.append(("dislike", (d1 != d0) and (d2 == d0), f"{d0} -> {d1} -> {d2}"))

    rep0 = read_live().get("repeat")
    run_cmd([BIN, "--action", "repeat"])
    wait_for(lambda: read_live().get("repeat") != rep0, timeout=3.0)
    rep1 = read_live().get("repeat")
    run_cmd([BIN, "--action", "repeat"])
    wait_for(lambda: read_live().get("repeat") != rep1, timeout=3.0)
    rep2 = read_live().get("repeat")
    run_cmd([BIN, "--action", "repeat"])
    wait_for(lambda: read_live().get("repeat") == rep0, timeout=3.0)
    rep3 = read_live().get("repeat")
    results.append(("repeat", (rep1 != rep0) and (rep2 != rep1) and (rep3 == rep0), f"{rep0}->{rep1}->{rep2}->{rep3}"))

    sh_before = [it["title"] for it in read_live().get("items", [])]
    run_cmd([BIN, "--action", "shuffle"])
    wait_for(lambda: [it["title"] for it in read_live().get("items", [])] != sh_before, timeout=3.0)
    sh_after = [it["title"] for it in read_live().get("items", [])]
    results.append(("shuffle", sh_after != sh_before, f"queue_changed={sh_after != sh_before}"))

    passed_cnt = sum(1 for _, ok, _ in results if ok)
    for name, ok, detail in results:
        print(f"[{'PASS' if ok else 'FAIL'}] {name}: {detail}")
    print(f"\n{passed_cnt}/{len(results)} passed")
    return 0 if passed_cnt == len(results) else 1


if __name__ == "__main__":
    sys.exit(main())
