// XEON HUB - Intel Xeon E5 v4 DIMM temperature register reader
// SPDX-License-Identifier: LGPL-2.1-or-later
//
// Read-only access to the documented Broadwell-EP iMC temperature registers.
// This module deliberately exposes no PCI write, SMBus transaction, MSR,
// port-I/O, or MMIO operation.
//
// Intel Xeon E5 v4 Datasheet, Vol. 2 (333810-002US):
//   logical CPUBUSNO1, devices 20/21/23, functions 0/1
//   CHN_TEMP_CFG      0x108
//   DIMMTEMPSTAT[0:2] 0x150, 0x154, 0x158
//
// The low byte of each DIMMTEMPSTAT register is DIMM_TEMP in whole Celsius.
// CHN_TEMP_CFG bit 29 selects the source:
//   0 = PCODE_TEMP_OUTPUT
//   1 = TSOD temperature via CLTT logic
//
// Only a fixed allow-list of BDFs and offsets is accepted. This is intended
// for upstream review/signing by PawnIO.Modules; an unsigned AMX is NOT
// loadable by the official PawnIO driver.

#include <pawnio.inc>

#define XEON_VENDOR_INTEL 0x8086
#define XEON_E5V4_UBOX_DEVICE_ID 0x2F1F
#define UBOX_DEVICE 16
#define UBOX_FUNCTION 7
#define REG_CPUBUSNO 0xD0
#define REG_VENDOR_DEVICE 0x00
#define REG_SMBCNTL 0x188

// Intel labels uncore registers as "Bus 1", but the numeric bus is
// CPUBUSNO1, programmed by BIOS and potentially different from 1.
new g_uncore_bus = -1;
new g_ubox_pci_id = 0;

bool:find_uncore_bus()
{
    // Discover the UBOX at its fixed device/function slot on the processor's
    // uncore bus. A one-time read-only scan avoids assuming bus number 1.
    for (new candidate_bus = 0; candidate_bus < 256; candidate_bus++)
    {
        new pci_id = 0;
        new NTSTATUS:status = pci_config_read_dword(
            candidate_bus, UBOX_DEVICE, UBOX_FUNCTION, REG_VENDOR_DEVICE, pci_id);
        if (!NT_SUCCESS(status)
            || (pci_id & 0xFFFF) != XEON_VENDOR_INTEL
            || ((pci_id >> 16) & 0xFFFF) != XEON_E5V4_UBOX_DEVICE_ID)
            continue;

        new bus_config = 0;
        status = pci_config_read_dword(
            candidate_bus, UBOX_DEVICE, UBOX_FUNCTION, REG_CPUBUSNO, bus_config);
        if (!NT_SUCCESS(status) || (bus_config & 0x80000000) == 0)
            continue;

        new programmed_bus = (bus_config >> 8) & 0xFF;
        if (programmed_bus != candidate_bus)
            continue;

        g_uncore_bus = programmed_bus;
        g_ubox_pci_id = pci_id;
        return true;
    }

    return false;
}

#define REG_CHN_TEMP_CFG  0x108
#define REG_DIMMTEMPSTAT0 0x150
#define REG_DIMMTEMPSTAT1 0x154
#define REG_DIMMTEMPSTAT2 0x158

bool:is_supported_device(device)
{
    return device == 20 || device == 21 || device == 23;
}

bool:is_supported_function(function)
{
    return function == 0 || function == 1;
}

