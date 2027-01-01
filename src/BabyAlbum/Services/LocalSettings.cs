using System.Text.Json.Serialization;
using BabyAlbum.Logic;
using BabyAlbum.Models;

namespace BabyAlbum.Services;

public sealed class DeviceHints
{
    [JsonPropertyName("ua")] public string Ua { get; set; } = "";
    [JsonPropertyName("model")] public string Model { get; set; } = "";
    [JsonPropertyName("platform")] public string Platform { get; set; } = "";
    [JsonPropertyName("platformVersion")] public string PlatformVersion { get; set; } = "";
}

public sealed class BootInfo
{
    [JsonPropertyName("theme")] public string Theme { get; set; } = "system";
    [JsonPropertyName("name")] public string Name { get; set; } = "";
    [JsonPropertyName("code")] public string Code { get; set; } = "";
    [JsonPropertyName("introSeen")] public bool IntroSeen { get; set; }
    [JsonPropertyName("device")] public string Device { get; set; } = "";
    [JsonPropertyName("session")] public string Session { get; set; } = "";
}

public sealed class LocalSettings
{
    public string Theme { get; private set; } = "system";
    public string UploaderName { get; private set; } = "";
    public string AccessCode { get; private set; } = "";
    public bool IntroSeen { get; private set; }
    public bool Unlocked { get; private set; }
    public bool AccessCodeRequired { get; private set; } = true;
    public long StorageLimitBytes { get; private set; } = 10_200_547_328;
    public DateOnly BirthDate { get; private set; } = new(2026, 8, 14);
    public string ChildName { get; private set; } = "딸";
    public string AppName { get; private set; } = "이솔 이야기";
    public string DeviceId { get; private set; } = "";
    public string DeviceUa { get; private set; } = "";
    public string DeviceModel { get; private set; } = "";
    public string DevicePlatform { get; private set; } = "";
    public string DevicePlatformVersion { get; private set; } = "";
    public string SessionToken { get; private set; } = "";
    public string MemberId { get; private set; } = "";
    public bool IsAdmin { get; private set; }
    public bool AdminEnabled { get; private set; }
    public string ApiBase { get; set; } = "/";
    public string? ConfigError { get; private set; }

    public event Action? Changed;

    public void ApplyBoot(BootInfo boot)
    {
        Theme = string.IsNullOrWhiteSpace(boot.Theme) ? "system" : boot.Theme;
        UploaderName = boot.Name?.Trim() ?? "";
        AccessCode = boot.Code?.Trim() ?? "";
        IntroSeen = boot.IntroSeen;
        DeviceId = boot.Device?.Trim().ToLowerInvariant() ?? "";
        SessionToken = boot.Session?.Trim() ?? "";
    }

    public void ApplyDeviceHints(DeviceHints hints)
    {
        DeviceUa = hints.Ua?.Trim() ?? "";
        DeviceModel = hints.Model?.Trim() ?? "";
        DevicePlatform = hints.Platform?.Trim() ?? "";
        DevicePlatformVersion = hints.PlatformVersion?.Trim() ?? "";
    }

    public bool CanEdit(string? ownerMemberId, string? legacyName) =>
        IsAdmin
        || (!string.IsNullOrEmpty(ownerMemberId) && string.Equals(ownerMemberId, MemberId, StringComparison.OrdinalIgnoreCase))
        || (string.IsNullOrEmpty(ownerMemberId) && !string.IsNullOrEmpty(legacyName) && legacyName == UploaderName);

    public bool CanDelete(string? ownerMemberId, string? uploaderName) =>
        PhotoAccess.CanDelete(IsAdmin, MemberId, UploaderName, ownerMemberId, uploaderName);

    public void ApplySession(SessionState state)
    {
        MemberId = state.Member.Id;
        UploaderName = state.Member.Name;
        IsAdmin = state.Admin;
        Unlocked = true;
        Changed?.Invoke();
    }

    public void RememberSession(string token)
    {
        SessionToken = token;
    }

    public void ClearSession()
    {
        SessionToken = "";
        MemberId = "";
        IsAdmin = false;
        Unlocked = false;
        Changed?.Invoke();
    }

    public void ApplyConfig(AppConfig config)
    {
        AccessCodeRequired = config.AccessCodeRequired;
        if (config.StorageLimitBytes > 0) StorageLimitBytes = config.StorageLimitBytes;
        if (DateOnly.TryParse(config.BirthDate, out var birth)) BirthDate = birth;
        if (!string.IsNullOrWhiteSpace(config.AppName)) AppName = config.AppName;
        AdminEnabled = config.AdminEnabled;
        if (!AccessCodeRequired) Unlocked = true;
        ConfigError = null;
    }

    public void SetConfigError(string message)
    {
        ConfigError = message;
        AccessCodeRequired = true;
        Unlocked = false;
    }

    public void RememberCode(string code)
    {
        AccessCode = code.Trim();
        Unlocked = true;
        ConfigError = null;
        Changed?.Invoke();
    }

    public void MarkLocked()
    {
        if (!AccessCodeRequired) return;
        if (!Unlocked && AccessCode.Length == 0) return;
        AccessCode = "";
        Unlocked = false;
        Changed?.Invoke();
    }

    public void SetUnlocked(bool unlocked) => Unlocked = unlocked;

    public void RememberName(string name)
    {
        UploaderName = name.Trim();
        Changed?.Invoke();
    }

    public void RememberTheme(string theme)
    {
        Theme = theme;
        Changed?.Invoke();
    }

    public void ApplyFamily(string? birthDate, string? childName)
    {
        if (DateOnly.TryParse(birthDate, out var birth)) BirthDate = birth;
        if (!string.IsNullOrWhiteSpace(childName)) ChildName = childName.Trim();
        Changed?.Invoke();
    }

    public void RememberIntro()
    {
        if (IntroSeen) return;
        IntroSeen = true;
        Changed?.Invoke();
    }
}
