namespace BabyAlbum.Logic;

public static class AnalyticsText
{
    public static int? Days(string range) => range switch
    {
        "7d" => 7,
        "28d" => 28,
        "90d" => 90,
        _ => null,
    };

    public static string NormalizeRange(string? range) =>
        range is "7d" or "28d" or "90d" or "all" ? range : "28d";

    public static string Relative(DateTimeOffset at, DateTimeOffset now)
    {
        var delta = now - at;
        if (delta < TimeSpan.Zero) delta = TimeSpan.Zero;
        if (delta.TotalMinutes < 1) return "방금";
        if (delta.TotalMinutes < 60) return $"{(int)delta.TotalMinutes}분 전";
        if (delta.TotalHours < 24) return $"{(int)delta.TotalHours}시간 전";
        if (delta.TotalDays < 7) return $"{(int)delta.TotalDays}일 전";
        var local = at.ToOffset(TimeSpan.FromHours(9));
        return $"{local.Month}월 {local.Day}일";
    }

    public static string Delta(int current, int? previous)
    {
        if (previous is null) return "";
        var diff = current - previous.Value;
        if (diff > 0) return $"+{diff}";
        return diff.ToString();
    }

    public static string KoreaDate(DateTimeOffset at) =>
        at.ToOffset(TimeSpan.FromHours(9)).ToString("yyyy-MM-dd");

    /// <summary>
    /// 최근 접속이 있는 구성원을 먼저, 시각이 없거나 읽을 수 없으면 뒤로 둡니다.
    /// 같은 시각이면 들어온 순서를 유지합니다.
    /// </summary>
    public static IReadOnlyList<T> ByRecentAccess<T>(IEnumerable<T> items, Func<T, string?> lastSeenAt)
    {
        return items
            .Select((item, index) => (item, index, seen: LastSeenTicks(lastSeenAt(item))))
            .OrderBy(row => row.seen is null)
            .ThenByDescending(row => row.seen ?? 0)
            .ThenBy(row => row.index)
            .Select(row => row.item)
            .ToList();
    }

    public static long? LastSeenTicks(string? iso) =>
        DateTimeOffset.TryParse(iso, out var at) ? at.UtcTicks : null;

    public static string DescribeDevice(string? userAgent, string? model = null, string? platform = null)
    {
        var ua = userAgent?.Trim() ?? "";
        var hintModel = UsableModel(model);
        var uaModel = UsableModel(ModelFromUa(ua));
        var friendly = FriendlyModel(hintModel.Length > 0 ? hintModel : uaModel);
        var os = OsName(ua, platform);
        if (ua.Length == 0 && friendly.Length == 0 && os.Length == 0) return "알 수 없는 기기";

        var parts = new List<string>();
        if (friendly.Length > 0) parts.Add(friendly);
        else if (os.Length > 0) parts.Add(os);
        else parts.Add("기기");

        if (friendly.Length == 0)
        {
            var brand = BrandName(ua, hintModel.Length > 0 ? hintModel : uaModel);
            if (!string.IsNullOrEmpty(brand)) parts.Add(brand);
        }

        var browser = BrowserName(ua);
        if (browser.Length > 0) parts.Add(browser);
        if (Contains(ua, "KAKAOTALK") && browser != "카카오톡") parts.Add("카카오톡");
        return string.Join(" · ", parts);
    }

    public static string FormatLocation(string? city, string? region, string? country, string? org)
    {
        var place = KoreanCity(city) ?? KoreanRegion(region) ?? EmptyToNull(city) ?? EmptyToNull(region) ?? KoreanCountry(country) ?? EmptyToNull(country);
        var carrier = KoreanOrg(org) ?? EmptyToNull(org);
        return string.Join(" · ", new[] { place, carrier }.Where(part => !string.IsNullOrEmpty(part)));
    }

    private static bool Contains(string value, string part) =>
        value.Contains(part, StringComparison.OrdinalIgnoreCase);

