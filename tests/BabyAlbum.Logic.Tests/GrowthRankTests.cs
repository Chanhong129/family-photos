using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class GrowthRankTests
{
    [Fact]
    public void MedianAndBandEdgesUseTheMatchingTopPercent()
    {
        Assert.Equal("상위 50%", GrowthRank.TopLabel(GrowthRank.Percentile(64, 58, 64, 70)));
        Assert.Equal("상위 3%", GrowthRank.TopLabel(GrowthRank.Percentile(70, 58, 64, 70)));
        Assert.Equal("상위 97%", GrowthRank.TopLabel(GrowthRank.Percentile(58, 58, 64, 70)));
    }

    [Fact]
    public void NinetiethPercentileIsTopTenPercent()
    {
        const double z90 = 1.2815515655446004;
        const double z97 = 1.8807936081512509;
        var value = 64 + (z90 / z97) * (70 - 64);
        Assert.Equal("상위 10%", GrowthRank.TopLabel(GrowthRank.Percentile(value, 58, 64, 70)));
    }

    [Fact]
    public void ValuesOutsideTheCurveClamp()
    {
        Assert.Equal("상위 1% 미만", GrowthRank.TopLabel(GrowthRank.Percentile(120, 58, 64, 70)));
        Assert.Equal("상위 99%", GrowthRank.TopLabel(GrowthRank.Percentile(20, 58, 64, 70)));
    }

    [Fact]
    public void AgeMonthsUsesTheBirthDate()
    {
        var birth = new DateOnly(2026, 8, 14);
        Assert.Equal(0, GrowthRank.AgeMonths(birth, birth));
        var months = GrowthRank.AgeMonths(birth, new DateOnly(2026, 12, 13));
        Assert.InRange(months, 3.9, 4.1);
    }
}
