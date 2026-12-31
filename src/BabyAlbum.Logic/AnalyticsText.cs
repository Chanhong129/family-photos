namespace BabyAlbum.Logic;

public static class AnalyticsText
{
    public static int? Days(string range) => range switch
    {
        "7d" => 7,
        "28d" => 28,
        "90d" => 90,
        _ => null,
    };

    public static string NormalizeRange(string? range) =>
        range is "7d" or "28d" or "90d" or "all" ? range : "28d";

    public static string Relative(DateTimeOffset at, DateTimeOffset now)
    {
        var delta = now - at;
        if (delta < TimeSpan.Zero) delta = TimeSpan.Zero;
        if (delta.TotalMinutes < 1) return "방금";
        if (delta.TotalMinutes < 60) return $"{(int)delta.TotalMinutes}분 전";
        if (delta.TotalHours < 24) return $"{(int)delta.TotalHours}시간 전";
        if (delta.TotalDays < 7) return $"{(int)delta.TotalDays}일 전";
        var local = at.ToOffset(TimeSpan.FromHours(9));
        return $"{local.Month}월 {local.Day}일";
    }

    public static string Delta(int current, int? previous)
    {
        if (previous is null) return "";
        var diff = current - previous.Value;
        if (diff > 0) return $"+{diff}";
        return diff.ToString();
    }

    public static string KoreaDate(DateTimeOffset at) =>
        at.ToOffset(TimeSpan.FromHours(9)).ToString("yyyy-MM-dd");

    /// <summary>
    /// 최근 접속이 있는 구성원을 먼저, 시각이 없거나 읽을 수 없으면 뒤로 둡니다.
    /// 같은 시각이면 들어온 순서를 유지합니다.
    /// </summary>
    public static IReadOnlyList<T> ByRecentAccess<T>(IEnumerable<T> items, Func<T, string?> lastSeenAt)
    {
        return items
            .Select((item, index) => (item, index, seen: LastSeenTicks(lastSeenAt(item))))
            .OrderBy(row => row.seen is null)
            .ThenByDescending(row => row.seen ?? 0)
            .ThenBy(row => row.index)
            .Select(row => row.item)
            .ToList();
    }

    public static long? LastSeenTicks(string? iso) =>
        DateTimeOffset.TryParse(iso, out var at) ? at.UtcTicks : null;

    public static string DescribeDevice(string? userAgent)
    {
        var ua = userAgent?.Trim() ?? "";
        if (ua.Length == 0) return "알 수 없는 기기";
        var os = Contains(ua, "iPhone") ? "iPhone"
            : Contains(ua, "iPad") ? "iPad"
            : Contains(ua, "Android") ? "Android"
            : Contains(ua, "Windows") ? "Windows"
            : Contains(ua, "Mac OS X") || Contains(ua, "Macintosh") ? "Mac"
            : Contains(ua, "Linux") ? "Linux"
            : "기기";
        string? brand = Contains(ua, "Samsung") || Contains(ua, "SM-") ? "Samsung"
            : Contains(ua, "Pixel") ? "Pixel"
            : Contains(ua, "Huawei") || Contains(ua, "HUAWEI") || Contains(ua, "Honor") ? "Huawei"
            : Contains(ua, "Xiaomi") || Contains(ua, "Redmi") || Contains(ua, "POCO") ? "Xiaomi"
            : Contains(ua, "OPPO") ? "OPPO"
            : Contains(ua, "vivo") ? "vivo"
            : null;
        var browser = Contains(ua, "Edg/") ? "Edge"
            : Contains(ua, "SamsungBrowser") ? "Samsung Internet"
            : Contains(ua, "CriOS") ? "Chrome"
            : Contains(ua, "FxiOS") ? "Firefox"
            : Contains(ua, "Chrome/") ? "Chrome"
            : Contains(ua, "Firefox/") ? "Firefox"
            : Contains(ua, "Safari/") ? "Safari"
            : "브라우저";
        return string.Join(" · ", new[] { os, brand, browser }.Where(part => !string.IsNullOrEmpty(part)));
    }

    private static bool Contains(string value, string part) =>
        value.Contains(part, StringComparison.OrdinalIgnoreCase);
}
