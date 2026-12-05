using System.Buffers.Binary;
using System.Runtime.InteropServices;
using System.Security.Principal;
using Microsoft.Win32.SafeHandles;
using System.Text.Json;
using System.Text.Json.Serialization;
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


static double? ValidNumber(ISensor sensor, double minimum, double maximum)
{
    if (sensor.Value is not float value || float.IsNaN(value) || float.IsInfinity(value))
        return null;

    if (value < minimum || value > maximum)
        return null;

    return Math.Round(value, 2);
}

static string LocalizeSensorName(string name)
{
    var localized = name;
    var replacements = new (string English, string Russian)[]
    {
        ("CPU Package Power", "Мощность пакета процессора"),
        ("Package Power", "Мощность пакета"),
        ("Core Power", "Мощность ядра"),
        ("CPU Package", "Пакет процессора"),
        ("CPU Socket", "Сокет процессора"),
        ("CPU (PECI)", "Процессор (PECI)"),
        ("Core Average", "Средняя температура ядер"),
        ("Core Max", "Максимум температуры ядер"),
        ("CPU Core #", "Ядро процессора №"),
        ("CPU Core", "Ядро процессора"),
        ("Motherboard", "Материнская плата"),
        ("Southbridge", "Южный мост"),
        ("Chipset", "Чипсет"),
        ("Core VRM", "Подсистема питания CPU (VRM)"),
        ("VRM MOS", "Силовые элементы питания (MOSFET)"),
        ("VRM", "Подсистема питания (VRM)"),
        ("MOS", "Силовые элементы питания (MOSFET)"),
        ("Thermistor Sensor #", "Термистор №"),
        ("T Sensor #", "Внешний термодатчик №"),
        ("Auxiliary Index #", "Дополнительный датчик №"),
        ("Auxiliary #", "Дополнительный датчик №"),
        ("Auxiliary", "Дополнительный датчик"),
        ("System0", "Системная зона платы №1"),
        ("System1", "Системная зона платы №2"),
        ("System2", "Системная зона платы №3"),
        ("System3", "Системная зона платы №4"),
        ("System", "Системная зона платы"),
        ("Thread #", "Поток №"),
        ("Bus Speed", "Частота шины"),
        ("Fan #", "Вентилятор №"),
        ("Power On Hours", "Наработка, ч"),
        ("Life Remaining", "Остаточный ресурс"),
        ("Remaining Life", "Остаточный ресурс"),
        ("Percentage Used", "Износ"),
        ("Available Spare", "Резерв ресурса"),
        ("Composite", "Общая"),
        ("Temperature Sensor Resolution", "Разрешение температурного датчика"),
        ("Thermal Sensor Low Limit", "Нижний температурный предел"),
        ("Thermal Sensor High Limit", "Верхний температурный предел"),
        ("Thermal Sensor Critical Limit", "Критический температурный предел"),
        ("Temperature", "Температура"),
        ("Minimum Cycle Time", "Минимальное время цикла"),
        ("Maximum Cycle Time", "Максимальное время цикла"),
        ("CAS Latency Time", "Задержка CAS"),
        ("RAS to CAS Delay Time", "Задержка RAS–CAS"),
        ("Row Precharge Delay Time", "Задержка предзарядки строки"),
        ("Active to Precharge Delay Time", "Время активности до предзарядки"),
        ("Active to Active/Refresh Delay Time", "Задержка между активациями/обновлениями"),
        ("Refresh Recovery Delay Time", "Время восстановления после обновления"),
        ("Four Activate Window Time", "Окно четырёх активаций"),
        ("Activate to Activate Delay Time", "Задержка между активациями"),
        ("CAS to CAS Delay Time", "Задержка CAS–CAS"),
        ("Write Recovery Time", "Время восстановления записи"),
        ("Write to Read Time", "Задержка записи–чтения"),
        ("Capacity", "Ёмкость"),
        ("Read Rate", "Скорость чтения"),
        ("Write Rate", "Скорость записи"),
        ("Data Read", "Прочитано данных"),
        ("Data Written", "Записано данных")
    };

    foreach (var replacement in replacements)
        localized = localized.Replace(
            replacement.English,
            replacement.Russian,
            StringComparison.OrdinalIgnoreCase);

    // Unknown-model Nuvoton boards expose anonymous channels such as
    // "Temperature #1". Do not pretend to know whether these are VRM,
    // chipset, socket or case sensors: identify them as unassigned channels.
    const string genericTemperaturePrefix = "Температура #";
    if (localized.StartsWith(genericTemperaturePrefix, StringComparison.OrdinalIgnoreCase))
    {
        var channel = localized[genericTemperaturePrefix.Length..].Trim();
        return $"Дополнительный датчик температуры №{channel} (зона не обозначена платой)";
    }

    if (localized.StartsWith("Датчик температуры №", StringComparison.OrdinalIgnoreCase))
        return localized + " (зона не обозначена платой)";

    if (localized.StartsWith("Дополнительный датчик №", StringComparison.OrdinalIgnoreCase))
        return localized + " (подключение не определено)";

    return localized;
}

