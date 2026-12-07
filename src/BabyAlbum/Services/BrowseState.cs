using BabyAlbum.Models;

namespace BabyAlbum.Services;

/// <summary>이번 앱 세션 동안 달력 월과 피드·격자 위치.</summary>
public sealed class BrowseState
{
    public bool HasMonth { get; set; }
    public int Year { get; set; }
    public int Month { get; set; }

    public bool FeedLoaded { get; set; }
    public List<PhotoDto> FeedItems { get; } = [];
    public string? FeedCursor { get; set; }
    public bool FeedHasMore { get; set; } = true;
    public int FeedScroll { get; set; }
    public Dictionary<string, int> FeedCarousel { get; } = new();

    public bool GridLoaded { get; set; }
    public List<PhotoDto> GridItems { get; } = [];
    public string? GridCursor { get; set; }
    public bool GridHasMore { get; set; } = true;
    public int GridScroll { get; set; }

    public void RememberMonth(int year, int month)
    {
        HasMonth = true;
        Year = year;
        Month = month;
    }

    public void ForgetLists()
    {
        FeedLoaded = false;
        FeedItems.Clear();
        FeedCursor = null;
        FeedHasMore = true;
        FeedScroll = 0;
        FeedCarousel.Clear();
        GridLoaded = false;
        GridItems.Clear();
        GridCursor = null;
        GridHasMore = true;
        GridScroll = 0;
    }
}
