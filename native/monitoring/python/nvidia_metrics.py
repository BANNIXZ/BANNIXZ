import csv
import json
import shutil
import subprocess
import sys
from pathlib import Path


def find_nvidia_smi():
    found = shutil.which("nvidia-smi")
    if found:
        return found

    candidates = [
        Path(r"C:\Program Files\NVIDIA Corporation\NVSMI\nvidia-smi.exe"),
        Path(r"C:\Windows\System32\nvidia-smi.exe"),
    ]

    for candidate in candidates:
        if candidate.is_file():
            return str(candidate)

    return None


def read_metrics():
    executable = find_nvidia_smi()
    if not executable:
        raise RuntimeError("nvidia-smi.exe was not found. Install/update the NVIDIA driver.")

    command = [
        executable,
        "--query-gpu=name,utilization.gpu,memory.total,memory.used,temperature.gpu",
        "--format=csv,noheader,nounits",
    ]

    result = subprocess.run(
        command,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=4,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        check=True,
    )

    rows = list(csv.reader(line for line in result.stdout.splitlines() if line.strip()))
    if not rows:
        raise RuntimeError("NVIDIA returned no GPU data.")

    row = rows[0]
    if len(row) < 5:
        raise RuntimeError("Unexpected nvidia-smi output: " + result.stdout.strip())

    def number(value):
        value = value.strip()
        if not value or value.upper() in ("N/A", "[N/A]"):
            return None
        return float(value)

    memory_total = number(row[2])
    memory_used = number(row[3])

    return {
        "name": row[0].strip(),
        "usage_percent": number(row[1]),
        "memory_total_bytes": int(memory_total * 1024 * 1024) if memory_total is not None else None,
        "memory_used_bytes": int(memory_used * 1024 * 1024) if memory_used is not None else None,
        "temperature_celsius": number(row[4]),
    }


def main():
    if "--server" in sys.argv:
        for request in sys.stdin:
            if request.strip().lower() != "sample":
                continue

            try:
                print(json.dumps(read_metrics(), ensure_ascii=False), flush=True)
            except Exception as error:
                print(str(error), file=sys.stderr, flush=True)
                print("null", flush=True)
        return

    print(json.dumps(read_metrics(), ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
