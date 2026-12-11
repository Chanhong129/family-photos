using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class UploaderAvatarTests
{
    [Fact]
    public void TheSameNameAlwaysGetsTheSameIcon()
    {
        var first = UploaderAvatars.For("이솔맘");
        var again = UploaderAvatars.For(" 이솔맘 ");
        Assert.Equal(first, again);
        Assert.Contains(first.Icon, UploaderAvatars.Icons);
        Assert.Contains(first.Color, UploaderAvatars.Colors);
    }

    [Fact]
    public void AnEmptyNameStillHasAnAvatar()
    {
        var avatar = UploaderAvatars.For(null);
        Assert.False(string.IsNullOrEmpty(avatar.Icon));
        Assert.False(string.IsNullOrEmpty(avatar.Color));
    }

    [Fact]
    public void OnlyKnownIconsAndColorsAreAllowed()
    {
        Assert.True(UploaderAvatars.Allowed("bear", "#f8c9b8"));
        Assert.False(UploaderAvatars.Allowed("dragon", "#f8c9b8"));
        Assert.False(UploaderAvatars.Allowed("bear", "#000000"));
    }
}
