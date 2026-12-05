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
#include <cwchar>
#include <mutex>
#include <string>
#include <vector>
#include <limits>

#pragma comment(lib, "Pdh.lib")
#pragma comment(lib, "Iphlpapi.lib")

namespace {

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

// GPU shared memory (Windows GPU Adapter Memory performance counter)
PDH_HQUERY g_gpuMemoryQuery = nullptr;
std::vector<PDH_HCOUNTER> g_gpuSharedMemoryCounters;
bool g_gpuMemoryInitialized = false;

// NETWORK
std::uint64_t g_lastNetworkIn = 0;
std::uint64_t g_lastNetworkOut = 0;
DWORD g_lastNetworkIndex = 0;
ULONGLONG g_lastNetworkTime = 0;
ULONGLONG g_lastNetworkSuccessTime = 0;
std::uint64_t g_totalNetworkIn = 0;
std::uint64_t g_totalNetworkOut = 0;
wchar_t g_lastNetworkAdapterName[128]{};
bool g_networkInitialized = false;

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
        const ULONGLONG idleDiff = idle.QuadPart - g_lastIdle;
        const ULONGLONG kernelDiff = kernel.QuadPart - g_lastKernel;
        const ULONGLONG userDiff = user.QuadPart - g_lastUser;
        const ULONGLONG total = kernelDiff + userDiff;

        if (total > 0 && idleDiff <= total) {
            metrics->cpu_usage_percent =
                100.0 * static_cast<double>(total - idleDiff) /
                static_cast<double>(total);
            metrics->cpu_valid = 1;
        }
    }

    g_lastIdle = idle.QuadPart;
    g_lastKernel = kernel.QuadPart;
    g_lastUser = user.QuadPart;
}

void collect_ram(XeonMetrics* metrics) {
    MEMORYSTATUSEX memoryInfo{};
    memoryInfo.dwLength = sizeof(MEMORYSTATUSEX);

    if (!GlobalMemoryStatusEx(&memoryInfo))
        return;

    metrics->ram_total_bytes = memoryInfo.ullTotalPhys;
    metrics->ram_used_bytes = memoryInfo.ullTotalPhys - memoryInfo.ullAvailPhys;
    metrics->ram_valid = memoryInfo.ullTotalPhys > 0 ? 1u : 0u;
}

void collect_disk_capacity(XeonMetrics* metrics) {
    wchar_t systemDrive[16]{};
    const DWORD driveLength = GetEnvironmentVariableW(
        L"SystemDrive", systemDrive, ARRAYSIZE(systemDrive));

    std::wstring rootPath = L"C:\\";
    if (driveLength > 0 && driveLength < ARRAYSIZE(systemDrive)) {
        rootPath.assign(systemDrive);
        if (!rootPath.empty() && rootPath.back() != L'\\')
            rootPath.push_back(L'\\');
    }

    ULARGE_INTEGER availableBytes{};
    ULARGE_INTEGER totalBytes{};
    ULARGE_INTEGER freeBytes{};

    if (!GetDiskFreeSpaceExW(rootPath.c_str(), &availableBytes, &totalBytes, &freeBytes))
        return;

    metrics->disk_total_bytes = totalBytes.QuadPart;
    metrics->disk_free_bytes = freeBytes.QuadPart;
    metrics->disk_valid = totalBytes.QuadPart > 0 ? 1u : 0u;
}

