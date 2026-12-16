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

    [Fact]
    public void NewPhotosAppendAfterThatDayAndOtherPeopleStayOut()
    {
        var saved = new[]
        {
            new UploadBatch.BatchPhoto("old-b", "2026-11-26", "g:mom:2026-11-26", 1, "2026-11-26T02:00:00Z"),
            new UploadBatch.BatchPhoto("old-a", "2026-11-26", "g:mom:2026-11-26", 0, "2026-11-26T01:00:00Z"),
            new UploadBatch.BatchPhoto("dad", "2026-11-26", "g:dad:2026-11-26", 0, "2026-11-26T03:00:00Z"),
            new UploadBatch.BatchPhoto("plain-b", "2026-11-20", "g:mom:2026-11-20", null, "2026-11-20T05:00:00Z"),
            new UploadBatch.BatchPhoto("plain-a", "2026-11-20", "g:mom:2026-11-20", null, "2026-11-20T04:00:00Z"),
        };
        var incoming = new[]
        {
            new UploadBatch.BatchPhoto("new-b", "2026-11-26", "g:mom:2026-11-26", null, null),
            new UploadBatch.BatchPhoto("new-a", "2026-11-26", "g:mom:2026-11-26", null, null),
            new UploadBatch.BatchPhoto("new-day", "2026-11-20", "g:mom:2026-11-20", null, null),
        };

        var orders = UploadBatch.AppendNew(saved, incoming);

        Assert.Equal(new[] { "old-a", "old-b", "new-b", "new-a" }, orders[0]);
        Assert.Equal(new[] { "plain-a", "plain-b", "new-day" }, orders[1]);
        Assert.Equal(new[] { "new-b", "new-a", "new-day" }, UploadBatch.StripIds(
            incoming.Select(photo => photo.Id).ToList(),
            saved.Select(photo => photo.Id).ToList()));
        Assert.DoesNotContain(orders.SelectMany(order => order), id => id == "dad");
    }

    [Fact]
    public void ASingleNewPhotoWithNoExistingDayIsNotReordered()
    {
        var incoming = new[] { new UploadBatch.BatchPhoto("only", "2026-12-01", "g:mom:2026-12-01", null, null) };
        Assert.Empty(UploadBatch.AppendNew([], incoming));
    }

    [Fact]
    public void PhotosJustUploadedAreNotDuplicatedAheadOfTheChosenOrder()
    {
        var saved = new[]
        {
            new UploadBatch.BatchPhoto("old", "2026-12-03", "g:mom:2026-12-03", 0, "2026-12-03T01:00:00Z"),
            new UploadBatch.BatchPhoto("new-a", "2026-12-03", "g:mom:2026-12-03", null, "2026-12-03T03:00:00Z"),
            new UploadBatch.BatchPhoto("new-b", "2026-12-03", "g:mom:2026-12-03", null, "2026-12-03T04:00:00Z"),
        };
        var incoming = new[]
        {
            new UploadBatch.BatchPhoto("new-b", "2026-12-03", "g:mom:2026-12-03", null, null),
            new UploadBatch.BatchPhoto("new-a", "2026-12-03", "g:mom:2026-12-03", null, null),
        };

        var orders = UploadBatch.AppendNew(saved, incoming);

        Assert.Equal(new[] { "old", "new-b", "new-a" }, Assert.Single(orders));
    }
}
