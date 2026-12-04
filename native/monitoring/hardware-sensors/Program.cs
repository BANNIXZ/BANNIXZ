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

    double? cpuTemperature =
        cpuSensors.FirstOrDefault(x =>
            x.Sensor.Name.Contains("CPU Package", StringComparison.OrdinalIgnoreCase))?.Temperature
        ?? cpuSensors.FirstOrDefault(x =>
            x.Sensor.Name.Contains("Core Max", StringComparison.OrdinalIgnoreCase))?.Temperature
        ?? (cpuSensors.Length > 0 ? cpuSensors.Max(x => x.Temperature!.Value) : null);

    var storageHardware = all
        .Where(h => h.HardwareType == HardwareType.Storage)
        .ToArray();

    var targetDrive = storageHardware.FirstOrDefault(h =>
        h.Name.Contains("Q2000MN", StringComparison.OrdinalIgnoreCase))
        ?? storageHardware.FirstOrDefault(h =>
            h.Name.Contains("NVMe", StringComparison.OrdinalIgnoreCase));

    double? diskTemperature = targetDrive is null
        ? null
        : AllHardware(new[] { targetDrive })
            .SelectMany(h => h.Sensors)
            .Select(ValidTemperature)
            .FirstOrDefault(value => value.HasValue);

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

        Console.WriteLine(JsonSerializer.Serialize(new
        {
            status = "ok",
            hardware_count = all.Length,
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
