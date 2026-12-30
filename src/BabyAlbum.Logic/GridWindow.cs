namespace BabyAlbum.Logic;

/// <summary>격자가 어떤 칸을 보여 주고, 썸네일을 받을지 정합니다.</summary>
public static class GridWindow
{
    public const int FirstScreenCells = 15;
    public const int NextBatchCells = 12;

    /// <summary>화면에 가깝거나, 이미 받아 둔 썸네일이면 바로 보여 줍니다.</summary>
    public static bool ShouldLoadThumb(bool nearScreen, bool alreadyCached) =>
        nearScreen || alreadyCached;

    /// <summary>첫 페이지 15칸은 화면 아래나 하단 바에 가려져 있어도 바로 받습니다.</summary>
    public static bool IsFirstScreenIndex(int index) =>
        index >= 0 && index < FirstScreenCells;

    /// <summary>첫 화면에 들어오는 칸만 고릅니다. 스크롤을 되돌릴 때는 보이는 칸을 관찰합니다.</summary>
    public static IReadOnlyList<string> FirstScreenKeys(IReadOnlyList<string> keys, int count = FirstScreenCells)
    {
        if (keys.Count == 0 || count <= 0) return [];
        var take = Math.Min(count, keys.Count);
        var picked = new string[take];
        for (var i = 0; i < take; i++) picked[i] = keys[i];
        return picked;
    }

    /// <summary>이미 보여 준 칸 뒤에 다음 묶음을 붙입니다.</summary>
    public static int GrowShown(int shown, int batch, int available)
    {
        if (available <= 0) return 0;
        var current = Math.Clamp(shown, 0, available);
        var add = Math.Max(0, batch);
        return Math.Min(available, current + add);
    }

    /// <summary>
    /// 격자에 그려도 되는 묶음만 고릅니다.
    /// 다음 페이지에 같은 날 사진이 더 있을 수 있으면 그 날 묶음은 빼서,
    /// 이미 보여 준 칸의 대표 사진과 장수가 나중에 바뀌지 않게 합니다.
    /// </summary>
    public static IReadOnlyList<int> ReadyGroupIndexes(
        IReadOnlyList<string> groupDates,
        IReadOnlyCollection<string> explicitDates,
        bool prefixStarted,
        bool prefixHasMore,
        string? prefixOldestDate)
    {
        if (groupDates.Count == 0) return [];
        var picked = new List<int>(groupDates.Count);
        for (var i = 0; i < groupDates.Count; i++)
        {
            if (FeedWindow.DateIsComplete(groupDates[i], explicitDates, prefixStarted, prefixHasMore, prefixOldestDate))
                picked.Add(i);
        }
        return picked;
    }
}