void collect_disk_io(XeonMetrics* metrics) {
    if (!g_diskInitialized) {
        if (PdhOpenQueryW(nullptr, 0, &g_diskQuery) != ERROR_SUCCESS)
            return;

        const PDH_STATUS readStatus = PdhAddEnglishCounterW(
            g_diskQuery, L"\\PhysicalDisk(_Total)\\Disk Read Bytes/sec",
            0, &g_diskReadCounter);
        const PDH_STATUS writeStatus = PdhAddEnglishCounterW(
            g_diskQuery, L"\\PhysicalDisk(_Total)\\Disk Write Bytes/sec",
            0, &g_diskWriteCounter);

        if (readStatus != ERROR_SUCCESS || writeStatus != ERROR_SUCCESS) {
            PdhCloseQuery(g_diskQuery);
            g_diskQuery = nullptr;
            g_diskReadCounter = nullptr;
            g_diskWriteCounter = nullptr;
            return;
        }

        PdhCollectQueryData(g_diskQuery);
        g_diskInitialized = true;
        return;
    }

    if (PdhCollectQueryData(g_diskQuery) != ERROR_SUCCESS)
        return;

    PDH_FMT_COUNTERVALUE readValue{};
    PDH_FMT_COUNTERVALUE writeValue{};

    const PDH_STATUS readStatus = PdhGetFormattedCounterValue(
        g_diskReadCounter, PDH_FMT_DOUBLE, nullptr, &readValue);
    const PDH_STATUS writeStatus = PdhGetFormattedCounterValue(
        g_diskWriteCounter, PDH_FMT_DOUBLE, nullptr, &writeValue);

    if (readStatus != ERROR_SUCCESS || writeStatus != ERROR_SUCCESS)
        return;

    const bool readValid =
        readValue.CStatus == PDH_CSTATUS_VALID_DATA ||
        readValue.CStatus == PDH_CSTATUS_NEW_DATA;
    const bool writeValid =
        writeValue.CStatus == PDH_CSTATUS_VALID_DATA ||
        writeValue.CStatus == PDH_CSTATUS_NEW_DATA;

    if (!readValid || !writeValid)
        return;

    metrics->disk_read_bytes_per_sec = std::max(0.0, readValue.doubleValue);
    metrics->disk_write_bytes_per_sec = std::max(0.0, writeValue.doubleValue);
    metrics->disk_io_valid = 1;
}

void keep_recent_network_sample(XeonMetrics* metrics, ULONGLONG now) {
    // A short Windows interface-table hiccup must not look like an internet outage.
    // Keep the last known adapter for at most three seconds, but never reuse old speed.
    if (g_lastNetworkSuccessTime != 0 &&
        now >= g_lastNetworkSuccessTime &&
        now - g_lastNetworkSuccessTime <= 3000 &&
        g_lastNetworkAdapterName[0] != L'\0') {
        metrics->network_valid = 1;
        metrics->network_received_total_bytes = g_totalNetworkIn;
        metrics->network_sent_total_bytes = g_totalNetworkOut;
        wcsncpy_s(metrics->network_adapter_name,
                  _countof(metrics->network_adapter_name),
                  g_lastNetworkAdapterName, _TRUNCATE);
    }
}

