
use serde::Serialize;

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

#[link(name = "xeon_monitoring")]
unsafe extern "C" {
    fn xeon_get_metrics(metrics: *mut NativeMetrics) -> i32;
}

#[derive(Serialize)]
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

#[tauri::command]
fn get_system_metrics() -> Result<SystemMetrics, String> {
    let mut native = NativeMetrics::default();

    let result = unsafe {
        xeon_get_metrics(&mut native)
    };

    if result != 0 {
        return Err(format!("Monitoring engine error: {result}"));
    }

    let disk_valid =
        native.disk_valid != 0 && native.disk_total_bytes > 0;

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

    let ram_percent = if native.ram_valid != 0 &&
        native.ram_total_bytes > 0 {
        Some(
            native.ram_used_bytes as f64 /
            native.ram_total_bytes as f64 * 100.0
        )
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

    let cpu_temp = temperature(
        native.cpu_temperature_valid,
        native.cpu_temperature_celsius
    );

    let ram_temp = temperature(
        native.ram_temperature_valid,
        native.ram_temperature_celsius
    );

    let disk_temp = temperature(
        native.disk_temperature_valid,
        native.disk_temperature_celsius
    );

    let gpu_temp = temperature(
        native.gpu_temperature_valid,
        native.gpu_temperature_celsius
    );

    Ok(SystemMetrics {
        cpu_usage_percent: percentage(
            native.cpu_valid,
            native.cpu_usage_percent
        ),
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
        disk_read_bytes_per_sec: speed(
            native.disk_io_valid,
            native.disk_read_bytes_per_sec
        ),
        disk_write_bytes_per_sec: speed(
            native.disk_io_valid,
            native.disk_write_bytes_per_sec
        ),
        disk_valid,
        disk_io_valid: native.disk_io_valid != 0,
        disk_temperature_celsius: disk_temp,
        disk_temperature_valid: disk_temp.is_some(),

        network_download_bytes_per_sec: speed(
            native.network_speed_valid,
            native.network_download_bytes_per_sec
        ),
        network_upload_bytes_per_sec: speed(
            native.network_speed_valid,
            native.network_upload_bytes_per_sec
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
        gpu_usage_percent: percentage(
            native.gpu_usage_valid,
            native.gpu_usage_percent
        ),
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

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            greet,
            get_system_metrics
        ])
        .run(tauri::generate_context!())
        .expect("error while running XEON HUB");
}
