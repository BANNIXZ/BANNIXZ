mod power_profiles;

use serde::{Deserialize, Serialize};
use std::{
    ffi::{c_char, c_void},
    path::PathBuf,
    process::{Child, ChildStdin, ChildStdout, Command, Stdio},
    io::{BufRead, BufReader, Write},
    sync::{atomic::{AtomicU64, Ordering}, Mutex, OnceLock, RwLock},
    thread,
    time::{Duration, Instant},
};
use std::os::windows::{ffi::OsStrExt, process::CommandExt};
use tauri::{AppHandle, Manager};

const NATIVE_ABI_VERSION: u32 = 2;

// Updated by the UI whenever the user changes the monitoring profile.
static METRICS_REFRESH_INTERVAL_MS: AtomicU64 = AtomicU64::new(500);

fn metrics_refresh_interval() -> Duration {
    Duration::from_millis(METRICS_REFRESH_INTERVAL_MS.load(Ordering::Relaxed).clamp(100, 10_000))
}

#[repr(C)]
struct NativeMetrics {
    cpu_usage_percent: f64,
    cpu_valid: u32,

    ram_total_bytes: u64,
    ram_used_bytes: u64,
    ram_valid: u32,

    disk_total_bytes: u64,
    disk_free_bytes: u64,
    disk_read_bytes_per_sec: f64,
    disk_write_bytes_per_sec: f64,
    disk_valid: u32,
    disk_io_valid: u32,

    network_download_bytes_per_sec: f64,
    network_upload_bytes_per_sec: f64,
    network_received_total_bytes: u64,
    network_sent_total_bytes: u64,
    network_valid: u32,
    network_speed_valid: u32,
    network_adapter_name: [u16; 128],

    gpu_usage_percent: f64,
    gpu_dedicated_memory_total_bytes: u64,
    gpu_dedicated_memory_used_bytes: u64,
    gpu_shared_memory_used_bytes: u64,
    gpu_valid: u32,
    gpu_usage_valid: u32,
    gpu_memory_valid: u32,
    gpu_name: [u16; 128],

    cpu_temperature_celsius: f64,
    gpu_temperature_celsius: f64,
    ram_temperature_celsius: f64,
    disk_temperature_celsius: f64,

    cpu_temperature_valid: u32,
    gpu_temperature_valid: u32,
    ram_temperature_valid: u32,
    disk_temperature_valid: u32,
}

impl Default for NativeMetrics {
    fn default() -> Self {
        Self {
            cpu_usage_percent: 0.0,
            cpu_valid: 0,
            ram_total_bytes: 0,
            ram_used_bytes: 0,
            ram_valid: 0,
            disk_total_bytes: 0,
            disk_free_bytes: 0,
            disk_read_bytes_per_sec: 0.0,
            disk_write_bytes_per_sec: 0.0,
            disk_valid: 0,
            disk_io_valid: 0,
            network_download_bytes_per_sec: 0.0,
            network_upload_bytes_per_sec: 0.0,
            network_received_total_bytes: 0,
            network_sent_total_bytes: 0,
            network_valid: 0,
            network_speed_valid: 0,
            network_adapter_name: [0; 128],
            gpu_usage_percent: 0.0,
            gpu_dedicated_memory_total_bytes: 0,
            gpu_dedicated_memory_used_bytes: 0,
            gpu_shared_memory_used_bytes: 0,
            gpu_valid: 0,
            gpu_usage_valid: 0,
            gpu_memory_valid: 0,
            gpu_name: [0; 128],
            cpu_temperature_celsius: 0.0,
            gpu_temperature_celsius: 0.0,
            ram_temperature_celsius: 0.0,
            disk_temperature_celsius: 0.0,
            cpu_temperature_valid: 0,
            gpu_temperature_valid: 0,
            ram_temperature_valid: 0,
            disk_temperature_valid: 0,
        }
    }
}