    private static string UsableModel(string? value)
    {
        var model = value?.Trim() ?? "";
        if (model.Length == 0) return "";
        if (model.Equals("K", StringComparison.OrdinalIgnoreCase)) return "";
        if (model.Equals("unknown", StringComparison.OrdinalIgnoreCase)
            || model.Equals("generic", StringComparison.OrdinalIgnoreCase)
            || model.Equals("android", StringComparison.OrdinalIgnoreCase))
            return "";
        return model;
    }

    private static string ModelFromUa(string ua)
    {
        var android = System.Text.RegularExpressions.Regex.Match(ua, @"Android [^;]*; ([^;)]+?)(?:;|\))", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        if (android.Success)
        {
            var raw = System.Text.RegularExpressions.Regex.Replace(android.Groups[1].Value, @"\s+Build\/.*$", "", System.Text.RegularExpressions.RegexOptions.IgnoreCase).Trim();
            if (UsableModel(raw).Length > 0) return raw;
        }
        var pixel = System.Text.RegularExpressions.Regex.Match(ua, @"Pixel \d[\w+ ]*", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        return pixel.Success ? pixel.Value.Trim() : "";
    }

    private static string FriendlyModel(string model)
    {
        if (model.Length == 0) return "";
        var compact = model.ToUpperInvariant().Replace(" ", "");
        var samsung = System.Text.RegularExpressions.Regex.Match(compact, @"SM-[A-Z]\d{3}");
        if (samsung.Success && SamsungModels.TryGetValue(samsung.Value, out var name)) return name;
        if (model.StartsWith("SM-", StringComparison.OrdinalIgnoreCase)) return model.ToUpperInvariant();
        return model;
    }

    private static string OsName(string ua, string? platform)
    {
        if (Contains(ua, "iPhone") || string.Equals(platform, "iOS", StringComparison.OrdinalIgnoreCase)) return "iPhone";
        if (Contains(ua, "iPad")) return "iPad";
        if (Contains(ua, "Android") || string.Equals(platform, "Android", StringComparison.OrdinalIgnoreCase)) return "Android";
        if (Contains(ua, "Windows") || string.Equals(platform, "Windows", StringComparison.OrdinalIgnoreCase)) return "Windows";
        if (Contains(ua, "Mac OS X") || Contains(ua, "Macintosh") || string.Equals(platform, "macOS", StringComparison.OrdinalIgnoreCase)) return "Mac";
        if (Contains(ua, "Linux") || string.Equals(platform, "Linux", StringComparison.OrdinalIgnoreCase)) return "Linux";
        return platform?.Trim() ?? "";
    }

    private static string? BrandName(string ua, string model)
    {
        if (Contains(ua, "Samsung") || Contains(ua, "SM-") || model.StartsWith("SM-", StringComparison.OrdinalIgnoreCase) || model.StartsWith("Galaxy", StringComparison.OrdinalIgnoreCase)) return "Samsung";
        if (Contains(ua, "Pixel") || model.StartsWith("Pixel", StringComparison.OrdinalIgnoreCase)) return "Pixel";
        if (Contains(ua, "Huawei") || Contains(ua, "HUAWEI") || Contains(ua, "Honor")) return "Huawei";
        if (Contains(ua, "Xiaomi") || Contains(ua, "Redmi") || Contains(ua, "POCO")) return "Xiaomi";
        if (Contains(ua, "OPPO")) return "OPPO";
        if (Contains(ua, "vivo")) return "vivo";
        return null;
    }

    private static string BrowserName(string ua)
    {
        if (ua.Length == 0) return "";
        if (Contains(ua, "Edg/")) return "Edge";
        if (Contains(ua, "SamsungBrowser")) return "Samsung Internet";
        if (Contains(ua, "KAKAOTALK") && !Contains(ua, "Chrome/") && !Contains(ua, "CriOS") && !Contains(ua, "SamsungBrowser")) return "카카오톡";
        if (Contains(ua, "CriOS")) return "Chrome";
        if (Contains(ua, "FxiOS")) return "Firefox";
        if (Contains(ua, "Chrome/")) return "Chrome";
        if (Contains(ua, "Firefox/")) return "Firefox";
        if (Contains(ua, "Safari/")) return "Safari";
        if (Contains(ua, "KAKAOTALK")) return "카카오톡";
        return "브라우저";
    }

    private static string? KoreanCity(string? city) => Lookup(CityKo, city);
    private static string? KoreanRegion(string? region) => Lookup(RegionKo, region);
    private static string? KoreanCountry(string? country) =>
        string.IsNullOrWhiteSpace(country) ? null : CountryKo.GetValueOrDefault(country.Trim().ToUpperInvariant());

    private static string? KoreanOrg(string? org)
    {
        var value = org?.Trim() ?? "";
        if (value.Length == 0) return null;
        if (Contains(value, "Korea Telecom") || Contains(value, "KT") || Contains(value, "케이티")) return "KT";
        if (Contains(value, "SK Telecom") || Contains(value, "SKT") || Contains(value, "에스케이텔레콤")) return "SKT";
        if (Contains(value, "LG U+") || Contains(value, "LG Uplus") || Contains(value, "LGTELECOM") || Contains(value, "엘지유플러스")) return "LG U+";
        if (Contains(value, "SK Broadband") || Contains(value, "SK브로드밴드")) return "SK브로드밴드";
        if (Contains(value, "LG Hello") || Contains(value, "HelloVision") || Contains(value, "LG헬로")) return "LG헬로비전";
        return value;
    }

    private static string? Lookup(Dictionary<string, string> map, string? key) =>
        string.IsNullOrWhiteSpace(key) ? null : map.GetValueOrDefault(key.Trim().ToLowerInvariant());

    private static string? EmptyToNull(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static readonly Dictionary<string, string> SamsungModels = new(StringComparer.OrdinalIgnoreCase)
    {
        ["SM-S938"] = "Galaxy S25 Ultra",
        ["SM-S936"] = "Galaxy S25+",
        ["SM-S931"] = "Galaxy S25",
        ["SM-S928"] = "Galaxy S24 Ultra",
        ["SM-S926"] = "Galaxy S24+",
        ["SM-S921"] = "Galaxy S24",
        ["SM-S918"] = "Galaxy S23 Ultra",
        ["SM-S916"] = "Galaxy S23+",
        ["SM-S911"] = "Galaxy S23",
        ["SM-S908"] = "Galaxy S22 Ultra",
        ["SM-S906"] = "Galaxy S22+",
        ["SM-S901"] = "Galaxy S22",
        ["SM-F956"] = "Galaxy Z Fold6",
        ["SM-F946"] = "Galaxy Z Fold5",
        ["SM-F741"] = "Galaxy Z Flip6",
        ["SM-F731"] = "Galaxy Z Flip5",
        ["SM-A556"] = "Galaxy A55",
        ["SM-A546"] = "Galaxy A54",
    };

    private static readonly Dictionary<string, string> CityKo = new(StringComparer.OrdinalIgnoreCase)
    {
        ["seoul"] = "서울",
        ["busan"] = "부산",
        ["incheon"] = "인천",
        ["daegu"] = "대구",
        ["daejeon"] = "대전",
        ["gwangju"] = "광주",
        ["ulsan"] = "울산",
        ["sejong"] = "세종",
        ["suwon"] = "수원",
        ["jeju"] = "제주",
    };

    private static readonly Dictionary<string, string> RegionKo = new(StringComparer.OrdinalIgnoreCase)
    {
        ["seoul"] = "서울",
        ["busan"] = "부산",
        ["gyeonggi-do"] = "경기",
        ["gyeonggi"] = "경기",
    };

    private static readonly Dictionary<string, string> CountryKo = new(StringComparer.OrdinalIgnoreCase)
    {
        ["KR"] = "한국",
        ["US"] = "미국",
        ["JP"] = "일본",
    };
}
