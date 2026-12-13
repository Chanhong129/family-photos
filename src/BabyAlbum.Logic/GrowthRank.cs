namespace BabyAlbum.Logic;

/// <summary>
/// WHO 3·50·97 백분위로 이솔의 위치를 가늠합니다.
/// 상위 10%는 90백분위, 상위 50%는 중간입니다.
/// </summary>
public static class GrowthRank
{
    private const double Z3 = -1.8807936081512509;
    private const double Z97 = 1.8807936081512509;

    public static double AgeMonths(DateOnly birth, DateOnly day) =>
        (day.DayNumber - birth.DayNumber) / 30.4375;

    public static double Percentile(double value, double p3, double p50, double p97)
    {
        if (p50 <= p3 || p97 <= p50) return 50;
        var z = value <= p50
            ? Z3 * (p50 - value) / (p50 - p3)
            : Z97 * (value - p50) / (p97 - p50);
        return Phi(z) * 100;
    }

    public static string TopLabel(double percentile)
    {
        if (percentile >= 99) return "상위 1% 미만";
        if (percentile <= 1) return "상위 99%";
        var top = (int)Math.Round(100 - percentile, MidpointRounding.AwayFromZero);
        top = Math.Clamp(top, 1, 99);
        return $"상위 {top}%";
    }

    public static (double P3, double P50, double P97) At(double months, IReadOnlyList<int> axis, IReadOnlyList<double> p3, IReadOnlyList<double> p50, IReadOnlyList<double> p97)
    {
        if (axis.Count == 0) return (0, 0, 0);
        if (months <= axis[0]) return (p3[0], p50[0], p97[0]);
        var last = axis.Count - 1;
        if (months >= axis[last]) return (p3[last], p50[last], p97[last]);
        for (var i = 1; i < axis.Count; i++)
        {
            if (months > axis[i]) continue;
            var span = axis[i] - axis[i - 1];
            var t = span == 0 ? 0 : (months - axis[i - 1]) / span;
            return (Mix(p3, i, t), Mix(p50, i, t), Mix(p97, i, t));
        }
        return (p3[last], p50[last], p97[last]);
    }

    private static double Mix(IReadOnlyList<double> values, int index, double t) =>
        values[index - 1] + (values[index] - values[index - 1]) * t;

    private static double Phi(double z)
    {
        var sign = z < 0 ? -1d : 1d;
        var x = Math.Abs(z) / Math.Sqrt(2);
        var t = 1.0 / (1.0 + 0.3275911 * x);
        var erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.Exp(-x * x);
        return 0.5 * (1 + sign * erf);
    }
}
