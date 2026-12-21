using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class GrowthSelectionTests
{
    private static readonly GrowthMeasure[] Entries =
    [
        new("2026-10-14", 60, 5.4, null),
        new("2026-11-20", 63, null, 41.2),
    ];

    [Fact]
    public void TheSelectedDateStaysWhenTheMetricChanges()
    {
        const string date = "2026-10-14";
        Assert.Equal(date, GrowthSelection.Keep(date, "height"));
        Assert.Equal(date, GrowthSelection.Keep(date, "weight"));
        Assert.Equal(date, GrowthSelection.Keep(date, "head"));
        Assert.Equal(60, GrowthSelection.Value(Entries, date, "height"));
        Assert.Equal(5.4, GrowthSelection.Value(Entries, date, "weight"));
        Assert.Null(GrowthSelection.Value(Entries, date, "head"));
    }

    [Fact]
    public void ACardKeepsTheCurrentTabWhenThatValueExists()
    {
        Assert.Equal("weight", GrowthSelection.MetricFor(60, 5.4, null, "weight"));
        Assert.Equal("height", GrowthSelection.MetricFor(63, null, 41.2, "height"));
    }

    [Fact]
    public void ACardSwitchesToTheFirstTabThatHasAValue()
    {
        Assert.Equal("weight", GrowthSelection.MetricFor(null, 5.4, 41.2, "height"));
        Assert.Equal("head", GrowthSelection.MetricFor(null, null, 41.2, "weight"));
        Assert.Equal("height", GrowthSelection.MetricFor(60, 5.4, null, "head"));
        Assert.Null(GrowthSelection.MetricFor(null, null, null, "height"));
    }

    [Fact]
    public void AMissingMetricSaysThereIsNoRecordForThatDay()
    {
        Assert.Equal("이 날짜 기록 없음", GrowthSelection.Callout(null, "cm", null));
        Assert.Equal("60cm · 상위 40%", GrowthSelection.Callout(60, "cm", "상위 40%"));
        Assert.Equal(63, GrowthSelection.Value(Entries, GrowthSelection.Keep("2026-11-20", "head"), "height"));
        Assert.Equal(41.2, GrowthSelection.Value(Entries, "2026-11-20", "head"));
    }
}