/// Read the temperature snapshot for one Broadwell-EP memory channel.
///
/// @param in[0] PCI device number; only 20, 21, or 23 is accepted
/// @param in[1] PCI function number; only 0 or 1 is accepted
/// @param in_size Must be 2
/// @param out[0] PCI vendor/device ID dword
/// @param out[1] CHN_TEMP_CFG at 0x108 (bit 29 identifies TSOD/CLTT source)
/// @param out[2] DIMMTEMPSTAT_0 at 0x150
/// @param out[3] DIMMTEMPSTAT_1 at 0x154
/// @param out[4] DIMMTEMPSTAT_2 at 0x158
/// @param out_size Must be 5
/// @return An NTSTATUS
DEFINE_IOCTL_SIZED(ioctl_read_channel, 2, 5)
{
    new device = in[0];
    new function = in[1];

    if (!is_supported_device(device) || !is_supported_function(function))
        return STATUS_ACCESS_DENIED;

    new pci_id = 0;
    new NTSTATUS:status = pci_config_read_dword(
        g_uncore_bus, device, function, REG_VENDOR_DEVICE, pci_id);
    if (!NT_SUCCESS(status))
        return status;

    if ((pci_id & 0xFFFF) != XEON_VENDOR_INTEL)
        return STATUS_NOT_SUPPORTED;

    new channel_config = 0;
    status = pci_config_read_dword(
        g_uncore_bus, device, function, REG_CHN_TEMP_CFG, channel_config);
    if (!NT_SUCCESS(status))
        return status;

    new temp0 = 0;
    status = pci_config_read_dword(
        g_uncore_bus, device, function, REG_DIMMTEMPSTAT0, temp0);
    if (!NT_SUCCESS(status))
        return status;

    new temp1 = 0;
    status = pci_config_read_dword(
        g_uncore_bus, device, function, REG_DIMMTEMPSTAT1, temp1);
    if (!NT_SUCCESS(status))
        return status;

    new temp2 = 0;
    status = pci_config_read_dword(
        g_uncore_bus, device, function, REG_DIMMTEMPSTAT2, temp2);
    if (!NT_SUCCESS(status))
        return status;

    out[0] = pci_id;
    out[1] = channel_config;
    out[2] = temp0;
    out[3] = temp1;
    out[4] = temp2;
    return STATUS_SUCCESS;
}


/// Read the hardware's TSOD-presence masks for the two memory controllers.
/// This allows the consumer to distinguish an empty slot's reset/default
/// DIMM_TEMP value (0x55 / 85 C) from a slot equipped with a TSOD sensor.
///
/// @param in Unused
/// @param in_size Must be 0
/// @param out[0] Raw SMBCNTL from device 19 function 0; TSOD_PRESENT is bits 6:0
/// @param out[1] Raw SMBCNTL from device 22 function 0; TSOD_PRESENT is bits 6:0
/// @param out_size Must be 2
/// @return An NTSTATUS
DEFINE_IOCTL_SIZED(ioctl_read_tsod_presence, 0, 2)
{
    if (g_uncore_bus < 0)
        return STATUS_NOT_SUPPORTED;

    new controller0 = 0;
    new NTSTATUS:status = pci_config_read_dword(
        g_uncore_bus, 19, 0, REG_SMBCNTL, controller0);
    if (!NT_SUCCESS(status))
        return status;

    new controller1 = 0;
    status = pci_config_read_dword(
        g_uncore_bus, 22, 0, REG_SMBCNTL, controller1);
    if (!NT_SUCCESS(status))
        return status;

    out[0] = controller0;
    out[1] = controller1;
    return STATUS_SUCCESS;
}

/// Identify this restricted read-only module.
///
/// @param in Unused
/// @param in_size Must be 0
/// @param out[0] Module ABI magic ("XEONE5v4")
/// @param out[1] Discovered numeric CPUBUSNO1 value
/// @param out[2] UBOX PCI vendor/device ID
/// @param out_size Must be 3
/// @return An NTSTATUS
DEFINE_IOCTL_SIZED(ioctl_identity, 0, 3)
{
    if (g_uncore_bus < 0)
        return STATUS_NOT_SUPPORTED;

    out[0] = 0x58454F4E45357634; // "XEONE5v4"
    out[1] = g_uncore_bus;
    out[2] = g_ubox_pci_id;
    return STATUS_SUCCESS;
}

NTSTATUS:main()
{
    if (get_arch() != ARCH_X64)
        return STATUS_NOT_SUPPORTED;

    if (!find_uncore_bus())
        return STATUS_NOT_SUPPORTED;

    return STATUS_SUCCESS;
}
