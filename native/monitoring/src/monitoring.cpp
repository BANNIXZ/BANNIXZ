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
NET_IFINDEX g_lastNetworkIndex = 0;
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

    // Enumerate adapters with GetAdaptersAddresses, then query each adapter's
    // 64-bit counters with GetIfEntry2. This avoids MIB_IF_TABLE2 and works
    // with Windows SDKs that expose MIB_IF_ROW2 but not the table typedef.
    ULONG bufferSize = 16 * 1024;
    std::vector<unsigned char> adapterBuffer(bufferSize);

    ULONG result = GetAdaptersAddresses(
        AF_UNSPEC,
        GAA_FLAG_SKIP_ANYCAST | GAA_FLAG_SKIP_MULTICAST | GAA_FLAG_SKIP_DNS_SERVER,
        nullptr,
        reinterpret_cast<PIP_ADAPTER_ADDRESSES>(adapterBuffer.data()),
        &bufferSize);

    if (result == ERROR_BUFFER_OVERFLOW) {
        adapterBuffer.resize(bufferSize);
        result = GetAdaptersAddresses(
            AF_UNSPEC,
            GAA_FLAG_SKIP_ANYCAST | GAA_FLAG_SKIP_MULTICAST | GAA_FLAG_SKIP_DNS_SERVER,
            nullptr,
            reinterpret_cast<PIP_ADAPTER_ADDRESSES>(adapterBuffer.data()),
            &bufferSize);
    }

    if (result != NO_ERROR) {
        keep_recent_network_sample(metrics, now);
        return;
    }

    MIB_IF_ROW2 selected{};
    std::wstring selectedName;
    bool hasSelected = false;
    bool hasPrevious = false;
    std::uint64_t highestTraffic = 0;
    std::uint64_t highestPhysicalTraffic = 0;

    auto* adapter = reinterpret_cast<PIP_ADAPTER_ADDRESSES>(adapterBuffer.data());
    for (; adapter != nullptr; adapter = adapter->Next) {
        if (adapter->OperStatus != IfOperStatusUp ||
            adapter->IfType == IF_TYPE_SOFTWARE_LOOPBACK ||
            adapter->IfType == IF_TYPE_TUNNEL) {
            continue;
        }

        const NET_IFINDEX index =
            adapter->IfIndex != 0 ? adapter->IfIndex : adapter->Ipv6IfIndex;
        if (index == 0)
            continue;

        MIB_IF_ROW2 row{};
        row.InterfaceIndex = index;
        if (GetIfEntry2(&row) != NO_ERROR ||
            row.OperStatus != IfOperStatusUp ||
            row.Type == IF_TYPE_SOFTWARE_LOOPBACK ||
            row.Type == IF_TYPE_TUNNEL) {
            continue;
        }

        const std::uint64_t traffic = row.InOctets + row.OutOctets;
        const bool hardware =
            row.InterfaceAndOperStatusFlags.HardwareInterface != FALSE;

        const wchar_t* name = adapter->FriendlyName;
        if (!name || name[0] == L'\0')
            name = row.Alias[0] != L'\0' ? row.Alias : row.Description;

        // Prefer the previously selected adapter while it remains available.
        if (g_networkInitialized && index == g_lastNetworkIndex) {
            selected = row;
            selectedName = name ? name : L"";
            hasSelected = true;
            hasPrevious = true;
            break;
        }

        if (!hasSelected ||
            (hardware && highestPhysicalTraffic == 0) ||
            (hardware && traffic > highestPhysicalTraffic) ||
            (!hardware && highestPhysicalTraffic == 0 && traffic > highestTraffic)) {
            selected = row;
            selectedName = name ? name : L"";
            hasSelected = true;
            highestTraffic = traffic;
            if (hardware)
                highestPhysicalTraffic = traffic == 0 ? 1 : traffic;
        }
    }

    (void)hasPrevious;

    if (!hasSelected) {
        keep_recent_network_sample(metrics, now);
        return;
    }

    const std::uint64_t currentIn = selected.InOctets;
    const std::uint64_t currentOut = selected.OutOctets;
    const NET_IFINDEX currentIndex = selected.InterfaceIndex;

    if (!selectedName.empty()) {
        wcsncpy_s(g_lastNetworkAdapterName,
                  _countof(g_lastNetworkAdapterName),
                  selectedName.c_str(), _TRUNCATE);
        wcsncpy_s(metrics->network_adapter_name,
                  _countof(metrics->network_adapter_name),
                  selectedName.c_str(), _TRUNCATE);
    }

    if (!g_networkInitialized || currentIndex != g_lastNetworkIndex ||
        currentIn < g_lastNetworkIn || currentOut < g_lastNetworkOut) {
        g_totalNetworkIn = currentIn;
        g_totalNetworkOut = currentOut;
    } else if (g_lastNetworkTime != 0 && now > g_lastNetworkTime) {
        const double seconds =
            static_cast<double>(now - g_lastNetworkTime) / 1000.0;
        if (seconds > 0.0) {
            const std::uint64_t deltaIn = currentIn - g_lastNetworkIn;
            const std::uint64_t deltaOut = currentOut - g_lastNetworkOut;

            g_totalNetworkIn += deltaIn;
            g_totalNetworkOut += deltaOut;
            metrics->network_download_bytes_per_sec =
                static_cast<double>(deltaIn) / seconds;
            metrics->network_upload_bytes_per_sec =
                static_cast<double>(deltaOut) / seconds;
            metrics->network_speed_valid = 1;
        }
    } else {
        g_totalNetworkIn = currentIn;
        g_totalNetworkOut = currentOut;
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

void collect_gpu(XeonMetrics* metrics) {
    (void)metrics;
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

extern "C" XEON_API int xeon_get_metrics_v2(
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
