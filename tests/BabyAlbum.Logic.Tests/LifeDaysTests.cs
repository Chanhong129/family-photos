using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class LifeDaysTests
{
    private static readonly DateOnly Birth = new(2026, 8, 14);

    [Fact]
    public void BirthDateIsDayOneAndTheDayBeforeIsUnset()
    {
        Assert.Equal(1, LifeDays.Count(Birth, Birth));
        Assert.Equal(2, LifeDays.Count(Birth, Birth.AddDays(1)));
        Assert.Null(LifeDays.Count(Birth, Birth.AddDays(-1)));
        Assert.Equal("1일", LifeDays.Label(Birth, "2026-08-14"));
        Assert.Null(LifeDays.Label(Birth, "not-a-date"));
    }

    [Fact]
    public void WhoElapsedAgeStaysZeroOnTheBirthDate()
    {
        Assert.Equal(0, GrowthRank.AgeMonths(Birth, Birth));
        Assert.Equal(1, LifeDays.Count(Birth, Birth));
    }
}
