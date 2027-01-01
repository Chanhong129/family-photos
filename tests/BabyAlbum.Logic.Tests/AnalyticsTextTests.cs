using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class AnalyticsTextTests
{
    [Fact]
    public void RangeDefaultsToTwentyEightDays()
    {
        Assert.Equal("28d", AnalyticsText.NormalizeRange(null));
        Assert.Equal("7d", AnalyticsText.NormalizeRange("7d"));
        Assert.Equal(28, AnalyticsText.Days("28d"));
        Assert.Null(AnalyticsText.Days("all"));
    }

    [Fact]
    public void RelativeTimeUsesKoreanSteps()
    {
        var now = new DateTimeOffset(2026, 12, 21, 12, 0, 0, TimeSpan.Zero);
        Assert.Equal("방금", AnalyticsText.Relative(now.AddSeconds(-20), now));
        Assert.Equal("5분 전", AnalyticsText.Relative(now.AddMinutes(-5), now));
        Assert.Equal("3시간 전", AnalyticsText.Relative(now.AddHours(-3), now));
        Assert.Equal("2일 전", AnalyticsText.Relative(now.AddDays(-2), now));
        Assert.Equal("12월 1일", AnalyticsText.Relative(new DateTimeOffset(2026, 12, 1, 3, 0, 0, TimeSpan.Zero), now));
    }

    [Fact]
    public void DeltaAndKoreaDateFollowTheSelectedWindow()
    {
        Assert.Equal("+4", AnalyticsText.Delta(10, 6));
        Assert.Equal("-2", AnalyticsText.Delta(3, 5));
        Assert.Equal("0", AnalyticsText.Delta(3, 3));
        Assert.Equal("", AnalyticsText.Delta(3, null));
        var lateUtc = new DateTimeOffset(2026, 12, 20, 16, 30, 0, TimeSpan.Zero);
        Assert.Equal("2026-12-21", AnalyticsText.KoreaDate(lateUtc));
    }

    [Fact]
    public void FamilyListPutsTheMostRecentAccessFirst()
    {
        var members = new (string Name, string? LastSeen)[]
        {
            ("할머니", "2026-12-20T01:00:00.000Z"),
            ("이솔맘", "2026-12-31T10:00:00.000Z"),
            ("이솔파파", null),
            ("고모", "2026-12-31T10:00:00.000Z"),
            ("삼촌", ""),
            ("이모", "not-a-time"),
        };

        var ordered = AnalyticsText.ByRecentAccess(members, row => row.LastSeen);

        Assert.Equal(["이솔맘", "고모", "할머니", "이솔파파", "삼촌", "이모"], ordered.Select(row => row.Name));
    }

    [Fact]
    public void DeviceDescriptionUsesOsBrandAndBrowser()
    {
        Assert.Equal("Galaxy S23 · Chrome", AnalyticsText.DescribeDevice(
            "Mozilla/5.0 (Linux; Android 14; SM-S911N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"));
        Assert.Equal("iPhone · Safari", AnalyticsText.DescribeDevice(
            "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"));
        Assert.Equal("알 수 없는 기기", AnalyticsText.DescribeDevice(""));
    }

    [Theory]
    [InlineData(
        "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
        "SM-S918N",
        "Android",
        "Galaxy S23 Ultra · Chrome")]
    [InlineData(
        "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
        "",
        "Android",
        "Android · Chrome")]
    [InlineData(
        "Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36",
        "",
        "",
        "Galaxy S23 Ultra · Samsung Internet")]
    [InlineData(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
        "",
        "",
        "iPhone · Safari")]
    [InlineData(
        "Mozilla/5.0 (Linux; Android 14; SM-S911N) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.6478.186 Mobile Safari/537.36 KAKAOTALK 10.8.2",
        "",
        "",
        "Galaxy S23 · Chrome · 카카오톡")]
    [InlineData(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "",
        "Windows",
        "Windows · Chrome")]
    [InlineData(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
        "",
        "",
        "Windows · Edge")]
    [InlineData(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
        "",
        "macOS",
        "Mac · Safari")]
    public void DeviceDescriptionReadsHintsAndCommonBrowsers(string ua, string model, string platform, string expected)
    {
        Assert.Equal(expected, AnalyticsText.DescribeDevice(ua, model, platform));
    }

    [Fact]
    public void LocationLabelUsesKoreanCityAndCarrier()
    {
        Assert.Equal("서울 · KT", AnalyticsText.FormatLocation("Seoul", "Seoul", "KR", "Korea Telecom"));
        Assert.Equal("부산 · SK브로드밴드", AnalyticsText.FormatLocation("Busan", "Busan", "KR", "SK Broadband"));
        Assert.Equal("서울 · SKT", AnalyticsText.FormatLocation("Seoul", "", "KR", "SK Telecom"));
        Assert.Equal("서울 · LG U+", AnalyticsText.FormatLocation("Seoul", "", "KR", "LG U+"));
    }
}
