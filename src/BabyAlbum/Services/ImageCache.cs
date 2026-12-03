using Microsoft.JSInterop;

namespace BabyAlbum.Services;

public sealed class ImageCache
{
    private readonly PhotoApi _api;
    private readonly IJSRuntime _js;
    private readonly Dictionary<string, string> _urls = new();
    private readonly Dictionary<string, Task<string?>> _inflight = new();

    public ImageCache(PhotoApi api, IJSRuntime js)
    {
        _api = api;
        _js = js;
    }

    public Task<string?> GetUrlAsync(string id, string variant)
    {
        var key = id + "\n" + variant;
        if (_urls.TryGetValue(key, out var cached)) return Task.FromResult<string?>(cached);
        if (_inflight.TryGetValue(key, out var pending)) return pending;
        var task = LoadAsync(id, variant, key);
        _inflight[key] = task;
        return task;
    }

    private async Task<string?> LoadAsync(string id, string variant, string key)
    {
        try
        {
            var file = await _api.GetFileAsync(id, variant);
            if (file is null || file.Bytes.Length == 0) return null;
            var url = await _js.InvokeAsync<string>("babyAlbum.objectUrl", file.Bytes, file.ContentType);
            _urls[key] = url;
            return url;
        }
        finally
        {
            _inflight.Remove(key);
        }
    }
}
