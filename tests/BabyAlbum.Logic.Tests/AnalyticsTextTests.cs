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
}
