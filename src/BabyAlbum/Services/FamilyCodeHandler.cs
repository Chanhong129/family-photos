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
        return base.SendAsync(request, cancellationToken);
    }
}
