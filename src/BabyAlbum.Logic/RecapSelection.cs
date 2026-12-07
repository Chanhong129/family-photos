namespace BabyAlbum.Logic;

public static class RecapSelection
{
    public const int MaxPhotos = 30;

    /// <summary>
    /// 날짜순으로 고릅니다. 기간 사진이 30장을 넘으면 기간에 고르게 펼치고, 좋아요와 첫 순간 사진은 그 자리에 끼워 넣습니다.
    /// </summary>
    public static List<int> Pick(int count, IReadOnlyList<bool> priority)
    {
        if (count <= 0) return [];
        if (priority.Count != count) throw new ArgumentException("우선순위 길이가 사진 수와 다릅니다.", nameof(priority));
        if (count <= MaxPhotos) return Enumerable.Range(0, count).ToList();

        var favorites = new List<int>();
        for (var i = 0; i < count; i++)
            if (priority[i]) favorites.Add(i);

        if (favorites.Count >= MaxPhotos) return Spread(favorites, MaxPhotos);

        var chosen = new HashSet<int>(Spread(Enumerable.Range(0, count).ToList(), MaxPhotos));
        foreach (var index in favorites)
        {
            if (chosen.Contains(index)) continue;
            var drop = chosen.Where(item => !priority[item]).OrderBy(item => Math.Abs(item - index)).ThenBy(item => item).First();
            chosen.Remove(drop);
            chosen.Add(index);
        }
        return chosen.OrderBy(item => item).ToList();
    }

    private static List<int> Spread(IReadOnlyList<int> sorted, int take)
    {
        if (sorted.Count <= take) return sorted.ToList();
        if (take <= 1) return [sorted[0]];
        var picked = new List<int>(take);
        var seen = new HashSet<int>();
        for (var step = 0; step < take; step++)
        {
            var at = (int)Math.Round(step * (sorted.Count - 1) / (double)(take - 1));
            var index = sorted[at];
            if (seen.Add(index)) picked.Add(index);
        }
        if (picked.Count == take) return picked;
        foreach (var index in sorted)
        {
            if (picked.Count == take) break;
            if (seen.Add(index)) picked.Add(index);
        }
        picked.Sort();
        return picked;
    }
}
