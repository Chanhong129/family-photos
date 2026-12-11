using BabyAlbum.Logic;
using BabyAlbum.Models;

namespace BabyAlbum.Services;

public sealed class AvatarBook
{
    private readonly PhotoApi _api;
    private readonly Dictionary<string, UploaderAvatar> _saved = new(StringComparer.Ordinal);

    public AvatarBook(PhotoApi api) => _api = api;

    public event Action? Changed;

    public UploaderAvatar Resolve(string? name)
    {
        var key = (name ?? "").Trim();
        if (_saved.TryGetValue(key, out var saved)) return saved;
        return UploaderAvatars.For(key);
    }

    public async Task LoadAsync()
    {
        try
        {
            var page = await _api.GetAvatarsAsync();
            _saved.Clear();
            foreach (var item in page.Items)
            {
                if (!UploaderAvatars.Allowed(item.Icon, item.Color)) continue;
                _saved[item.Name] = new UploaderAvatar(item.Icon, item.Color.ToLowerInvariant());
            }
            Changed?.Invoke();
        }
        catch (ApiException) { }
    }

    public async Task SaveMineAsync(string icon, string color)
    {
        var saved = await _api.SaveAvatarAsync(icon, color);
        _saved[saved.Name] = new UploaderAvatar(saved.Icon, saved.Color.ToLowerInvariant());
        Changed?.Invoke();
    }
}
