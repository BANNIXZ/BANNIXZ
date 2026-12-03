// XEON HUB - Intel Xeon E5 v4 memory thermal report reader
// Read-only PawnIO module. No PCI configuration writes are performed.
//
// The Intel Xeon E5 v4 datasheet defines PCU device 30, function 0,
// register 0x60 (MEM_TRML_TEMPERATURE_REPORT). Bytes 0..3 report the
// maximum DIMM temperature for memory channels 0..3.
//
// Supported CPU: Intel family 6, model 0x4F (Broadwell-EP).
// Supported PCI target: bus 1, device 30, function 0.
// This module deliberately exposes only this fixed register.

#include <pawnio.inc>

#define INTEL_VENDOR_ID 0x8086
#define BROADWELL_EP_FAMILY 6
#define BROADWELL_EP_MODEL 0x4F
#define PCU_BUS 1
#define PCU_DEVICE 30
#define PCU_FUNCTION 0
#define MEM_TRML_TEMPERATURE_REPORT 0x60

new g_report = 0;

NTSTATUS:main()
{
    if (get_arch() != ARCH_X64 || get_cpu_vendor() != CpuVendor_Intel)
        return STATUS_NOT_SUPPORTED;

    new fms = get_cpu_fms();
    if (cpu_fms_family(fms) != BROADWELL_EP_FAMILY
        || cpu_fms_model(fms) != BROADWELL_EP_MODEL)
        return STATUS_NOT_SUPPORTED;

    // Verify that the fixed PCI function belongs to Intel before exposing it.
    new pci_id = 0;
    new NTSTATUS:status = pci_config_read_dword(
        PCU_BUS, PCU_DEVICE, PCU_FUNCTION, 0x00, pci_id);
    if (!NT_SUCCESS(status))
        return status;

    if ((pci_id & 0xFFFF) != INTEL_VENDOR_ID)
        return STATUS_NOT_SUPPORTED;

    return STATUS_SUCCESS;
}

/// Read the fixed Intel E5 v4 memory thermal report register.
///
/// @param in Unused
/// @param in_size Must be 0
/// @param out [0] = raw 32-bit register value (channels 0..3, one byte each)
/// @param out_size Must be 1
/// @return An NTSTATUS
DEFINE_IOCTL_SIZED(ioctl_read_mem_thermal, 0, 1)
{
    new value = 0;
    new NTSTATUS:status = pci_config_read_dword(
        PCU_BUS, PCU_DEVICE, PCU_FUNCTION,
        MEM_TRML_TEMPERATURE_REPORT, value);

    if (!NT_SUCCESS(status))
        return status;

    out[0] = value & 0xFFFFFFFF;
    return STATUS_SUCCESS;
}
