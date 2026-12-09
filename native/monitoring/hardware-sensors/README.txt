XEON HUB local hardware temperature helper
================================================

The helper uses LibreHardwareMonitorLib 0.9.6 (stable, .NET 8-compatible) to read CPU and supported storage
temperature sensors through Windows hardware monitoring interfaces.

Upstream source:
https://github.com/LibreHardwareMonitor/LibreHardwareMonitor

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
The --server mode keeps hardware discovery alive between samples.

Missing sensors are reported as null; the helper never fabricates temperatures.
