namespace BabyAlbum.Logic;

/// <summary>
/// 달력에서 연 피드는 고른 날 카드를 붙잡습니다.
/// 첫 페이지의 마지막 날은 다음 페이지 전까지 숨겨지고, 그 날이 나중에 끼어들어도 고른 날을 유지합니다.
/// </summary>
public static class FeedAnchor
{
    /// <summary>받아 둔 날짜 중, 피드에 그려도 되는 날만 최신순으로 고릅니다.</summary>
    public static IReadOnlyList<string> VisibleDates(
        IReadOnlyList<string> loadedDatesNewestFirst,
        IReadOnlyCollection<string> explicitDates,
        bool prefixStarted,
        bool prefixHasMore,
        string? prefixOldestDate)
    {
        var seen = new HashSet<string>(StringComparer.Ordinal);
        var visible = new List<string>();
        foreach (var date in loadedDatesNewestFirst)
        {
            if (string.IsNullOrWhiteSpace(date) || !seen.Add(date)) continue;
            if (FeedWindow.DateIsComplete(date, explicitDates, prefixStarted, prefixHasMore, prefixOldestDate))
                visible.Add(date);
        }
        return visible;
    }

    /// <summary>열어 둔 묶음으로 옮기기 전에는 나머지 목록을 받지 않습니다.</summary>
    public static bool CanFillRest(bool opened, string? pendingScrollGroup) =>
        opened && string.IsNullOrEmpty(pendingScrollGroup);

    /// <summary>사용자가 밀기 전에는 열어 둔 묶음을 고정합니다.</summary>
    public static string? PinKey(string? openedGroup, string? visibleGroup, bool userMoved) =>
        userMoved || string.IsNullOrEmpty(openedGroup) ? visibleGroup : openedGroup;

    /// <summary>
    /// 헤더 바로 아래를 덮는 카드를 고릅니다.
    /// 이전 카드가 조금 비쳐도, 읽기 위치의 카드를 고릅니다.
    /// </summary>
    public static int ChooseVisibleIndex(
        IReadOnlyList<double> tops,
        IReadOnlyList<double> bottoms,
        double headerLine,
        double viewportBottom)
    {
        var count = Math.Min(tops.Count, bottoms.Count);
        for (var i = 0; i < count; i++)
        {
            if (tops[i] <= headerLine && bottoms[i] > headerLine)
                return i;
        }
        for (var i = 0; i < count; i++)
        {
            if (bottoms[i] > headerLine && tops[i] < viewportBottom)
                return i;
        }
        return -1;
    }
}