void collect_network(XeonMetrics* metrics) {
    const ULONGLONG now = GetTickCount64();

    // Use the long-supported IP Helper API. Its MIB_IFROW types are available
    // in older Windows SDKs and do not require NETIOAPI's newer table types.
    ULONG bufferSize = 0;
    DWORD result = GetIfTable(nullptr, &bufferSize, FALSE);

    if (result != ERROR_INSUFFICIENT_BUFFER || bufferSize == 0) {
        keep_recent_network_sample(metrics, now);
        return;
    }

    std::vector<unsigned char> tableBuffer(bufferSize);
    auto* table = reinterpret_cast<PMIB_IFTABLE>(tableBuffer.data());
    result = GetIfTable(table, &bufferSize, FALSE);

    if (result != NO_ERROR) {
        keep_recent_network_sample(metrics, now);
        return;
    }

    const MIB_IFROW* selected = nullptr;
    const MIB_IFROW* previous = nullptr;
    std::uint64_t highestTraffic = 0;

    for (DWORD i = 0; i < table->dwNumEntries; ++i) {
        const MIB_IFROW& row = table->table[i];

        if (row.dwOperStatus != MIB_IF_OPER_STATUS_OPERATIONAL ||
            row.dwType == MIB_IF_TYPE_LOOPBACK ||
            row.dwType == 131 /* IF_TYPE_TUNNEL */) {
            continue;
        }

        if (g_networkInitialized && row.dwIndex == g_lastNetworkIndex) {
            previous = &row;
            break;
        }

        const std::uint64_t traffic =
            static_cast<std::uint64_t>(row.dwInOctets) +
            static_cast<std::uint64_t>(row.dwOutOctets);

        if (!selected || traffic > highestTraffic) {
            selected = &row;
            highestTraffic = traffic;
        }
    }

    if (previous)
        selected = previous;

    if (!selected) {
        keep_recent_network_sample(metrics, now);
        return;
    }

    const std::uint64_t currentIn =
        static_cast<std::uint32_t>(selected->dwInOctets);
    const std::uint64_t currentOut =
        static_cast<std::uint32_t>(selected->dwOutOctets);
    const DWORD currentIndex = selected->dwIndex;

    if (selected->wszName[0] != L'\0') {
        wcsncpy_s(g_lastNetworkAdapterName,
                  _countof(g_lastNetworkAdapterName),
                  selected->wszName, _TRUNCATE);
        wcsncpy_s(metrics->network_adapter_name,
                  _countof(metrics->network_adapter_name),
                  selected->wszName, _TRUNCATE);
    }

    if (!g_networkInitialized || currentIndex != g_lastNetworkIndex) {
        g_totalNetworkIn = currentIn;
        g_totalNetworkOut = currentOut;
    } else if (g_lastNetworkTime != 0 && now > g_lastNetworkTime) {
        const double seconds =
            static_cast<double>(now - g_lastNetworkTime) / 1000.0;
        if (seconds > 0.0) {
            // Unsigned 32-bit subtraction intentionally handles counter wrap.
            const std::uint32_t deltaIn =
                static_cast<std::uint32_t>(currentIn) -
                static_cast<std::uint32_t>(g_lastNetworkIn);
            const std::uint32_t deltaOut =
                static_cast<std::uint32_t>(currentOut) -
                static_cast<std::uint32_t>(g_lastNetworkOut);

            g_totalNetworkIn += deltaIn;
            g_totalNetworkOut += deltaOut;
            metrics->network_download_bytes_per_sec =
                static_cast<double>(deltaIn) / seconds;
            metrics->network_upload_bytes_per_sec =
                static_cast<double>(deltaOut) / seconds;
            metrics->network_speed_valid = 1;
        }
    }

    metrics->network_received_total_bytes = g_totalNetworkIn;
    metrics->network_sent_total_bytes = g_totalNetworkOut;
    metrics->network_valid = 1;

    g_lastNetworkIn = currentIn;
    g_lastNetworkOut = currentOut;
    g_lastNetworkIndex = currentIndex;
    g_lastNetworkTime = now;
    g_lastNetworkSuccessTime = now;
    g_networkInitialized = true;
}

