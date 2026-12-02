
#define NOMINMAX

#ifndef _WIN32_WINNT
#define _WIN32_WINNT 0x0601
#endif

#ifndef WINVER
#define WINVER 0x0601
#endif

#include <Windows.h>
#include <Pdh.h>
#include <PdhMsg.h>
#include <iphlpapi.h>

#include "monitoring.h"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <mutex>
#include <memory>

#pragma comment(lib, "Pdh.lib")
#pragma comment(lib, "Iphlpapi.lib")

namespace {

// ============================================================
// CPU
// ============================================================

std::mutex cpu_mutex;

ULONGLONG previous_idle = 0;
ULONGLONG previous_kernel = 0;
ULONGLONG previous_user = 0;
bool has_previous_cpu_sample = false;

void collect_cpu(XeonMetrics* metrics) {
    FILETIME idle_time{};
    FILETIME kernel_time{};
    FILETIME user_time{};

    if (!GetSystemTimes(&idle_time, &kernel_time, &user_time)) {
        return;
    }

    ULARGE_INTEGER idle{};
    ULARGE_INTEGER kernel{};
    ULARGE_INTEGER user{};

    idle.LowPart = idle_time.dwLowDateTime;
    idle.HighPart = idle_time.dwHighDateTime;

    kernel.LowPart = kernel_time.dwLowDateTime;
    kernel.HighPart = kernel_time.dwHighDateTime;

    user.LowPart = user_time.dwLowDateTime;
    user.HighPart = user_time.dwHighDateTime;

    std::lock_guard<std::mutex> lock(cpu_mutex);

    if (has_previous_cpu_sample) {
        const ULONGLONG idle_delta =
            idle.QuadPart - previous_idle;

        const ULONGLONG kernel_delta =
            kernel.QuadPart - previous_kernel;

        const ULONGLONG user_delta =
            user.QuadPart - previous_user;

        const ULONGLONG total_delta =
            kernel_delta + user_delta;

        if (total_delta > 0 && idle_delta <= total_delta) {
            metrics->cpu_usage_percent =
                100.0 * (
                    1.0 -
                    static_cast<double>(idle_delta) /
                    static_cast<double>(total_delta)
                );

            metrics->cpu_usage_percent =
                std::clamp(
                    metrics->cpu_usage_percent,
                    0.0,
                    100.0
                );

            metrics->cpu_valid = 1;
        }
    }

    previous_idle = idle.QuadPart;
    previous_kernel = kernel.QuadPart;
    previous_user = user.QuadPart;

    has_previous_cpu_sample = true;
}

// ============================================================
// RAM
// ============================================================

void collect_ram(XeonMetrics* metrics) {
    MEMORYSTATUSEX memory{};
    memory.dwLength = sizeof(memory);

    if (!GlobalMemoryStatusEx(&memory)) {
        return;
    }

    metrics->ram_total_bytes = memory.ullTotalPhys;

    metrics->ram_used_bytes =
        memory.ullTotalPhys - memory.ullAvailPhys;

    metrics->ram_valid = 1;
}

// ============================================================
// DISK CAPACITY
// ============================================================

bool try_get_disk_capacity(
    const wchar_t* path,
    XeonMetrics* metrics
) {
    ULARGE_INTEGER available{};
    ULARGE_INTEGER total{};
    ULARGE_INTEGER total_free{};

    if (!GetDiskFreeSpaceExW(
        path,
        &available,
        &total,
        &total_free
    )) {
        return false;
    }

    if (total.QuadPart == 0) {
        return false;
    }

    metrics->disk_total_bytes = total.QuadPart;

    metrics->disk_free_bytes =
        std::min(total_free.QuadPart, total.QuadPart);

    metrics->disk_valid = 1;

    return true;
}

void collect_disk_capacity(XeonMetrics* metrics) {
    wchar_t system_drive[16]{};

    const DWORD length = GetEnvironmentVariableW(
        L"SystemDrive",
        system_drive,
        static_cast<DWORD>(_countof(system_drive))
    );

    if (length > 0 &&
        length < _countof(system_drive) &&
        length >= 2 &&
        system_drive[1] == L':') {

        wchar_t root[] = {
            system_drive[0],
            L':',
            L'\\',
            L'\0'
        };

        if (try_get_disk_capacity(root, metrics)) {
            return;
        }
    }

    wchar_t windows_directory[MAX_PATH + 1]{};

    const UINT windows_length = GetWindowsDirectoryW(
        windows_directory,
        MAX_PATH + 1
    );

    if (windows_length > 0 &&
        windows_length < MAX_PATH + 1) {

        if (try_get_disk_capacity(
            windows_directory,
            metrics
        )) {
            return;
        }
    }

    const DWORD drives = GetLogicalDrives();

    for (wchar_t letter = L'A'; letter <= L'Z'; ++letter) {
        const DWORD bit = 1u << (letter - L'A');

        if ((drives & bit) == 0) {
            continue;
        }

        wchar_t root[] = {
            letter,
            L':',
            L'\\',
            L'\0'
        };

        if (GetDriveTypeW(root) != DRIVE_FIXED) {
            continue;
        }

        if (try_get_disk_capacity(root, metrics)) {
            return;
        }
    }
}

// ============================================================
// DISK READ / WRITE
// ============================================================

std::mutex disk_mutex;

PDH_HQUERY disk_query = nullptr;
PDH_HCOUNTER disk_read_counter = nullptr;
PDH_HCOUNTER disk_write_counter = nullptr;
bool disk_seeded = false;

bool initialize_disk_counters() {
    if (disk_query != nullptr) {
        return true;
    }

    if (PdhOpenQueryW(
        nullptr,
        0,
        &disk_query
    ) != ERROR_SUCCESS) {
        disk_query = nullptr;
        return false;
    }

    const auto read_result = PdhAddEnglishCounterW(
        disk_query,
        L"\\PhysicalDisk(_Total)\\Disk Read Bytes/sec",
        0,
        &disk_read_counter
    );

    const auto write_result = PdhAddEnglishCounterW(
        disk_query,
        L"\\PhysicalDisk(_Total)\\Disk Write Bytes/sec",
        0,
        &disk_write_counter
    );

    if (read_result != ERROR_SUCCESS ||
        write_result != ERROR_SUCCESS) {

        PdhCloseQuery(disk_query);

        disk_query = nullptr;
        disk_read_counter = nullptr;
        disk_write_counter = nullptr;

        return false;
    }

    return true;
}

bool read_pdh_counter(
    PDH_HCOUNTER counter,
    double& value
) {
    PDH_FMT_COUNTERVALUE formatted{};

    const auto result = PdhGetFormattedCounterValue(
        counter,
        PDH_FMT_DOUBLE,
        nullptr,
        &formatted
    );

    if (result != ERROR_SUCCESS) {
        return false;
    }

    if (formatted.CStatus != PDH_CSTATUS_VALID_DATA &&
        formatted.CStatus != PDH_CSTATUS_NEW_DATA) {
        return false;
    }

    if (!std::isfinite(formatted.doubleValue)) {
        return false;
    }

    value = std::max(0.0, formatted.doubleValue);

    return true;
}

void collect_disk_io(XeonMetrics* metrics) {
    std::lock_guard<std::mutex> lock(disk_mutex);

    if (!initialize_disk_counters()) {
        return;
    }

    if (PdhCollectQueryData(disk_query) != ERROR_SUCCESS) {
        return;
    }

    if (!disk_seeded) {
        disk_seeded = true;
        return;
    }

    double read_speed = 0.0;
    double write_speed = 0.0;

    const bool read_valid =
        read_pdh_counter(disk_read_counter, read_speed);

    const bool write_valid =
        read_pdh_counter(disk_write_counter, write_speed);

    if (read_valid && write_valid) {
        metrics->disk_read_bytes_per_sec = read_speed;
        metrics->disk_write_bytes_per_sec = write_speed;
        metrics->disk_io_valid = 1;
    }
}

// ============================================================
// NETWORK
// Legacy Windows IP Helper API
// ============================================================

std::mutex network_mutex;

struct NetworkSample {
    DWORD interface_index = 0;
    DWORD received = 0;
    DWORD sent = 0;
};

NetworkSample previous_network_sample{};

ULONGLONG previous_network_time = 0;
bool has_previous_network_sample = false;

bool is_usable_network_adapter(const MIB_IFROW& row) {
    if (row.dwType == MIB_IF_TYPE_LOOPBACK) {
        return false;
    }

    if (row.dwOperStatus != MIB_IF_OPER_STATUS_OPERATIONAL) {
        return false;
    }

    return true;
}

void copy_adapter_name(
    const MIB_IFROW& row,
    XeonMetrics* metrics
) {
    metrics->network_adapter_name[0] = L'\0';

    if (row.dwDescrLen == 0) {
        return;
    }

    const int source_length = static_cast<int>(
        std::min<DWORD>(
            row.dwDescrLen,
            sizeof(row.bDescr)
        )
    );

    const int converted = MultiByteToWideChar(
        CP_ACP,
        0,
        reinterpret_cast<const char*>(row.bDescr),
        source_length,
        metrics->network_adapter_name,
        127
    );

    if (converted > 0) {
        metrics->network_adapter_name[converted] = L'\0';
    }
}

void collect_network(XeonMetrics* metrics) {
    std::lock_guard<std::mutex> lock(network_mutex);

    ULONG buffer_size = 0;

    DWORD result = GetIfTable(
        nullptr,
        &buffer_size,
        FALSE
    );

    if (result != ERROR_INSUFFICIENT_BUFFER ||
        buffer_size == 0) {
        return;
    }

    std::unique_ptr<unsigned char, decltype(&std::free)> buffer(
        static_cast<unsigned char*>(std::malloc(buffer_size)),
        &std::free
    );

    if (!buffer) {
        return;
    }

    auto* table = reinterpret_cast<MIB_IFTABLE*>(
        buffer.get()
    );

    result = GetIfTable(
        table,
        &buffer_size,
        FALSE
    );

    if (result != NO_ERROR) {
        return;
    }

    MIB_IFROW* selected = nullptr;

    ULONGLONG highest_traffic = 0;

    for (DWORD i = 0; i < table->dwNumEntries; ++i) {
        MIB_IFROW& row = table->table[i];

        if (!is_usable_network_adapter(row)) {
            continue;
        }

        const ULONGLONG traffic =
            static_cast<ULONGLONG>(row.dwInOctets) +
            static_cast<ULONGLONG>(row.dwOutOctets);

        if (selected == nullptr ||
            traffic > highest_traffic) {

            selected = &row;
            highest_traffic = traffic;
        }
    }

    if (selected == nullptr) {
        return;
    }

    metrics->network_received_total_bytes =
        selected->dwInOctets;

    metrics->network_sent_total_bytes =
        selected->dwOutOctets;

    copy_adapter_name(*selected, metrics);

    metrics->network_valid = 1;

    const ULONGLONG now = GetTickCount64();

    if (has_previous_network_sample &&
        previous_network_sample.interface_index ==
        selected->dwIndex) {

        const ULONGLONG elapsed =
            now - previous_network_time;

        if (elapsed > 0) {
            // DWORD counters can wrap around.
            const DWORD received_delta =
                static_cast<DWORD>(
                    selected->dwInOctets -
                    previous_network_sample.received
                );

            const DWORD sent_delta =
                static_cast<DWORD>(
                    selected->dwOutOctets -
                    previous_network_sample.sent
                );

            metrics->network_download_bytes_per_sec =
                static_cast<double>(received_delta) *
                1000.0 /
                static_cast<double>(elapsed);

            metrics->network_upload_bytes_per_sec =
                static_cast<double>(sent_delta) *
                1000.0 /
                static_cast<double>(elapsed);

            metrics->network_speed_valid = 1;
        }
    }

    previous_network_sample.interface_index =
        selected->dwIndex;

    previous_network_sample.received =
        selected->dwInOctets;

    previous_network_sample.sent =
        selected->dwOutOctets;

    previous_network_time = now;
    has_previous_network_sample = true;
}

// ============================================================
// GPU
// Not yet connected to a real GPU provider.
// ============================================================

void collect_gpu(XeonMetrics* metrics) {
    (void)metrics;
}

// ============================================================
// TEMPERATURES
// Not yet connected to a hardware sensor provider.
// ============================================================

void collect_temperatures(XeonMetrics* metrics) {
    (void)metrics;
}

} // namespace

// ============================================================
// PUBLIC API
// ============================================================

extern "C" XEON_API int xeon_get_metrics(
    XeonMetrics* metrics
) {
    if (metrics == nullptr) {
        return 1;
    }

    std::memset(metrics, 0, sizeof(XeonMetrics));

    collect_cpu(metrics);
    collect_ram(metrics);

    collect_disk_capacity(metrics);
    collect_disk_io(metrics);

    collect_network(metrics);

    collect_gpu(metrics);
    collect_temperatures(metrics);

    return 0;
}
