"""Reconstruct the audio release from verified ZIP byte ranges. No source code in the ZIPs runs."""
import concurrent.futures
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys

spec = json.loads(Path(__file__).with_name("media.json").read_text())
directory = Path(sys.argv[1])
directory.mkdir(parents=True, exist_ok=True)
target = directory / "tracks"
target.mkdir(exist_ok=True)


def check(file, digest):
    with file.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != digest:
            raise ValueError(f"Invalid file digest for {file.name}")


def download(key, info, file):
    file_id = os.environ[key.upper()]
    if not re.fullmatch(r'[a-zA-Z0-9_-]{10,100}', file_id):
        raise ValueError("Expected a Google Drive file ID")
    url = f"https://drive.usercontent.google.com/download?id={file_id}&export=download&confirm=t"
    size = info["size"]
    block = 16000000

    def chunk(start):
        end = min(start + block, size) - 1
        part = directory / f"{key}.{start}"
        subprocess.run(["curl", "-fsSL", "--retry", "4", "--max-time", "150",
                        "--range", f"{start}-{end}", "--max-filesize", str(end-start+1),
                        url, "-o", str(part)], check=True)
        if part.stat().st_size != end-start+1:
            raise ValueError(f"Unexpected response for {key} at {start}")
        return part

    with concurrent.futures.ThreadPoolExecutor(4) as executor, file.open("wb") as out:
        for part in executor.map(chunk, range(0, size, block)):
            out.write(part.read_bytes())
            part.unlink()


for key, info in spec["sources"].items():
    archive = directory / (key + ".zip")
    if not archive.exists():
        download(key, info, archive)
    check(archive, info["sha256"])
    with archive.open("rb") as stream:
        for name, row in spec["tracks"].items():
            if row["archive"] != key:
                continue
            if not re.fullmatch(r'[a-z0-9_-]+\.(mp3|m4a)', name):
                raise ValueError(name)
            file = target / name
            with file.open("wb") as out:
                for offset, size in row["chunks"]:
                    stream.seek(offset)
                    out.write(stream.read(size))
            check(file, row["sha256"])
    print(key, "verified")
