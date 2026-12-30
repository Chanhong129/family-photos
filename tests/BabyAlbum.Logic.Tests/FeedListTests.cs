using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class FeedListTests
{
    [Fact]
    public void APartialPageHidesPhotosThatArriveOnTheNextPage()
    {
        var members = new string?[] { "dad", "mom", "mom" };
        var names = new[] { "아빠", "엄마", "엄마" };
        var dates = new[] { "2026-12-04", "2026-12-04", "2026-12-04" };
        var times = new string?[] { "2026-12-04T18:00:00Z", "2026-12-04T12:00:00Z", "2026-12-04T09:00:00Z" };
        var batches = new string?[] { "g:dad:2026-12-04", "g:mom:2026-12-04", "g:mom:2026-12-04" };

        var firstPage = PhotoGroups.Arrange(
            members.Take(2).ToArray(),
            names.Take(2).ToArray(),
            dates.Take(2).ToArray(),
            times.Take(2).ToArray(),
            batches.Take(2).ToArray());
        Assert.Equal(new[] { 1 }, firstPage[1]);

        Assert.False(FeedList.CanShow(loaded: true, hasMore: true));
        Assert.True(FeedList.CanShow(loaded: true, hasMore: false));
        Assert.True(FeedList.CanShowPartial(loaded: true, visibleGroups: 1));
        Assert.False(FeedList.CanShowPartial(loaded: true, visibleGroups: 0));

        var full = PhotoGroups.Arrange(members, names, dates, times, batches);
        Assert.Equal(new[] { 2, 1 }, full[1]);
    }
}
