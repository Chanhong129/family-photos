using System.Reflection;

namespace BabyAlbum;

public static class AppVersion
{
    public static string Label { get; } = Read();

    private static string Read()
    {
        var raw = Assembly.GetExecutingAssembly()
            .GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion
            ?? "1.0.0";
        var plus = raw.IndexOf('+', StringComparison.Ordinal);
        return plus >= 0 ? raw[..plus] : raw;
    }
}
