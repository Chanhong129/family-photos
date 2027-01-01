using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class FeedAnchorTests
{
    [Fact]
    public void FirstPrefixPageHidesTheBoundaryDateAndKeepsAnOlderOpenedDay()
    {
        var loaded = new[] { "2026-12-28", "2026-12-06", "2026-12-05", "2026-12-01" };
        var opened = new HashSet<string> { "2026-12-01" };

        var visible = FeedAnchor.VisibleDates(
            loaded,
            opened,
            prefixStarted: true,
            prefixHasMore: true,
            prefixOldestDate: "2026-12-05");

        Assert.Equal(new[] { "2026-12-28", "2026-12-06", "2026-12-01" }, visible);
        Assert.DoesNotContain("2026-12-05", visible);
    }

    [Fact]
    public void NextPageInsertsTheBoundaryDateAboveTheOpenedDay()
    {
        var afterFirstPage = FeedAnchor.VisibleDates(
            ["2026-12-28", "2026-12-06", "2026-12-05", "2026-12-01"],
            new HashSet<string> { "2026-12-01" },
            prefixStarted: true,
            prefixHasMore: true,
            prefixOldestDate: "2026-12-05");
        var afterSecondPage = FeedAnchor.VisibleDates(
            ["2026-12-28", "2026-12-06", "2026-12-05", "2026-12-04", "2026-12-01"],
            new HashSet<string> { "2026-12-01", "2026-12-05" },
            prefixStarted: true,
            prefixHasMore: true,
            prefixOldestDate: "2026-10-09");

        Assert.Equal(new[] { "2026-12-28", "2026-12-06", "2026-12-01" }, afterFirstPage);
        Assert.Equal("2026-12-01", afterFirstPage[^1]);
        Assert.Contains("2026-12-05", afterSecondPage);
        Assert.True(afterSecondPage.ToList().IndexOf("2026-12-05") < afterSecondPage.ToList().IndexOf("2026-12-01"));
        Assert.Equal("g:mom:2026-12-01", FeedAnchor.PinKey("g:mom:2026-12-01", "g:grandma:2026-12-06", userMoved: false));
    }

    [Fact]
    public void FillRestWaitsUntilTheOpenedGroupHasBeenReached()
    {
        Assert.False(FeedAnchor.CanFillRest(opened: false, pendingScrollGroup: null));
        Assert.False(FeedAnchor.CanFillRest(opened: true, pendingScrollGroup: "g:mom:2026-12-01"));
        Assert.True(FeedAnchor.CanFillRest(opened: true, pendingScrollGroup: null));
    }

    [Fact]
    public void PinKeepsTheOpenedGroupUntilTheUserMoves()
    {
        Assert.Equal("opened", FeedAnchor.PinKey("opened", "visible", userMoved: false));
        Assert.Equal("visible", FeedAnchor.PinKey("opened", "visible", userMoved: true));
        Assert.Equal("visible", FeedAnchor.PinKey(null, "visible", userMoved: false));
    }

    [Fact]
    public void VisibleCardIsTheOneCoveringTheHeaderLineEvenIfThePreviousCardPeeks()
    {
        var tops = new[] { -520.0, 107.0, 126.0 };
        var bottoms = new[] { 107.0, 126.0, 740.0 };
        Assert.Equal(2, FeedAnchor.ChooseVisibleIndex(tops, bottoms, headerLine: 126, viewportBottom: 800));
        Assert.Equal(1, FeedAnchor.ChooseVisibleIndex([-400.0, 90.0], [90.0, 700.0], headerLine: 126, viewportBottom: 800));
    }
}
