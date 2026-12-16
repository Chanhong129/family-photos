namespace BabyAlbum.Logic;

/// <summary>
/// 사진 올리기에서 촬영 날짜 체크의 기본값입니다.
/// 달력에서 날짜를 고른 뒤 열면 끄고 그 날짜를 쓰고, 피드·격자이거나 고른 날이 없으면 켭니다.
/// </summary>
public static class UploadDefaults
{
    public readonly record struct Choice(bool UseCaptureDate, string ManualDate);

    public static Choice For(string? page, string? selectedDay, string today)
    {
        var manualToday = Iso(today) ?? today;
        if (Iso(selectedDay) is { } picked && (IsCalendar(page) || page == "/upload"))
            return new Choice(false, picked);
        return new Choice(true, manualToday);
    }

    public static string Effective(string? exifDate, bool useCaptureDate, string? manualDate, string today)
    {
        var manual = Iso(manualDate) ?? Iso(today) ?? today;
        if (!useCaptureDate) return manual;
        return Iso(exifDate) ?? manual;
    }

    public static bool IsCalendar(string? page)
    {
        var path = page ?? "";
        var query = path.IndexOf('?', StringComparison.Ordinal);
        if (query >= 0) path = path[..query];
        path = path.Trim().Trim('/');
        return path.Length == 0;
    }

    private static string? Iso(string? value) =>
        value is { Length: 10 } && value[4] == '-' && value[7] == '-' ? value : null;
}
