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

    /// <summary>현재 탭에 값이 있으면 그대로 두고, 없으면 키·몸무게·머리둘레 순으로 고릅니다.</summary>
    public static string? MetricFor(double? height, double? weight, double? head, string current)
    {
        if (Has(current, height, weight, head)) return current;
        if (height is not null) return "height";
        if (weight is not null) return "weight";
        if (head is not null) return "head";
        return null;
    }

    private static bool Has(string metric, double? height, double? weight, double? head) => metric switch
    {
        "weight" => weight is not null,
        "head" => head is not null,
        _ => height is not null,
    };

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
