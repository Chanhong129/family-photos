using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class UploadBatchTests
{
    [Fact]
    public void BulkMemoIsTheDefaultAndCopiesOntoEveryPhoto()
    {
        Assert.True(UploadBatch.BulkMemoByDefault);
        var own = new[] { "하나", "둘" };
        Assert.Equal(new[] { "산책", "산책" }, UploadBatch.Memos(own, "산책", bulk: true));
        Assert.Equal(own, UploadBatch.Memos(own, "산책", bulk: false));
    }

    [Fact]
    public void ArrangeKeepsTheChosenOrderAndLeavesOutUnknownIds()
    {
        var current = new[] { "a", "b", "c" };
        Assert.Equal(new[] { "c", "a", "b" }, UploadBatch.Arrange(current, ["c", "a", "b"]));
        Assert.Equal(new[] { "b", "a", "c" }, UploadBatch.Arrange(current, ["b", "missing", "a"]));
    }
}
