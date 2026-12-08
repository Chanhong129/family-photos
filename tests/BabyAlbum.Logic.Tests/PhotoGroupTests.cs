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