const _: [(); 728] = [(); std::mem::size_of::<NativeMetrics>()];

type GetMetricsFn = unsafe extern "C" fn(*mut NativeMetrics, u32, u32) -> i32;

struct NativeApi {
    // Keep the module loaded for the whole application lifetime.
    _module: usize,
    get_metrics: GetMetricsFn,
}

#[link(name = "kernel32")]
unsafe extern "system" {
    fn LoadLibraryW(file_name: *const u16) -> *mut c_void;
    fn GetProcAddress(module: *mut c_void, name: *const c_char) -> *mut c_void;
    fn FreeLibrary(module: *mut c_void) -> i32;
}

fn load_native_api(app: &AppHandle) -> Result<&'static NativeApi, String> {
    static NATIVE_API: OnceLock<Result<NativeApi, String>> = OnceLock::new();

    NATIVE_API
        .get_or_init(|| unsafe {
            let mut candidates = Vec::<PathBuf>::new();

            if let Ok(executable) = std::env::current_exe() {
                if let Some(directory) = executable.parent() {
                    candidates.push(directory.join("xeon_monitoring.dll"));
                }
            }

            if let Ok(resource_dir) = app.path().resource_dir() {
                candidates.push(resource_dir.join("xeon_monitoring.dll"));
            }

            let mut errors = Vec::new();

            for path in candidates {
                if !path.is_file() {
                    errors.push(format!("not found: {}", path.display()));
                    continue;
                }

                let wide_path: Vec<u16> = path
                    .as_os_str()
                    .encode_wide()
                    .chain(std::iter::once(0))
                    .collect();

                let module = LoadLibraryW(wide_path.as_ptr());
                if module.is_null() {
                    errors.push(format!("Windows could not load {}", path.display()));
                    continue;
                }

                let symbol = GetProcAddress(
                    module,
                    b"xeon_get_metrics_v2\0".as_ptr().cast(),
                );

                if symbol.is_null() {
                    FreeLibrary(module);
                    errors.push(format!(
                        "{} does not export xeon_get_metrics_v2 (stale/incompatible DLL)",
                        path.display()
                    ));
                    continue;
                }

                let get_metrics: GetMetricsFn = std::mem::transmute(symbol);
                eprintln!(
                    "[XEON] Loaded native monitoring DLL: {} (Rust ABI v{}, struct {} bytes)",
                    path.display(),
                    NATIVE_ABI_VERSION,
                    std::mem::size_of::<NativeMetrics>()
                );

                return Ok(NativeApi {
                    _module: module as usize,
                    get_metrics,
                });
            }

            Err(format!(
                "Could not load a compatible XEON monitoring DLL. {}",
                errors.join("; ")
            ))
        })
        .as_ref()
        .map_err(|error| error.clone())
}

#[derive(Clone, Serialize)]
struct SystemMetrics {
    cpu_usage_percent: Option<f64>,
    cpu_temperature_celsius: Option<f64>,
    cpu_temperature_valid: bool,

    ram_total_bytes: u64,
    ram_used_bytes: u64,
    ram_usage_percent: Option<f64>,
    ram_temperature_celsius: Option<f64>,
    ram_temperature_valid: bool,

    disk_total_bytes: u64,
    disk_free_bytes: u64,
    disk_used_bytes: u64,
    disk_usage_percent: Option<f64>,
    disk_read_bytes_per_sec: Option<f64>,
    disk_write_bytes_per_sec: Option<f64>,
    disk_valid: bool,
    disk_io_valid: bool,
    disk_temperature_celsius: Option<f64>,
    disk_temperature_valid: bool,

    network_download_bytes_per_sec: Option<f64>,
    network_upload_bytes_per_sec: Option<f64>,
    network_received_total_bytes: u64,
    network_sent_total_bytes: u64,
    network_adapter_name: Option<String>,
    network_valid: bool,
    network_speed_valid: bool,

