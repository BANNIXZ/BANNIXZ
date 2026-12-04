using System.Text.Json;
using LibreHardwareMonitor.Hardware;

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

static double? ValidTemperature(ISensor sensor)
{
    if (sensor.SensorType != SensorType.Temperature || sensor.Value is not float value)
        return null;

    if (float.IsNaN(value) || float.IsInfinity(value) || value < -20 || value > 150)
        return null;

    return Math.Round(value, 1);
}

static object[] DimmTemperatureJson()
{
    return PawnIoMemoryThermal.SensorReadings
        .Select(sensor => (object)new
        {
            address = $"0x{sensor.Address:X2}",
            manufacturer_id = $"0x{sensor.ManufacturerId:X4}",
            device_id = $"0x{sensor.DeviceId:X4}",
            temperature_celsius = sensor.TemperatureCelsius
        })
        .ToArray();
}

static (double? CpuTemperature, double? RamTemperature, double? DiskTemperature)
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

    double? cpuTemperature =
        cpuSensors.FirstOrDefault(x =>
            x.Sensor.Name.Contains("CPU Package", StringComparison.OrdinalIgnoreCase))?.Temperature
        ?? cpuSensors.FirstOrDefault(x =>
            x.Sensor.Name.Contains("Core Max", StringComparison.OrdinalIgnoreCase))?.Temperature
        ?? (cpuSensors.Length > 0 ? cpuSensors.Max(x => x.Temperature!.Value) : null);

    var ramTemperatures = all
        .Where(h => h.HardwareType == HardwareType.Memory)
        .SelectMany(h => h.Sensors)
        .Select(ValidTemperature)
        .Where(value => value.HasValue)
        .Select(value => value!.Value)
        .ToArray();

    double? dimmRamTemperature = PawnIoMemoryThermal.TryReadMaximumTemperatureCelsius();
    double? ramTemperature = dimmRamTemperature
        ?? (ramTemperatures.Length > 0 ? Math.Round(ramTemperatures.Average(), 1) : null);

    var nvmeHardware = all
        .Where(h => h.HardwareType == HardwareType.Storage)
        .ToArray();

    var targetNvme = nvmeHardware.FirstOrDefault(h =>
        h.Name.Contains("Q2000MN", StringComparison.OrdinalIgnoreCase))
        ?? nvmeHardware.FirstOrDefault(h =>
            h.Name.Contains("NVMe", StringComparison.OrdinalIgnoreCase));

    double? diskTemperature = targetNvme is null
        ? null
        : AllHardware(new[] { targetNvme })
            .SelectMany(h => h.Sensors)
            .Select(ValidTemperature)
            .FirstOrDefault(value => value.HasValue);

    return (cpuTemperature, ramTemperature, diskTemperature);
}

bool server = args.Any(arg =>
    string.Equals(arg, "--server", StringComparison.OrdinalIgnoreCase));

bool diagnostics = args.Any(arg =>
    string.Equals(arg, "--diagnostics", StringComparison.OrdinalIgnoreCase));

var computer = new Computer
{
    IsCpuEnabled = true,
    IsMemoryEnabled = true,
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
        // Keep LibreHardwareMonitor and the signed PawnIO module loaded.
        // Rust requests one sample per currently selected refresh interval.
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
                    ram_temperature_celsius = sample.RamTemperature,
                    ram_temperature_sensors = DimmTemperatureJson(),
                    ram_temperature_status = PawnIoMemoryThermal.Status,
                    disk_temperature_celsius = sample.DiskTemperature
                }));
            }
            catch (Exception exception)
            {
                Console.Error.WriteLine(exception);
                Console.WriteLine("{\"cpu_temperature_celsius\":null,\"ram_temperature_celsius\":null,\"ram_temperature_sensors\":[],\"disk_temperature_celsius\":null}");
            }

            Console.Out.Flush();
        }
        return;
    }

    // Give LibreHardwareMonitor time to complete its asynchronous hardware discovery.
    if (diagnostics)
        await Task.Delay(TimeSpan.FromSeconds(11));

    var temperatures = ReadTemperatureSnapshot(computer);
    var all = AllHardware(computer.Hardware).ToArray();

    if (diagnostics)
    {
        var dimmReadings = PawnIoMemoryThermal.SensorReadings;
        double? dimmTsodMaximum = dimmReadings.Count > 0
            ? dimmReadings.Max(sensor => sensor.TemperatureCelsius)
            : null;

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

        Console.WriteLine(JsonSerializer.Serialize(new
        {
            status = "ok",
            hardware_count = all.Length,
            dimm_tsod_max_temperature_celsius = dimmTsodMaximum,
            dimm_temperature_sensors = DimmTemperatureJson(),
            pawnio_diagnostics = PawnIoMemoryThermal.Diagnostics,
            hardware = report
        }, new JsonSerializerOptions { WriteIndented = true }));
        return;
    }

    Console.WriteLine(JsonSerializer.Serialize(new
    {
        cpu_temperature_celsius = temperatures.CpuTemperature,
        ram_temperature_celsius = temperatures.RamTemperature,
        ram_temperature_sensors = DimmTemperatureJson(),
        ram_temperature_status = PawnIoMemoryThermal.Status,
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
            exception = exception.ToString(),
            pawnio_diagnostics = PawnIoMemoryThermal.Diagnostics
        }, new JsonSerializerOptions { WriteIndented = true }));
    }
    else
    {
        Console.WriteLine("{\"cpu_temperature_celsius\":null,\"ram_temperature_celsius\":null,\"ram_temperature_sensors\":[],\"disk_temperature_celsius\":null}");
    }
}
finally
{
    computer.Close();
}
