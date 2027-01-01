namespace BabyAlbum.Services;

public sealed class FamilyCodeHandler : DelegatingHandler
{
    private readonly LocalSettings _settings;

    public FamilyCodeHandler(LocalSettings settings) => _settings = settings;

    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        if (!string.IsNullOrEmpty(_settings.AccessCode))
        {
            request.Headers.Remove("X-Family-Code");
            request.Headers.TryAddWithoutValidation("X-Family-Code", _settings.AccessCode);
        }
        if (!string.IsNullOrEmpty(_settings.DeviceId))
        {
            request.Headers.Remove("X-Device-Id");
            request.Headers.TryAddWithoutValidation("X-Device-Id", _settings.DeviceId);
        }
        AddHint(request, "X-Device-UA", _settings.DeviceUa);
        AddHint(request, "X-Device-Model", _settings.DeviceModel);
        AddHint(request, "X-Device-Platform", _settings.DevicePlatform);
        AddHint(request, "X-Device-Platform-Version", _settings.DevicePlatformVersion);
        if (!string.IsNullOrEmpty(_settings.SessionToken))
        {
            request.Headers.Remove("X-Session-Token");
            request.Headers.TryAddWithoutValidation("X-Session-Token", _settings.SessionToken);
        }
        return base.SendAsync(request, cancellationToken);
    }

    private static void AddHint(HttpRequestMessage request, string name, string value)
    {
        if (string.IsNullOrEmpty(value)) return;
        request.Headers.Remove(name);
        request.Headers.TryAddWithoutValidation(name, value);
    }
}
