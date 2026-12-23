using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class GrowthPickTests
{
    private static readonly double[] Xs = [80, 160, 240];
    private static readonly string[] Dates = ["2026-10-01", "2026-11-01", "2026-12-01"];
    private static readonly double[] Months = [1.6, 2.6, 3.6];

    [Fact]
    public void ATapOnADotSelectsThatRecord()
    {
        var focus = GrowthPick.At(162, Xs, Dates, Months);
        Assert.True(focus.Recorded);
        Assert.Equal("2026-11-01", focus.Date);
        Assert.Equal(2.6, focus.Months);
    }

    [Fact]
    public void ATapAwayFromDotsUsesTheExactAxisAge()
    {
        var x = GrowthPick.XAt(6);
        var focus = GrowthPick.At(x, Xs, Dates, Months);
        Assert.False(focus.Recorded);
        Assert.Null(focus.Date);
        Assert.InRange(focus.Months, 5.95, 6.05);
        Assert.NotEqual("2026-12-01", focus.Date);
    }

    [Fact]
    public void ASecondTapOnTheSameRecordOrNearbyAxisHidesTheTip()
    {
        var record = GrowthPick.At(162, Xs, Dates, Months);
        Assert.True(GrowthPick.SameTap(record, GrowthPick.At(158, Xs, Dates, Months)));
        Assert.False(GrowthPick.SameTap(record, GrowthPick.At(80, Xs, Dates, Months)));

        var axis = GrowthPick.At(GrowthPick.XAt(6), Xs, Dates, Months);
        var nearby = GrowthPick.At(GrowthPick.XAt(6) + 8, Xs, Dates, Months);
        var farther = GrowthPick.At(GrowthPick.XAt(6) + 20, Xs, Dates, Months);
        Assert.False(axis.Recorded);
        Assert.True(GrowthPick.SameTap(axis, nearby));
        Assert.False(GrowthPick.SameTap(axis, farther));
        Assert.False(GrowthPick.SameTap(axis, record));
    }

    [Fact]
    public void AxisAgeInterpolatesTheWhoCurvesAndTheCalendarDate()
    {
        var months = GrowthPick.MonthsAt(GrowthPick.XAt(3));
        Assert.InRange(months, 2.99, 3.01);
        var axis = new[] { 0, 1, 2, 3, 4 };
        var p3 = new[] { 45.6, 50.0, 53.2, 55.8, 57.9 };
        var p50 = new[] { 49.1, 53.7, 57.1, 59.8, 62.1 };
        var p97 = new[] { 52.7, 57.4, 60.9, 63.8, 66.4 };
        var refs = GrowthRank.At(months, axis, p3, p50, p97);
        Assert.InRange(refs.P50, 59.7, 59.9);
        Assert.InRange(refs.P3, 55.7, 55.9);
        Assert.InRange(refs.P97, 63.7, 63.9);
        var birth = new DateOnly(2026, 8, 14);
        var day = GrowthPick.DateFor(birth, months);
        Assert.Equal(new DateOnly(2026, 11, 13), day);
        Assert.Equal(0, GrowthRank.AgeMonths(birth, birth));
        Assert.Equal("2026년 8월 14일 · 1일 · 생후 0.0개월", GrowthPick.Caption(birth, birth, 0));
        Assert.Equal("2026년 11월 13일 · 92일 · 생후 3.0개월", GrowthPick.Caption(birth, day, months));
    }
}
