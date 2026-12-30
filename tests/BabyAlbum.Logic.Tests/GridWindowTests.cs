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
}
