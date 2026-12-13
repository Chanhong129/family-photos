namespace BabyAlbum.Logic;

public readonly record struct GrowthMeasure(string Date, double? Height, double? Weight, double? Head);

/// <summary>
/// 키·몸무게·머리둘레 탭을 바꿔도 고른 날짜는 그대로 둡니다.
/// </summary>
public static class GrowthSelection
{
    public static string? Keep(string? selectedDate, string metric)
    {
        _ = metric;
        return string.IsNullOrWhiteSpace(selectedDate) ? null : selectedDate.Trim();
    }

    public static double? Value(IReadOnlyList<GrowthMeasure> entries, string? date, string metric)
    {
        if (string.IsNullOrWhiteSpace(date)) return null;
        foreach (var entry in entries)
        {
            if (!string.Equals(entry.Date, date, StringComparison.Ordinal)) continue;
            return metric switch
            {
                "weight" => entry.Weight,
                "head" => entry.Head,
                _ => entry.Height,
            };
        }
        return null;
    }

    public static string Callout(double? value, string unit, string? topLabel) =>
        value is null ? "이 날짜 기록 없음" : $"{value.Value.ToString("0.#", System.Globalization.CultureInfo.InvariantCulture)}{unit} · {topLabel}";
}
