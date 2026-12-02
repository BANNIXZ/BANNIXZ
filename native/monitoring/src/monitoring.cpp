#include "monitoring.h"
#include <windows.h>
#include <pdh.h>
#include <pdhmsg.h>
#include <psapi.h>
#include <iphlpapi.h>
#include <vector>
#include <mutex>
#include <cstring>

#pragma comment(lib, "pdh.lib")
#pragma comment(lib, "psapi.lib")
#pragma comment(lib, "iphlpapi.lib")

static ULARGE_INTEGER last_idle = {0};
static ULARGE_INTEGER last_kernel = {0};
static ULARGE_INTEGER last_user = {0};

static PDH_HQUERY disk_query = NULL;
static PDH_HCOUNTER disk_read_counter = NULL;
static PDH_HCOUNTER disk_write_counter = NULL;

static std::mutex init_mutex;
static bool pdh_initialized = false;

void collect_cpu(XeonMetrics* metrics) {
    FILETIME idleTime, kernelTime, userTime;
    if (GetSystemTimes(&idleTime, &kernelTime, &userTime)) {
        ULARGE_INTEGER idle, kernel, user;
        idle.LowPart = idleTime.dwLowDateTime;
        idle.HighPart = idleTime.dwHighDateTime;
        kernel.LowPart = kernelTime.dwLowDateTime;
        kernel.HighPart = kernelTime.dwHighDateTime;
        user.LowPart = userTime.dwLowDateTime;
        user.HighPart = userTime.dwHighDateTime;

        if (last_kernel.QuadPart != 0) {
            ULONGLONG idleDiff = idle.QuadPart - last_idle.QuadPart;
            ULONGLONG kernelDiff = kernel.QuadPart - last_kernel.QuadPart;
            ULONGLONG userDiff = user.QuadPart - last_user.QuadPart;

            ULONGLONG total = kernelDiff + userDiff;
            if (total > 0) {
                metrics->cpu_usage = (float)((total - idleDiff) * 100.0 / total);
                metrics->cpu_valid = 1;
            }
        }
        last_idle = idle;
        last_kernel = kernel;
        last_user = user;
    }
}

void collect_ram(XeonMetrics* metrics) {
    MEMORYSTATUSEX memInfo;
    memInfo.dwLength = sizeof(MEMORYSTATUSEX);
    if (GlobalMemoryStatusEx(&memInfo)) {
        metrics->ram_usage_percent = (float)memInfo.dwMemoryLoad;
        metrics->ram_total_bytes = memInfo.ullTotalPhys;
        metrics->ram_used_bytes = memInfo.ullTotalPhys - memInfo.ullAvailPhys;
        metrics->ram_valid = 1;
    }
}

void collect_disk_capacity(XeonMetrics* metrics) {
    ULARGE_INTEGER freeBytesAvailable, totalBytes, totalFreeBytes;
    if (GetDiskFreeSpaceExW(L"C:\\", &freeBytesAvailable, &totalBytes, &totalFreeBytes)) {
        metrics->disk_total_bytes = totalBytes.QuadPart;
        metrics->disk_used_bytes = totalBytes.QuadPart - totalFreeBytes.QuadPart;
        metrics->disk_valid = 1;
    }
}

void collect_disk_io(XeonMetrics* metrics) {
    std::lock_guard<std::mutex> lock(init_mutex);
    if (!pdh_initialized) {
        if (PdhOpenQuery(NULL, 0, &disk_query) == ERROR_SUCCESS) {
            PdhAddEnglishCounterW(disk_query, L"\\PhysicalDisk(_Total)\\Disk Read Bytes/sec", 0, &disk_read_counter);
            PdhAddEnglishCounterW(disk_query, L"\\PhysicalDisk(_Total)\\Disk Write Bytes/sec", 0, &disk_write_counter);
            PdhCollectQueryData(disk_query);
            pdh_initialized = true;
        }
    }

    if (pdh_initialized) {
        PdhCollectQueryData(disk_query);
        PDH_FMT_COUNTERVALUE readVal, writeVal;
        if (PdhGetFormattedCounterValue(disk_read_counter, PDH_FMT_DOUBLE, NULL, &readVal) == ERROR_SUCCESS) {
            metrics->disk_read_bytes_sec = (unsigned long long)readVal.doubleValue;
        }
        if (PdhGetFormattedCounterValue(disk_write_counter, PDH_FMT_DOUBLE, NULL, &writeVal) == ERROR_SUCCESS) {
            metrics->disk_write_bytes_sec = (unsigned long long)writeVal.doubleValue;
        }
    }
}

void collect_network(XeonMetrics* metrics) {
    // Заглушка для сети, чтобы не вешало интерфейс
    metrics->net_rx_bytes_sec = 0;
    metrics->net_tx_bytes_sec = 0;
    metrics->net_valid = 0;
}

extern "C" __declspec(dllexport) int xeon_get_metrics(XeonMetrics* metrics) {
    if (!metrics) return -1;
    
    // ВАЖНО: копируем последние валидные значения для I/O, чтобы не сбрасывать их в 0
    unsigned long long prev_read = metrics->disk_read_bytes_sec;
    unsigned long long prev_write = metrics->disk_write_bytes_sec;
    unsigned long long prev_rx = metrics->net_rx_bytes_sec;
    unsigned long long prev_tx = metrics->net_tx_bytes_sec;

    memset(metrics, 0, sizeof(XeonMetrics));
    metrics->struct_size = sizeof(XeonMetrics);

    collect_cpu(metrics);
    collect_ram(metrics);
    collect_disk_capacity(metrics);

    // Временно отключено, так как PDH-счётчики могут вешать поток
    // collect_disk_io(metrics);
    // collect_network(metrics);
    
    metrics->disk_read_bytes_sec = prev_read;
    metrics->disk_write_bytes_sec = prev_write;
    metrics->net_rx_bytes_sec = prev_rx;
    metrics->net_tx_bytes_sec = prev_tx;

    // Заглушки для GPU и температур
    metrics->gpu_usage = 0;
    metrics->gpu_valid = 0;
    metrics->temps_valid = 0;

    return 0;
}