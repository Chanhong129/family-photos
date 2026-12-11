using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class FeedOriginTests
{
    [Fact]
    public void CalendarAndGridAreRemembered()
    {
        Assert.Equal(FeedOrigin.Calendar, FeedOrigin.Remember(null, "/"));
        Assert.Equal(FeedOrigin.Grid, FeedOrigin.Remember(FeedOrigin.Calendar, "/grid"));
    }

    [Fact]
    public void StayingInTheFeedKeepsThePreviousView()
    {
        Assert.Equal(FeedOrigin.Grid, FeedOrigin.Remember(FeedOrigin.Grid, "/feed"));
        Assert.Equal(FeedOrigin.Calendar, FeedOrigin.Remember(null, "/settings"));
    }

    [Fact]
    public void BackTargetMatchesTheOrigin()
    {
        Assert.Equal("/grid", FeedOrigin.BackTarget(FeedOrigin.Grid));
        Assert.Equal("/", FeedOrigin.BackTarget(FeedOrigin.Calendar));
        Assert.Equal("/", FeedOrigin.BackTarget(null));
    }
}
