using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class RecapSelectionTests
{
    [Fact]
    public void KeepsEveryPhotoWhenUnderTheCap()
    {
        var priority = Enumerable.Repeat(false, 12).ToList();
        priority[3] = true;
        var picked = RecapSelection.Pick(12, priority);
        Assert.Equal(12, picked.Count);
        Assert.Equal(Enumerable.Range(0, 12), picked);
        Assert.Equal(30, RecapSelection.MaxPhotos);
    }

    [Fact]
    public void CapsAtThirtyAndKeepsLikedAndFirstMoments()
    {
        var priority = Enumerable.Repeat(false, 80).ToList();
        priority[1] = true;
        priority[79] = true;
        var picked = RecapSelection.Pick(80, priority);
        Assert.Equal(RecapSelection.MaxPhotos, picked.Count);
        Assert.Contains(1, picked);
        Assert.Contains(79, picked);
        Assert.Equal(picked.OrderBy(item => item), picked);
        Assert.True(picked[0] <= 2);
        Assert.Equal(79, picked[^1]);
    }

    [Fact]
    public void SpreadsFavoritesWhenTheyExceedTheCap()
    {
        var priority = Enumerable.Repeat(true, 40).ToList();
        var picked = RecapSelection.Pick(40, priority);
        Assert.Equal(30, picked.Count);
        Assert.Equal(0, picked[0]);
        Assert.Equal(39, picked[^1]);
    }
}
