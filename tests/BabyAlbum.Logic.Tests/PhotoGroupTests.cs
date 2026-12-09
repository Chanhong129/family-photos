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
