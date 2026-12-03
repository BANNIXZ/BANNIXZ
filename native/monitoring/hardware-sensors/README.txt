XEON HUB local CPU and RAM temperature helper
================================================

This helper uses LibreHardwareMonitorLib 0.9.6.

Upstream source:
https://github.com/LibreHardwareMonitor/LibreHardwareMonitor/tree/v0.9.6

The library is licensed under MPL-2.0. See:
- THIRD-PARTY-LICENSE-LibreHardwareMonitor.txt
- THIRD-PARTY-NOTICES.txt

The helper source code is in this directory:
- HardwareSensors.csproj
- Program.cs

Build requirement:
- .NET 8 SDK (x64)
- Network access during the first NuGet restore

The helper is published as a self-contained Windows x64 executable by src-tauri/build.rs.
It is copied beside the development executable and staged as a Tauri bundle resource.

Sensor access notes:
- Intel CPU temperature and some low-level motherboard/RAM sensors require the signed PawnIO driver.
- Driver installation is deliberately not automatic. It changes Windows driver state and requires administrator approval.
- DDR4 DIMM temperature is reported only when the module exposes a thermal sensor and the motherboard SMBus path is supported.
- Missing sensors are reported as null; the helper never fabricates temperatures.
