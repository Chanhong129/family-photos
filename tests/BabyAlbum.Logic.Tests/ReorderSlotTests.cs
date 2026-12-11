using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class ReorderSlotTests
{
    [Fact]
    public void GapIsBeforeTheFirstCenterThePointerHasNotPassed()
    {
        var centers = new[] { 10d, 30d, 50d };
        Assert.Equal(0, ReorderSlots.Gap(centers, 0));
        Assert.Equal(0, ReorderSlots.Gap(centers, 9.9));
        Assert.Equal(1, ReorderSlots.Gap(centers, 10));
        Assert.Equal(1, ReorderSlots.Gap(centers, 29.9));
        Assert.Equal(2, ReorderSlots.Gap(centers, 30));
        Assert.Equal(3, ReorderSlots.Gap(centers, 50));
        Assert.Equal(3, ReorderSlots.Gap(centers, 80));
        Assert.Equal(0, ReorderSlots.Gap([], 12));
    }

    [Fact]
    public void DroppingIntoTheSameSlotKeepsTheOrder()
    {
        var ids = new[] { "a", "b", "c", "d" };
        Assert.Null(ReorderSlots.Move(ids, 1, 1));
        Assert.Null(ReorderSlots.Move(ids, 1, 2));
        Assert.Null(ReorderSlots.Move(ids, 0, 0));
        Assert.Null(ReorderSlots.Move(ids, 0, 1));
        Assert.Null(ReorderSlots.Move(ids, 3, 3));
        Assert.Null(ReorderSlots.Move(ids, 3, 4));
        Assert.Equal(new[] { "a", "b", "c", "d" }, ids);
    }

    [Fact]
    public void APhotoCanMoveToTheFrontTheBackOrAMiddleGap()
    {
        var ids = new[] { "a", "b", "c", "d", "e", "f", "g" };
        Assert.Equal(new[] { "d", "a", "b", "c", "e", "f", "g" }, ReorderSlots.Move(ids, 3, 0));
        Assert.Equal(new[] { "a", "b", "c", "e", "f", "g", "d" }, ReorderSlots.Move(ids, 3, 7));
        Assert.Equal(new[] { "a", "c", "d", "b", "e", "f", "g" }, ReorderSlots.Move(ids, 1, 4));
        Assert.Equal(new[] { "b", "c", "d", "e", "f", "g", "a" }, ReorderSlots.Move(ids, 0, 7));
        Assert.Equal(new[] { "g", "a", "b", "c", "d", "e", "f" }, ReorderSlots.Move(ids, 6, 0));
        Assert.Equal(new[] { "a", "b", "c", "d", "e", "f", "g" }, ids);
    }

    [Fact]
    public void ABadIndexDoesNotMoveAnything()
    {
        var ids = new[] { "a", "b" };
        Assert.Null(ReorderSlots.Move(ids, -1, 0));
        Assert.Null(ReorderSlots.Move(ids, 2, 0));
        Assert.Null(ReorderSlots.Move(ids, 0, -1));
        Assert.Null(ReorderSlots.Move(ids, 0, 3));
    }
}
