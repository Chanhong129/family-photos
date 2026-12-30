using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class FeedWindowTests
{
    [Fact]
    public void ExplicitDateIsCompleteEvenBeforeTheFullListArrives()
    {
        var explicitDates = new HashSet<string> { "2026-11-26" };
        Assert.True(FeedWindow.DateIsComplete("2026-11-26", explicitDates, prefixStarted: false, prefixHasMore: true, prefixOldestDate: null));
        Assert.False(FeedWindow.DateIsComplete("2026-12-03", explicitDates, prefixStarted: false, prefixHasMore: true, prefixOldestDate: null));
    }

    [Fact]
    public void PrefixMarksNewerDatesCompleteAndKeepsTheBoundaryDateOpen()
    {
        var none = new HashSet<string>();
        Assert.True(FeedWindow.DateIsComplete("2026-12-03", none, prefixStarted: true, prefixHasMore: true, prefixOldestDate: "2026-11-20"));
        Assert.False(FeedWindow.DateIsComplete("2026-11-20", none, prefixStarted: true, prefixHasMore: true, prefixOldestDate: "2026-11-20"));
        Assert.True(FeedWindow.DateIsComplete("2026-11-20", none, prefixStarted: true, prefixHasMore: false, prefixOldestDate: "2026-11-20"));
    }

    [Fact]
    public void DisplayLoadsOnlyNearTheScreenAndBesideTheCurrentSlide()
    {
        Assert.False(FeedWindow.ShouldLoadDisplay(cardNearScreen: false, slideIndex: 2, currentIndex: 2));
        Assert.True(FeedWindow.ShouldLoadDisplay(cardNearScreen: true, slideIndex: 2, currentIndex: 2));
        Assert.True(FeedWindow.ShouldLoadDisplay(cardNearScreen: true, slideIndex: 1, currentIndex: 2));
        Assert.True(FeedWindow.ShouldLoadDisplay(cardNearScreen: true, slideIndex: 3, currentIndex: 2));
        Assert.False(FeedWindow.ShouldLoadDisplay(cardNearScreen: true, slideIndex: 0, currentIndex: 2));
        Assert.Equal(new[] { 1, 2, 3 }, FeedWindow.CarouselSlots(2, 6));
        Assert.Equal(new[] { 0, 1 }, FeedWindow.CarouselSlots(0, 4));
    }

    [Fact]
    public void PrefetchKeepsOnlyThePhotosVisibleWhenTheDayOpens()
    {
        var groups = new IReadOnlyList<string>[]
        {
            new[] { "cover", "next", "later" },
            new[] { "other" },
        };
        Assert.Equal(new[] { "cover", "next" }, FeedWindow.PrefetchIds(groups));

        var single = new IReadOnlyList<string>[]
        {
            new[] { "only" },
            new[] { "below" },
        };
        Assert.Equal(new[] { "only", "below" }, FeedWindow.PrefetchIds(single));
    }
}
