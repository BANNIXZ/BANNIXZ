# Xeon E5 v4 DIMM temperature access

## Goal

Read Intel Broadwell-EP's documented DIMM thermal status registers without
using the PCH I801 SMBus controller and without issuing SMBus transactions.

## Intel register map

Source: Intel Xeon Processor E5 v4 Product Family Datasheet, Volume Two:
Registers, document 333810-002US (June 2016).

- iMC channel functions: logical uncore bus `CPUBUSNO1`, devices 20, 21, 23,
  functions 0 and 1.
- The numeric value of `CPUBUSNO1` is BIOS-programmed and is not guaranteed
  to be PCI bus number 1. The module discovers it by scanning the UBOX
  function at device 16, function 7 (Intel PCI ID `8086:2F1F`), reading its `CPUBUSNO` register at
  offset `0xD0`, and accepting only a candidate whose valid bit (31) is set
  and whose `CPUBUSNO1` field (bits 15:8) matches the candidate bus.
- `CHN_TEMP_CFG`: offset `0x108`; bit 29 selects the source feeding the
  temperature status byte:
  - 0: `PCODE_TEMP_OUTPUT`
  - 1: TSOD temperature through CLTT logic.
- `DIMMTEMPSTAT_[0:2]`: offsets `0x150`, `0x154`, `0x158`.
- Bits `7:0` of each status register are `DIMM_TEMP`, integer Celsius,
  nominal range 0..127. Negative TSOD readings are clamped to zero and
  fractional values are truncated by the hardware.

The reset/default value of `DIMM_TEMP` is `0x55` (85 C). A value of 85 C
must therefore not be treated as proof of a live sensor reading by itself.
The caller must retain the source bit and avoid claiming a TSOD reading when
bit 29 selects PCODE.

## Safety boundary

`XeonE5v4DimmTemp.p` exposes one IOCTL with a strict BDF allow-list and a
fixed set of read-only PCI configuration offsets. It contains no
`pci_config_write_*`, SMBus transaction, MSR write, port I/O, or MMIO write.
No thermal configuration is changed.

This is source code only. The official PawnIO driver rejects locally compiled
unsigned AMX modules. The module must be reviewed, merged, and built/signed by
the PawnIO.Modules maintainers before XEON HUB can load it with the official
PawnIO driver.

## Runtime interpretation

For each channel, the helper returns:

1. PCI vendor/device ID
2. `CHN_TEMP_CFG`
3. Three `DIMMTEMPSTAT` register values

The consumer extracts each temperature from bits 7:0 and records bit 29 of
`CHN_TEMP_CFG` as the source. It must not infer the physical DIMM slot order
until channel-to-slot mapping has been verified against SPD topology or a
known-good sensor report.


The Pawn source is compiled by the repository validation workflow; any resulting AMX remains unsigned and is only a build artifact for code review.

## TSOD presence mask

The source also exposes `ioctl_read_tsod_presence`, which reads only
`SMBCNTL_[0:1]` at offset `0x188` on devices 19 and 22, function 0.
The low seven bits are documented by Intel as `TSOD_PRESENT`:

- bits 0..2: slots 0..2 of the lower channel (channel 0 or 2)
- bits 4..6: slots 0..2 of the upper channel (channel 1 or 3)
- bits 3 and 7 are reserved / must be zero

This mask lets the consumer avoid treating the reset/default `DIMM_TEMP`
value (`0x55`, 85 °C) of a slot without a TSOD as a live measurement.
The controller-to-channel and PCI-function-to-physical-slot mapping must be
confirmed against the platform's memory topology before attaching slot labels.
The whole `SMBCNTL` DWORD is returned for diagnostics, but XEON HUB only
interprets bits 6:0 and never writes this register.
