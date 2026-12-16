namespace BabyAlbum.Logic;

/// <summary>
/// 올리기 전 순서와 메모. 일괄 메모가 기본이고, 순서는 고른 그대로 저장됩니다.
/// </summary>
public static class UploadBatch
{
    public static bool BulkMemoByDefault => true;

    public static IReadOnlyList<string> Memos(IReadOnlyList<string> own, string shared, bool bulk) =>
        bulk ? own.Select(_ => shared).ToList() : own.ToList();

    public static IReadOnlyList<string> Arrange(IReadOnlyList<string> current, IReadOnlyList<string> order)
    {
        var seen = new HashSet<string>(StringComparer.Ordinal);
        var next = new List<string>();
        foreach (var id in order)
        {
            if (!seen.Add(id)) continue;
            if (current.Contains(id)) next.Add(id);
        }
        foreach (var id in current)
        {
            if (seen.Add(id)) next.Add(id);
        }
        return next;
    }

    /// <summary>
    /// 이미 그 날짜 묶음에 있는 사진 순서는 유지하고, 새로 올린 사진을 맨 뒤에 붙입니다.
    /// 새 사진끼리의 순서는 올리기 화면에서 고른 순서입니다. 한 장뿐이면 순서를 다시 쓰지 않습니다.
    /// </summary>
    public static IReadOnlyList<IReadOnlyList<string>> AppendNew(IReadOnlyList<BatchPhoto> saved, IReadOnlyList<BatchPhoto> incoming)
    {
        var incomingIds = incoming.Select(photo => photo.Id).Where(id => id.Length > 0).ToHashSet(StringComparer.Ordinal);
        var groups = new List<IReadOnlyList<string>>();
        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (var photo in incoming)
        {
            var key = photo.Date + "\n" + photo.Group;
            if (photo.Id.Length == 0 || photo.Date.Length == 0 || !seen.Add(key)) continue;
            var existing = saved
                .Where(item => item.Date == photo.Date && item.Group == photo.Group && !incomingIds.Contains(item.Id) && item.Id.Length > 0)
                .OrderBy(item => item.SortOrder is null ? 1 : 0)
                .ThenBy(item => item.SortOrder ?? int.MaxValue)
                .ThenBy(item => item.TakenAt ?? "", StringComparer.Ordinal)
                .ThenBy(item => item.Id, StringComparer.Ordinal)
                .Select(item => item.Id)
                .Distinct(StringComparer.Ordinal)
                .ToList();
            var added = incoming
                .Where(item => item.Date == photo.Date && item.Group == photo.Group && item.Id.Length > 0)
                .Select(item => item.Id)
                .Distinct(StringComparer.Ordinal)
                .ToList();
            var merged = new List<string>(existing.Count + added.Count);
            var used = new HashSet<string>(StringComparer.Ordinal);
            foreach (var id in existing)
            {
                if (used.Add(id)) merged.Add(id);
            }
            foreach (var id in added)
            {
                if (used.Add(id)) merged.Add(id);
            }
            if (merged.Count >= 2) groups.Add(merged);
        }
        return groups;
    }

    /// <summary>올리기 순서 칸에 보일 사진. 이미 저장된 사진은 넣지 않습니다.</summary>
    public static IReadOnlyList<string> StripIds(IReadOnlyList<string> queued, IReadOnlyList<string> alreadySaved)
    {
        var saved = new HashSet<string>(alreadySaved, StringComparer.Ordinal);
        return queued.Where(id => id.Length > 0 && !saved.Contains(id)).ToList();
    }

    public readonly record struct BatchPhoto(string Id, string Date, string Group, int? SortOrder, string? TakenAt);
}
