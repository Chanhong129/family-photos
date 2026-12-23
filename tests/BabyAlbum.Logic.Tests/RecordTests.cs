using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class RecordTests
{
    private static readonly DateOnly Birth = new(2026, 8, 14);

    [Fact]
    public void HundredDaysAndFirstBirthday()
    {
        Assert.Equal("50일", Anniversaries.Label(Birth, Birth.AddDays(49)));
        Assert.Equal("100일", Anniversaries.Label(Birth, Birth.AddDays(99)));
        Assert.Equal("200일", Anniversaries.Label(Birth, Birth.AddDays(199)));
        Assert.Null(Anniversaries.Label(Birth, Birth.AddDays(100)));
        Assert.Equal("첫 돌", Anniversaries.Label(Birth, Birth.AddYears(1)));
        Assert.Equal("1개월", Anniversaries.Label(Birth, new DateOnly(2026, 9, 14)));
        Assert.Null(Anniversaries.Label(Birth, Birth));
        Assert.Null(Anniversaries.Label(Birth, Birth.AddDays(-1)));
    }

    [Fact]
    public void GroupsASharedBatchAndATimeWindow()
    {
        var t0 = DateTimeOffset.Parse("2026-12-03T10:00:00Z");
        var groups = FeedBatches.Group(
            ["a", "a", null, null],
            ["엄마", "엄마", "아빠", "아빠"],
            [t0, t0.AddMinutes(1), t0, t0.AddMinutes(2)]);
        Assert.Equal(2, groups.Count);
        Assert.Equal(new[] { 0, 1 }, groups[0]);
        Assert.Equal(new[] { 2, 3 }, groups[1]);
    }

    [Fact]
    public void SameBatchIdGroupsEvenWhenNotAdjacent()
    {
        var t0 = DateTimeOffset.Parse("2026-11-26T01:00:00Z");
        var groups = FeedBatches.Group(
            ["batch", "dad", "batch"],
            ["이솔맘", "아빠", "이솔맘"],
            [t0, t0.AddHours(1), t0.AddHours(2)]);
        Assert.Equal(2, groups.Count);
        Assert.Equal(new[] { 0, 2 }, groups[0]);
        Assert.Equal(new[] { 1 }, groups[1]);
    }
}
