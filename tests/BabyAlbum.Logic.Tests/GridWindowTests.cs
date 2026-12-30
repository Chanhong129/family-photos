using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class GridWindowTests
{
    [Fact]
    public void ThumbLoadsWhenNearOrAlreadyCached()
    {
        Assert.False(GridWindow.ShouldLoadThumb(nearScreen: false, alreadyCached: false));
        Assert.True(GridWindow.ShouldLoadThumb(nearScreen: true, alreadyCached: false));
        Assert.True(GridWindow.ShouldLoadThumb(nearScreen: false, alreadyCached: true));
        Assert.True(GridWindow.ShouldLoadThumb(nearScreen: true, alreadyCached: true));
    }

    [Fact]
    public void FirstPageCellsAlwaysLoadEvenWhenOffScreen()
    {
        Assert.True(GridWindow.IsFirstScreenIndex(0));
        Assert.True(GridWindow.IsFirstScreenIndex(12));
        Assert.True(GridWindow.IsFirstScreenIndex(13));
        Assert.True(GridWindow.IsFirstScreenIndex(14));
        Assert.False(GridWindow.IsFirstScreenIndex(15));
        Assert.False(GridWindow.IsFirstScreenIndex(-1));
    }

    [Fact]
    public void FirstScreenKeepsTheNewestCellsOnly()
    {
        var keys = Enumerable.Range(1, 40).Select(i => $"g{i}").ToList();
        Assert.Equal(15, GridWindow.FirstScreenCells);
        Assert.Equal(12, GridWindow.NextBatchCells);
        Assert.Equal(keys.Take(15), GridWindow.FirstScreenKeys(keys));
        Assert.Equal(keys.Take(3), GridWindow.FirstScreenKeys(keys, 3));
        Assert.Empty(GridWindow.FirstScreenKeys([]));
        Assert.Equal(keys, GridWindow.FirstScreenKeys(keys, 80));
    }

    [Fact]
    public void NextBatchAppendsTwelveCells()
    {
        Assert.Equal(15, GridWindow.GrowShown(0, GridWindow.FirstScreenCells, 40));
        Assert.Equal(27, GridWindow.GrowShown(15, GridWindow.NextBatchCells, 40));
        Assert.Equal(40, GridWindow.GrowShown(33, GridWindow.NextBatchCells, 40));
        Assert.Equal(0, GridWindow.GrowShown(15, GridWindow.NextBatchCells, 0));
    }

    [Fact]
    public void IncompleteBoundaryDayStaysOffTheGridUntilTheDayIsFinished()
    {
        var photos = BoundaryAlbum();
        var first = ReadyCells(photos.Take(15).ToList(), prefixHasMore: true);
        Assert.Equal(12, first.Count);
        Assert.DoesNotContain(first, cell => cell.Date is "2026-12-19" or "2026-12-18");

        var afterMore = ReadyCells(photos.Take(27).ToList(), prefixHasMore: true);
        Assert.Equal(13, afterMore.Count);
        Assert.Equal(first.Select(cell => cell.Key), afterMore.Take(first.Count).Select(cell => cell.Key));
        Assert.Equal(first.Select(cell => cell.Cover), afterMore.Take(first.Count).Select(cell => cell.Cover));
        Assert.Equal(first.Select(cell => cell.Count), afterMore.Take(first.Count).Select(cell => cell.Count));
        Assert.Equal(3, afterMore[12].Count);
        Assert.Equal("g13-oldest", afterMore[12].Cover);
        Assert.DoesNotContain(afterMore, cell => cell.Date == "2026-12-18");

        var finished = ReadyCells(photos, prefixHasMore: false);
        Assert.Equal(afterMore.Select(cell => (cell.Key, cell.Cover, cell.Count)), finished.Take(afterMore.Count).Select(cell => (cell.Key, cell.Cover, cell.Count)));
        Assert.Equal(34, finished.Single(cell => cell.Key == "g:mom:2026-12-18").Count);
        Assert.Equal("mom-34", finished.Single(cell => cell.Key == "g:mom:2026-12-18").Cover);
        Assert.Equal(7, finished.Single(cell => cell.Key == "g:dad:2026-12-18").Count);
        Assert.Equal("dad-7", finished.Single(cell => cell.Key == "g:dad:2026-12-18").Cover);
    }

    [Fact]
    public void ShowingAPartialBoundaryGroupWouldChangeTheCoverAndCount()
    {
        var photos = BoundaryAlbum();
        var partial = ArrangeCells(photos.Take(27).ToList());
        var mom = partial.Single(cell => cell.Key == "g:mom:2026-12-18");
        var dad = partial.Single(cell => cell.Key == "g:dad:2026-12-18");
        Assert.True(mom.Count < 34);
        Assert.True(dad.Count < 7);
        Assert.NotEqual("mom-34", mom.Cover);
        Assert.NotEqual("dad-7", dad.Cover);

        var full = ArrangeCells(photos);
        Assert.Equal(34, full.Single(cell => cell.Key == "g:mom:2026-12-18").Count);
        Assert.Equal("mom-34", full.Single(cell => cell.Key == "g:mom:2026-12-18").Cover);
        Assert.Equal(7, full.Single(cell => cell.Key == "g:dad:2026-12-18").Count);
        Assert.Equal("dad-7", full.Single(cell => cell.Key == "g:dad:2026-12-18").Cover);
    }

    private static List<AlbumPhoto> BoundaryAlbum()
    {
        var photos = new List<AlbumPhoto>();
        for (var i = 0; i < 12; i++)
        {
            var day = 31 - i;
            var who = i % 2 == 0 ? "mom" : "dad";
            photos.Add(new AlbumPhoto($"n{i + 1}", who, $"2026-12-{day:00}", $"2026-12-{day:00}T18:00:00+09:00"));
        }
        photos.Add(new AlbumPhoto("g13-new", "mom", "2026-12-19", "2026-12-19T18:00:00+09:00"));
        photos.Add(new AlbumPhoto("g13-mid", "mom", "2026-12-19", "2026-12-19T17:00:00+09:00"));
        photos.Add(new AlbumPhoto("g13-oldest", "mom", "2026-12-19", "2026-12-19T16:00:00+09:00"));
        for (var i = 1; i <= 4; i++)
            photos.Add(new AlbumPhoto($"mom-{i}", "mom", "2026-12-18", $"2026-12-18T18:{60 - i:00}:00+09:00"));
        photos.Add(new AlbumPhoto("dad-1", "dad", "2026-12-18", "2026-12-18T18:55:00+09:00"));
        var minute = 54;
        for (var i = 5; i <= 34; i++)
        {
            photos.Add(new AlbumPhoto($"mom-{i}", "mom", "2026-12-18", $"2026-12-18T18:{minute:00}:00+09:00"));
            minute--;
            if (i - 3 <= 7)
            {
                photos.Add(new AlbumPhoto($"dad-{i - 3}", "dad", "2026-12-18", $"2026-12-18T18:{minute:00}:00+09:00"));
                minute--;
            }
        }
        photos.Add(new AlbumPhoto("old-17", "mom", "2026-12-17", "2026-12-17T10:00:00+09:00"));
        return photos;
    }

    private static List<GridCell> ReadyCells(IReadOnlyList<AlbumPhoto> loaded, bool prefixHasMore)
    {
        var arranged = ArrangeCells(loaded);
        var oldest = loaded.Count == 0 ? null : loaded[^1].Date;
        var explicitDates = new HashSet<string>(StringComparer.Ordinal);
        foreach (var photo in loaded)
        {
            if (!prefixHasMore || photo.Date != oldest) explicitDates.Add(photo.Date);
        }
        var ready = GridWindow.ReadyGroupIndexes(
            arranged.Select(cell => cell.Date).ToList(),
            explicitDates,
            prefixStarted: true,
            prefixHasMore,
            oldest);
        return ready.Select(index => arranged[index]).ToList();
    }

    private static List<GridCell> ArrangeCells(IReadOnlyList<AlbumPhoto> photos)
    {
        var groups = PhotoGroups.Arrange(
            photos.Select(photo => (string?)photo.Member).ToList(),
            photos.Select(photo => photo.Member).ToList(),
            photos.Select(photo => photo.Date).ToList(),
            photos.Select(photo => (string?)photo.TakenAt).ToList(),
            photos.Select(photo => (string?)PhotoGroups.Key(photo.Member, photo.Member, photo.Date)).ToList());
        return groups.Select(indexes =>
        {
            var items = indexes.Select(index => photos[index]).ToList();
            var first = items[0];
            return new GridCell(PhotoGroups.Key(first.Member, first.Member, first.Date), first.Date, first.Id, items.Count);
        }).ToList();
    }

    private sealed record AlbumPhoto(string Id, string Member, string Date, string TakenAt);
    private sealed record GridCell(string Key, string Date, string Cover, int Count);
}
