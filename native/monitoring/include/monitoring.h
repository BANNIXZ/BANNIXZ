
#pragma once

#include <cstdint>

#ifdef XEON_MONITORING_EXPORTS
#define XEON_API __declspec(dllexport)
#else
#define XEON_API __declspec(dllimport)
#endif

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
    double ram_temperature_celsius;
    double disk_temperature_celsius;

    std::uint32_t cpu_temperature_valid;
    std::uint32_t gpu_temperature_valid;
    std::uint32_t ram_temperature_valid;
    std::uint32_t disk_temperature_valid;
};

XEON_API int xeon_get_metrics(XeonMetrics* metrics);

}
