using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class PhotoGroupTests
{
    [Fact]
    public void KeyUsesMemberAndCaptureDate()
    {
        Assert.Equal("g:member-1:2026-12-01", PhotoGroups.Key("member-1", "엄마", "2026-12-01"));
        Assert.Equal("g:엄마:2026-12-01", PhotoGroups.Key(null, "엄마", "2026-12-01"));
        Assert.Equal("g:엄마:2026-12-01", PhotoGroups.Key("  ", "엄마", "2026-12-01"));
    }

    [Fact]
    public void OneUploadWithTwoDatesSplitsAndALaterUploadMerges()
    {
        var members = new string?[] { "mom", "mom", "mom", "dad" };
        var names = new[] { "엄마", "엄마", "엄마", "아빠" };
        var dates = new[] { "2026-12-01", "2026-12-03", "2026-12-01", "2026-12-01" };
        var times = new string?[] { "2026-12-01T09:00:00+09:00", "2026-12-03T09:00:00+09:00", "2026-12-01T18:00:00+09:00", "2026-12-01T12:00:00+09:00" };
        var groups = PhotoGroups.Arrange(members, names, dates, times);
        Assert.Equal(3, groups.Count);
        Assert.Equal(new[] { 1 }, groups[0]);
        Assert.Equal(new[] { 0, 2 }, groups[1]);
        Assert.Equal(new[] { 3 }, groups[2]);
    }

    [Fact]
    public void AShortPageSplitsADateTheFullListKeepsTogether()
    {
        var members = new string?[] { "mom", "mom", "mom" };
        var names = new[] { "엄마", "엄마", "엄마" };
        var dates = new[] { "2026-12-03", "2026-12-01", "2026-12-03" };
        var times = new string?[] { "2026-12-03T10:00:00+09:00", "2026-12-01T10:00:00+09:00", "2026-12-03T11:00:00+09:00" };
        var full = PhotoGroups.Arrange(members, names, dates, times);
        var page = PhotoGroups.Arrange(
            members.Take(2).ToArray(),
            names.Take(2).ToArray(),
            dates.Take(2).ToArray(),
            times.Take(2).ToArray());
        Assert.Equal(new[] { 2, 1 }, full.Select(group => group.Count).ToArray());
        Assert.Equal(new[] { 1, 1 }, page.Select(group => group.Count).ToArray());
        var again = PhotoGroups.Arrange(members, names, dates, times);
        Assert.Equal(
            full.Select(group => string.Join(",", group)),
            again.Select(group => string.Join(",", group)));
    }

    [Fact]
    public void StoredBatchIdIsTheGroupSoAnUnmatchedNameStaysSeparate()
    {
        var dates = new[] { "2026-08-14", "2026-08-14" };
        var times = new string?[] { "2026-08-14T09:00:00+09:00", "2026-08-14T11:00:00+09:00" };
        var split = PhotoGroups.Arrange(
            new string?[] { null, "mom-id" },
            ["엄마", "엄마"],
            dates,
            times,
            ["g:엄마:2026-08-14", "g:mom-id:2026-08-14"]);
        Assert.Equal(2, split.Count);
        Assert.Equal("g:엄마:2026-08-14", PhotoGroups.GroupKey("g:엄마:2026-08-14", null, "엄마", "2026-08-14"));

        var merged = PhotoGroups.Arrange(
            new string?[] { "mom-id", "mom-id" },
            ["엄마", "엄마"],
            dates,
            times,
            ["g:mom-id:2026-08-14", "g:mom-id:2026-08-14"]);
        Assert.Single(merged);
        Assert.Equal(new[] { 0, 1 }, merged[0]);

        var dad = PhotoGroups.Arrange(
            new string?[] { null, "other-id" },
            ["아빠", "아빠"],
            dates,
            times,
            ["g:아빠:2026-08-14", "g:other-id:2026-08-14"]);
        Assert.Equal(2, dad.Count);
        Assert.Equal("g:아빠:2026-08-14", PhotoGroups.GroupKey(" g:아빠:2026-08-14 ", null, "아빠", "2026-08-14"));
        Assert.Equal("g:아빠:2026-08-14", PhotoGroups.GroupKey(null, null, "아빠", "2026-08-14"));
        Assert.NotEqual(PhotoGroups.GroupKey(null, null, "아빠", "2026-08-14"), PhotoGroups.Key("mom-id", "엄마", "2026-08-14"));
    }

    [Fact]
    public void TheFirstGroupOnADayIsTheOneWithTheLatestPhoto()
    {
        var groups = PhotoGroups.Arrange(
            new string?[] { "mom", "dad", "mom" },
            ["엄마", "아빠", "엄마"],
            ["2026-12-08", "2026-12-08", "2026-12-08"],
            ["2026-12-08T09:00:00+09:00", "2026-12-08T18:00:00+09:00", "2026-12-08T12:00:00+09:00"],
            ["g:mom:2026-12-08", "g:dad:2026-12-08", "g:mom:2026-12-08"]);
        Assert.Equal(new[] { 1 }, groups[0]);
        Assert.Equal(new[] { 0, 2 }, groups[1]);
    }

    [Fact]
    public void DayCoverIsTheFirstPhotoOfTheFirstFeedGroup()
    {
        var members = new string?[] { "mom", "mom", "papa" };
        var names = new[] { "이솔맘", "이솔맘", "이솔파파" };
        var dates = new[] { "2026-12-04", "2026-12-04", "2026-12-04" };
        var times = new string?[] { "2026-12-04T05:29:09Z", "2026-12-04T05:28:52Z", "2026-12-04T03:00:00Z" };
        var batches = new string?[] { "g:729fbf87:2026-12-04", "g:729fbf87:2026-12-04", "g:0ea4d84c:2026-12-04" };
        var groups = PhotoGroups.Arrange(members, names, dates, times, batches);
        Assert.Equal(new[] { 1, 0 }, groups[0]);
        Assert.Equal(new[] { 2 }, groups[1]);
        Assert.Equal(1, PhotoGroups.Cover(members, names, dates, times, batches));
    }

    [Fact]
    public void SortOrderComesBeforeCaptureTimeAndNullsStayInTimeOrder()
    {
        var members = new string?[] { "mom", "mom", "mom" };
        var names = new[] { "엄마", "엄마", "엄마" };
        var dates = new[] { "2026-12-04", "2026-12-04", "2026-12-04" };
        var times = new string?[] { "2026-12-04T09:00:00Z", "2026-12-04T12:00:00Z", "2026-12-04T18:00:00Z" };
        var batches = new string?[] { "g:mom:2026-12-04", "g:mom:2026-12-04", "g:mom:2026-12-04" };
        var orders = new int?[] { null, 0, null };
        var groups = PhotoGroups.Arrange(members, names, dates, times, batches, orders);
        Assert.Equal(new[] { 1, 0, 2 }, groups[0]);
    }

    [Fact]
    public void CalendarCoverFollowsTheReorderedFirstPhoto()
    {
        var members = new string?[] { "mom", "mom", "papa" };
        var names = new[] { "이솔맘", "이솔맘", "이솔파파" };
        var dates = new[] { "2026-12-04", "2026-12-04", "2026-12-04" };
        var times = new string?[] { "2026-12-04T05:29:09Z", "2026-12-04T05:28:52Z", "2026-12-04T03:00:00Z" };
        var batches = new string?[] { "g:729fbf87:2026-12-04", "g:729fbf87:2026-12-04", "g:0ea4d84c:2026-12-04" };
        var orders = new int?[] { 0, 1, null };
        var groups = PhotoGroups.Arrange(members, names, dates, times, batches, orders);
        Assert.Equal(new[] { 0, 1 }, groups[0]);
        Assert.Equal(0, PhotoGroups.Cover(members, names, dates, times, batches, orders));
    }

    [Fact]
    public void MigrationExpressionMatchesTheKey()
    {
        var member = "abc";
        var name = "엄마";
        var day = "2026-11-22";
        var sqlStyle = "g:" + (string.IsNullOrWhiteSpace(member) ? name.Trim() : member.Trim()) + ":" + day.Trim();
        Assert.Equal(PhotoGroups.Key(member, name, day), sqlStyle);
        Assert.Equal(PhotoGroups.Key(null, name, day), "g:" + name.Trim() + ":" + day.Trim());
    }
}
