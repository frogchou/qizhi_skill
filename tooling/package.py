"""Build a portable Agent Skill zip from an explicit, versioned file list."""
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / "skills" / "qizhi-workbench-builder"
TEMPLATE = SKILL / "assets" / "desktop"
VERSION = json.loads((TEMPLATE / "package.json").read_text(encoding="utf8"))["version"]
FILES = """
SKILL.md agents/openai.yaml
scripts/discover.mjs scripts/create.mjs scripts/inspect.mjs
assets/examples/finance.json assets/examples/clerk.json
references/development.md references/platform.md references/workflow.md references/verification.md references/order-detail.md
""".split()
ASSETS = """
.gitignore package.json pnpm-lock.yaml tsconfig.json index.html WORKBENCH.md workbench.manifest.json src/scenario.json
playwright.config.ts e2e/flow.pw.ts scripts/build-exe.mjs src/main.tsx src/demo.ts src/sdk.ts src/style.css tests/sdk.test.ts
src/OrderDetail.tsx src/Delivery.tsx src/order.ts src/order.css src/Markdown.tsx src/shared.tsx tests/order.test.ts
src-tauri/Cargo.lock src-tauri/Cargo.toml src-tauri/build.rs src-tauri/src/main.rs
src-tauri/tauri.conf.json src-tauri/icons/icon.ico
""".split()


def package():
    out = ROOT / "release"
    out.mkdir(exist_ok=True)
    target = out / f"{SKILL.name}-{VERSION}.zip"
    paths = [SKILL / name for name in FILES] + [TEMPLATE / name for name in ASSETS]
    if f'version: "{VERSION}"' not in (SKILL / "SKILL.md").read_text(encoding="utf8"):
        raise ValueError("Skill and template versions differ")
    with ZipFile(target, "w") as archive:
        for path in paths:
            if not path.resolve().is_relative_to(SKILL.resolve()) or path.is_symlink():
                raise ValueError(path)
            entry = ZipInfo(path.relative_to(SKILL.parent).as_posix())
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, path.read_bytes(), compress_type=ZIP_DEFLATED)
    with ZipFile(target) as archive:
        if archive.testzip() is not None:
            raise ValueError("Zip validation failed")
    digest = hashlib.sha256(target.read_bytes()).hexdigest()
    target.with_suffix(".zip.sha256").write_text(f"{digest}  {target.name}\n", encoding="utf8")
    print(f"{target} ({len(paths)} files) {digest}")


if __name__ == "__main__":
    package()
