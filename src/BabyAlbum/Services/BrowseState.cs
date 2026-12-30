using BabyAlbum.Models;

namespace BabyAlbum.Services;

/// <summary>이번 앱 세션 동안 달력 월과 피드·격자 위치.</summary>
public sealed class BrowseState
{
    public bool HasMonth { get; set; }
    public int Year { get; set; }
    public int Month { get; set; }

    public bool AlbumLoaded { get; set; }
    public List<PhotoDto> Album { get; } = [];
    public string? AlbumCursor { get; set; }
    public bool AlbumHasMore { get; set; } = true;

    public int FeedScroll { get; set; }
    public string FeedFrom { get; set; } = BabyAlbum.Logic.FeedOrigin.Calendar;
    public Dictionary<string, int> FeedCarousel { get; } = new();
    public int GridScroll { get; set; }
    public string Page { get; set; } = "/";
    public string UploadFrom { get; set; } = "";
    public bool FreshUpload { get; set; }
    public string? SelectedDay { get; private set; }

    public void SelectDay(string iso)
    {
        if (iso is { Length: 10 }) SelectedDay = iso;
    }

    private readonly Dictionary<string, PhotoDto> _photos = new(StringComparer.Ordinal);

    /// <summary>같은 사진은 화면마다 한 객체만 둡니다. 메모를 고치면 피드와 격자가 같이 바뀝니다.</summary>
    public PhotoDto Adopt(PhotoDto incoming)
    {
        if (string.IsNullOrEmpty(incoming.Id)) return incoming;
        if (_photos.TryGetValue(incoming.Id, out var kept))
        {
            kept.Memo = incoming.Memo;
            kept.LikeCount = incoming.LikeCount;
            kept.LikedByMe = incoming.LikedByMe;
            kept.CommentCount = incoming.CommentCount;
            kept.UploaderName = incoming.UploaderName;
            kept.MemberId = incoming.MemberId;
            kept.TakenAt = incoming.TakenAt;
            kept.TakenDate = incoming.TakenDate;
            kept.UploadedAt = incoming.UploadedAt;
            kept.HasOriginal = incoming.HasOriginal;
            kept.HasDisplay = incoming.HasDisplay;
            kept.HasThumb = incoming.HasThumb;
            kept.DisplayPruned = incoming.DisplayPruned;
            kept.BatchId = incoming.BatchId;
            kept.Width = incoming.Width;
            kept.Height = incoming.Height;
            kept.SortOrder = incoming.SortOrder;
            return kept;
        }
        _photos[incoming.Id] = incoming;
        return incoming;
    }

    public void RememberMonth(int year, int month)
    {
        HasMonth = true;
        Year = year;
        Month = month;
    }

    public void Remove(string photoId)
    {
        _photos.Remove(photoId);
        Album.RemoveAll(item => item.Id == photoId);
    }

    public Action? ListsForgotten { get; set; }

    public void ForgetLists()
    {
        AlbumLoaded = false;
        Album.Clear();
        AlbumCursor = null;
        AlbumHasMore = true;
        ListsForgotten?.Invoke();
        FeedScroll = 0;
        FeedCarousel.Clear();
        GridScroll = 0;
        _photos.Clear();
    }
}