bool initialize_gpu_shared_memory_counters() {
    if (g_gpuMemoryInitialized)
        return !g_gpuSharedMemoryCounters.empty();

    g_gpuMemoryInitialized = true;

    if (PdhOpenQueryW(nullptr, 0, &g_gpuMemoryQuery) != ERROR_SUCCESS)
        return false;

    // First ask PDH to translate the language-neutral English counter path.
    // Then expand the wildcard and add one localized counter for each adapter.
    PDH_HCOUNTER englishCounter = nullptr;
    if (PdhAddEnglishCounterW(
            g_gpuMemoryQuery,
            L"\\GPU Adapter Memory(*)\\Shared Usage",
            0,
            &englishCounter) != ERROR_SUCCESS) {
        PdhCloseQuery(g_gpuMemoryQuery);
        g_gpuMemoryQuery = nullptr;
        return false;
    }

    DWORD counterInfoSize = 0;
    PDH_STATUS status = PdhGetCounterInfoW(
        englishCounter, FALSE, &counterInfoSize, nullptr);
    if (status != PDH_MORE_DATA || counterInfoSize == 0) {
        PdhRemoveCounter(englishCounter);
        PdhCloseQuery(g_gpuMemoryQuery);
        g_gpuMemoryQuery = nullptr;
        return false;
    }

    std::vector<unsigned char> counterInfoBuffer(counterInfoSize);
    auto* counterInfo =
        reinterpret_cast<PPDH_COUNTER_INFO_W>(counterInfoBuffer.data());
    status = PdhGetCounterInfoW(
        englishCounter, FALSE, &counterInfoSize, counterInfo);
    if (status != ERROR_SUCCESS || counterInfo->szFullPath == nullptr) {
        PdhRemoveCounter(englishCounter);
        PdhCloseQuery(g_gpuMemoryQuery);
        g_gpuMemoryQuery = nullptr;
        return false;
    }

    const std::wstring localizedPattern(counterInfo->szFullPath);
    PdhRemoveCounter(englishCounter);

    DWORD pathListCharacters = 0;
    status = PdhExpandWildCardPathW(
        nullptr, localizedPattern.c_str(), nullptr, &pathListCharacters, 0);
    if (status != PDH_MORE_DATA || pathListCharacters == 0) {
        PdhCloseQuery(g_gpuMemoryQuery);
        g_gpuMemoryQuery = nullptr;
        return false;
    }

    std::vector<wchar_t> expandedPaths(pathListCharacters);
    status = PdhExpandWildCardPathW(
        nullptr,
        localizedPattern.c_str(),
        expandedPaths.data(),
        &pathListCharacters,
        0);
    if (status != ERROR_SUCCESS) {
        PdhCloseQuery(g_gpuMemoryQuery);
        g_gpuMemoryQuery = nullptr;
        return false;
    }

    for (const wchar_t* path = expandedPaths.data(); *path != L'\0';) {
        PDH_HCOUNTER counter = nullptr;
        if (PdhAddCounterW(g_gpuMemoryQuery, path, 0, &counter) == ERROR_SUCCESS)
            g_gpuSharedMemoryCounters.push_back(counter);

        path += std::wcslen(path) + 1;
    }

    if (g_gpuSharedMemoryCounters.empty()) {
        PdhCloseQuery(g_gpuMemoryQuery);
        g_gpuMemoryQuery = nullptr;
        return false;
    }

    // Prime the query. A later collection reads the current raw byte values.
    PdhCollectQueryData(g_gpuMemoryQuery);
    return true;
}

void collect_gpu(XeonMetrics* metrics) {
    if (metrics == nullptr)
        return;

    // UINT64_MAX marks "counter unavailable"; zero is a valid measured value.
    metrics->gpu_shared_memory_used_bytes =
        std::numeric_limits<std::uint64_t>::max();

    if (!initialize_gpu_shared_memory_counters() || g_gpuMemoryQuery == nullptr)
        return;

    if (PdhCollectQueryData(g_gpuMemoryQuery) != ERROR_SUCCESS)
        return;

    std::uint64_t maximumUsage = 0;
    bool foundValidCounter = false;

    for (PDH_HCOUNTER counter : g_gpuSharedMemoryCounters) {
        PDH_FMT_COUNTERVALUE value{};
        const PDH_STATUS status = PdhGetFormattedCounterValue(
            counter, PDH_FMT_LARGE, nullptr, &value);

        if (status != ERROR_SUCCESS ||
            (value.CStatus != PDH_CSTATUS_VALID_DATA &&
             value.CStatus != PDH_CSTATUS_NEW_DATA) ||
            value.largeValue < 0) {
            continue;
        }

        maximumUsage = std::max(
            maximumUsage,
            static_cast<std::uint64_t>(value.largeValue));
        foundValidCounter = true;
    }

    if (foundValidCounter)
        metrics->gpu_shared_memory_used_bytes = maximumUsage;
}

void collect_temperatures(XeonMetrics* metrics) {
    (void)metrics;
}

} // namespace

extern "C" XEON_API int xeon_get_metrics(XeonMetrics* metrics) {
    if (metrics == nullptr)
        return 1;

    std::lock_guard<std::mutex> lock(g_mutex);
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

extern "C" XEON_API int xeon_get_metrics_v3(
    XeonMetrics* metrics,
    std::uint32_t metrics_size,
    std::uint32_t abi_version
) {
    if (metrics == nullptr)
        return 1;
    if (abi_version != XEON_MONITORING_ABI_VERSION)
        return 2;
    if (metrics_size != sizeof(XeonMetrics))
        return 3;

    return xeon_get_metrics(metrics);
}
