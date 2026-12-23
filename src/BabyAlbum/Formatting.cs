using BabyAlbum.Logic;

namespace BabyAlbum;

public static class Formatting
{
    public static string Bytes(long n)
    {
        if (n < 1024) return $"{n} B";
        string[] units = ["KB", "MB", "GB", "TB"];
        double value = n;
        var index = -1;
        do
        {
            value /= 1024;
            index++;
        }
        while (value >= 1024 && index < units.Length - 1);
        return $"{value:0.#} {units[index]}";
    }

    public static string MonthTitle(int year, int month) => $"{year}년 {month}월";

    public static string DayHeading(string iso)
    {
        if (!DateOnly.TryParse(iso, out var date)) return iso;
        return $"{date.Year}년 {date.Month}월 {date.Day}일 ({Dow(date)})";
    }

    public static string DayHeading(string iso, DateOnly birth) =>
        WithLifeDay(DayHeading(iso), iso, birth);

    public static string ShortDay(string iso)
    {
        if (!DateOnly.TryParse(iso, out var date)) return iso;
        return $"{date.Month}월 {date.Day}일";
    }

    public static string ShortDay(string iso, DateOnly birth) =>
        WithLifeDay(ShortDay(iso), iso, birth);

    public static string WithLifeDay(string text, string iso, DateOnly birth) =>
        LifeDays.Label(birth, iso) is { } life ? $"{text} · {life}" : text;

    public static string Time(string? iso)
    {
        if (string.IsNullOrWhiteSpace(iso)) return "";
        if (!DateTimeOffset.TryParse(iso, out var dto)) return iso;
        var local = dto.ToLocalTime();
        var ap = local.Hour < 12 ? "오전" : "오후";
        var hour = local.Hour % 12;
        if (hour == 0) hour = 12;
        return $"{local.Month}월 {local.Day}일 {ap} {hour}:{local.Minute:00}";
    }

    public static string Dow(DateOnly date) => date.DayOfWeek switch
    {
        DayOfWeek.Sunday => "일",
        DayOfWeek.Monday => "월",
        DayOfWeek.Tuesday => "화",
        DayOfWeek.Wednesday => "수",
        DayOfWeek.Thursday => "목",
        DayOfWeek.Friday => "금",
        _ => "토",
    };

    public static string Initial(string name)
    {
        var trimmed = name.Trim();
        return trimmed.Length == 0 ? "?" : trimmed[..1];
    }

    public static string Ext(string? contentType) => contentType switch
    {
        "image/png" => "png",
        "image/webp" => "webp",
        "image/heic" => "heic",
        "image/heif" => "heif",
        "image/gif" => "gif",
        _ => "jpg",
    };
}
