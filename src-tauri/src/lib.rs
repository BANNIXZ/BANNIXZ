
use serde::Serialize;

// ============================================================
// NATIVE C++ STRUCTURE
// Должна полностью совпадать с monitoring.h
// ============================================================

#[repr(C)]
struct NativeMetrics {
    // CPU
    cpu_usage_percent: f64,
    cpu_valid: u32,

    // RAM
    ram_total_bytes: u64,
    ram_used_bytes: u64,
    ram_valid: u32,

    // DISK
    disk_total_bytes: u64,
    disk_free_bytes: u64,
    disk_read_bytes_per_sec: f64,
    disk_write_bytes_per_sec: f64,
    disk_valid: u32,
    disk_io_valid: u32,

    // NETWORK
    network_download_bytes_per_sec: f64,
    network_upload_bytes_per_sec: f64,
    network_received_total_bytes: u64,
    network_sent_total_bytes: u64,
    network_valid: u32,
    network_speed_valid: u32,
    network_adapter_name: [u16; 128],

    // GPU
    gpu_usage_percent: f64,
    gpu_dedicated_memory_total_bytes: u64,
    gpu_dedicated_memory_used_bytes: u64,
    gpu_shared_memory_used_bytes: u64,
    gpu_valid: u32,
    gpu_usage_valid: u32,
    gpu_memory_valid: u32,
    gpu_name: [u16; 128],

    // TEMPERATURES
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

#[link(name = "xeon_monitoring")]
unsafe extern "C" {
    fn xeon_get_metrics(metrics: *mut NativeMetrics) -> i32;
}

// ============================================================
// FRONTEND DATA
// ============================================================

#[derive(Serialize)]
struct SystemMetrics {
    // CPU
    cpu_usage_percent: Option<f64>,
    cpu_temperature_celsius: Option<f64>,
    cpu_temperature_valid: bool,

    // RAM
    ram_total_bytes: u64,
    ram_used_bytes: u64,
    ram_usage_percent: Option<f64>,
    ram_temperature_celsius: Option<f64>,
    ram_temperature_valid: bool,

    // DISK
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

    // NETWORK
    network_download_bytes_per_sec: Option<f64>,
    network_upload_bytes_per_sec: Option<f64>,
    network_received_total_bytes: u64,
    network_sent_total_bytes: u64,
    network_adapter_name: Option<String>,
    network_valid: bool,
    network_speed_valid: bool,

    // GPU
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
    let end = buffer
        .iter()
        .position(|value| *value == 0)
        .unwrap_or(buffer.len());

    if end == 0 {
        return None;
    }

