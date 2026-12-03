XEON HUB local hardware temperature helper
================================================

The helper uses LibreHardwareMonitorLib 0.9.6 for CPU, motherboard and storage sensors.

Upstream source:
https://github.com/LibreHardwareMonitor/LibreHardwareMonitor/tree/v0.9.6

The library is licensed under MPL-2.0. See:
- THIRD-PARTY-LICENSE-LibreHardwareMonitor.txt
- THIRD-PARTY-NOTICES.txt

The helper also embeds the official signed PawnIO Modules 0.2.11
SmbusI801 module for direct DDR4 DIMM temperature sensor access.

- Source: https://github.com/namazso/PawnIO.Modules
- Module: ../pawnio/SmbusI801.bin
- License and provenance: ../pawnio/COPYING and ../pawnio/UPSTREAM.md
- DIMM sensors use JEDEC JC-42.4 TSOD registers over the Intel SMBus controller.
- XEON HUB issues SMBus read transactions only; it does not write SPD/TSOD data.
- The existing PawnIO driver must already be installed. Driver installation is never automatic.

The helper source code is in this directory:
- HardwareSensors.csproj
- Program.cs
- PawnIoMemoryThermal.cs

Build requirement:
- .NET 8 SDK (x64)
- Network access during the first NuGet restore

The helper is published as a self-contained Windows x64 executable by src-tauri/build.rs.
It is copied beside the development executable and staged as a Tauri bundle resource.
The --server mode keeps hardware discovery and the PawnIO handle alive between samples.

Missing sensors are reported as null; the helper never fabricates temperatures.
