namespace BabyAlbum.Logic;

public static class PhotoGroups
{
    public static string Key(string? memberId, string? uploaderName, string? takenDate)
    {
        var who = string.IsNullOrWhiteSpace(memberId) ? (uploaderName ?? "").Trim() : memberId.Trim();
        var day = (takenDate ?? "").Trim();
        return $"g:{who}:{day}";
    }

    /// <summary>서버가 저장한 batch_id 가 있으면 그 문자열을 그대로 묶음 키로 씁니다.</summary>
    public static string GroupKey(string? batchId, string? memberId, string? uploaderName, string? takenDate)
    {
        if (!string.IsNullOrWhiteSpace(batchId)) return batchId.Trim();
        return Key(memberId, uploaderName, takenDate);
    }

    /// <summary>
    /// 올린 사람(구성원 번호, 없으면 이름)과 찍은 날짜가 같으면 한 묶음입니다.
    /// 서버 묶음 키가 있으면 그 키를 우선합니다.
    /// 묶음은 날짜가 최근인 것부터이고, 묶음 안은 저장한 순서가 있으면 그 순서, 없으면 찍은 시각 순입니다.
    /// </summary>
    public static List<List<int>> Arrange(IReadOnlyList<string?> memberIds, IReadOnlyList<string> names, IReadOnlyList<string> takenDates, IReadOnlyList<string?> takenAt, IReadOnlyList<string?>? batchIds = null, IReadOnlyList<int?>? sortOrders = null)
    {
        var count = memberIds.Count;
        var order = Enumerable.Range(0, count)
            .OrderByDescending(i => takenDates[i])
            .ThenByDescending(i => takenAt[i] ?? "")
            .ToList();
        var keys = order.Select(i => GroupKey(batchIds is null ? null : batchIds[i], memberIds[i], names[i], takenDates[i])).ToList();
        var orderedNames = order.Select(i => names[i]).ToList();
        var times = order.Select(_ => DateTimeOffset.UnixEpoch).ToList();
        var grouped = FeedBatches.Group(keys, orderedNames, times);
        var result = new List<List<int>>();
        foreach (var group in grouped)
        {
            var original = group.Select(index => order[index])
                .OrderBy(index => Rank(sortOrders, index))
                .ThenBy(index => sortOrders is null || sortOrders[index] is null ? int.MaxValue : sortOrders[index]!.Value)
                .ThenBy(index => takenAt[index] ?? "")
                .ThenBy(index => takenDates[index])
                .ToList();
            result.Add(original);
        }
        return result;
    }

    /// <summary>그날 피드에서 맨 위에 오는 묶음의 첫 사진입니다.</summary>
    public static int Cover(IReadOnlyList<string?> memberIds, IReadOnlyList<string> names, IReadOnlyList<string> takenDates, IReadOnlyList<string?> takenAt, IReadOnlyList<string?>? batchIds = null, IReadOnlyList<int?>? sortOrders = null)
    {
        var groups = Arrange(memberIds, names, takenDates, takenAt, batchIds, sortOrders);
        if (groups.Count == 0 || groups[0].Count == 0) return -1;
        return groups[0][0];
    }

    private static int Rank(IReadOnlyList<int?>? sortOrders, int index) =>
        sortOrders is null || sortOrders[index] is null ? 1 : 0;
}
