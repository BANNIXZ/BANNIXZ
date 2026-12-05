
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

export type MetricsRefreshMode =
  | "economy"
  | "standard"
  | "fast"
  | "maximum";

export const metricsRefreshIntervals: Record<MetricsRefreshMode, number> = {
  economy: 1500,
  standard: 1000,
  fast: 700,
  maximum: 500,
};

export type SensorReading = {
  name: string;
  value: number;
};

export type SystemMetrics = {
  // ========================================
  // CPU
  // ========================================

  cpu_usage_percent: number | null;
  cpu_temperature_celsius: number | null;
  cpu_temperature_valid: boolean;

  // ========================================
  // RAM
  // ========================================

  ram_total_bytes: number;
  ram_used_bytes: number;
  ram_usage_percent: number | null;


  // ========================================
  // DISK
  // ========================================

  disk_total_bytes: number;
  disk_free_bytes: number;
  disk_used_bytes: number;
  disk_usage_percent: number | null;

  disk_read_bytes_per_sec: number | null;
  disk_write_bytes_per_sec: number | null;

  disk_valid: boolean;
  disk_io_valid: boolean;

  disk_temperature_celsius: number | null;
  disk_temperature_valid: boolean;

  // ========================================
  // NETWORK
  // ========================================

  network_download_bytes_per_sec: number | null;
  network_upload_bytes_per_sec: number | null;

  network_received_total_bytes: number;
  network_sent_total_bytes: number;

  network_adapter_name: string | null;

  network_valid: boolean;
  network_speed_valid: boolean;

  // ========================================
  // GPU
  // ========================================

  gpu_name: string | null;

  gpu_usage_percent: number | null;

  gpu_dedicated_memory_total_bytes: number;
  gpu_dedicated_memory_used_bytes: number;
  gpu_shared_memory_used_bytes: number;
  gpu_shared_memory_valid: boolean;

  gpu_dedicated_memory_usage_percent: number | null;

  gpu_valid: boolean;
  gpu_usage_valid: boolean;
  gpu_memory_valid: boolean;

  gpu_temperature_celsius: number | null;
  gpu_temperature_valid: boolean;
  gpu_memory_utilization_percent: number | null;
  gpu_graphics_clock_mhz: number | null;
  gpu_memory_clock_mhz: number | null;
  gpu_power_watts: number | null;
  gpu_power_limit_watts: number | null;
  gpu_fan_speed_percent: number | null;
  gpu_pcie_rx_bytes_per_sec: number | null;
  gpu_pcie_tx_bytes_per_sec: number | null;
  gpu_performance_state: number | null;

  cpu_core_temperatures_celsius: SensorReading[];
  cpu_core_frequencies_mhz: SensorReading[];
  cpu_thread_loads_percent: SensorReading[];
  cpu_voltages_v: SensorReading[];
  cpu_power_w: SensorReading[];
  memory_temperatures_celsius: SensorReading[];
  memory_timings_ns: SensorReading[];
  memory_module_capacities_bytes: SensorReading[];
  memory_modules: string[];
  motherboard_temperatures_celsius: SensorReading[];
  motherboard_fan_speeds_rpm: SensorReading[];
  motherboard_voltages_v: SensorReading[];
  drive_temperatures_celsius: SensorReading[];
  drive_health: SensorReading[];
  drive_power_on_hours: SensorReading[];
};

type MetricsState = {
  metrics: SystemMetrics | null;
  error: string | null;
};

export function useSystemMetrics(refreshMode: MetricsRefreshMode) {
  const [state, setState] = useState<MetricsState>({
    metrics: null,
    error: null,
  });

  useEffect(() => {
    let mounted = true;
    let busy = false;

    const update = async () => {
      if (busy) return;

      busy = true;

      try {
        const metrics = await invoke<SystemMetrics>(
          "get_system_metrics"
        );

        if (mounted) {
          setState({
            metrics,
            error: null,
          });
        }
      } catch (error) {
        if (mounted) {
          setState((previous) => ({
            ...previous,
            error: String(error),
          }));
        }
      } finally {
        busy = false;
      }
    };

    // Передаём выбранный режим в Rust-сборщик, а затем сразу читаем кэш.
    void invoke("set_metrics_refresh_interval", {
      intervalMs: metricsRefreshIntervals[refreshMode],
    }).then(update).catch((error) => {
      if (mounted) setState((previous) => ({ ...previous, error: String(error) }));
    });

    // Последующие запросы по выбранному профилю
    const interval = window.setInterval(() => {
      void update();
    }, metricsRefreshIntervals[refreshMode]);

    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, [refreshMode]);

  return state;
}
