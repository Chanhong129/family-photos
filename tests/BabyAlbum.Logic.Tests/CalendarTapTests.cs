using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class CalendarTapTests
{
    [Fact]
    public void FirstTapSelectsEvenWhenTheDayHasPhotos()
    {
        Assert.Equal(CalendarTap.Result.Select, CalendarTap.Next(null, "2026-12-09", true));
        Assert.Equal(CalendarTap.Result.Select, CalendarTap.Next("2026-12-01", "2026-12-09", true));
        Assert.Equal(CalendarTap.Result.Select, CalendarTap.Next(null, "2026-12-02", false));
    }

    [Fact]
    public void SecondTapOpensTheFeedOnlyWhenThatDayHasPhotos()
    {
        Assert.Equal(CalendarTap.Result.OpenFeed, CalendarTap.Next("2026-12-09", "2026-12-09", true));
        Assert.Equal(CalendarTap.Result.Stay, CalendarTap.Next("2026-12-02", "2026-12-02", false));
    }
}
