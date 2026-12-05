using System.Buffers.Binary;
using System.Runtime.InteropServices;
using System.Security.Principal;
using Microsoft.Win32.SafeHandles;
using System.Text.Json;
using LibreHardwareMonitor.Hardware;
using LibreHardwareMonitor.PawnIo;

static void UpdateHardware(IHardware hardware)
{
    hardware.Update();
    foreach (IHardware child in hardware.SubHardware)
        UpdateHardware(child);
}

static IEnumerable<IHardware> AllHardware(IEnumerable<IHardware> hardware)
{
    foreach (IHardware item in hardware)
    {
        yield return item;
        foreach (IHardware child in AllHardware(item.SubHardware))
            yield return child;
    }
}

static bool IsProcessElevated()
{
    using var identity = WindowsIdentity.GetCurrent();
    return new WindowsPrincipal(identity).IsInRole(WindowsBuiltInRole.Administrator);
}

static double? ValidTemperature(ISensor sensor)
{
    if (sensor.SensorType != SensorType.Temperature || sensor.Value is not float value)
        return null;

    if (float.IsNaN(value) || float.IsInfinity(value) || value < -20 || value > 150)
        return null;

    return Math.Round(value, 1);
}

static (double? CpuTemperature, double? DiskTemperature)
    ReadTemperatureSnapshot(Computer computer)
{
    foreach (IHardware hardware in computer.Hardware)
        UpdateHardware(hardware);

    var all = AllHardware(computer.Hardware).ToArray();

    var cpuSensors = all
        .Where(h => h.HardwareType == HardwareType.Cpu)
        .SelectMany(h => h.Sensors)
        .Select(s => new { Sensor = s, Temperature = ValidTemperature(s) })
        .Where(x => x.Temperature.HasValue)
        .ToArray();

    // Некоторые платы публикуют температуру процессора в разделе Motherboard,
    // даже если LibreHardwareMonitor не показывает CPU Package в HardwareType.Cpu.
    var motherboardCpuSensors = all
        .Where(h => h.HardwareType == HardwareType.Motherboard)
        .SelectMany(h => h.Sensors)
        .Where(s =>
            s.Name.Contains("CPU", StringComparison.OrdinalIgnoreCase) ||
            s.Name.Contains("Processor", StringComparison.OrdinalIgnoreCase))
        .Select(s => new { Sensor = s, Temperature = ValidTemperature(s) })
        .Where(x => x.Temperature.HasValue)
        .ToArray();

    double? cpuTemperature =
        cpuSensors.FirstOrDefault(x =>
            x.Sensor.Name.Contains("CPU Package", StringComparison.OrdinalIgnoreCase))?.Temperature
        ?? cpuSensors.FirstOrDefault(x =>
            x.Sensor.Name.Contains("Tctl", StringComparison.OrdinalIgnoreCase) ||
            x.Sensor.Name.Contains("Tdie", StringComparison.OrdinalIgnoreCase))?.Temperature
        ?? cpuSensors.FirstOrDefault(x =>
            x.Sensor.Name.Contains("Core Max", StringComparison.OrdinalIgnoreCase))?.Temperature
        ?? (cpuSensors.Length > 0 ? (double?)cpuSensors.Max(x => x.Temperature!.Value) : null)
        ?? motherboardCpuSensors.FirstOrDefault(x =>
            x.Sensor.Name.Contains("CPU Package", StringComparison.OrdinalIgnoreCase))?.Temperature
        ?? motherboardCpuSensors.FirstOrDefault()?.Temperature;

    // Некоторые SATA SSD не называются NVMe и раньше полностью пропускались.
    // Собираем кандидатов только с реальными temperature-сенсорами, затем
    // выбираем известный системный диск, NVMe или первый доступный накопитель.
    var storageHardware = all
        .Where(h => h.HardwareType == HardwareType.Storage)
        .Select(h => new
        {
            Hardware = h,
            Temperatures = AllHardware(new[] { h })
                .SelectMany(item => item.Sensors)
                .Select(sensor => new
                {
                    Sensor = sensor,
                    Temperature = ValidTemperature(sensor)
                })
                .Where(item => item.Temperature.HasValue)
                .ToArray()
        })
        .Where(item => item.Temperatures.Length > 0)
        .ToArray();

    var targetDrive = storageHardware.FirstOrDefault(item =>
        item.Hardware.Name.Contains("Q2000MN", StringComparison.OrdinalIgnoreCase))
        ?? storageHardware.FirstOrDefault(item =>
            item.Hardware.Name.Contains("NVMe", StringComparison.OrdinalIgnoreCase))
        ?? storageHardware.FirstOrDefault();

    double? diskTemperature = targetDrive?.Temperatures.FirstOrDefault(item =>
        item.Sensor.Name.Contains("Composite", StringComparison.OrdinalIgnoreCase) ||
        item.Sensor.Name.Contains("Temperature", StringComparison.OrdinalIgnoreCase))?.Temperature
        ?? targetDrive?.Temperatures.FirstOrDefault()?.Temperature;

    // Второй независимый источник: штатный Windows storage IOCTL.
    // Он может вернуть температуру NVMe даже когда LHM не распознал устройство.
    if (!diskTemperature.HasValue)
        diskTemperature = WindowsStorageTemperature.ReadFirstDeviceTemperature(out _);

    return (cpuTemperature, diskTemperature);
}