static string LocalizeHardwareName(string name)
{
    if (name.Contains("Nuvoton", StringComparison.OrdinalIgnoreCase) ||
        name.Contains("NCT6779", StringComparison.OrdinalIgnoreCase))
        return $"Контроллер платы · {name}";

    return name;
}

static string LocalizeMotherboardTemperatureName(string hardwareName, string sensorName)
{
    // On NCT6779D LibreHardwareMonitor 0.9.6 maps the generic channels as:
    // #1 CPUTIN, #2 SYSTIN, #3 AUXTIN0, #4 AUXTIN1, #5 AUXTIN2, #6 AUXTIN3.
    // The AUXTIN pins are additional inputs; their physical connection is board-specific.
    if (hardwareName.Contains("NCT6779D", StringComparison.OrdinalIgnoreCase))
    {
        if (sensorName.Equals("Temperature #1", StringComparison.OrdinalIgnoreCase))
            return "Температура сокета процессора (CPUTIN)";
        if (sensorName.Equals("Temperature #2", StringComparison.OrdinalIgnoreCase))
            return "Температура материнской платы (SYSTIN)";
        if (sensorName.Equals("Temperature #3", StringComparison.OrdinalIgnoreCase))
            return "Дополнительный температурный вход AUXTIN0";
        if (sensorName.Equals("Temperature #4", StringComparison.OrdinalIgnoreCase))
            return "Дополнительный температурный вход AUXTIN1";
        if (sensorName.Equals("Temperature #5", StringComparison.OrdinalIgnoreCase))
            return "Дополнительный температурный вход AUXTIN2";
        if (sensorName.Equals("Temperature #6", StringComparison.OrdinalIgnoreCase))
            return "Дополнительный температурный вход AUXTIN3";
    }

    return LocalizeSensorName(sensorName);
}

static SensorReading[] CollectSensorValues(
    IEnumerable<ISensor> sensors,
    Func<ISensor, bool> predicate,
    double minimum,
    double maximum,
    string? hardwareName = null)
{
    var readings = new List<SensorReading>();

    foreach (ISensor sensor in sensors)
    {
        if (!predicate(sensor))
            continue;

        var value = ValidNumber(sensor, minimum, maximum);
        if (!value.HasValue)
            continue;

        string localizedName = LocalizeSensorName(sensor.Name);
        string name = string.IsNullOrWhiteSpace(hardwareName)
            ? localizedName
            : $"{hardwareName} · {localizedName}";

        readings.Add(new SensorReading(name, value.Value));
    }

    return readings.ToArray();
}

