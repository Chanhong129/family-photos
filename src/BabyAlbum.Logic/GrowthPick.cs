namespace BabyAlbum.Logic;

/// <summary>
/// 기록 점 근처는 그 기록을, 그 밖의 그래프는 누른 가로 위치의 나이를 고릅니다.
/// </summary>
public readonly record struct ChartFocus(bool Recorded, string? Date, double Months);

public static class GrowthPick
{
    public const double HitRadius = 18;
    public const double PlotLeft = 36;
    public const double PlotWidth = 272;
    public const double SpanMonths = 24;
    public const double AxisToggleSlop = 12;

    public static double MonthsAt(double x) =>
        Math.Clamp((x - PlotLeft) / PlotWidth * SpanMonths, 0, SpanMonths);

    public static double XAt(double months) =>
        PlotLeft + Math.Clamp(months, 0, SpanMonths) / SpanMonths * PlotWidth;

    public static DateOnly DateFor(DateOnly birth, double months) =>
        birth.AddDays((int)Math.Round(months * 30.4375, MidpointRounding.AwayFromZero));

    public static string Caption(DateOnly birth, DateOnly day, double months)
    {
        var age = $"생후 {months.ToString("0.0", System.Globalization.CultureInfo.InvariantCulture)}개월";
        var life = LifeDays.Label(birth, day);
        return life is null
            ? $"{day.Year}년 {day.Month}월 {day.Day}일 · {age}"
            : $"{day.Year}년 {day.Month}월 {day.Day}일 · {life} · {age}";
    }

    public static ChartFocus At(double x, IReadOnlyList<double> dotXs, IReadOnlyList<string> dates, IReadOnlyList<double> dotMonths)
    {
        var months = MonthsAt(x);
        var best = -1;
        var gap = double.MaxValue;
        var count = Math.Min(dotXs.Count, Math.Min(dates.Count, dotMonths.Count));
        for (var i = 0; i < count; i++)
        {
            var distance = Math.Abs(dotXs[i] - x);
            if (distance < gap)
            {
                gap = distance;
                best = i;
            }
        }
        if (best >= 0 && gap <= HitRadius)
            return new ChartFocus(true, dates[best], dotMonths[best]);
        return new ChartFocus(false, null, months);
    }

    public static bool Same(ChartFocus left, ChartFocus right)
    {
        if (left.Recorded != right.Recorded) return false;
        if (left.Recorded) return string.Equals(left.Date, right.Date, StringComparison.Ordinal);
        return Math.Abs(left.Months - right.Months) < 0.02;
    }

    /// <summary>같은 기록 점이거나, 손가락이 거의 같은 가로 위치를 다시 누른 경우입니다.</summary>
    public static bool SameTap(ChartFocus left, ChartFocus right)
    {
        if (left.Recorded || right.Recorded)
            return left.Recorded && right.Recorded && string.Equals(left.Date, right.Date, StringComparison.Ordinal);
        return Math.Abs(XAt(left.Months) - XAt(right.Months)) <= AxisToggleSlop;
    }
}