    gpu_name: Option<String>,
    gpu_usage_percent: Option<f64>,
    gpu_dedicated_memory_total_bytes: u64,
    gpu_dedicated_memory_used_bytes: u64,
    gpu_shared_memory_used_bytes: u64,
    gpu_dedicated_memory_usage_percent: Option<f64>,
    gpu_valid: bool,
    gpu_usage_valid: bool,
    gpu_memory_valid: bool,
    gpu_temperature_celsius: Option<f64>,
    gpu_temperature_valid: bool,
}

fn wide_string(buffer: &[u16]) -> Option<String> {
    let end = buffer.iter().position(|v| *v == 0).unwrap_or(buffer.len());
    if end == 0 {
        return None;
    }
    Some(String::from_utf16_lossy(&buffer[..end]))
}

fn percentage(flag: u32, value: f64) -> Option<f64> {
    if flag != 0 && value.is_finite() {
        Some(value.clamp(0.0, 100.0))
    } else {
        None
    }
}

fn speed(flag: u32, value: f64) -> Option<f64> {
    if flag != 0 && value.is_finite() {
        Some(value.max(0.0))
    } else {
        None
    }
}

fn temperature(flag: u32, value: f64) -> Option<f64> {
    if flag != 0 && value.is_finite() {
        Some(value)
    } else {
        None
    }
}

#[derive(Clone, Deserialize)]
struct NvidiaMetrics {
    name: String,
    usage_percent: Option<f64>,
    memory_total_bytes: Option<u64>,
    memory_used_bytes: Option<u64>,
    temperature_celsius: Option<f64>,
}

