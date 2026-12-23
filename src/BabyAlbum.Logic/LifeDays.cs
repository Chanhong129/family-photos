namespace BabyAlbum.Logic;

/// <summary>
/// 한국식 생후 일수입니다. 태어난 날을 1일로 셉니다.
/// WHO 성장도표의 경과 나이(출생일 = 0)와는 별개입니다.
/// </summary>
public static class LifeDays
{
    /// <summary>출생일 이전이면 null, 출생일은 1, 다음 날은 2입니다.</summary>
    public static int? Count(DateOnly birth, DateOnly day)
    {
        if (day < birth) return null;
        return day.DayNumber - birth.DayNumber + 1;
    }

    public static string? Label(DateOnly birth, DateOnly day) =>
        Count(birth, day) is int days ? $"{days}일" : null;

    public static string? Label(DateOnly birth, string? iso) =>
        DateOnly.TryParse(iso, out var day) ? Label(birth, day) : null;
}
