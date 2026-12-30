using Microsoft.JSInterop;

namespace BabyAlbum.Services;

public sealed class ImageCache
{
    private readonly PhotoApi _api;
    private readonly IJSRuntime _js;
    private readonly Dictionary<string, string> _urls = new();
    private readonly Dictionary<string, Task<string?>> _inflight = new();
    private readonly Dictionary<string, int> _stamps = new();

    public int Stamp(string? id) => id is not null && _stamps.TryGetValue(id, out var stamp) ? stamp : 0;

    public ImageCache(PhotoApi api, IJSRuntime js)
    {
        _api = api;
        _js = js;
    }

    public bool TryGetUrl(string id, string variant, out string url)
    {
        var key = id + "\n" + variant + "\n" + Stamp(id);
        return _urls.TryGetValue(key, out url!);
    }

    public Task PrefetchAsync(string id, string variant) => GetUrlAsync(id, variant);

    public Task<string?> GetUrlAsync(string id, string variant)
    {
        var key = id + "\n" + variant + "\n" + Stamp(id);
        if (_urls.TryGetValue(key, out var cached)) return Task.FromResult<string?>(cached);
        if (_inflight.TryGetValue(key, out var pending)) return pending;
        var task = LoadAsync(id, variant, key);
        _inflight[key] = task;
        return task;
    }

    public async Task ForgetAsync(string id)
    {
        _stamps[id] = Stamp(id) + 1;
        foreach (var variant in new[] { "display", "thumb", "original" })
        {
            var key = id + "\n" + variant + "\n" + (Stamp(id) - 1);
            if (_urls.Remove(key, out var url))
                await _js.InvokeVoidAsync("babyAlbum.revokeUrl", url);
        }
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