fn find_nvidia_smi() -> Option<PathBuf> {
    if let Some(path) = std::env::var_os("PATH") {
        for directory in std::env::split_paths(&path) {
            let candidate = directory.join("nvidia-smi.exe");
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }

    for variable in ["ProgramFiles", "ProgramW6432"] {
        if let Some(root) = std::env::var_os(variable) {
            let candidate = PathBuf::from(root)
                .join("NVIDIA Corporation")
                .join("NVSMI")
                .join("nvidia-smi.exe");
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }

    let windows_directory = std::env::var_os("WINDIR")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from(r"C:\Windows"));
    let system_candidate = windows_directory
        .join("System32")
        .join("nvidia-smi.exe");

    system_candidate.is_file().then_some(system_candidate)
}

fn parse_nvidia_csv_row(line: &str) -> Vec<String> {
    let mut fields = Vec::new();
    let mut field = String::new();
    let mut quoted = false;
    let mut characters = line.chars().peekable();

    while let Some(character) = characters.next() {
        match character {
            '"' if quoted && characters.peek() == Some(&'"') => {
                field.push('"');
                characters.next();
            }
            '"' => quoted = !quoted,
            ',' if !quoted => {
                fields.push(field.trim().to_string());
                field.clear();
            }
            _ => field.push(character),
        }
    }

    fields.push(field.trim().to_string());
    fields
}

fn parse_nvidia_number(value: &str) -> Option<f64> {
    let value = value.trim();
    if value.is_empty() || value.eq_ignore_ascii_case("n/a") {
        return None;
    }

    value.parse::<f64>().ok().filter(|number| number.is_finite())
}

fn query_nvidia_metrics() -> Option<NvidiaMetrics> {
    let executable = find_nvidia_smi()?;
    let output = Command::new(executable)
        .args([
            "--query-gpu=name,utilization.gpu,memory.total,memory.used,temperature.gpu",
            "--format=csv,noheader,nounits",
        ])
        .creation_flags(0x08000000)
        .output()
        .ok()?;

    if !output.status.success() {
        return None;
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    let row = stdout.lines().find(|line| !line.trim().is_empty())?;
    let fields = parse_nvidia_csv_row(row);

    if fields.len() < 5 || fields[0].is_empty() {
        return None;
    }

    let to_bytes = |megabytes: Option<f64>| {
        megabytes
            .filter(|value| *value >= 0.0)
            .map(|value| (value * 1024.0 * 1024.0).round() as u64)
    };

    Some(NvidiaMetrics {
        name: fields[0].clone(),
        usage_percent: parse_nvidia_number(&fields[1])
            .filter(|value| (0.0..=100.0).contains(value)),
        memory_total_bytes: to_bytes(parse_nvidia_number(&fields[2])),
        memory_used_bytes: to_bytes(parse_nvidia_number(&fields[3])),
        temperature_celsius: parse_nvidia_number(&fields[4])
            .filter(|value| (-20.0..=150.0).contains(value)),
    })
}

#[derive(Clone, Deserialize, Default)]
struct HardwareTemperatures {
    cpu_temperature_celsius: Option<f64>,
    ram_temperature_celsius: Option<f64>,
    disk_temperature_celsius: Option<f64>,
}

struct HardwareSensorWorker {
    child: Child,
    stdin: ChildStdin,
    stdout: BufReader<ChildStdout>,
}

impl Drop for HardwareSensorWorker {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

static HARDWARE_SENSOR_WORKER: OnceLock<Mutex<Option<HardwareSensorWorker>>> = OnceLock::new();

fn start_hardware_sensor_worker(app: &AppHandle) -> Option<HardwareSensorWorker> {
    let mut candidates = Vec::<PathBuf>::new();

    if let Ok(executable) = std::env::current_exe() {
        if let Some(directory) = executable.parent() {
            candidates.push(directory.join("hardware_sensors.exe"));
        }
    }

    if let Ok(resource_dir) = app.path().resource_dir() {
        candidates.push(resource_dir.join("hardware_sensors.exe"));
    }

    for path in candidates {
        if !path.is_file() {
            continue;
        }

        let mut child = match Command::new(path)
            .arg("--server")
            .creation_flags(0x08000000)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
        {
            Ok(child) => child,
            Err(error) => {
                eprintln!("[XEON] Could not start persistent hardware sensor helper: {error}");
                continue;
            }
        };

        let stdin = child.stdin.take()?;
        let stdout = child.stdout.take()?;

        return Some(HardwareSensorWorker {
            child,
            stdin,
            stdout: BufReader::new(stdout),
        });
    }

    None
}

fn query_hardware_temperatures(app: &AppHandle) -> Option<HardwareTemperatures> {
    let worker_lock = HARDWARE_SENSOR_WORKER.get_or_init(|| Mutex::new(None));
    let mut guard = worker_lock.lock().ok()?;

    let worker_exited = match guard.as_mut() {
        Some(worker) => worker.child.try_wait().ok().flatten().is_some(),
        None => true,
    };

    if worker_exited {
        *guard = start_hardware_sensor_worker(app);
    }

    let result = {
        let worker = guard.as_mut()?;
        worker.stdin.write_all(b"sample\n")
            .and_then(|_| worker.stdin.flush())
            .and_then(|_| {
                let mut line = String::new();
                let bytes = worker.stdout.read_line(&mut line)?;
                if bytes == 0 {
                    return Err(std::io::Error::new(
                        std::io::ErrorKind::UnexpectedEof,
                        "Hardware sensor helper closed its output",
                    ));
                }
                serde_json::from_str::<HardwareTemperatures>(&line)
                    .map_err(|error| std::io::Error::new(std::io::ErrorKind::InvalidData, error))
            })
    };

    match result {
        Ok(temperatures) => Some(temperatures),
        Err(error) => {
            eprintln!("[XEON] Persistent hardware sensor helper failed: {error}");
            *guard = None;
            None
        }
    }
}


fn collect_system_metrics(app: &AppHandle) -> Result<SystemMetrics, String> {
    let api = load_native_api(app)?;
    let mut native = NativeMetrics::default();

    let result = unsafe {
        (api.get_metrics)(
            &mut native,
            std::mem::size_of::<NativeMetrics>() as u32,
            NATIVE_ABI_VERSION,
        )
    };

    if result != 0 {
        return Err(format!(
            "Monitoring engine ABI v{} rejected the request (code {result}, Rust struct {} bytes)",
            NATIVE_ABI_VERSION,
            std::mem::size_of::<NativeMetrics>()
        ));
    }

    let disk_valid = native.disk_valid != 0 && native.disk_total_bytes > 0;
    let disk_free = if disk_valid {
        native.disk_free_bytes.min(native.disk_total_bytes)
    } else {
        0
    };
    let disk_used = if disk_valid {
        native.disk_total_bytes - disk_free
    } else {
        0
    };

    let ram_percent = if native.ram_valid != 0 && native.ram_total_bytes > 0 {
        Some(native.ram_used_bytes as f64 / native.ram_total_bytes as f64 * 100.0)
    } else {
        None
    };

    let gpu_memory_valid = native.gpu_memory_valid != 0;
    let gpu_total = if gpu_memory_valid {
        native.gpu_dedicated_memory_total_bytes
    } else {
        0
    };
    let gpu_used = if gpu_memory_valid {
        native.gpu_dedicated_memory_used_bytes.min(gpu_total)
    } else {
        0
    };
    let gpu_memory_percent = if gpu_memory_valid && gpu_total > 0 {
        Some(gpu_used as f64 / gpu_total as f64 * 100.0)
    } else {
        None
    };

    let cpu_temp = temperature(native.cpu_temperature_valid, native.cpu_temperature_celsius);
    let ram_temp = temperature(native.ram_temperature_valid, native.ram_temperature_celsius);
    let disk_temp = temperature(native.disk_temperature_valid, native.disk_temperature_celsius);
    let gpu_temp = temperature(native.gpu_temperature_valid, native.gpu_temperature_celsius);

    Ok(SystemMetrics {
        cpu_usage_percent: percentage(native.cpu_valid, native.cpu_usage_percent),
        cpu_temperature_celsius: cpu_temp,
        cpu_temperature_valid: cpu_temp.is_some(),

        ram_total_bytes: native.ram_total_bytes,
        ram_used_bytes: native.ram_used_bytes,
        ram_usage_percent: ram_percent,
        ram_temperature_celsius: ram_temp,
        ram_temperature_valid: ram_temp.is_some(),

        disk_total_bytes: native.disk_total_bytes,
        disk_free_bytes: disk_free,
        disk_used_bytes: disk_used,
        disk_usage_percent: if disk_valid {
            Some(disk_used as f64 / native.disk_total_bytes as f64 * 100.0)
        } else {
            None
        },
        disk_read_bytes_per_sec: speed(native.disk_io_valid, native.disk_read_bytes_per_sec),
        disk_write_bytes_per_sec: speed(native.disk_io_valid, native.disk_write_bytes_per_sec),
        disk_valid,
        disk_io_valid: native.disk_io_valid != 0,
        disk_temperature_celsius: disk_temp,
        disk_temperature_valid: disk_temp.is_some(),

        network_download_bytes_per_sec: speed(
            native.network_speed_valid,
            native.network_download_bytes_per_sec,
        ),
        network_upload_bytes_per_sec: speed(
            native.network_speed_valid,
            native.network_upload_bytes_per_sec,
        ),
        network_received_total_bytes: native.network_received_total_bytes,
        network_sent_total_bytes: native.network_sent_total_bytes,
        network_adapter_name: if native.network_valid != 0 {
            wide_string(&native.network_adapter_name)
        } else {
            None
        },
        network_valid: native.network_valid != 0,
        network_speed_valid: native.network_speed_valid != 0,

        gpu_name: if native.gpu_valid != 0 {
            wide_string(&native.gpu_name)
        } else {
            None
        },
        gpu_usage_percent: percentage(native.gpu_usage_valid, native.gpu_usage_percent),
        gpu_dedicated_memory_total_bytes: gpu_total,
        gpu_dedicated_memory_used_bytes: gpu_used,
        gpu_shared_memory_used_bytes: if gpu_memory_valid {
            native.gpu_shared_memory_used_bytes
        } else {
            0
        },
        gpu_dedicated_memory_usage_percent: gpu_memory_percent,
        gpu_valid: native.gpu_valid != 0,
        gpu_usage_valid: native.gpu_usage_valid != 0,
        gpu_memory_valid,
        gpu_temperature_celsius: gpu_temp,
        gpu_temperature_valid: gpu_temp.is_some(),
    })
}


static METRICS_CACHE: OnceLock<RwLock<Option<SystemMetrics>>> = OnceLock::new();
static METRICS_WORKER_STARTED: OnceLock<()> = OnceLock::new();

fn spawn_metrics_worker<F>(name: &'static str, mut work: F)
where
    F: FnMut() + Send + 'static,
{
    thread::Builder::new()
        .name(name.to_string())
        .spawn(move || loop {
            let cycle_started = Instant::now();
            work();
            let remaining = metrics_refresh_interval().saturating_sub(cycle_started.elapsed());
            if !remaining.is_zero() {
                thread::sleep(remaining);
            }
        })
        .expect("Failed to start XEON metrics worker");
}

// External collectors have a stable cadence. The UI can request 500 ms
// native metrics without launching Python or polling sensor buses that often.
fn spawn_fixed_worker<F>(name: &'static str, interval: Duration, mut work: F)
where
    F: FnMut() + Send + 'static,
{
    thread::Builder::new()
        .name(name.to_string())
        .spawn(move || loop {
            let cycle_started = Instant::now();
            work();
            let remaining = interval.saturating_sub(cycle_started.elapsed());
            if !remaining.is_zero() {
                thread::sleep(remaining);
            }
        })
        .expect("Failed to start XEON background worker");
}

fn update_native_cache(snapshot: SystemMetrics) {
    if let Some(cache) = METRICS_CACHE.get() {
        if let Ok(mut guard) = cache.write() {
            if let Some(current) = guard.as_mut() {
                current.cpu_usage_percent = snapshot.cpu_usage_percent;
                current.ram_total_bytes = snapshot.ram_total_bytes;
                current.ram_used_bytes = snapshot.ram_used_bytes;
                current.ram_usage_percent = snapshot.ram_usage_percent;
                current.disk_total_bytes = snapshot.disk_total_bytes;
                current.disk_free_bytes = snapshot.disk_free_bytes;
                current.disk_used_bytes = snapshot.disk_used_bytes;
                current.disk_usage_percent = snapshot.disk_usage_percent;
                current.disk_read_bytes_per_sec = snapshot.disk_read_bytes_per_sec;
                current.disk_write_bytes_per_sec = snapshot.disk_write_bytes_per_sec;
                current.disk_valid = snapshot.disk_valid;
                current.disk_io_valid = snapshot.disk_io_valid;
                current.network_download_bytes_per_sec = snapshot.network_download_bytes_per_sec;
                current.network_upload_bytes_per_sec = snapshot.network_upload_bytes_per_sec;
                current.network_received_total_bytes = snapshot.network_received_total_bytes;
                current.network_sent_total_bytes = snapshot.network_sent_total_bytes;
                current.network_adapter_name = snapshot.network_adapter_name;
                current.network_valid = snapshot.network_valid;
                current.network_speed_valid = snapshot.network_speed_valid;
            }
        }
    }
}

fn update_gpu_cache(gpu: NvidiaMetrics) {
    if let Some(cache) = METRICS_CACHE.get() {
        if let Ok(mut guard) = cache.write() {
            if let Some(current) = guard.as_mut() {
                current.gpu_name = Some(gpu.name);
                current.gpu_valid = true;
                if let Some(value) = gpu.usage_percent.filter(|v| v.is_finite()) {
                    current.gpu_usage_percent = Some(value.clamp(0.0, 100.0));
                    current.gpu_usage_valid = true;
                }
                if let (Some(total), Some(used)) = (gpu.memory_total_bytes, gpu.memory_used_bytes) {
                    if total > 0 {
                        current.gpu_dedicated_memory_total_bytes = total;
                        current.gpu_dedicated_memory_used_bytes = used.min(total);
                        current.gpu_dedicated_memory_usage_percent =
                            Some(used.min(total) as f64 / total as f64 * 100.0);
                        current.gpu_memory_valid = true;
                    }
                }
                if let Some(value) = gpu.temperature_celsius.filter(|v| v.is_finite() && (-20.0..=150.0).contains(v)) {
                    current.gpu_temperature_celsius = Some(value);
                    current.gpu_temperature_valid = true;
                }
            }
        }
    }
}

fn update_temperature_cache(temperatures: HardwareTemperatures) {
    if let Some(cache) = METRICS_CACHE.get() {
        if let Ok(mut guard) = cache.write() {
            if let Some(current) = guard.as_mut() {
                current.cpu_temperature_celsius = temperatures
                    .cpu_temperature_celsius
                    .filter(|v| v.is_finite() && (-20.0..=150.0).contains(v));
                current.cpu_temperature_valid = current.cpu_temperature_celsius.is_some();

                current.ram_temperature_celsius = temperatures
                    .ram_temperature_celsius
                    .filter(|v| v.is_finite() && (-20.0..=150.0).contains(v));
                current.ram_temperature_valid = current.ram_temperature_celsius.is_some();

                current.disk_temperature_celsius = temperatures
                    .disk_temperature_celsius
                    .filter(|v| v.is_finite() && (-20.0..=150.0).contains(v));
                current.disk_temperature_valid = current.disk_temperature_celsius.is_some();
            }
        }
    }
}
#[tauri::command]
fn get_system_metrics(app: AppHandle) -> Result<SystemMetrics, String> {
    let cache = METRICS_CACHE.get_or_init(|| RwLock::new(None));
    if cache.read().map_err(|_| "Metrics cache is unavailable".to_string())?.is_none() {
        let first = collect_system_metrics(&app)?;
        *cache.write().map_err(|_| "Metrics cache is unavailable".to_string())? = Some(first);
    }

    METRICS_WORKER_STARTED.get_or_init(|| {
        let native_app = app.clone();
        spawn_metrics_worker("xeon-native-metrics", move || {
            match collect_system_metrics(&native_app) {
                Ok(snapshot) => update_native_cache(snapshot),
                Err(error) => eprintln!("[XEON] Native metrics refresh failed: {error}"),
            }
        });

        spawn_fixed_worker("xeon-gpu-metrics", Duration::from_secs(1), move || {
            if let Some(gpu) = query_nvidia_metrics() {
                update_gpu_cache(gpu);
            }
        });

        let temperature_app = app.clone();
        spawn_fixed_worker("xeon-temperature-metrics", Duration::from_secs(2), move || {
            let temperatures = query_hardware_temperatures(&temperature_app)
                .unwrap_or_default();
            update_temperature_cache(temperatures);
        });
    });

    cache.read()
        .map_err(|_| "Metrics cache is unavailable".to_string())?
        .clone()
        .ok_or_else(|| "Metrics are not ready yet".to_string())
}

#[tauri::command]
fn set_metrics_refresh_interval(interval_ms: u64) {
    METRICS_REFRESH_INTERVAL_MS.store(interval_ms.clamp(100, 10_000), Ordering::Relaxed);
}

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from the Rust backend!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            greet,
            get_system_metrics,
            set_metrics_refresh_interval,
            power_profiles::get_windows_power_profile_status,
            power_profiles::apply_windows_power_profile,
            power_profiles::restore_original_windows_power_profile
        ])
        .run(tauri::generate_context!())
        .expect("error while running XEON HUB");
}
