namespace BabyAlbum.Logic;

public static class FeedBatches
{
    public const int WindowMinutes = 3;

    public static List<List<int>> Group(IReadOnlyList<string?> batchIds, IReadOnlyList<string> uploaders, IReadOnlyList<DateTimeOffset> uploadedAt)
    {
        var groups = new List<List<int>>();
        var byBatch = new Dictionary<string, List<int>>(StringComparer.Ordinal);
        if (batchIds.Count == 0) return groups;
        for (var i = 0; i < batchIds.Count; i++)
        {
            var id = batchIds[i];
            if (!string.IsNullOrWhiteSpace(id) && byBatch.TryGetValue(id, out var same))
            {
                same.Add(i);
                continue;
            }
            if (string.IsNullOrWhiteSpace(id) && groups.Count > 0 && string.IsNullOrWhiteSpace(batchIds[groups[^1][^1]])
                && SameBatch(batchIds, uploaders, uploadedAt, groups[^1][^1], i))
            {
                groups[^1].Add(i);
                continue;
            }
            var created = new List<int> { i };
            groups.Add(created);
            if (!string.IsNullOrWhiteSpace(id)) byBatch[id] = created;
        }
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
