#include "monitoring.h"

#include <Windows.h>
#include <iomanip>
#include <iostream>

static double gb(std::uint64_t bytes) {
    return static_cast<double>(bytes) / 1073741824.0;
}

int main() {
    XeonMetrics metrics{};

    std::cout << "XEON monitoring ABI v" << XEON_MONITORING_ABI_VERSION
              << " | structure size: " << sizeof(XeonMetrics) << " bytes\n";
    std::cout << std::fixed << std::setprecision(2);

    for (int i = 0; i < 4; ++i) {
        const int result = xeon_get_metrics_v2(
            &metrics,
            static_cast<std::uint32_t>(sizeof(metrics)),
            XEON_MONITORING_ABI_VERSION
        );

        if (result != 0) {
            std::cerr << "Monitoring ABI error: " << result << "\n";
            return result;
        }

        std::cout << "\n========== SAMPLE " << (i + 1) << " ==========\n";

        std::cout << "CPU valid: " << metrics.cpu_valid
                  << " | usage: " << metrics.cpu_usage_percent << "%\n";

        std::cout << "RAM valid: " << metrics.ram_valid
                  << " | used: " << gb(metrics.ram_used_bytes)
                  << " GB | total: " << gb(metrics.ram_total_bytes)
                  << " GB\n";

        std::cout << "DISK valid: " << metrics.disk_valid
                  << " | total: " << gb(metrics.disk_total_bytes)
                  << " GB | free: " << gb(metrics.disk_free_bytes)
                  << " GB\n";

        std::cout << "DISK I/O valid: " << metrics.disk_io_valid
                  << " | read: " << metrics.disk_read_bytes_per_sec
                  << " B/s | write: " << metrics.disk_write_bytes_per_sec
                  << " B/s\n";

        std::wcout << L"NETWORK valid: " << metrics.network_valid
                   << L" | speed valid: " << metrics.network_speed_valid
                   << L" | adapter: "
                   << (metrics.network_adapter_name[0] != L'\\0'
                       ? metrics.network_adapter_name : L"(none)")
                   << L"\n";

        std::cout << "NETWORK RX: " << metrics.network_download_bytes_per_sec
                  << " B/s | TX: " << metrics.network_upload_bytes_per_sec
                  << " B/s\n";

        Sleep(1000);
    }

    std::cout << "\nDiagnostic completed.\n";
    return 0;
}
