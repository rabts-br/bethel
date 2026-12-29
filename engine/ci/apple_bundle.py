#!/usr/bin/env python3
"""Monta ios.zip / visionos.zip a partir das bibliotecas já compiladas em bin/ (cada uma em uma máquina).
Uso, dentro do código-fonte: python3 apple_bundle.py <ios|visionos> [MoltenVK.xcframework]"""
import glob, os, sys

sys.path.insert(0, os.getcwd())
import methods  # noqa: F401  (tem de vir antes: os dois módulos se importam)
from platform_methods import generate_bundle_apple_embedded

platform = sys.argv[1]

class Dir:
    def __init__(self, path): self.abspath = os.path.abspath(path.replace("#", ""))

class Env(dict):
    """O mínimo que a função do motor lê do ambiente do SCons."""
    dev_build = False
    extra_suffix = ""
    def Dir(self, path): return Dir(path)

env = Env(precision="single", vulkan=platform == "ios", accesskit=False,
          vulkan_sdk_path=sys.argv[2] if len(sys.argv) > 2 else "")
modules = sorted({os.path.basename(f).split(".")[0][len("libgodot"):] for f in glob.glob(f"bin/libgodot_*.{platform}.*.a")})
if modules:
    env["MODULES_EXTERNAL"] = modules
dirs = {"ios": ("ios-arm64", "ios-arm64_x86_64-simulator"), "visionos": ("xros-arm64", "xros-arm64-simulator")}[platform]
generate_bundle_apple_embedded(platform, *dirs, env["vulkan"], None, None, env)
