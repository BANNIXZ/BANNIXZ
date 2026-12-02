
#define NOMINMAX
#ifndef _WIN32_WINNT
#define _WIN32_WINNT 0x0601
#endif
#ifndef NTDDI_VERSION
#define NTDDI_VERSION 0x06010000
#endif

#include "monitoring.h"

#include <Windows.h>
#include <Pdh.h>
#include <PdhMsg.h>
#include <iphlpapi.h>

#include <algorithm>
#include <cstdint>
#include <cstring>
#include <mutex>
#include <string>
#include <vector>

#pragma comment(lib, "Pdh.lib")
#pragma comment(lib, "Iphlpapi.lib")

namespace {

// ============================================================
// СИНХРОНИЗАЦИЯ И СОСТОЯНИЕ ДАТЧИКОВ
// ============================================================

std::mutex g_mutex;

// CPU
ULONGLONG g_lastIdle = 0;
ULONGLONG g_lastKernel = 0;
ULONGLONG g_lastUser = 0;

// DISK I/O
PDH_HQUERY g_diskQuery = nullptr;
PDH_HCOUNTER g_diskReadCounter = nullptr;
PDH_HCOUNTER g_diskWriteCounter = nullptr;
bool g_diskInitialized = false;

// NETWORK
std::uint64_t g_lastNetworkIn = 0;
std::uint64_t g_lastNetworkOut = 0;
DWORD g_lastNetworkIndex = 0;

ULONGLONG g_lastNetworkTime = 0;

std::uint64_t g_totalNetworkIn = 0;
std::uint64_t g_totalNetworkOut = 0;

bool g_networkInitialized = false;


// ============================================================
// CPU
// ============================================================

void collect_cpu(XeonMetrics* metrics) {
    FILETIME idleTime{};
    FILETIME kernelTime{};
    FILETIME userTime{};

    if (!GetSystemTimes(&idleTime, &kernelTime, &userTime))
        return;

    ULARGE_INTEGER idle{};
    ULARGE_INTEGER kernel{};
    ULARGE_INTEGER user{};

    idle.LowPart = idleTime.dwLowDateTime;
    idle.HighPart = idleTime.dwHighDateTime;

    kernel.LowPart = kernelTime.dwLowDateTime;
    kernel.HighPart = kernelTime.dwHighDateTime;

    user.LowPart = userTime.dwLowDateTime;
    user.HighPart = userTime.dwHighDateTime;

    if (g_lastKernel != 0) {
        const ULONGLONG idleDiff =
            idle.QuadPart - g_lastIdle;

        const ULONGLONG kernelDiff =
            kernel.QuadPart - g_lastKernel;

        const ULONGLONG userDiff =
            user.QuadPart - g_lastUser;

        const ULONGLONG total =
            kernelDiff + userDiff;

        if (total > 0 && idleDiff <= total) {
            metrics->cpu_usage_percent =
                100.0 *
                static_cast<double>(total - idleDiff) /
                static_cast<double>(total);

            metrics->cpu_valid = 1;
        }
    }

    g_lastIdle = idle.QuadPart;
    g_lastKernel = kernel.QuadPart;
    g_lastUser = user.QuadPart;
}


// ============================================================
// RAM
// ============================================================

void collect_ram(XeonMetrics* metrics) {
    MEMORYSTATUSEX memoryInfo{};
    memoryInfo.dwLength = sizeof(MEMORYSTATUSEX);

    if (!GlobalMemoryStatusEx(&memoryInfo))
        return;

    metrics->ram_total_bytes =
        memoryInfo.ullTotalPhys;

    metrics->ram_used_bytes =
        memoryInfo.ullTotalPhys -
        memoryInfo.ullAvailPhys;

    metrics->ram_valid =
        memoryInfo.ullTotalPhys > 0 ? 1u : 0u;
}


// ============================================================
// DISK CAPACITY
// ============================================================

void collect_disk_capacity(XeonMetrics* metrics) {
    wchar_t systemDrive[16]{};

    const DWORD driveLength = GetEnvironmentVariableW(
        L"SystemDrive",
        systemDrive,
        ARRAYSIZE(systemDrive)
    );

    std::wstring rootPath = L"C:\\";

    if (driveLength > 0 &&
        driveLength < ARRAYSIZE(systemDrive)) {

        rootPath.assign(systemDrive);

        if (!rootPath.empty() &&
            rootPath.back() != L'\\') {
            rootPath.push_back(L'\\');
        }
    }

    ULARGE_INTEGER availableBytes{};
    ULARGE_INTEGER totalBytes{};
    ULARGE_INTEGER freeBytes{};

    if (!GetDiskFreeSpaceExW(
        rootPath.c_str(),
        &availableBytes,
        &totalBytes,
        &freeBytes
    )) {
        return;
    }

    metrics->disk_total_bytes =
        totalBytes.QuadPart;

    metrics->disk_free_bytes =
        freeBytes.QuadPart;

    metrics->disk_valid =
        totalBytes.QuadPart > 0 ? 1u : 0u;
}


// ============================================================
// DISK READ / WRITE SPEED
// ============================================================

void collect_disk_io(XeonMetrics* metrics) {

    // Инициализируем PDH только один раз.
    if (!g_diskInitialized) {

        if (PdhOpenQueryW(
            nullptr,
            0,
            &g_diskQuery
        ) != ERROR_SUCCESS) {
            return;
        }

        const PDH_STATUS readStatus =
            PdhAddEnglishCounterW(
                g_diskQuery,
                L"\\PhysicalDisk(_Total)\\Disk Read Bytes/sec",
                0,
                &g_diskReadCounter
            );

        const PDH_STATUS writeStatus =
            PdhAddEnglishCounterW(
                g_diskQuery,
                L"\\PhysicalDisk(_Total)\\Disk Write Bytes/sec",
                0,
                &g_diskWriteCounter
            );

        if (readStatus != ERROR_SUCCESS ||
            writeStatus != ERROR_SUCCESS) {

            PdhCloseQuery(g_diskQuery);

            g_diskQuery = nullptr;
            g_diskReadCounter = nullptr;
            g_diskWriteCounter = nullptr;

            return;
        }

        // Первый сбор нужен для инициализации счётчиков.
        PdhCollectQueryData(g_diskQuery);

        g_diskInitialized = true;
        return;
    }

    if (PdhCollectQueryData(g_diskQuery) != ERROR_SUCCESS)
        return;

    PDH_FMT_COUNTERVALUE readValue{};
    PDH_FMT_COUNTERVALUE writeValue{};

    const PDH_STATUS readStatus =
        PdhGetFormattedCounterValue(
            g_diskReadCounter,
            PDH_FMT_DOUBLE,
            nullptr,
            &readValue
        );

    const PDH_STATUS writeStatus =
        PdhGetFormattedCounterValue(
            g_diskWriteCounter,
            PDH_FMT_DOUBLE,
            nullptr,
            &writeValue
        );

    if (readStatus != ERROR_SUCCESS ||
        writeStatus != ERROR_SUCCESS) {
        return;
    }

    const bool readValid =
        readValue.CStatus == PDH_CSTATUS_VALID_DATA ||
        readValue.CStatus == PDH_CSTATUS_NEW_DATA;

    const bool writeValid =
        writeValue.CStatus == PDH_CSTATUS_VALID_DATA ||
        writeValue.CStatus == PDH_CSTATUS_NEW_DATA;

    if (!readValid || !writeValid)
        return;

    metrics->disk_read_bytes_per_sec =
        std::max(0.0, readValue.doubleValue);

    metrics->disk_write_bytes_per_sec =
        std::max(0.0, writeValue.doubleValue);

    metrics->disk_io_valid = 1;
}


// ============================================================
// NETWORK
// Используется совместимый GetIfTable вместо GetIfTable2.
// ============================================================

void collect_network(XeonMetrics* metrics) {
    // Используем классический GetIfTable из iphlpapi.h.
    // Он поддерживается старыми и новыми версиями Windows SDK.
    ULONG tableSize = 0;
    const DWORD sizeResult = GetIfTable(nullptr, &tableSize, FALSE);
    if (sizeResult != ERROR_INSUFFICIENT_BUFFER || tableSize == 0)
        return;

    std::vector<unsigned char> buffer(tableSize);
    auto* table = reinterpret_cast<MIB_IFTABLE*>(buffer.data());

    if (GetIfTable(table, &tableSize, FALSE) != NO_ERROR)
        return;

    const MIB_IFROW* selected = nullptr;
    std::uint64_t highestTraffic = 0;

    // Выбираем активный физический Ethernet-интерфейс.
    // VPN, Wi-Fi tunnel и виртуальные интерфейсы не суммируются.
    for (DWORD i = 0; i < table->dwNumEntries; ++i) {
        const MIB_IFROW& row = table->table[i];

        // RJ-45 Ethernet. Некоторые драйверы/Windows возвращают
        // неполный dwOperStatus даже при реально работающем соединении,
        // поэтому не фильтруем интерфейс по этому полю.
        if (row.dwType != MIB_IF_TYPE_ETHERNET)
            continue;
        if (row.dwAdminStatus != MIB_IF_ADMIN_STATUS_UP)
            continue;

        const std::uint64_t traffic =
            static_cast<std::uint64_t>(row.dwInOctets) +
            static_cast<std::uint64_t>(row.dwOutOctets);

        if (!selected || traffic > highestTraffic) {
            selected = &row;
            highestTraffic = traffic;
        }
    }

    if (!selected)
        return;

    const ULONGLONG now = GetTickCount64();
    const std::uint32_t currentIn = selected->dwInOctets;
    const std::uint32_t currentOut = selected->dwOutOctets;
    const DWORD currentIndex = selected->dwIndex;

    if (selected->dwDescrLen > 0) {
        const int chars = MultiByteToWideChar(
            CP_ACP, 0, reinterpret_cast<const char*>(selected->bDescr),
            static_cast<int>(selected->dwDescrLen), nullptr, 0
        );
        if (chars > 0) {
            std::vector<wchar_t> description(static_cast<std::size_t>(chars) + 1, L'\0');
            MultiByteToWideChar(
                CP_ACP, 0, reinterpret_cast<const char*>(selected->bDescr),
                static_cast<int>(selected->dwDescrLen), description.data(), chars
            );
            wcsncpy_s(
                metrics->network_adapter_name,
                _countof(metrics->network_adapter_name),
                description.data(),
                _TRUNCATE
            );
        }
    }

    if (!g_networkInitialized || currentIndex != g_lastNetworkIndex) {
        g_totalNetworkIn = currentIn;
        g_totalNetworkOut = currentOut;
        g_networkInitialized = true;
        metrics->network_speed_valid = 0;
    } else {
        // Беззнаковое вычитание корректно обрабатывает переполнение
        // 32-битных счётчиков интерфейса.
        const std::uint32_t deltaIn32 = currentIn - static_cast<std::uint32_t>(g_lastNetworkIn);
        const std::uint32_t deltaOut32 = currentOut - static_cast<std::uint32_t>(g_lastNetworkOut);
        const std::uint64_t deltaIn = deltaIn32;
        const std::uint64_t deltaOut = deltaOut32;

        g_totalNetworkIn += deltaIn;
        g_totalNetworkOut += deltaOut;

        if (g_lastNetworkTime != 0 && now > g_lastNetworkTime) {
            const double seconds =
                static_cast<double>(now - g_lastNetworkTime) / 1000.0;
            if (seconds > 0.0) {
                metrics->network_download_bytes_per_sec =
                    static_cast<double>(deltaIn) / seconds;
                metrics->network_upload_bytes_per_sec =
                    static_cast<double>(deltaOut) / seconds;
                metrics->network_speed_valid = 1;
            }
        }
    }

    metrics->network_received_total_bytes = g_totalNetworkIn;
    metrics->network_sent_total_bytes = g_totalNetworkOut;
    metrics->network_valid = 1;

    g_lastNetworkIn = currentIn;
    g_lastNetworkOut = currentOut;
    g_lastNetworkIndex = currentIndex;
    g_lastNetworkTime = now;
}

// ============================================================
// GPU
// Пока источник GPU-счётчиков не подключён.
// ============================================================

void collect_gpu(XeonMetrics* metrics) {
    (void)metrics;
}


// ============================================================
// TEMPERATURES
// Пока источник температурных датчиков не подключён.
// ============================================================

void collect_temperatures(XeonMetrics* metrics) {
    (void)metrics;
}

} // namespace


// ============================================================
// EXPORTED C ABI FUNCTION
// ============================================================

extern "C" XEON_API int xeon_get_metrics(
    XeonMetrics* metrics
) {

    if (metrics == nullptr)
        return 1;

    std::lock_guard<std::mutex> lock(g_mutex);

    std::memset(
        metrics,
        0,
        sizeof(XeonMetrics)
    );

    collect_cpu(metrics);
    collect_ram(metrics);

    collect_disk_capacity(metrics);
    collect_disk_io(metrics);

    collect_network(metrics);

    collect_gpu(metrics);
    collect_temperatures(metrics);

    return 0;
}
