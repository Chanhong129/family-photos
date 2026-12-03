using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class AgeTextTests
{
    private static readonly DateOnly Birth = new(2026, 8, 14);

    [Fact]
    public void BeforeBirth()
    {
        Assert.Equal("태어나기 전", AgeText.Format(Birth, new DateOnly(2026, 8, 13)));
    }

    [Fact]
    public void OnBirthDay()
    {
        Assert.Equal("태어난 날", AgeText.Format(Birth, Birth));
    }

    [Fact]
    public void WithinFirstMonthUsesDays()
    {
        Assert.Equal("생후 10일", AgeText.Format(Birth, new DateOnly(2026, 8, 24)));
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
    }
}
