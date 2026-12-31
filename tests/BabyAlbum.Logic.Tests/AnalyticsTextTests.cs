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
        Assert.Equal("Android · Samsung · Chrome", AnalyticsText.DescribeDevice(
            "Mozilla/5.0 (Linux; Android 14; SM-S911N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"));
        Assert.Equal("iPhone · Safari", AnalyticsText.DescribeDevice(
            "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"));
        Assert.Equal("알 수 없는 기기", AnalyticsText.DescribeDevice(""));
    }
}