static HardwareSnapshot ReadHardwareSnapshot(Computer computer)
{
    foreach (IHardware hardware in computer.Hardware)
        UpdateHardware(hardware);

    var all = AllHardware(computer.Hardware).ToArray();

    var cpuSensors = all
        .Where(h => h.HardwareType == HardwareType.Cpu)
        .SelectMany(h => h.Sensors)
        .ToArray();

    var cpuTemperatures = cpuSensors
        .Where(s => s.SensorType == SensorType.Temperature)
        .Select(s => new { Sensor = s, Temperature = ValidTemperature(s) })
        .Where(x => x.Temperature.HasValue)
        .ToArray();

    double? cpuTemperature =
        cpuTemperatures.FirstOrDefault(x =>
            x.Sensor.Name.Contains("CPU Package", StringComparison.OrdinalIgnoreCase))?.Temperature
        ?? cpuTemperatures.FirstOrDefault(x =>
            x.Sensor.Name.Contains("Tctl", StringComparison.OrdinalIgnoreCase) ||
            x.Sensor.Name.Contains("Tdie", StringComparison.OrdinalIgnoreCase))?.Temperature
        ?? cpuTemperatures.FirstOrDefault(x =>
            x.Sensor.Name.Contains("Core Max", StringComparison.OrdinalIgnoreCase))?.Temperature
        ?? (cpuTemperatures.Length > 0
            ? (double?)cpuTemperatures.Max(x => x.Temperature!.Value)
            : null);

    var cpuCoreTemperatures = CollectSensorValues(
        cpuSensors,
        s => s.SensorType == SensorType.Temperature
            && s.Name.StartsWith("CPU Core #", StringComparison.OrdinalIgnoreCase)
            && !s.Name.Contains("Distance to TjMax", StringComparison.OrdinalIgnoreCase),
        -20,
        150);

    var cpuCoreFrequencies = CollectSensorValues(
        cpuSensors,
        s => s.SensorType == SensorType.Clock
            && s.Name.StartsWith("CPU Core #", StringComparison.OrdinalIgnoreCase),
        100,
        10000);

    var cpuThreadLoads = CollectSensorValues(
        cpuSensors,
        s => s.SensorType == SensorType.Load
            && s.Name.Contains("Thread", StringComparison.OrdinalIgnoreCase),
        0,
        100);

    var cpuVoltages = CollectSensorValues(
        cpuSensors,
        s => s.SensorType == SensorType.Voltage
            && s.Name.StartsWith("CPU Core", StringComparison.OrdinalIgnoreCase),
        0.1,
        3.0);

    var cpuPower = CollectSensorValues(
        cpuSensors,
        s => s.SensorType == SensorType.Power,
        0.05,
        1000);

    // LibreHardwareMonitor отдельно обнаруживает общую память и SPD-данные модулей.
    // Реальная температура DIMM появится только при наличии термодатчика на планке
    // и успешном доступе к ней через SMBus.
    var memoryHardware = all
        .Where(h => h.HardwareType == HardwareType.Memory)
        .ToArray();

    // Total Memory и Virtual Memory — системные узлы. Для SPD берём только
    // реальные DIMM-устройства, которые MemoryGroup добавляет после опроса SMBus.
    var dimmHardware = memoryHardware
        .Where(h => h.Identifier.ToString().Contains("dimm", StringComparison.OrdinalIgnoreCase))
        .ToArray();

    var memoryModules = dimmHardware
        .Select(h => h.Name)
        .Where(name => !string.IsNullOrWhiteSpace(name))
        .Distinct(StringComparer.OrdinalIgnoreCase)
        .ToArray();

    // Температурные датчики некоторых модулей могут быть опубликованы драйвером
    // не на узле DIMM. Сначала собираем все Memory-узлы, а не только DIMM.
    var memorySensors = memoryHardware
        .SelectMany(h => h.Sensors.Select(sensor => new
        {
            HardwareName = h.Name,
            Identifier = h.Identifier.ToString(),
            IsDimm = h.Identifier.ToString().Contains("dimm", StringComparison.OrdinalIgnoreCase),
            Sensor = sensor
        }))
        .ToArray();

    var memoryTemperatures = memorySensors
        .Where(x => x.Sensor.SensorType == SensorType.Temperature
            && !x.Sensor.Name.Contains("Limit", StringComparison.OrdinalIgnoreCase)
            && !x.Sensor.Name.Contains("Resolution", StringComparison.OrdinalIgnoreCase))
        .Select(x => new
        {
            x.HardwareName,
            x.Sensor,
            Value = ValidNumber(x.Sensor, 0, 125)
        })
        .Where(x => x.Value.HasValue)
        .Select(x => new SensorReading(
            $"{x.HardwareName} · {LocalizeSensorName(x.Sensor.Name)}",
            x.Value!.Value))
        .ToArray();

    var memoryTimings = memorySensors
        .Where(x => x.Sensor.SensorType == SensorType.Timing)
        .Select(x => new
        {
            x.HardwareName,
            x.Sensor,
            Value = ValidNumber(x.Sensor, 0.01, 10000)
        })
        .Where(x => x.Value.HasValue)
        .Select(x => new SensorReading(
            $"{x.HardwareName} · {LocalizeSensorName(x.Sensor.Name)}",
            x.Value!.Value))
        .ToArray();

    var memoryModuleCapacities = memorySensors
        .Where(x => x.Sensor.SensorType == SensorType.Data
            && x.Sensor.Name.Contains("Capacity", StringComparison.OrdinalIgnoreCase))
        .Select(x => new
        {
            x.HardwareName,
            x.Sensor,
            Value = ValidNumber(x.Sensor, 1, 1_099_511_627_776)
        })
        .Where(x => x.Value.HasValue)
        .Select(x => new SensorReading(
            $"{x.HardwareName} · {LocalizeSensorName(x.Sensor.Name)}",
            x.Value!.Value))
        .ToArray();

    // SuperIO-контроллер Nuvoton публикует датчики платы отдельным Hardware-узлом.
    var boardSensors = all
        .Where(h => h.HardwareType == HardwareType.Motherboard
            || h.HardwareType == HardwareType.SuperIO
            || h.HardwareType == HardwareType.EmbeddedController)
        .SelectMany(h => h.Sensors.Select(sensor => new
        {
            HardwareName = h.Name,
            Sensor = sensor
        }))
        .ToArray();

    var motherboardTemperatures = boardSensors
        .Where(x => x.Sensor.SensorType == SensorType.Temperature
            && !x.Sensor.Name.Contains("CPU Core", StringComparison.OrdinalIgnoreCase))
        .Select(x => new
        {
            x.HardwareName,
            x.Sensor,
            Value = ValidNumber(x.Sensor, 15, 120)
        })
        .Where(x => x.Value.HasValue)
        .Select(x => new SensorReading(
            $"{LocalizeHardwareName(x.HardwareName)} · {LocalizeMotherboardTemperatureName(x.HardwareName, x.Sensor.Name)}",
            x.Value!.Value))
        .ToArray();

    var motherboardFans = boardSensors
        .Where(x => x.Sensor.SensorType == SensorType.Fan)
        .Select(x => new
        {
            x.HardwareName,
            x.Sensor,
            Value = ValidNumber(x.Sensor, 100, 10000)
        })
        .Where(x => x.Value.HasValue)
        .Select(x => new SensorReading(
            $"{LocalizeHardwareName(x.HardwareName)} · {LocalizeSensorName(x.Sensor.Name)}",
            x.Value!.Value))
        .ToArray();

    var motherboardVoltages = boardSensors
        .Where(x => x.Sensor.SensorType == SensorType.Voltage
            && !x.Sensor.Name.StartsWith("Voltage #", StringComparison.OrdinalIgnoreCase))
        .Select(x => new
        {
            x.HardwareName,
            x.Sensor,
            Value = ValidNumber(x.Sensor, 0.1, 20)
        })
        .Where(x => x.Value.HasValue)
        .Select(x => new SensorReading(
            $"{LocalizeHardwareName(x.HardwareName)} · {LocalizeSensorName(x.Sensor.Name)}",
            x.Value!.Value))
        .ToArray();

    var storageHardware = all
        .Where(h => h.HardwareType == HardwareType.Storage)
        .ToArray();

    var driveTemperatures = storageHardware
        .SelectMany(h => h.Sensors
            .Where(s => s.SensorType == SensorType.Temperature)
            .Select(s => new
            {
                HardwareName = h.Name,
                Sensor = s,
                Value = ValidTemperature(s)
            }))
        .Where(x => x.Value.HasValue)
        .Select(x => new SensorReading(
            $"{x.HardwareName} · {LocalizeSensorName(x.Sensor.Name)}",
            x.Value!.Value))
        .ToArray();

    var driveHealth = storageHardware
        .SelectMany(h => h.Sensors
            .Where(s =>
                s.Name.Contains("Life", StringComparison.OrdinalIgnoreCase) ||
                s.Name.Contains("Percentage Used", StringComparison.OrdinalIgnoreCase) ||
                s.Name.Contains("Available Spare", StringComparison.OrdinalIgnoreCase))
            .Select(s => new
            {
                HardwareName = h.Name,
                Sensor = s,
                Value = ValidNumber(s, 0, 100)
            }))
        .Where(x => x.Value.HasValue)
        .Select(x => new SensorReading(
            $"{x.HardwareName} · {LocalizeSensorName(x.Sensor.Name)}",
            x.Value!.Value))
        .ToArray();

    var drivePowerOnHours = storageHardware
        .SelectMany(h => h.Sensors
            .Where(s => s.Name.Contains("Power On Hours", StringComparison.OrdinalIgnoreCase))
            .Select(s => new
            {
                HardwareName = h.Name,
                Sensor = s,
                Value = ValidNumber(s, 0, 1_000_000)
            }))
        .Where(x => x.Value.HasValue)
        .Select(x => new SensorReading(
            $"{x.HardwareName} · {LocalizeSensorName(x.Sensor.Name)}",
            x.Value!.Value))
        .ToArray();

    var targetDrive = storageHardware.FirstOrDefault(item =>
        item.Name.Contains("Q2000MN", StringComparison.OrdinalIgnoreCase))
        ?? storageHardware.FirstOrDefault(item =>
            item.Name.Contains("NVMe", StringComparison.OrdinalIgnoreCase))
        ?? storageHardware.FirstOrDefault();

    double? diskTemperature = targetDrive?.Sensors.FirstOrDefault(sensor =>
        sensor.SensorType == SensorType.Temperature &&
        (sensor.Name.Contains("Composite", StringComparison.OrdinalIgnoreCase) ||
         sensor.Name.Contains("Temperature", StringComparison.OrdinalIgnoreCase))) is ISensor diskSensor
            ? ValidTemperature(diskSensor)
            : null;

    if (!diskTemperature.HasValue)
        diskTemperature = WindowsStorageTemperature.ReadFirstDeviceTemperature(out _);

    return new HardwareSnapshot
    {
        CpuTemperatureCelsius = cpuTemperature,
        DiskTemperatureCelsius = diskTemperature,
        CpuCoreTemperaturesCelsius = cpuCoreTemperatures,
        CpuCoreFrequenciesMhz = cpuCoreFrequencies,
        CpuThreadLoadsPercent = cpuThreadLoads,
        CpuVoltagesV = cpuVoltages,
        CpuPowerWatts = cpuPower,
        MemoryTemperaturesCelsius = memoryTemperatures,
        MemoryTimingsNs = memoryTimings,
        MemoryModuleCapacitiesBytes = memoryModuleCapacities,
        MemoryModules = memoryModules,
        MotherboardTemperaturesCelsius = motherboardTemperatures,
        MotherboardFanSpeedsRpm = motherboardFans,
        MotherboardVoltagesV = motherboardVoltages,
        DriveTemperaturesCelsius = driveTemperatures,
        DriveHealth = driveHealth,
        DrivePowerOnHours = drivePowerOnHours
    };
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
        // LibreHardwareMonitor can discover sensors asynchronously after Open().
        // Warm up once before Rust requests the first sample.
        // MemoryGroup retries SPD/SMBus discovery four times at 2.5-second
        // intervals. Wait for those retries before the first full sample.
        await Task.Delay(TimeSpan.FromSeconds(12));
        _ = ReadHardwareSnapshot(computer);

        // Диагностика памяти: показывает, какие DIMM/Memory-узлы и датчики
        // реально обнаружил LibreHardwareMonitor на этом компьютере.
        foreach (var memoryHardwareItem in AllHardware(computer.Hardware)
            .Where(h => h.HardwareType == HardwareType.Memory))
        {
            Console.Error.WriteLine(
                $"[XEON][RAM] {memoryHardwareItem.Name} | {memoryHardwareItem.Identifier}");
            foreach (var sensor in memoryHardwareItem.Sensors)
                Console.Error.WriteLine(
                    $"[XEON][RAM]   {sensor.SensorType}: {sensor.Name} = {sensor.Value?.ToString() ?? "null"}");
        }

        Console.Error.WriteLine($"[XEON][RAM] Process elevated: {IsProcessElevated()}");
        try
        {
            var ramReportLines = computer.GetReport()
                .Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries)
                .Where(line =>
                    line.Contains("Memory Report", StringComparison.OrdinalIgnoreCase) ||
                    line.Contains("Error while detecting memory", StringComparison.OrdinalIgnoreCase) ||
                    line.Contains("DIMM", StringComparison.OrdinalIgnoreCase) ||
                    line.Contains("SPD", StringComparison.OrdinalIgnoreCase) ||
                    line.Contains("SMBus", StringComparison.OrdinalIgnoreCase))
                .Take(40)
                .ToArray();

            foreach (var line in ramReportLines)
                Console.Error.WriteLine($"[XEON][RAM][REPORT] {line}");

            if (ramReportLines.Length == 0)
                Console.Error.WriteLine("[XEON][RAM][REPORT] LHM did not include a Memory Report section.");
        }
        catch (Exception error)
        {
            Console.Error.WriteLine($"[XEON][RAM][REPORT] Could not read LHM report: {error.Message}");
        }

        // Keep LibreHardwareMonitor open between CPU and storage temperature samples.
        string? request;
        while ((request = Console.ReadLine()) is not null)
        {
            if (!string.Equals(request.Trim(), "sample", StringComparison.OrdinalIgnoreCase))
                continue;

            try
            {
                var sample = ReadHardwareSnapshot(computer);
                Console.WriteLine(JsonSerializer.Serialize(new
                {
                    cpu_temperature_celsius = sample.CpuTemperatureCelsius,
                    disk_temperature_celsius = sample.DiskTemperatureCelsius,
                    cpu_core_temperatures_celsius = sample.CpuCoreTemperaturesCelsius,
                    cpu_core_frequencies_mhz = sample.CpuCoreFrequenciesMhz,
                    cpu_thread_loads_percent = sample.CpuThreadLoadsPercent,
                    cpu_voltages_v = sample.CpuVoltagesV,
                    cpu_power_w = sample.CpuPowerWatts,
                    memory_temperatures_celsius = sample.MemoryTemperaturesCelsius,
                    memory_timings_ns = sample.MemoryTimingsNs,
                    memory_module_capacities_bytes = sample.MemoryModuleCapacitiesBytes,
                    memory_modules = sample.MemoryModules,
                    motherboard_temperatures_celsius = sample.MotherboardTemperaturesCelsius,
                    motherboard_fan_speeds_rpm = sample.MotherboardFanSpeedsRpm,
                    motherboard_voltages_v = sample.MotherboardVoltagesV,
                    drive_temperatures_celsius = sample.DriveTemperaturesCelsius,
                    drive_health = sample.DriveHealth,
                    drive_power_on_hours = sample.DrivePowerOnHours
                }));
            }
            catch (Exception exception)
            {
                Console.Error.WriteLine(exception);
                Console.WriteLine(JsonSerializer.Serialize(HardwareSnapshot.Empty));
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
            Identifier = hardware.Identifier.ToString(),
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
            hardware = report,
            // Includes MemoryGroup's own report and any SMBus/SPD detection exception.
            computer_report = computer.GetReport()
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


internal sealed record SensorReading(
    [property: JsonPropertyName("name")] string Name,
    [property: JsonPropertyName("value")] double Value);

internal sealed class HardwareSnapshot
{
    [JsonPropertyName("cpu_temperature_celsius")]
    public double? CpuTemperatureCelsius { get; init; }

    [JsonPropertyName("disk_temperature_celsius")]
    public double? DiskTemperatureCelsius { get; init; }

    [JsonPropertyName("cpu_core_temperatures_celsius")]
    public SensorReading[] CpuCoreTemperaturesCelsius { get; init; } = Array.Empty<SensorReading>();

    [JsonPropertyName("cpu_core_frequencies_mhz")]
    public SensorReading[] CpuCoreFrequenciesMhz { get; init; } = Array.Empty<SensorReading>();

    [JsonPropertyName("cpu_thread_loads_percent")]
    public SensorReading[] CpuThreadLoadsPercent { get; init; } = Array.Empty<SensorReading>();

    [JsonPropertyName("cpu_voltages_v")]
    public SensorReading[] CpuVoltagesV { get; init; } = Array.Empty<SensorReading>();

    [JsonPropertyName("cpu_power_w")]
    public SensorReading[] CpuPowerWatts { get; init; } = Array.Empty<SensorReading>();

    [JsonPropertyName("memory_temperatures_celsius")]
    public SensorReading[] MemoryTemperaturesCelsius { get; init; } = Array.Empty<SensorReading>();

    [JsonPropertyName("memory_timings_ns")]
    public SensorReading[] MemoryTimingsNs { get; init; } = Array.Empty<SensorReading>();

    [JsonPropertyName("memory_module_capacities_bytes")]
    public SensorReading[] MemoryModuleCapacitiesBytes { get; init; } = Array.Empty<SensorReading>();

    [JsonPropertyName("memory_modules")]
    public string[] MemoryModules { get; init; } = Array.Empty<string>();

    [JsonPropertyName("motherboard_temperatures_celsius")]
    public SensorReading[] MotherboardTemperaturesCelsius { get; init; } = Array.Empty<SensorReading>();

    [JsonPropertyName("motherboard_fan_speeds_rpm")]
    public SensorReading[] MotherboardFanSpeedsRpm { get; init; } = Array.Empty<SensorReading>();

    [JsonPropertyName("motherboard_voltages_v")]
    public SensorReading[] MotherboardVoltagesV { get; init; } = Array.Empty<SensorReading>();

    [JsonPropertyName("drive_temperatures_celsius")]
    public SensorReading[] DriveTemperaturesCelsius { get; init; } = Array.Empty<SensorReading>();

    [JsonPropertyName("drive_health")]
    public SensorReading[] DriveHealth { get; init; } = Array.Empty<SensorReading>();

    [JsonPropertyName("drive_power_on_hours")]
    public SensorReading[] DrivePowerOnHours { get; init; } = Array.Empty<SensorReading>();

    public static HardwareSnapshot Empty => new();
}
