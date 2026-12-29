#!/usr/bin/env python3
"""Imprime as versões originais mais novas: a última estável e a última prévia (dev/beta/rc) acima dela."""
import json, re, subprocess
refs = subprocess.run(["git", "ls-remote", "--tags", "https://github.com/godotengine/godot-builds.git"],
                      capture_output=True, text=True, check=True).stdout
kinds = {"dev": 0, "beta": 1, "rc": 2, "stable": 3}
found = []
for m in re.finditer(r"refs/tags/(4)\.(\d+)(?:\.(\d+))?-(dev|beta|rc|stable)(\d*)$", refs, re.M):
    major, minor, patch, kind, n = m.groups()
    key = (int(major), int(minor), int(patch or 0), kinds[kind], int(n or 0))
    found.append((key, m.group(0).split("refs/tags/")[1]))
found.sort()
stable = [f for f in found if f[0][3] == 3][-1]
preview = [f for f in found if f[0][:3] > stable[0][:3]]
print(json.dumps([stable[1]] + ([preview[-1][1]] if preview else [])))
