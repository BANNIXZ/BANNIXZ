#pragma once

#include <cstddef>
#include <cstdint>

#ifdef XEON_MONITORING_EXPORTS
#define XEON_API __declspec(dllexport)
#else
#define XEON_API __declspec(dllimport)
#endif

#define XEON_MONITORING_ABI_VERSION 3u

extern "C" {

struct XeonMetrics {
    // CPU
    double cpu_usage_percent;
    std::uint32_t cpu_valid;

    // RAM
    std::uint64_t ram_total_bytes;
    std::uint64_t ram_used_bytes;
    std::uint32_t ram_valid;

    // DISK
    std::uint64_t disk_total_bytes;
    std::uint64_t disk_free_bytes;
    double disk_read_bytes_per_sec;
    double disk_write_bytes_per_sec;
    std::uint32_t disk_valid;
    std::uint32_t disk_io_valid;

    // NETWORK
    double network_download_bytes_per_sec;
    double network_upload_bytes_per_sec;
    std::uint64_t network_received_total_bytes;
    std::uint64_t network_sent_total_bytes;
    std::uint32_t network_valid;
    std::uint32_t network_speed_valid;
    wchar_t network_adapter_name[128];

    // GPU
    double gpu_usage_percent;
    std::uint64_t gpu_dedicated_memory_total_bytes;
    std::uint64_t gpu_dedicated_memory_used_bytes;
    std::uint64_t gpu_shared_memory_used_bytes;
    std::uint32_t gpu_valid;
    std::uint32_t gpu_usage_valid;
    std::uint32_t gpu_memory_valid;
    wchar_t gpu_name[128];

    // TEMPERATURES
    double cpu_temperature_celsius;
    double gpu_temperature_celsius;
    double disk_temperature_celsius;

    std::uint32_t cpu_temperature_valid;
    std::uint32_t gpu_temperature_valid;
    std::uint32_t disk_temperature_valid;
};

}

static_assert(sizeof(wchar_t) == 2, "XEON ABI requires 16-bit wchar_t");
static_assert(offsetof(XeonMetrics, ram_total_bytes) == 16,
              "Unexpected XEON RAM offset");
static_assert(offsetof(XeonMetrics, network_adapter_name) == 120,
              "Unexpected XEON network name offset");
static_assert(offsetof(XeonMetrics, gpu_name) == 420,
              "Unexpected XEON GPU name offset");
static_assert(offsetof(XeonMetrics, cpu_temperature_celsius) == 680,
              "Unexpected XEON CPU temperature offset");
static_assert(offsetof(XeonMetrics, disk_temperature_celsius) == 696,
              "Unexpected XEON disk temperature offset");
static_assert(sizeof(XeonMetrics) == 720,
              "Unexpected XEON metrics structure size");

extern "C" {

// Legacy entry point retained for native diagnostics.
XEON_API int xeon_get_metrics(XeonMetrics* metrics);

// Versioned entry point: Rust supplies its structure size and ABI version.
// An outdated or incompatible DLL fails explicitly instead of corrupting data.
XEON_API int xeon_get_metrics_v3(
    XeonMetrics* metrics,
    std::uint32_t metrics_size,
    std::uint32_t abi_version
);

}
