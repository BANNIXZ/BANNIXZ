import ctypes
import csv
import json
import shutil
import subprocess
import sys
from pathlib import Path


class NvmlUtilization(ctypes.Structure):
    _fields_ = [("gpu", ctypes.c_uint), ("memory", ctypes.c_uint)]


class NvmlMemory(ctypes.Structure):
    _fields_ = [
        ("total", ctypes.c_ulonglong),
        ("free", ctypes.c_ulonglong),
        ("used", ctypes.c_ulonglong),
    ]


_NVML = None
_NVML_ATTEMPTED = False


def load_nvml():
    global _NVML, _NVML_ATTEMPTED

    if _NVML_ATTEMPTED:
        return _NVML

    _NVML_ATTEMPTED = True
    candidates = [
        Path(r"C:\Program Files\NVIDIA Corporation\NVSMI\nvml.dll"),
        Path(r"C:\Windows\System32\nvml.dll"),
    ]

    library = None
    for candidate in candidates:
        if candidate.is_file():
            try:
                library = ctypes.WinDLL(str(candidate))
                break
            except OSError:
                pass

    if library is None:
        try:
            library = ctypes.WinDLL("nvml.dll")
        except OSError:
            return None

    try:
        library.nvmlInit_v2.restype = ctypes.c_int
        library.nvmlShutdown.restype = ctypes.c_int
        library.nvmlDeviceGetHandleByIndex_v2.argtypes = [
            ctypes.c_uint,
            ctypes.POINTER(ctypes.c_void_p),
        ]
        library.nvmlDeviceGetHandleByIndex_v2.restype = ctypes.c_int
        library.nvmlDeviceGetName.argtypes = [
            ctypes.c_void_p,
            ctypes.c_char_p,
            ctypes.c_uint,
        ]
        library.nvmlDeviceGetName.restype = ctypes.c_int
        library.nvmlDeviceGetUtilizationRates.argtypes = [
            ctypes.c_void_p,
            ctypes.POINTER(NvmlUtilization),
        ]
        library.nvmlDeviceGetUtilizationRates.restype = ctypes.c_int
        library.nvmlDeviceGetMemoryInfo.argtypes = [
            ctypes.c_void_p,
            ctypes.POINTER(NvmlMemory),
        ]
        library.nvmlDeviceGetMemoryInfo.restype = ctypes.c_int
        library.nvmlDeviceGetTemperature.argtypes = [
            ctypes.c_void_p,
            ctypes.c_uint,
            ctypes.POINTER(ctypes.c_uint),
        ]
        library.nvmlDeviceGetTemperature.restype = ctypes.c_int

        if library.nvmlInit_v2() != 0:
            return None

        _NVML = library
        return _NVML
    except (AttributeError, OSError):
        return None


def read_nvml_metrics():
    library = load_nvml()
    if library is None:
        return None

    handle = ctypes.c_void_p()
    if library.nvmlDeviceGetHandleByIndex_v2(0, ctypes.byref(handle)) != 0:
        return None

    name_buffer = ctypes.create_string_buffer(96)
    if library.nvmlDeviceGetName(handle, name_buffer, len(name_buffer)) != 0:
        return None

    utilization = NvmlUtilization()
    utilization_valid = library.nvmlDeviceGetUtilizationRates(
        handle, ctypes.byref(utilization)
    ) == 0

    memory = NvmlMemory()
    memory_valid = library.nvmlDeviceGetMemoryInfo(
        handle, ctypes.byref(memory)
    ) == 0

    temperature = ctypes.c_uint()
    temperature_valid = library.nvmlDeviceGetTemperature(
        handle, 0, ctypes.byref(temperature)
    ) == 0

    return {
        "name": name_buffer.value.decode("utf-8", errors="replace"),
        "usage_percent": utilization.gpu if utilization_valid else None,
        "memory_total_bytes": memory.total if memory_valid else None,
        "memory_used_bytes": memory.used if memory_valid else None,
        "temperature_celsius": temperature.value if temperature_valid else None,
    }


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


def read_nvidia_smi_metrics():
    executable = find_nvidia_smi()
    if not executable:
        raise RuntimeError("NVIDIA NVML and nvidia-smi.exe were not found.")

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


def read_metrics():
    # NVML reads the NVIDIA driver directly and avoids spawning nvidia-smi
    # on every 500 ms refresh. Keep nvidia-smi as a compatibility fallback.
    metrics = read_nvml_metrics()
    if metrics is not None:
        return metrics
    return read_nvidia_smi_metrics()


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
