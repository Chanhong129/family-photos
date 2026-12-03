namespace BabyAlbum.Logic;

public static class AgeText
{
    public static string Format(DateOnly birth, DateOnly today)
    {
        if (today < birth) return "태어나기 전";
        if (today == birth) return "태어난 날";

        var days = today.DayNumber - birth.DayNumber;
        var months = (today.Year - birth.Year) * 12 + today.Month - birth.Month;
        if (today.Day < birth.Day) months--;
        if (months <= 0) return $"생후 {days}일";

        var anchor = birth.AddMonths(months);
        var remainder = today.DayNumber - anchor.DayNumber;
        if (remainder <= 0) return $"생후 {months}개월";
        return $"생후 {months}개월 {remainder}일";
    }
}
