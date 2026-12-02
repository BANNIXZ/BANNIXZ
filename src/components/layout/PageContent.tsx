import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core"; // Если Tauri v1, замени на @tauri-apps/api/tauri

interface Metrics {
  cpu_usage: number;
  cpu_valid: boolean;
  ram_usage_percent: number;
  ram_used_bytes: number;
  ram_total_bytes: number;
  ram_valid: boolean;
  disk_used_bytes: number;
  disk_total_bytes: number;
  disk_valid: boolean;
  disk_read_bytes_sec?: number;
  disk_write_bytes_sec?: number;
}

export default function MonitoringPage() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [metricsError, setMetricsError] = useState<string | null>(null);

  useEffect(() => {
    const fetchMetrics = async () => {
      try {
        const data = await invoke<Metrics>("get_metrics");
        setMetrics(data);
        setMetricsError(null);
      } catch (err) {
        console.error("Ошибка метрик:", err);
        setMetricsError(String(err));
      }
    };

    fetchMetrics();
    const interval = setInterval(fetchMetrics, 1000);
    return () => clearInterval(interval);
  }, []);

  const formatBytes = (bytes: number) => {
    if (!bytes) return "0 GB";
    return (bytes / (1024 * 1024 * 1024)).toFixed(1) + " GB";
  };

  const formatSpeed = (bytes: number | undefined) => {
    if (!bytes) return "0 B/s";
    if (bytes < 1024) return bytes + " B/s";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB/s";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB/s";
  };

  return (
    <div style={{ padding: "40px", color: "#fff" }}>
      <h1 style={{ marginBottom: "30px" }}>Мониторинг</h1>
      {metricsError && (
        <p style={{ color: "#ff777f", marginBottom: "20px" }}>{metricsError}</p>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: "20px" }}>
        
        {/* CPU */}
        <div style={{ padding: "20px", background: "#11131a", borderRadius: "12px", border: "1px solid #222" }}>
          <h3 style={{ margin: "0 0 10px 0", color: "#888" }}>Процессор</h3>
          <p style={{ fontSize: "2.5rem", margin: 0, fontWeight: "bold" }}>
            {metrics?.cpu_valid ? `${metrics.cpu_usage.toFixed(1)}%` : "—"}
          </p>
        </div>

        {/* RAM */}
        <div style={{ padding: "20px", background: "#11131a", borderRadius: "12px", border: "1px solid #222" }}>
          <h3 style={{ margin: "0 0 10px 0", color: "#888" }}>Оперативная память</h3>
          <p style={{ fontSize: "2.5rem", margin: 0, fontWeight: "bold" }}>
            {metrics?.ram_valid ? `${metrics.ram_usage_percent.toFixed(1)}%` : "—"}
          </p>
          {metrics?.ram_valid && (
            <small style={{ color: "#666" }}>
              {formatBytes(metrics.ram_used_bytes)} / {formatBytes(metrics.ram_total_bytes)}
            </small>
          )}
        </div>

        {/* DISK */}
        <div style={{ padding: "20px", background: "#11131a", borderRadius: "12px", border: "1px solid #222" }}>
          <h3 style={{ margin: "0 0 10px 0", color: "#888" }}>Накопитель (C:)</h3>
          <p style={{ fontSize: "2.5rem", margin: 0, fontWeight: "bold" }}>
            {metrics?.disk_valid ? formatBytes(metrics.disk_used_bytes) : "—"}
          </p>
          {metrics?.disk_valid && (
            <small style={{ color: "#666" }}>
              из {formatBytes(metrics.disk_total_bytes)}
            </small>
          )}
        </div>

        {/* GPU */}
        <div style={{ padding: "20px", background: "#11131a", borderRadius: "12px", border: "1px solid #222" }}>
          <h3 style={{ margin: "0 0 10px 0", color: "#888" }}>Видеокарта</h3>
          <p style={{ fontSize: "2.5rem", margin: 0, fontWeight: "bold", color: "#555" }}>—</p>
          <small style={{ color: "#666" }}>В разработке</small>
        </div>

        {/* Disk I/O */}
        <div style={{ padding: "20px", background: "#11131a", borderRadius: "12px", border: "1px solid #222" }}>
          <h3 style={{ margin: "0 0 10px 0", color: "#888" }}>Скорость диска</h3>
          <p style={{ fontSize: "1.5rem", margin: 0, fontWeight: "bold" }}>
            Чтение: {formatSpeed(metrics?.disk_read_bytes_sec)}
          </p>
          <p style={{ fontSize: "1.5rem", margin: "5px 0 0 0", fontWeight: "bold" }}>
            Запись: {formatSpeed(metrics?.disk_write_bytes_sec)}
          </p>
        </div>

      </div>
    </div>
  );
}