bool server = args.Any(arg =>
    string.Equals(arg, "--server", StringComparison.OrdinalIgnoreCase));

bool diagnostics = args.Any(arg =>
    string.Equals(arg, "--diagnostics", StringComparison.OrdinalIgnoreCase));

var computer = new Computer
{
    IsCpuEnabled = true,
    IsMotherboardEnabled = true,
    IsStorageEnabled = true
};

try
{
    computer.Open();

    foreach (IHardware hardware in computer.Hardware)
        UpdateHardware(hardware);

    if (server)
    {
        // LibreHardwareMonitor can discover sensors asynchronously after Open().
        // Warm up once before Rust requests the first sample.
        await Task.Delay(TimeSpan.FromSeconds(5));
        _ = ReadTemperatureSnapshot(computer);

        // Keep LibreHardwareMonitor open between CPU and storage temperature samples.
        string? request;
        while ((request = Console.ReadLine()) is not null)
        {
            if (!string.Equals(request.Trim(), "sample", StringComparison.OrdinalIgnoreCase))
                continue;

            try
            {
                var sample = ReadTemperatureSnapshot(computer);
                Console.WriteLine(JsonSerializer.Serialize(new
                {
                    cpu_temperature_celsius = sample.CpuTemperature,
                    disk_temperature_celsius = sample.DiskTemperature
                }));
            }
            catch (Exception exception)
            {
                Console.Error.WriteLine(exception);
                Console.WriteLine("{\"cpu_temperature_celsius\":null,\"disk_temperature_celsius\":null}");
            }

            Console.Out.Flush();
        }
        return;
    }

    // Give LibreHardwareMonitor time to complete asynchronous hardware discovery.
    if (diagnostics)
        await Task.Delay(TimeSpan.FromSeconds(11));

    var temperatures = ReadTemperatureSnapshot(computer);
    var all = AllHardware(computer.Hardware).ToArray();

    if (diagnostics)
    {
        var report = all.Select(hardware => new
        {
            hardware.Name,
            hardware.HardwareType,
            Sensors = hardware.Sensors.Select(sensor => new
            {
                sensor.Name,
                sensor.SensorType,
                Value = sensor.Value,
                TemperatureCelsius = ValidTemperature(sensor)
            }).ToArray()
        }).ToArray();

        var windowsDiskTemperature =
            WindowsStorageTemperature.ReadFirstDeviceTemperature(out var windowsDiskSource);
        var pawnioDeviceAccessible =
            WindowsStorageTemperature.IsPawnIoDeviceAccessible(out var pawnioDeviceError);

        Console.WriteLine(JsonSerializer.Serialize(new
        {
            status = "ok",
            process_is_elevated = IsProcessElevated(),
            pawnio_installed = PawnIo.IsInstalled,
            pawnio_version = PawnIo.Version?.ToString(),
            pawnio_device_accessible = pawnioDeviceAccessible,
            pawnio_device_open_error = pawnioDeviceError,
            hardware_count = all.Length,
            cpu_hardware_reports = all
                .Where(hardware => hardware.HardwareType == HardwareType.Cpu)
                .Select(hardware => new
                {
                    hardware.Name,
                    Report = hardware.GetReport()
                })
                .ToArray(),
            windows_storage_temperature_celsius = windowsDiskTemperature,
            windows_storage_temperature_source = windowsDiskSource,
            hardware = report
        }, new JsonSerializerOptions { WriteIndented = true }));
        return;
    }

    Console.WriteLine(JsonSerializer.Serialize(new
    {
        cpu_temperature_celsius = temperatures.CpuTemperature,
        disk_temperature_celsius = temperatures.DiskTemperature
    }));
}
catch (Exception exception)
{
    if (diagnostics)
    {
        Console.Error.WriteLine(exception.ToString());
        Console.WriteLine(JsonSerializer.Serialize(new
        {
            status = "error",
            exception = exception.ToString()
        }, new JsonSerializerOptions { WriteIndented = true }));
    }
    else
    {
        Console.WriteLine("{\"cpu_temperature_celsius\":null,\"disk_temperature_celsius\":null}");
    }
}
finally
{
    computer.Close();
}


internal static class WindowsStorageTemperature
{
    private const uint NoAccessRequired = 0;
    private const uint GenericRead = 0x80000000;
    private const uint GenericWrite = 0x40000000;
    private const uint FileAttributeNormal = 0x00000080;
    private const uint FileShareRead = 0x00000001;
    private const uint FileShareWrite = 0x00000002;
    private const uint OpenExisting = 3;
    private const uint IoctlStorageQueryProperty = 0x002D1400;
    private const int StorageAdapterTemperatureProperty = 51;
    private const int StorageDeviceTemperatureProperty = 52;
    private const int PropertyStandardQuery = 0;

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern SafeFileHandle CreateFileW(
        string fileName,
        uint desiredAccess,
        uint shareMode,
        IntPtr securityAttributes,
        uint creationDisposition,
        uint flagsAndAttributes,
        IntPtr templateFile);

