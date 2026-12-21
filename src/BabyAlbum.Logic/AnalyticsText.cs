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
}
