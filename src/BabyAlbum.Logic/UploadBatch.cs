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
}