    Some(String::from_utf16_lossy(&buffer[..end]))
}

fn valid_percentage(flag: u32, value: f64) -> Option<f64> {
    if flag != 0 && value.is_finite() {
        Some(value.clamp(0.0, 100.0))
    } else {
        None
    }
}

fn valid_speed(flag: u32, value: f64) -> Option<f64> {
    if flag != 0 && value.is_finite() {
        Some(value.max(0.0))
    } else {
        None
    }
}

fn valid_temperature(flag: u32, value: f64) -> Option<f64> {
    if flag != 0 && value.is_finite() {
        Some(value)
    } else {
        None
    }
}

// ============================================================
// TAURI COMMAND + DIAGNOSTICS
// ============================================================

#[tauri::command]
fn get_system_metrics() -> Result<SystemMetrics, String> {
    let mut native = NativeMetrics::default();

    let result = unsafe {
        xeon_get_metrics(&mut native)
    };
let diagnostics = format!(
    "RESULT: {result}\n\
     CPU: valid={}, usage={}\n\
     RAM: valid={}, total={}, used={}\n\
     DISK: valid={}, total={}, free={}, io_valid={}, read={}, write={}\n\
     NETWORK: valid={}, speed_valid={}, download={}, upload={}\n\
     GPU: valid={}, usage_valid={}, memory_valid={}\n",
    native.cpu_valid,
    native.cpu_usage_percent,
    native.ram_valid,
    native.ram_total_bytes,
    native.ram_used_bytes,
    native.disk_valid,
    native.disk_total_bytes,
    native.disk_free_bytes,
    native.disk_io_valid,
    native.disk_read_bytes_per_sec,
    native.disk_write_bytes_per_sec,
    native.network_valid,
    native.network_speed_valid,
    native.network_download_bytes_per_sec,
    native.network_upload_bytes_per_sec,
    native.gpu_valid,
    native.gpu_usage_valid,
    native.gpu_memory_valid,
);

let _ = std::fs::write(
    std::env::temp_dir().join("xeon-metrics-debug.txt"),
    diagnostics,
);
    // --------------------------------------------------------
    // TEMPORARY DIAGNOSTIC LOG
    // File: %TEMP%\xeon-metrics-debug.txt
    // --------------------------------------------------------

    let diagnostics = format!(
        "========== XEON HUB MONITORING ==========\n\
         RESULT: {}\n\n\
         CPU:\n\
         valid: {}\n\
         usage: {:.2}%\n\
         temperature_valid: {}\n\
         temperature: {:.2} C\n\n\
         RAM:\n\
         valid: {}\n\
         total: {} bytes\n\
         used: {} bytes\n\
         temperature_valid: {}\n\
         temperature: {:.2} C\n\n\
         DISK:\n\
         valid: {}\n\
         total: {} bytes\n\
         free: {} bytes\n\
         io_valid: {}\n\
         read: {:.2} bytes/sec\n\
         write: {:.2} bytes/sec\n\
         temperature_valid: {}\n\
         temperature: {:.2} C\n\n\
         NETWORK:\n\
         valid: {}\n\
         speed_valid: {}\n\
         adapter: {:?}\n\
         download: {:.2} bytes/sec\n\
         upload: {:.2} bytes/sec\n\
         received_total: {} bytes\n\
         sent_total: {} bytes\n\n\
         GPU:\n\
         valid: {}\n\
         usage_valid: {}\n\
         memory_valid: {}\n\
         usage: {:.2}%\n\
         dedicated_total: {} bytes\n\
         dedicated_used: {} bytes\n\
         temperature_valid: {}\n\
         temperature: {:.2} C\n\
         ==========================================\n",
        result,

        native.cpu_valid,
        native.cpu_usage_percent,
        native.cpu_temperature_valid,
        native.cpu_temperature_celsius,

        native.ram_valid,
        native.ram_total_bytes,
        native.ram_used_bytes,
        native.ram_temperature_valid,
        native.ram_temperature_celsius,

        native.disk_valid,
        native.disk_total_bytes,
        native.disk_free_bytes,
        native.disk_io_valid,
        native.disk_read_bytes_per_sec,
        native.disk_write_bytes_per_sec,
        native.disk_temperature_valid,
        native.disk_temperature_celsius,

        native.network_valid,
        native.network_speed_valid,
        wide_string(&native.network_adapter_name),
        native.network_download_bytes_per_sec,
        native.network_upload_bytes_per_sec,
        native.network_received_total_bytes,
        native.network_sent_total_bytes,

        native.gpu_valid,
        native.gpu_usage_valid,
        native.gpu_memory_valid,
        native.gpu_usage_percent,
        native.gpu_dedicated_memory_total_bytes,
        native.gpu_dedicated_memory_used_bytes,
        native.gpu_temperature_valid,
        native.gpu_temperature_celsius,
    );

    let debug_path = std::env::temp_dir()
        .join("xeon-metrics-debug.txt");

    let _ = std::fs::write(&debug_path, diagnostics);

    if result != 0 {
        return Err(format!("C++ monitoring error: {}", result));
    }

    // --------------------------------------------------------
    // CPU
    // --------------------------------------------------------

    let cpu = valid_percentage(
        native.cpu_valid,
        native.cpu_usage_percent,
    );

    let cpu_temperature = valid_temperature(
        native.cpu_temperature_valid,
        native.cpu_temperature_celsius,
    );

    // --------------------------------------------------------
    // RAM
    // --------------------------------------------------------

    let ram_percent = if native.ram_valid != 0
        && native.ram_total_bytes > 0
    {
        Some(
            (native.ram_used_bytes as f64
                / native.ram_total_bytes as f64
                * 100.0)
                .clamp(0.0, 100.0)
        )
    } else {
        None
    };

    let ram_temperature = valid_temperature(
        native.ram_temperature_valid,
        native.ram_temperature_celsius,
    );

    // --------------------------------------------------------
    // DISK
    // --------------------------------------------------------

    let disk_valid =
        native.disk_valid != 0
        && native.disk_total_bytes > 0;

    let disk_free_bytes = if disk_valid {
        native.disk_free_bytes.min(native.disk_total_bytes)
    } else {
        0
    };

    let disk_used_bytes = if disk_valid {
        native.disk_total_bytes - disk_free_bytes
    } else {
        0
    };

    let disk_percent = if disk_valid {
        Some(
            (disk_used_bytes as f64
                / native.disk_total_bytes as f64
                * 100.0)
                .clamp(0.0, 100.0)
        )
    } else {
        None
    };

    let disk_read_speed = valid_speed(
        native.disk_io_valid,
        native.disk_read_bytes_per_sec,
    );

    let disk_write_speed = valid_speed(
        native.disk_io_valid,
        native.disk_write_bytes_per_sec,
    );

    let disk_temperature = valid_temperature(
        native.disk_temperature_valid,
        native.disk_temperature_celsius,
    );

    // --------------------------------------------------------
    // NETWORK
    // --------------------------------------------------------

    let network_valid = native.network_valid != 0;
    let network_speed_valid = native.network_speed_valid != 0;

    let network_download_speed = valid_speed(
        native.network_speed_valid,
        native.network_download_bytes_per_sec,
    );

    let network_upload_speed = valid_speed(
        native.network_speed_valid,
        native.network_upload_bytes_per_sec,
    );

    let network_adapter_name = if network_valid {
        wide_string(&native.network_adapter_name)
    } else {
        None
    };

    // --------------------------------------------------------
    // GPU
    // --------------------------------------------------------

    let gpu_valid = native.gpu_valid != 0;
    let gpu_usage_valid = native.gpu_usage_valid != 0;
    let gpu_memory_valid = native.gpu_memory_valid != 0;

    let gpu_name = if gpu_valid {
        wide_string(&native.gpu_name)
    } else {
        None
    };

    let gpu_usage = valid_percentage(
        native.gpu_usage_valid,
        native.gpu_usage_percent,
    );

    let gpu_memory_total = if gpu_memory_valid {
        native.gpu_dedicated_memory_total_bytes
    } else {
        0
    };

    let gpu_memory_used = if gpu_memory_valid {
        native.gpu_dedicated_memory_used_bytes
            .min(gpu_memory_total)
    } else {
        0
    };

    let gpu_memory_shared = if gpu_memory_valid {
        native.gpu_shared_memory_used_bytes
    } else {
        0
    };

    let gpu_memory_percent =
        if gpu_memory_valid && gpu_memory_total > 0 {
            Some(
                (gpu_memory_used as f64
                    / gpu_memory_total as f64
                    * 100.0)
                    .clamp(0.0, 100.0)
            )
        } else {
            None
        };

    let gpu_temperature = valid_temperature(
        native.gpu_temperature_valid,
        native.gpu_temperature_celsius,
    );

    // --------------------------------------------------------
    // RETURN METRICS TO FRONTEND
    // --------------------------------------------------------

    Ok(SystemMetrics {
        cpu_usage_percent: cpu,
        cpu_temperature_celsius: cpu_temperature,
        cpu_temperature_valid: cpu_temperature.is_some(),

        ram_total_bytes: native.ram_total_bytes,
        ram_used_bytes: native.ram_used_bytes,
        ram_usage_percent: ram_percent,
        ram_temperature_celsius: ram_temperature,
        ram_temperature_valid: ram_temperature.is_some(),

        disk_total_bytes: native.disk_total_bytes,
        disk_free_bytes,
        disk_used_bytes,
        disk_usage_percent: disk_percent,
        disk_read_bytes_per_sec: disk_read_speed,
        disk_write_bytes_per_sec: disk_write_speed,
        disk_valid,
        disk_io_valid: native.disk_io_valid != 0,
        disk_temperature_celsius: disk_temperature,
        disk_temperature_valid: disk_temperature.is_some(),

        network_download_bytes_per_sec: network_download_speed,
        network_upload_bytes_per_sec: network_upload_speed,
        network_received_total_bytes: if network_valid {
            native.network_received_total_bytes
        } else {
            0
        },
        network_sent_total_bytes: if network_valid {
            native.network_sent_total_bytes
        } else {
            0
        },
        network_adapter_name,
        network_valid,
        network_speed_valid,

        gpu_name,
        gpu_usage_percent: gpu_usage,
        gpu_dedicated_memory_total_bytes: gpu_memory_total,
        gpu_dedicated_memory_used_bytes: gpu_memory_used,
        gpu_shared_memory_used_bytes: gpu_memory_shared,
        gpu_dedicated_memory_usage_percent: gpu_memory_percent,
        gpu_valid,
        gpu_usage_valid,
        gpu_memory_valid,
        gpu_temperature_celsius: gpu_temperature,
        gpu_temperature_valid: gpu_temperature.is_some(),
    })
}

// ============================================================
// GREET
// ============================================================

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

// ============================================================
// TAURI ENTRY POINT
// ============================================================

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            greet,
            get_system_metrics
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
