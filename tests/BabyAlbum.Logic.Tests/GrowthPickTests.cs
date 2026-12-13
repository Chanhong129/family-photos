using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class GrowthPickTests
{
    [Fact]
    public void ATapAnywhereOnThePlotSnapsToTheNearestRecord()
    {
        var xs = new[] { 40d, 120d, 200d };
        Assert.Equal(0, GrowthPick.Nearest(xs, 36));
        Assert.Equal(1, GrowthPick.Nearest(xs, 90));
        Assert.Equal(2, GrowthPick.Nearest(xs, 308));
        Assert.Equal(-1, GrowthPick.Nearest([], 100));
    }
}
