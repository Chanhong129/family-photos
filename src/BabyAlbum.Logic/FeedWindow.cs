namespace BabyAlbum.Logic;

/// <summary>피드가 날짜를 보여도 되는지, 캐러셀에서 어떤 장을 불러올지 정합니다.</summary>
public static class FeedWindow
{
    /// <summary>
    /// 날짜를 따로 받았거나, 최신순 목록이 그 날짜보다 더 과거까지 이어졌으면 그날 묶음이 완성입니다.
    /// 목록의 마지막 날짜는 다음 페이지에 사진이 더 있을 수 있어, 페이지가 끝나기 전에는 미완성입니다.
    /// </summary>
    public static bool DateIsComplete(
        string date,
        IReadOnlyCollection<string> explicitDates,
        bool prefixStarted,
        bool prefixHasMore,
        string? prefixOldestDate)
    {
        if (string.IsNullOrWhiteSpace(date)) return false;
        if (explicitDates.Contains(date)) return true;
        if (!prefixStarted) return false;
        if (!prefixHasMore) return true;
        if (string.IsNullOrEmpty(prefixOldestDate)) return false;
        return string.CompareOrdinal(date, prefixOldestDate) > 0;
    }

    public static bool ShouldLoadDisplay(bool cardNearScreen, int slideIndex, int currentIndex, int radius = 1)
    {
        if (!cardNearScreen) return false;
        return Math.Abs(slideIndex - currentIndex) <= Math.Max(0, radius);
    }

    /// <summary>피드를 열었을 때 바로 보이는 사진만 고릅니다. 첫 묶음의 현재 장과 옆 장, 한 장뿐이면 다음 묶음의 첫 장입니다.</summary>
    public static IReadOnlyList<string> PrefetchIds(IReadOnlyList<IReadOnlyList<string>> groups)
    {
        var ids = new List<string>();
        if (groups.Count == 0 || groups[0].Count == 0) return ids;
        foreach (var slot in CarouselSlots(0, groups[0].Count))
            ids.Add(groups[0][slot]);
        if (groups[0].Count == 1 && groups.Count > 1 && groups[1].Count > 0)
            ids.Add(groups[1][0]);
        return ids;
    }

    public static IReadOnlyList<int> CarouselSlots(int index, int count, int radius = 1)
    {
        if (count <= 0) return [];
        var current = Math.Clamp(index, 0, count - 1);
        var span = Math.Max(0, radius);
        var start = Math.Max(0, current - span);
        var end = Math.Min(count - 1, current + span);
        var slots = new List<int>(end - start + 1);
        for (var i = start; i <= end; i++) slots.Add(i);
        return slots;
    }
}