    [DllImport("kernel32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool DeviceIoControl(
        SafeFileHandle device,
        uint controlCode,
        byte[] inputBuffer,
        uint inputBufferSize,
        [Out] byte[] outputBuffer,
        uint outputBufferSize,
        out uint bytesReturned,
        IntPtr overlapped);

    public static bool IsPawnIoDeviceAccessible(out int lastError)
    {
        using var handle = CreateFileW(
            @"\\?\GLOBALROOT\Device\PawnIO",
            GenericRead | GenericWrite,
            FileShareRead | FileShareWrite,
            IntPtr.Zero,
            OpenExisting,
            FileAttributeNormal,
            IntPtr.Zero);

        lastError = handle.IsInvalid ? Marshal.GetLastWin32Error() : 0;
        return !handle.IsInvalid;
    }

    public static double? ReadFirstDeviceTemperature(out string? source)
    {
        var diagnostics = new List<string>();
        source = null;

        // STORAGE_PROPERTY_QUERY: PropertyId (DWORD), QueryType (DWORD),
        // AdditionalParameters (at least one byte, padded to the native layout).
        var query = new byte[12];
        BinaryPrimitives.WriteInt32LittleEndian(
            query.AsSpan(4, 4), PropertyStandardQuery);

        // Query physical devices directly; LHM may not expose some NVMe
        // controllers as HardwareType.Storage. Zero desired access is enough
        // for property queries and avoids requesting raw disk read access.
        for (var diskIndex = 0; diskIndex < 16; diskIndex++)
        {
            using var handle = CreateFileW(
                $@"\\.\PhysicalDrive{diskIndex}",
                NoAccessRequired,
                FileShareRead | FileShareWrite,
                IntPtr.Zero,
                OpenExisting,
                0,
                IntPtr.Zero);

            if (handle.IsInvalid)
            {
                diagnostics.Add($"PhysicalDrive{diskIndex}: CreateFile error {Marshal.GetLastWin32Error()}");
                continue;
            }

            // Query the disk/namespace first, then the storage adapter.
            foreach (var property in new[]
            {
                (Id: StorageDeviceTemperatureProperty, Name: "DeviceTemperature"),
                (Id: StorageAdapterTemperatureProperty, Name: "AdapterTemperature")
            })
            {
                BinaryPrimitives.WriteInt32LittleEndian(
                    query.AsSpan(0, 4), property.Id);

                var output = new byte[1024];
                if (!DeviceIoControl(
                    handle,
                    IoctlStorageQueryProperty,
                    query,
                    (uint)query.Length,
                    output,
                    (uint)output.Length,
                    out var bytesReturned,
                    IntPtr.Zero))
                {
                    diagnostics.Add($"PhysicalDrive{diskIndex} {property.Name}: IOCTL error {Marshal.GetLastWin32Error()}");
                    continue;
                }

                // STORAGE_TEMPERATURE_DATA_DESCRIPTOR header = 24 bytes.
                // Each STORAGE_TEMPERATURE_INFO record is 16 bytes.
                if (bytesReturned < 24)
                {
                    diagnostics.Add($"PhysicalDrive{diskIndex} {property.Name}: short descriptor ({bytesReturned} bytes)");
                    continue;
                }

                var infoCount = BinaryPrimitives.ReadUInt16LittleEndian(
                    output.AsSpan(12, 2));

                if (infoCount == 0)
                {
                    diagnostics.Add($"PhysicalDrive{diskIndex} {property.Name}: no temperature sensors");
                    continue;
                }

                var requiredBytes = 24u + (uint)infoCount * 16u;
                if (bytesReturned < requiredBytes)
                {
                    diagnostics.Add($"PhysicalDrive{diskIndex} {property.Name}: incomplete temperature data");
                    continue;
                }

                double? firstValid = null;
                ushort firstValidIndex = ushort.MaxValue;

                for (var sensorIndex = 0; sensorIndex < infoCount; sensorIndex++)
                {
                    var offset = 24 + sensorIndex * 16;
                    var index = BinaryPrimitives.ReadUInt16LittleEndian(
                        output.AsSpan(offset, 2));
                    var temperature = BinaryPrimitives.ReadInt16LittleEndian(
                        output.AsSpan(offset + 2, 2));

                    if (temperature == -1 || temperature < -20 || temperature > 150)
                        continue;

                    // Prefer index 0, which may represent the composite device value.
                    if (!firstValid.HasValue || index == 0)
                    {
                        firstValid = temperature;
                        firstValidIndex = index;
                    }

                    if (index == 0)
                        break;
                }

                if (firstValid.HasValue)
                {
                    source = $"Windows PhysicalDrive{diskIndex} {property.Name} (sensor {firstValidIndex})";
                    return Math.Round(firstValid.Value, 1);
                }

                diagnostics.Add($"PhysicalDrive{diskIndex} {property.Name}: sensor values unavailable");
            }
        }

        source = diagnostics.Count > 0
            ? string.Join("; ", diagnostics)
            : "No physical storage devices opened";

        return null;
    }
}
