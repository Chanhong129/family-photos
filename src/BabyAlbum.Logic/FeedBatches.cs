namespace BabyAlbum.Logic;

public static class FeedBatches
{
    public const int WindowMinutes = 3;

    public static List<List<int>> Group(IReadOnlyList<string?> batchIds, IReadOnlyList<string> uploaders, IReadOnlyList<DateTimeOffset> uploadedAt)
    {
        var groups = new List<List<int>>();
        if (batchIds.Count == 0) return groups;
        var current = new List<int> { 0 };
        for (var i = 1; i < batchIds.Count; i++)
        {
            if (SameBatch(batchIds, uploaders, uploadedAt, current[^1], i)) current.Add(i);
            else
            {
                groups.Add(current);
                current = [i];
            }
        }
        groups.Add(current);
        return groups;
    }

    private static bool SameBatch(
        IReadOnlyList<string?> batchIds,
        IReadOnlyList<string> uploaders,
        IReadOnlyList<DateTimeOffset> uploadedAt,
        int previous,
        int index)
    {
        var left = batchIds[previous];
        var right = batchIds[index];
        if (!string.IsNullOrWhiteSpace(left) && left == right) return true;
        if (!string.IsNullOrWhiteSpace(left) || !string.IsNullOrWhiteSpace(right)) return false;
        if (!string.Equals(uploaders[previous], uploaders[index], StringComparison.Ordinal)) return false;
        var gap = (uploadedAt[previous] - uploadedAt[index]).Duration();
        return gap <= TimeSpan.FromMinutes(WindowMinutes);
    }
}
