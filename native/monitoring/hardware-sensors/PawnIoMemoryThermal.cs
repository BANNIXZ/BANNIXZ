using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;

internal sealed record DimmTemperatureReading(
    byte Address,
    ushort ManufacturerId,
    ushort DeviceId,
    double TemperatureCelsius);

internal static class PawnIoMemoryThermal
{
    private const uint DeviceType = 41394u << 16;
    private const uint IoctlLoadBinary = DeviceType | (0x821u << 2);
    private const uint IoctlExecute = DeviceType | (0x841u << 2);
    private const int FunctionNameLength = 32;
    // Keep a busy SMBus from freezing the complete temperature sample.
    // Failed reads are retried on the next monitoring cycle.
    private const int SmbusMutexTimeoutMs = 10;
    private const string ResourceName = "XEON.HardwareSensors.SmbusI801.bin";
    private const string SmbusMutexName = @"Global\Access_SMBUS.HTP.Method";

    private sealed record DimmSensor(byte Address, ushort ManufacturerId, ushort DeviceId);

    private static readonly object Sync = new();
    private static readonly List<DimmSensor> DimmSensors = new();
    private static readonly List<DimmTemperatureReading> CurrentReadings = new();

    private static IntPtr device = IntPtr.Zero;
    private static Mutex? smbusMutex;
    private static bool moduleLoaded;
    private static bool controllerVerified;
    private static DateTime nextLoadAttemptUtc = DateTime.MinValue;
    private static DateTime nextDiscoveryAttemptUtc = DateTime.MinValue;
    private static string lastDiagnostics = "not_started";
    private static string lastSmbusError = "none";

    public static string Diagnostics
    {
        get
        {
            lock (Sync)
                return $"{lastDiagnostics}; last_smbus={lastSmbusError}";
        }
    }

    public static string Status
    {
        get
        {
            lock (Sync)
            {
                if (CurrentReadings.Count > 0)
                    return $"Датчиков DIMM: {CurrentReadings.Count}";

                if (lastSmbusError == "global_smbus_mutex_timeout")
                    return "Шина SMBus занята другим процессом; повторяем опрос";

                if (lastDiagnostics == "not_started")
                    return "Ожидание опроса датчиков памяти";

                if (lastDiagnostics.StartsWith("pawnio_open_failed_win32_", StringComparison.Ordinal))
                    return "PawnIO не открылся: драйвер недоступен";

                if (lastDiagnostics.StartsWith("signed_smbusi801_resource_missing", StringComparison.Ordinal))
                    return "Встроенный модуль Intel SMBus не найден";

                if (lastDiagnostics.StartsWith("signed_smbusi801_load_failed_win32_", StringComparison.Ordinal))
                    return "PawnIO не загрузил модуль Intel SMBus";

                if (lastDiagnostics.StartsWith("smbusi801_identity_failed_win32_", StringComparison.Ordinal))
                    return "Контроллер Intel SMBus не прошёл проверку";

                if (lastDiagnostics.StartsWith("smbusi801_discovery_count_0", StringComparison.Ordinal))
                    return "TSOD-датчики температуры памяти не обнаружены";

                if (lastDiagnostics.StartsWith("dimm_tsod_read_failed", StringComparison.Ordinal))
                    return "Датчики DIMM найдены, но чтение температуры не удалось";

                if (lastDiagnostics.StartsWith("ok_dimm_tsod_count_", StringComparison.Ordinal))
                    return $"Датчиков DIMM: {CurrentReadings.Count}";

                if (lastDiagnostics.StartsWith("smbusi801_ready", StringComparison.Ordinal) ||
                    lastDiagnostics.StartsWith("smbusi801_discovery_count_", StringComparison.Ordinal))
                    return "Контроллер найден, идёт поиск датчиков DIMM";

                return "Проверка датчиков памяти";
            }
        }
    }

    public static IReadOnlyList<DimmTemperatureReading> SensorReadings
    {
        get
        {
            lock (Sync)
                return CurrentReadings.ToArray();
        }
    }

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr CreateFileW(
        string fileName, uint desiredAccess, uint shareMode, IntPtr securityAttributes,
        uint creationDisposition, uint flagsAndAttributes, IntPtr templateFile);

