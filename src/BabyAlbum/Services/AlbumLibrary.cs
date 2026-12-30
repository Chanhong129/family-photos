using BabyAlbum.Logic;
using BabyAlbum.Models;

namespace BabyAlbum.Services;

/// <summary>피드와 격자가 같이 쓰는 사진 목록입니다. 묶음은 여기서만 만듭니다.</summary>
public sealed class AlbumLibrary
{
    private readonly PhotoApi _api;
    private readonly BrowseState _browse;
    private readonly SemaphoreSlim _gate = new(1, 1);
    private readonly HashSet<string> _explicitDates = new(StringComparer.Ordinal);
    private readonly HashSet<string> _prefixIds = new(StringComparer.Ordinal);
    private bool _prefixStarted;
    private string? _prefixOldestDate;

    public AlbumLibrary(PhotoApi api, BrowseState browse)
    {
        _api = api;
        _browse = browse;
        _browse.ListsForgotten += ResetWindow;
    }

    public IReadOnlyList<PhotoDto> Items => _browse.Album;
    public bool Loaded => _browse.AlbumLoaded;
    public bool HasMore => _browse.AlbumHasMore;
    public bool Loading { get; private set; }
    public bool PrefixStarted => _prefixStarted;
    public int PrefixCount => _prefixIds.Count;
    public string? Cursor => _browse.AlbumCursor;

    /// <summary>다음 페이지가 없을 때까지 이어서 받습니다.</summary>
    public async Task LoadAllAsync()
    {
        await _gate.WaitAsync();
        Loading = true;
        try
        {
            for (var guard = 0; guard < 200 && _browse.AlbumHasMore; guard++)
            {
                var cursorBefore = _browse.AlbumCursor;
                var started = _prefixStarted;
                await FetchPageAsync(60);
                if (!_browse.AlbumHasMore) return;
                if (started && string.Equals(_browse.AlbumCursor, cursorBefore, StringComparison.Ordinal)) return;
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

    /// <summary>달력에서 고른 날의 사진을 먼저 받습니다. 피드가 전체 목록을 기다리지 않게 합니다.</summary>
    public async Task LoadDateAsync(string date)
    {
        var day = date.Trim();
        if (day.Length != 10) return;
        await _gate.WaitAsync();
        Loading = true;
        try
        {
            if (_explicitDates.Contains(day)) return;
            string? cursor = null;
            for (var guard = 0; guard < 20; guard++)
            {
                var page = await _api.ListAsync(day, cursor, 60, "desc", "taken");
                Merge(page.Items);
                cursor = page.NextCursor;
                if (cursor is null) break;
            }
            _explicitDates.Add(day);
            _browse.AlbumLoaded = true;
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
        Merge(page.Items);
        foreach (var photo in page.Items) _prefixIds.Add(photo.Id);
        _browse.AlbumCursor = page.NextCursor;
        _browse.AlbumHasMore = page.NextCursor is not null;
        _browse.AlbumLoaded = true;
        _prefixStarted = true;
        if (page.Items.Count > 0)
            _prefixOldestDate = page.Items[^1].TakenDate;
        MarkPrefixDates(page.Items, _browse.AlbumHasMore);
    }

    private void Merge(IEnumerable<PhotoDto> photos)
    {
        var known = new HashSet<string>(_browse.Album.Select(item => item.Id), StringComparer.Ordinal);
        foreach (var photo in photos)
        {
            var kept = _browse.Adopt(photo);
            if (known.Add(kept.Id)) _browse.Album.Add(kept);
        }
        _browse.Album.Sort(CompareNewestFirst);
    }

    private void MarkPrefixDates(IReadOnlyList<PhotoDto> page, bool hasMore)
    {
        if (page.Count == 0) return;
        var boundary = page[^1].TakenDate;
        foreach (var photo in page)
        {
            if (!hasMore || !string.Equals(photo.TakenDate, boundary, StringComparison.Ordinal))
                _explicitDates.Add(photo.TakenDate);
        }
        if (!hasMore)
        {
            foreach (var photo in _browse.Album)
                _explicitDates.Add(photo.TakenDate);
        }
    }

    /// <summary>격자에서 고른 묶음이 목록에 들어올 때까지 다음 페이지를 받습니다.</summary>
    public async Task EnsureGroupAsync(string key)
    {
        for (var attempt = 0; attempt < 40; attempt++)
        {
            if (Groups().Any(group => group.Key == key) || !_browse.AlbumHasMore) return;
            var cursorBefore = _browse.AlbumCursor;
            var started = _prefixStarted;
            await LoadMoreAsync(24);
            if (started && string.Equals(_browse.AlbumCursor, cursorBefore, StringComparison.Ordinal)) return;
        }
    }

    /// <summary>
    /// 그 날짜의 묶음이 목록에 들어올 때까지 받습니다.
    /// 피드에서 맨 위에 오는 묶음의 키를 돌려줍니다.
    /// </summary>
    public async Task<string?> EnsureDateAsync(string date)
    {
        var day = date.Trim();
        await LoadDateAsync(day);
        return FirstOnDate(day);
    }

    public bool DateIsComplete(string date) =>
        FeedWindow.DateIsComplete(date, _explicitDates, _prefixStarted, _browse.AlbumHasMore, _prefixOldestDate);

    private string? FirstOnDate(string date)
    {
        foreach (var group in FeedGroups())
        {
            if (group.Items.Count > 0 && group.Items[0].TakenDate == date) return group.Key;
        }
        return null;
    }

    public List<AlbumGroup> Groups() => Arrange(_browse.Album);

    /// <summary>격자는 최신순으로 이어 받은 사진 중, 날짜가 모두 모인 묶음만 보여 줍니다.</summary>
    public List<AlbumGroup> PrefixGroups()
    {
        var prefix = _browse.Album.Where(item => _prefixIds.Contains(item.Id)).ToList();
        var groups = Arrange(prefix);
        var ready = GridWindow.ReadyGroupIndexes(
            groups.Select(group => group.Items[0].TakenDate).ToList(),
            _explicitDates,
            _prefixStarted,
            _browse.AlbumHasMore,
            _prefixOldestDate);
        return ready.Select(index => groups[index]).ToList();
    }

    /// <summary>피드에 그려도 되는, 사진이 모두 모인 날짜의 묶음입니다.</summary>
    public List<AlbumGroup> FeedGroups() =>
        Arrange(_browse.Album.Where(item => DateIsComplete(item.TakenDate)).ToList());

    public IReadOnlyList<PhotoDto> PhotosOnDate(string date) =>
        _browse.Album.Where(item => item.TakenDate == date).ToList();

    private static List<AlbumGroup> Arrange(IReadOnlyList<PhotoDto> items)
    {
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

    private static int CompareNewestFirst(PhotoDto left, PhotoDto right)
    {
        var taken = string.CompareOrdinal(right.TakenAt ?? "", left.TakenAt ?? "");
        if (taken != 0) return taken;
        return string.CompareOrdinal(right.Id, left.Id);
    }

    public void ResetWindow()
    {
        _explicitDates.Clear();
        _prefixIds.Clear();
        _prefixStarted = false;
        _prefixOldestDate = null;
    }
}

public sealed record AlbumGroup(string Key, List<PhotoDto> Items);
