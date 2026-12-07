namespace BabyAlbum.Logic;

public static class Anniversaries
{
    public static string? Label(DateOnly birth, DateOnly day)
    {
        if (day < birth) return null;
        var days = day.DayNumber - birth.DayNumber;
        if (days == 50) return "50일";
        if (days == 100) return "100일";
        if (days == 200) return "200일";
        if (day == birth.AddYears(1)) return "첫 돌";
        if (day == birth) return null;
        if (day.Day == birth.Day)
        {
            var months = (day.Year - birth.Year) * 12 + day.Month - birth.Month;
            if (months is >= 1 and < 12) return $"{months}개월";
        }
        return null;
    }
}
