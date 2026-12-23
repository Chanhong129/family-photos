namespace BabyAlbum.Logic;

public static class AgeText
{
    public static string Format(DateOnly birth, DateOnly today)
    {
        if (today < birth) return "태어나기 전";

        var days = LifeDays.Count(birth, today)!.Value;
        if (today == birth) return "생후 1일";

        var months = (today.Year - birth.Year) * 12 + today.Month - birth.Month;
        if (today.Day < birth.Day) months--;
        if (months <= 0) return $"생후 {days}일";

        var anchor = birth.AddMonths(months);
        var remainder = today.DayNumber - anchor.DayNumber;
        if (remainder <= 0) return $"생후 {months}개월";
        return $"생후 {months}개월 {remainder}일";
    }
}
