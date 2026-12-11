using BabyAlbum.Logic;
using BabyAlbum.Models;

namespace BabyAlbum.Services;

/// <summary>피드와 격자가 같이 쓰는 사진 목록입니다. 묶음은 여기서만 만듭니다.</summary>
public sealed class AlbumLibrary
{
    private readonly PhotoApi _api;
    private readonly BrowseState _browse;
    private readonly SemaphoreSlim _gate = new(1, 1);

    public AlbumLibrary(PhotoApi api, BrowseState browse)
    {
        _api = api;
        _browse = browse;
    }

    public IReadOnlyList<PhotoDto> Items => _browse.Album;
    public bool Loaded => _browse.AlbumLoaded;
    public bool HasMore => _browse.AlbumHasMore;
    public bool Loading { get; private set; }

    /// <summary>다음 페이지가 없을 때까지 이어서 받습니다. 피드는 그 전에 묶음을 그리지 않습니다.</summary>
    public async Task LoadAllAsync()
    {
        await _gate.WaitAsync();
        Loading = true;
        try
        {
            for (var guard = 0; guard < 200 && _browse.AlbumHasMore; guard++)
            {
                var before = _browse.Album.Count;
                await FetchPageAsync(60);
                if (!_browse.AlbumHasMore || _browse.Album.Count == before) return;
            }
        }
        finally
        {
            Loading = false;
            _gate.Release();
        }
    }

    public async Task LoadMoreAsync(int pageSize)
    {
        await _gate.WaitAsync();
        Loading = true;
        try
        {
            await FetchPageAsync(pageSize);
        }
        finally
        {
            Loading = false;
            _gate.Release();
        }
    }

    private async Task FetchPageAsync(int pageSize)
    {
        if (!_browse.AlbumHasMore) return;
        var page = await _api.ListAsync(null, _browse.AlbumCursor, pageSize, "desc", "taken");
        foreach (var photo in page.Items)
            _browse.Album.Add(_browse.Adopt(photo));
        _browse.AlbumCursor = page.NextCursor;
        _browse.AlbumHasMore = page.NextCursor is not null;
        _browse.AlbumLoaded = true;
    }

    /// <summary>격자에서 고른 묶음이 목록에 들어올 때까지 다음 페이지를 받습니다.</summary>
    public async Task EnsureGroupAsync(string key)
    {
        for (var attempt = 0; attempt < 40; attempt++)
        {
            if (Groups().Any(group => group.Key == key) || !_browse.AlbumHasMore) return;
            var before = _browse.Album.Count;
            await LoadMoreAsync(24);
            if (_browse.Album.Count == before) return;
        }
    }

    /// <summary>
    /// 그 날짜의 묶음이 목록에 들어올 때까지 다음 페이지를 받습니다.
    /// 피드에서 맨 위에 오는 묶음의 키를 돌려줍니다.
    /// </summary>
    public async Task<string?> EnsureDateAsync(string date)
    {
        var day = date.Trim();
        for (var attempt = 0; attempt < 40; attempt++)
        {
            var key = FirstOnDate(day);
            if (key is not null || !_browse.AlbumHasMore) return key;
            if (_browse.Album.Count > 0 && string.CompareOrdinal(_browse.Album[^1].TakenDate, day) < 0) return null;
            var before = _browse.Album.Count;
            await LoadMoreAsync(24);
            if (_browse.Album.Count == before) return FirstOnDate(day);
        }
        return FirstOnDate(day);
    }

    private string? FirstOnDate(string date)
    {
        foreach (var group in Groups())
        {
            if (group.Items.Count > 0 && group.Items[0].TakenDate == date) return group.Key;
        }
        return null;
    }

    public List<AlbumGroup> Groups()
    {
        var items = _browse.Album;
        var arranged = PhotoGroups.Arrange(
            items.Select(item => item.MemberId).ToList(),
            items.Select(item => item.UploaderName).ToList(),
            items.Select(item => item.TakenDate).ToList(),
            items.Select(item => item.TakenAt).ToList(),
            items.Select(item => item.BatchId).ToList(),
            items.Select(item => item.SortOrder).ToList());
        var groups = new List<AlbumGroup>(arranged.Count);
        foreach (var indexes in arranged)
        {
            var photos = indexes.Select(index => items[index]).ToList();
            var first = photos[0];
            groups.Add(new AlbumGroup(PhotoGroups.GroupKey(first.BatchId, first.MemberId, first.UploaderName, first.TakenDate), photos));
        }
        return groups;
    }
}

public sealed record AlbumGroup(string Key, List<PhotoDto> Items);