    [DllImport("kernel32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool DeviceIoControl(
        IntPtr device, uint controlCode, byte[]? input, uint inputSize,
        byte[]? output, uint outputSize, out uint bytesReturned, IntPtr overlapped);

    [DllImport("kernel32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool CloseHandle(IntPtr handle);

    private static void CloseDevice()
    {
        if (device != IntPtr.Zero && device != new IntPtr(-1))
            CloseHandle(device);

        device = IntPtr.Zero;
        moduleLoaded = false;
        controllerVerified = false;
    }

    private static bool EnsureLoaded()
    {
        if (moduleLoaded && controllerVerified)
            return true;

        if (DateTime.UtcNow < nextLoadAttemptUtc)
            return false;

        nextLoadAttemptUtc = DateTime.UtcNow.AddSeconds(5);
        CloseDevice();

        device = CreateFileW(
            @"\\?\GLOBALROOT\Device\PawnIO",
            0xC0000000,
            0x3,
            IntPtr.Zero,
            3,
            0,
            IntPtr.Zero);

        if (device == new IntPtr(-1) || device == IntPtr.Zero)
        {
            int error = Marshal.GetLastWin32Error();
            device = IntPtr.Zero;
            lastDiagnostics = $"pawnio_open_failed_win32_{error}";
            return false;
        }

        try
        {
            using Stream? stream = Assembly.GetExecutingAssembly()
                .GetManifestResourceStream(ResourceName);

            if (stream is null)
            {
                lastDiagnostics = "signed_smbusi801_resource_missing";
                CloseDevice();
                return false;
            }

            using var memory = new MemoryStream();
            stream.CopyTo(memory);
            byte[] signedModule = memory.ToArray();

            // This is the upstream signature-wrapped .bin, not a raw .amx.
            moduleLoaded = DeviceIoControl(
                device,
                IoctlLoadBinary,
                signedModule,
                (uint)signedModule.Length,
                null,
                0,
                out _,
                IntPtr.Zero);

            if (!moduleLoaded)
            {
                int error = Marshal.GetLastWin32Error();
                lastDiagnostics = $"signed_smbusi801_load_failed_win32_{error}";
                CloseDevice();
                return false;
            }

            // The module's main() locates and validates the Intel I801 SMBus
            // controller. ioctl_identity confirms that it initialized.
            if (!Execute("ioctl_identity", Array.Empty<long>(), 3, out long[] identity)
                || identity.Length < 3)
            {
                lastDiagnostics = $"smbusi801_identity_failed_win32_{Marshal.GetLastWin32Error()}";
                CloseDevice();
                return false;
            }

            controllerVerified = true;
            lastDiagnostics =
                $"smbusi801_ready_type_0x{unchecked((ulong)identity[0]):X16}_base_0x{unchecked((ulong)identity[1]):X16}_pci_0x{unchecked((ulong)identity[2]):X16}";
            return true;
        }
        catch (Exception exception)
        {
            lastDiagnostics = $"pawnio_exception_{exception.GetType().Name}_{exception.Message}";
            CloseDevice();
            return false;
        }
    }

    private static bool Execute(
        string functionName,
        long[] input,
        int outputCount,
        out long[] output)
    {
        output = Array.Empty<long>();

        if (device == IntPtr.Zero || outputCount < 0)
            return false;

        byte[] totalInput = new byte[FunctionNameLength + input.Length * sizeof(long)];
        byte[] functionBytes = Encoding.ASCII.GetBytes(functionName);
        Buffer.BlockCopy(
            functionBytes,
            0,
            totalInput,
            0,
            Math.Min(FunctionNameLength - 1, functionBytes.Length));

        if (input.Length > 0)
        {
            Buffer.BlockCopy(
                input,
                0,
                totalInput,
                FunctionNameLength,
                input.Length * sizeof(long));
        }

        byte[] outputBytes = new byte[outputCount * sizeof(long)];

        if (!DeviceIoControl(
            device,
            IoctlExecute,
            totalInput,
            (uint)totalInput.Length,
            outputBytes,
            (uint)outputBytes.Length,
            out uint bytesReturned,
            IntPtr.Zero))
        {
            int error = Marshal.GetLastWin32Error();
            lastSmbusError = $"{functionName}_win32_{error}";
            return false;
        }

        int returnedWords = (int)(bytesReturned / sizeof(long));
        output = new long[returnedWords];

        if (bytesReturned > 0)
            Buffer.BlockCopy(outputBytes, 0, output, 0, (int)bytesReturned);

        return true;
    }

    private static Mutex GetSmbusMutex()
    {
        return smbusMutex ??= new Mutex(false, SmbusMutexName);
    }

    private static bool TryReadSmbusWord(byte address, byte register, out ushort value)
    {
        value = 0;
        Mutex? mutex = null;
        bool ownsMutex = false;

        try
        {
            mutex = GetSmbusMutex();

            try
            {
                ownsMutex = mutex.WaitOne(SmbusMutexTimeoutMs);
            }
            catch (AbandonedMutexException)
            {
                ownsMutex = true;
            }

            if (!ownsMutex)
            {
                lastSmbusError = "global_smbus_mutex_timeout";
                return false;
            }

            // ioctl_smbus_xfer(address, read=1, register, WORD_DATA=3).
            // No SPD or TSOD write transactions are issued by XEON HUB.
            long[] arguments = [address, 1, register, 3];

            if (!Execute("ioctl_smbus_xfer", arguments, 1, out long[] result)
                || result.Length < 1)
            {
                return false;
            }

            // JC-42.4 TSOD registers are 16-bit big-endian. The I801 SMBus
            // word-data response is returned as a little-endian 16-bit word.
            ushort littleEndian = (ushort)(result[0] & 0xFFFF);
            value = (ushort)((littleEndian >> 8) | (littleEndian << 8));
            lastSmbusError = "none";
            return true;
        }
        catch (Exception exception)
        {
            lastSmbusError = $"smbus_exception_{exception.GetType().Name}";
            return false;
        }
        finally
        {
            if (ownsMutex)
                mutex?.ReleaseMutex();
        }
    }

    private static bool TryDecodeTsodTemperature(ushort register, out double temperature)
    {
        // JC-42.4 temperature register: bits 12:0 are signed two's-complement
        // with a 1/16 °C LSB; bits 15:13 are alarm flags.
        int signedValue = register & 0x1FFF;
        if ((signedValue & 0x1000) != 0)
            signedValue -= 0x2000;

        temperature = signedValue / 16.0;
        return double.IsFinite(temperature)
            && temperature >= -20.0
            && temperature <= 125.0;
    }

    private static void DiscoverDimmSensors()
    {
        var discovered = new List<DimmSensor>();

        // JEDEC JC-42.4 TSOD addresses are 0x18 through 0x1F.
        for (byte address = 0x18; address <= 0x1F; address++)
        {
            if (!TryReadSmbusWord(address, 0x06, out ushort manufacturerId)
                || manufacturerId is 0x0000 or 0xFFFF)
                continue;

            if (!TryReadSmbusWord(address, 0x07, out ushort deviceId)
                || deviceId is 0x0000 or 0xFFFF)
                continue;

            if (!TryReadSmbusWord(address, 0x05, out ushort temperatureRegister)
                || !TryDecodeTsodTemperature(temperatureRegister, out _))
                continue;

            discovered.Add(new DimmSensor(address, manufacturerId, deviceId));
        }

        DimmSensors.Clear();
        DimmSensors.AddRange(discovered);
        nextDiscoveryAttemptUtc = DateTime.UtcNow.AddSeconds(
            discovered.Count == 0 ? 5 : 60);

        string addresses = discovered.Count == 0
            ? "none"
            : string.Join("_", discovered.Select(sensor => $"0x{sensor.Address:X2}"));

        lastDiagnostics = $"smbusi801_discovery_count_{discovered.Count}_addresses_{addresses}";
    }

    public static double? TryReadMaximumTemperatureCelsius()
    {
        lock (Sync)
        {
            if (!EnsureLoaded())
                return null;

            if (DimmSensors.Count == 0 && DateTime.UtcNow >= nextDiscoveryAttemptUtc)
                DiscoverDimmSensors();

            if (DimmSensors.Count == 0)
                return null;

            var updated = new List<DimmTemperatureReading>();

            foreach (DimmSensor sensor in DimmSensors)
            {
                if (!TryReadSmbusWord(sensor.Address, 0x05, out ushort temperatureRegister))
                    continue;

                if (!TryDecodeTsodTemperature(temperatureRegister, out double temperature))
                    continue;

                updated.Add(new DimmTemperatureReading(
                    sensor.Address,
                    sensor.ManufacturerId,
                    sensor.DeviceId,
                    Math.Round(temperature, 2)));
            }

            CurrentReadings.Clear();
            CurrentReadings.AddRange(updated);

            if (updated.Count == 0)
            {
                DimmSensors.Clear();
                nextDiscoveryAttemptUtc = DateTime.UtcNow.AddSeconds(5);
                lastDiagnostics = "dimm_tsod_read_failed_retry_in_5s";
                return null;
            }

            lastSmbusError = "none";
            double maximum = updated.Max(sensor => sensor.TemperatureCelsius);
            string readings = string.Join(
                "_",
                updated.Select(sensor =>
                    $"0x{sensor.Address:X2}_{sensor.TemperatureCelsius:F2}C"));

            lastDiagnostics =
                $"ok_dimm_tsod_count_{updated.Count}_max_{maximum:F2}C_{readings}";

            return maximum;
        }
    }
}
