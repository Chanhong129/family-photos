using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class AgeTextTests
{
    private static readonly DateOnly Birth = new(2026, 8, 14);

    [Fact]
    public void BeforeBirth()
    {
        Assert.Equal("태어나기 전", AgeText.Format(Birth, new DateOnly(2026, 8, 13)));
        Assert.Null(LifeDays.Count(Birth, new DateOnly(2026, 8, 13)));
        Assert.Null(LifeDays.Label(Birth, "2026-08-13"));
    }

    [Fact]
    public void OnBirthDay()
    {
        Assert.Equal(1, LifeDays.Count(Birth, Birth));
        Assert.Equal("1일", LifeDays.Label(Birth, Birth));
        Assert.Equal("생후 1일", AgeText.Format(Birth, Birth));
    }

    [Fact]
    public void NextDayIsDayTwo()
    {
        Assert.Equal(2, LifeDays.Count(Birth, new DateOnly(2026, 8, 15)));
        Assert.Equal("생후 2일", AgeText.Format(Birth, new DateOnly(2026, 8, 15)));
    }

    [Fact]
    public void WithinFirstMonthUsesKoreanDays()
    {
        Assert.Equal(11, LifeDays.Count(Birth, new DateOnly(2026, 8, 24)));
        Assert.Equal("생후 11일", AgeText.Format(Birth, new DateOnly(2026, 8, 24)));
    }

    [Fact]
    public void ExactMonth()
    {
        Assert.Equal("생후 1개월", AgeText.Format(Birth, new DateOnly(2026, 9, 14)));
    }

    [Fact]
    public void MonthsAndDaysOnThirdOfDecember()
    {
        Assert.Equal("생후 3개월 19일", AgeText.Format(Birth, new DateOnly(2026, 12, 3)));
        Assert.Equal(112, LifeDays.Count(Birth, new DateOnly(2026, 12, 3)));
    }

    [Fact]
    public void TodayHeaderCountOnTwentyThirdOfDecember()
    {
        Assert.Equal(132, LifeDays.Count(Birth, new DateOnly(2026, 12, 23)));
        Assert.Equal("생후 4개월 9일", AgeText.Format(Birth, new DateOnly(2026, 12, 23)));
    }
}
