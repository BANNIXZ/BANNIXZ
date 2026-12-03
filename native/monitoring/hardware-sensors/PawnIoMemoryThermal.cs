using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;

internal static class PawnIoMemoryThermal
{
    private const uint DeviceType = 41394u << 16;
    private const uint IoctlLoadBinary = DeviceType | (0x821u << 2);
    private const uint IoctlExecute = DeviceType | (0x841u << 2);
    private const int FunctionNameLength = 32;
    private const string ResourceName = "XEON.HardwareSensors.XeonE5v4MemoryThermal.amx";

    private static readonly object Sync = new();
    private static bool attempted;
    private static IntPtr device = IntPtr.Zero;
    private static bool moduleLoaded;
    private static string lastDiagnostics = "not_started";

    public static string Diagnostics => lastDiagnostics;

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

    private static bool EnsureLoaded()
    {
        if (moduleLoaded)
            return true;
        if (attempted)
            return false;

        attempted = true;
        device = CreateFileW(
            @"\\?\GLOBALROOT\Device\PawnIO",
            0xC0000000,  // GENERIC_READ | GENERIC_WRITE, required by PawnIO
            0x3,         // FILE_SHARE_READ | FILE_SHARE_WRITE
            IntPtr.Zero,
            3,           // OPEN_EXISTING
            0,
            IntPtr.Zero);

        if (device == new IntPtr(-1) || device == IntPtr.Zero)
        {
            int error = Marshal.GetLastWin32Error();
            device = IntPtr.Zero;
            lastDiagnostics = $"open_failed_win32_{error}";
            return false;
        }

        try
        {
            using Stream? stream = Assembly.GetExecutingAssembly()
                .GetManifestResourceStream(ResourceName);
            if (stream is null)
            {
                lastDiagnostics = "embedded_module_resource_missing";
                return false;
            }

            using var memory = new MemoryStream();
            stream.CopyTo(memory);
            byte[] module = memory.ToArray();

            moduleLoaded = DeviceIoControl(
                device, IoctlLoadBinary, module, (uint)module.Length,
                null, 0, out uint loadedBytes, IntPtr.Zero);

            lastDiagnostics = moduleLoaded
                ? $"module_loaded_bytes_{module.Length}_returned_{loadedBytes}"
                : Marshal.GetLastWin32Error() == 87
                    ? "custom_module_rejected_win32_87_unsigned_or_invalid_signature_blob"
                    : $"module_load_failed_win32_{Marshal.GetLastWin32Error()}";
            return moduleLoaded;
        }
        catch (Exception exception)
        {
            lastDiagnostics = $"module_exception_{exception.GetType().Name}_{exception.Message}";
            return false;
        }
    }

    public static double? TryReadAverageTemperatureCelsius()
    {
        lock (Sync)
        {
            if (!EnsureLoaded())
                return null;

            byte[] input = new byte[FunctionNameLength];
            Encoding.ASCII.GetBytes("ioctl_read_mem_thermal").CopyTo(input, 0);
            byte[] output = new byte[sizeof(long)];

            if (!DeviceIoControl(
                device, IoctlExecute, input, (uint)input.Length,
                output, (uint)output.Length, out uint bytesReturned, IntPtr.Zero)
                )
            {
                lastDiagnostics = $"execute_failed_win32_{Marshal.GetLastWin32Error()}";
                return null;
            }

            if (bytesReturned < sizeof(uint))
            {
                lastDiagnostics = $"execute_short_output_{bytesReturned}";
                return null;
            }

            uint report = BitConverter.ToUInt32(output, 0);
            int validChannels = 0;
            int maxChannelTemperature = 0;

            // Intel E5 v4 reports one byte per channel. Zero and 0xFF mean
            // unavailable; only plausible physical temperatures are accepted.
            for (int channel = 0; channel < 4; channel++)
            {
                int value = (int)((report >> (channel * 8)) & 0xFF);
                if (value is >= 1 and <= 100)
                {
                    maxChannelTemperature = Math.Max(maxChannelTemperature, value);
                    validChannels++;
                }
            }

            lastDiagnostics = $"ok_raw_0x{report:X8}_channels_{validChannels}_bytes_{bytesReturned}";
            // Each byte is already the maximum across ranks on that channel.
            // The system-wide value is therefore the hottest valid channel.
            return validChannels > 0
                ? maxChannelTemperature
                : null;
        }
    }
}
