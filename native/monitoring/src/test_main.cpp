#include "monitoring.h"

#include <Windows.h>
#include <iostream>

int main() {
    XeonMetrics metrics{};

    for (int i = 0; i < 3; ++i) {
        if (xeon_get_metrics(&metrics) != 0) {
            std::cerr << "Monitoring API error\n";
            return 1;
        }

        if (i > 0) {
            std::cout << "CPU: ";

            if (metrics.cpu_valid) {
                std::cout << metrics.cpu_usage_percent << "%";
            } else {
                std::cout << "unavailable";
            }

            std::cout << "\nRAM: ";

            if (metrics.ram_valid) {
                const double total =
                    metrics.ram_total_bytes / 1073741824.0;
                const double used =
                    metrics.ram_used_bytes / 1073741824.0;

                std::cout << used << " GB / "
                          << total << " GB";
            } else {
                std::cout << "unavailable";
            }

            std::cout << "\n------------------\n";
        }

        Sleep(1000);
    }

    return 0;
}
